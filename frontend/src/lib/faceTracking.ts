import { FaceTrackKeyframe } from "./types";

interface DetectedFace {
  boundingBox: { x: number; y: number; width: number; height: number };
}

type FaceDetectorCtor = new (opts?: {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}) => { detect: (source: ImageBitmapSource) => Promise<DetectedFace[]> };

/**
 * Sample horizontal speaker center keyframes across a video using:
 * 1. Native Chromium FaceDetector API when available
 * 2. Smart skin-tone + upper-frame salience center-of-mass fallback (Safari/Firefox)
 */
export async function analyzeFaceTrack(
  mediaUrl: string,
  duration: number,
  sampleCount = 10
): Promise<FaceTrackKeyframe[]> {
  if (typeof window === "undefined" || !mediaUrl) return [];

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";
  video.preload = "auto";
  video.src = mediaUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("timeout")), 6000);
      video.addEventListener("loadedmetadata", () => {
        window.clearTimeout(timer);
        resolve();
      }, { once: true });
      video.addEventListener("error", () => {
        window.clearTimeout(timer);
        reject(new Error("video error"));
      }, { once: true });
      video.load();
    });

    const vw = video.videoWidth || 1080;
    const vh = video.videoHeight || 1920;
    const safeDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Math.max(1, duration);

    const Detector = (window as unknown as { FaceDetector?: FaceDetectorCtor }).FaceDetector;
    const detector = Detector ? new Detector({ fastMode: true, maxDetectedFaces: 1 }) : null;

    const canvas = document.createElement("canvas");
    const cw = 128;
    const ch = Math.max(64, Math.round((vh / vw) * cw));
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return [];

    const frames: FaceTrackKeyframe[] = [];
    const steps = Math.max(3, Math.min(18, sampleCount));

    for (let i = 0; i < steps; i++) {
      const t = Math.min(safeDur - 0.05, (i / Math.max(1, steps - 1)) * safeDur);
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 900);
        video.addEventListener("seeked", () => {
          window.clearTimeout(timer);
          resolve();
        }, { once: true });
        try {
          video.currentTime = t;
        } catch {
          window.clearTimeout(timer);
          resolve();
        }
      });

      let xNorm = 0.5;
      let detected = false;

      if (detector) {
        try {
          const faces = await detector.detect(video);
          if (faces && faces.length > 0) {
            const box = faces[0].boundingBox;
            xNorm = (box.x + box.width / 2) / vw;
            detected = true;
          }
        } catch {
          // fall back to skin-tone heuristic
        }
      }

      if (!detected) {
        try {
          ctx.drawImage(video, 0, 0, cw, ch);
          const data = ctx.getImageData(0, 0, cw, Math.round(ch * 0.65)).data;
          let sumX = 0;
          let sumW = 0;
          const rows = Math.round(ch * 0.65);
          for (let y = 0; y < rows; y += 2) {
            for (let x = 0; x < cw; x += 2) {
              const idx = (y * cw + x) * 4;
              const r = data[idx];
              const g = data[idx + 1];
              const b = data[idx + 2];
              // YCbCr skin-tone heuristic
              const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
              const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
              if (r > 70 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
                sumX += x;
                sumW += 1;
              }
            }
          }
          if (sumW > 18) {
            xNorm = sumX / (sumW * cw);
          }
        } catch {
          // CORS-tainted video keeps center
        }
      }

      frames.push({
        time: Number(t.toFixed(2)),
        xNorm: Number(Math.max(0.18, Math.min(0.82, xNorm)).toFixed(3)),
      });
    }

    // Smooth with simple 3-tap box filter to prevent jitter
    return frames.map((f, i) => {
      const prev = frames[Math.max(0, i - 1)].xNorm;
      const next = frames[Math.min(frames.length - 1, i + 1)].xNorm;
      return { time: f.time, xNorm: Number(((prev + f.xNorm * 2 + next) / 4).toFixed(3)) };
    });
  } catch {
    return [];
  } finally {
    video.src = "";
    video.load();
  }
}

/**
 * Interpolate horizontal speaker center (0..1) at timestamp `timeSec`.
 */
export function interpolateFaceXNorm(
  keyframes: FaceTrackKeyframe[] | undefined,
  timeSec: number
): number {
  if (!keyframes || keyframes.length === 0) return 0.5;
  if (timeSec <= keyframes[0].time) return keyframes[0].xNorm;
  if (timeSec >= keyframes[keyframes.length - 1].time) return keyframes[keyframes.length - 1].xNorm;
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (timeSec >= a.time && timeSec <= b.time) {
      const t = (timeSec - a.time) / Math.max(0.001, b.time - a.time);
      return a.xNorm + (b.xNorm - a.xNorm) * t;
    }
  }
  return 0.5;
}
