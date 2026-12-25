import { AspectRatio, ExportResolution, SilenceItem, StyleConfig, WordItem } from "./types";

function formatSrtTime(sec: number): string {
  const msTotal = Math.max(0, Math.round((sec || 0) * 1000));
  const hrs = Math.floor(msTotal / 3600000);
  const rem1 = msTotal % 3600000;
  const mins = Math.floor(rem1 / 60000);
  const rem2 = rem1 % 60000;
  const secs = Math.floor(rem2 / 1000);
  const ms = rem2 % 1000;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

function formatVttTime(sec: number): string {
  return formatSrtTime(sec).replace(",", ".");
}

function applyTextTransform(text: string, transform: StyleConfig["textTransform"]): string {
  if (transform === "uppercase") return text.toUpperCase();
  if (transform === "lowercase") return text.toLowerCase();
  return text;
}

function mergeCutIntervals(
  words: WordItem[],
  silences: SilenceItem[],
  duration: number,
  applyAutoTrim: boolean
): Array<[number, number]> {
  if (!applyAutoTrim) return duration > 0 ? [[0, duration]] : [];
  const cuts: Array<[number, number]> = [];
  for (const w of words) {
    if (w.isCut && w.end > w.start) cuts.push([Math.max(0, w.start), Math.min(duration, w.end)]);
  }
  for (const s of silences) {
    if (s.isCut && s.end > s.start) cuts.push([Math.max(0, s.start), Math.min(duration, s.end)]);
  }
  cuts.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of cuts) {
    if (merged.length && s <= merged[merged.length - 1][1] + 0.04) {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    } else {
      merged.push([s, e]);
    }
  }
  const keeps: Array<[number, number]> = [];
  let cursor = 0;
  for (const [cs, ce] of merged) {
    if (cs - cursor >= 0.05) keeps.push([cursor, cs]);
    cursor = Math.max(cursor, ce);
  }
  if (duration - cursor >= 0.05) keeps.push([cursor, duration]);
  return keeps.length ? keeps : [[0, duration]];
}

function mapTime(t: number, keeps: Array<[number, number]>): number {
  let offset = 0;
  for (const [s, e] of keeps) {
    if (t < s) return offset;
    if (t >= s && t <= e) return offset + (t - s);
    offset += e - s;
  }
  return offset;
}

function getRemappedWords(
  words: WordItem[],
  silences: SilenceItem[],
  duration: number,
  applyAutoTrim: boolean
): WordItem[] {
  const keeps = mergeCutIntervals(words, silences, duration, applyAutoTrim);
  return words
    .filter((w) => !w.isCut)
    .map((w) => {
      const ns = applyAutoTrim ? mapTime(w.start, keeps) : w.start;
      const ne = applyAutoTrim ? mapTime(w.end, keeps) : w.end;
      return { ...w, start: ns, end: Math.max(ns + 0.05, ne) };
    })
    .filter((w) => w.end > w.start);
}

export function buildSrtContent(
  words: WordItem[],
  silences: SilenceItem[],
  duration: number,
  style: StyleConfig,
  applyAutoTrim: boolean
): string {
  const remapped = getRemappedWords(words, silences, duration, applyAutoTrim);
  const perLine = Math.max(1, Math.min(5, style.wordsPerLine || 3));
  const blocks: string[] = [];
  for (let i = 0; i < remapped.length; i += perLine) {
    const chunk = remapped.slice(i, i + perLine);
    if (!chunk.length) continue;
    const text = chunk.map((w) => applyTextTransform(w.text, style.textTransform)).join(" ");
    blocks.push(
      `${blocks.length + 1}\n${formatSrtTime(chunk[0].start)} --> ${formatSrtTime(chunk[chunk.length - 1].end)}\n${text}\n`
    );
  }
  return blocks.join("\n");
}

export function buildVttContent(
  words: WordItem[],
  silences: SilenceItem[],
  duration: number,
  style: StyleConfig,
  applyAutoTrim: boolean
): string {
  const remapped = getRemappedWords(words, silences, duration, applyAutoTrim);
  const perLine = Math.max(1, Math.min(5, style.wordsPerLine || 3));
  const blocks: string[] = ["WEBVTT\n"];
  for (let i = 0; i < remapped.length; i += perLine) {
    const chunk = remapped.slice(i, i + perLine);
    if (!chunk.length) continue;
    const text = chunk.map((w) => applyTextTransform(w.text, style.textTransform)).join(" ");
    blocks.push(
      `${blocks.length}\n${formatVttTime(chunk[0].start)} --> ${formatVttTime(chunk[chunk.length - 1].end)}\n${text}\n`
    );
  }
  return blocks.join("\n");
}

export function downloadTextFile(content: string, filename: string, mime = "text/plain;charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function getCanvasDims(ratio: AspectRatio, resolution: ExportResolution): { width: number; height: number } {
  const mult = resolution === "4k" ? 2 : resolution === "2k" ? 4 / 3 : 1;
  const base =
    ratio === "16:9"
      ? { w: 1920, h: 1080 }
      : ratio === "1:1"
        ? { w: 1080, h: 1080 }
        : ratio === "4:5"
          ? { w: 1080, h: 1350 }
          : { w: 1080, h: 1920 };
  return {
    width: Math.max(2, Math.round((base.w * mult) / 2) * 2),
    height: Math.max(2, Math.round((base.h * mult) / 2) * 2),
  };
}

function pickRecorderMime(): { mimeType: string; ext: "mp4" | "webm" } {
  const candidates: Array<{ mimeType: string; ext: "mp4" | "webm" }> = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "video/webm", ext: "webm" };
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  words: WordItem[],
  style: StyleConfig
) {
  const perLine = Math.max(1, Math.min(5, style.wordsPerLine || 3));
  let activeLine: WordItem[] | null = null;
  let activeWordIdx = -1;

  for (let i = 0; i < words.length; i += perLine) {
    const chunk = words.slice(i, i + perLine);
    if (!chunk.length) continue;
    if (currentTime >= chunk[0].start && currentTime <= chunk[chunk.length - 1].end + 0.12) {
      activeLine = chunk;
      activeWordIdx = chunk.findIndex((w) => currentTime >= w.start && currentTime < w.end);
      if (activeWordIdx === -1) activeWordIdx = chunk.length - 1;
      break;
    }
  }
  if (!activeLine) return;

  const scaleFactor = width / 1080;
  const hasTelugu = activeLine.some((w) => /[\u0C00-\u0C7F]/.test(w.text));
  const fontSize = Math.round((style.fontSize || 48) * scaleFactor * 1.15);
  const fontStack = hasTelugu
    ? `"${style.fontFamily}", "Noto Sans Telugu", "Anek Telugu", sans-serif`
    : `"${style.fontFamily}", "Poppins", "Inter", sans-serif`;

  ctx.save();
  ctx.font = `800 ${fontSize}px ${fontStack}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  const centerX = ((50 + (style.xPosition ?? 0)) / 100) * width;
  const centerY = (style.yPosition / 100) * height;
  const stacked =
    (style.templateId.startsWith("txt") || style.templateId === "motion-orbit") &&
    activeLine.length > 1;
  const lineHeight = fontSize * (hasTelugu ? 1.32 : 1.18);

  if (stacked) {
    const startY = centerY - ((activeLine.length - 1) * lineHeight) / 2;
    activeLine.forEach((w, idx) => {
      const txt = applyTextTransform(w.text, style.textTransform);
      const isAct = idx === activeWordIdx;
      const y = startY + idx * lineHeight;
      ctx.save();
      if (isAct) {
        ctx.translate(centerX, y);
        ctx.scale(1.08, 1.08);
        ctx.translate(-centerX, -y);
      }
      ctx.shadowColor = isAct ? style.highlightColor : "rgba(0,0,0,0.85)";
      ctx.shadowBlur = isAct ? Math.max(8, (style.glowIntensity ?? 16) * scaleFactor) : 8 * scaleFactor;
      ctx.lineWidth = Math.max(3, (style.strokeWidth || 2) * 2.2 * scaleFactor);
      ctx.strokeStyle = style.strokeColor || "#000000";
      ctx.strokeText(txt, centerX, y);
      ctx.fillStyle = isAct ? style.highlightColor : style.textColor;
      ctx.fillText(txt, centerX, y);
      ctx.restore();
    });
  } else {
    const rendered = activeLine.map((w) => applyTextTransform(w.text, style.textTransform));
    const spaceW = ctx.measureText(" ").width * 1.15;
    const widths = rendered.map((t) => ctx.measureText(t).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * (rendered.length - 1);
    let x = centerX - totalW / 2;

    rendered.forEach((txt, idx) => {
      const isAct = idx === activeWordIdx;
      const midX = x + widths[idx] / 2;
      ctx.save();
      if (isAct) {
        ctx.translate(midX, centerY);
        ctx.scale(1.08, 1.08);
        ctx.translate(-midX, -centerY);
      }
      ctx.shadowColor = isAct ? style.highlightColor : "rgba(0,0,0,0.85)";
      ctx.shadowBlur = isAct ? Math.max(8, (style.glowIntensity ?? 16) * scaleFactor) : 8 * scaleFactor;
      ctx.lineWidth = Math.max(3, (style.strokeWidth || 2) * 2.2 * scaleFactor);
      ctx.strokeStyle = style.strokeColor || "#000000";
      ctx.strokeText(txt, midX, centerY);
      ctx.fillStyle = isAct ? style.highlightColor : style.textColor;
      ctx.fillText(txt, midX, centerY);
      ctx.restore();
      x += widths[idx] + spaceW;
    });
  }
  ctx.restore();
}

export interface BrowserExportOptions {
  mediaSource: File | string;
  mediaType: "video" | "audio";
  duration: number;
  title: string;
  words: WordItem[];
  silences: SilenceItem[];
  style: StyleConfig;
  aspectRatio: AspectRatio;
  canvasBg: string;
  resolution: ExportResolution;
  applyAutoTrim: boolean;
  signal?: AbortSignal;
  onProgress: (p: {
    currentFrame: number;
    totalFrames: number;
    percent: number;
    renderFps: number;
    etaSeconds: number;
  }) => void;
}

export interface BrowserExportResult {
  downloadUrl: string;
  filename: string;
  width: number;
  height: number;
  durationSeconds: number;
  fileSizeBytes: number;
  elapsedSeconds: number;
}

export async function exportVideoInBrowser(
  opts: BrowserExportOptions
): Promise<BrowserExportResult> {
  const t0 = performance.now();
  const fps = 30;
  // Cap browser-fallback canvas at 1080p dimensions so MediaRecorder stays silky and crash-free
  const safeRes: ExportResolution = opts.resolution === "4k" ? "1080p" : opts.resolution;
  const { width, height } = getCanvasDims(opts.aspectRatio, safeRes);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser canvas rendering is unavailable.");

  const srcUrl =
    opts.mediaSource instanceof File ? URL.createObjectURL(opts.mediaSource) : opts.mediaSource;
  const createdObjectUrl = opts.mediaSource instanceof File;

  const mediaEl = document.createElement(opts.mediaType === "audio" ? "audio" : "video");
  mediaEl.crossOrigin = "anonymous";
  if (mediaEl instanceof HTMLVideoElement) {
    mediaEl.playsInline = true;
  }
  mediaEl.src = srcUrl;
  mediaEl.muted = false;

  await new Promise<void>((resolve, reject) => {
    const onOk = () => resolve();
    const onErr = () => reject(new Error("Could not load media in browser for local export."));
    mediaEl.addEventListener("loadedmetadata", onOk, { once: true });
    mediaEl.addEventListener("error", onErr, { once: true });
    mediaEl.load();
  });

  const mediaDuration = Number.isFinite(mediaEl.duration) && mediaEl.duration > 0 ? mediaEl.duration : opts.duration;
  const activeWords = opts.words.filter((w) => !w.isCut);
  const totalFrames = Math.max(fps, Math.round(mediaDuration * fps));

  const stream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaElementSource(mediaEl);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      // Do not connect to speakers during render so export stays silent
      dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    }
  } catch {
    // Proceed with video-only if audio graph is blocked by CORS
  }

  const { mimeType, ext } = pickRecorderMime();
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
    audioBitsPerSecond: 192_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const mt = opts.style.mediaTransform;
  const drawFrame = () => {
    ctx.fillStyle = opts.canvasBg || "#0b0b0d";
    ctx.fillRect(0, 0, width, height);

    if (opts.mediaType === "video" && mediaEl instanceof HTMLVideoElement && mediaEl.videoWidth > 0) {
      ctx.save();
      const scaleVal = (mt?.scale ?? 100) / 100;
      const wMul = (mt?.width ?? 100) / 100;
      const hMul = (mt?.height ?? 100) / 100;
      const fitCover = mt?.fitMode === "cover";
      const srcAR = mediaEl.videoWidth / mediaEl.videoHeight;
      const dstAR = width / height;
      let drawW = width;
      let drawH = height;
      if (fitCover ? srcAR > dstAR : srcAR < dstAR) {
        drawH = height;
        drawW = height * srcAR;
      } else {
        drawW = width;
        drawH = width / srcAR;
      }
      drawW *= scaleVal * wMul;
      drawH *= scaleVal * hMul;
      const dx = ((mt?.x ?? 0) / 1080) * width;
      const dy = ((mt?.y ?? 0) / 1080) * width;
      ctx.globalAlpha = (mt?.opacity ?? 100) / 100;
      ctx.translate(width / 2 + dx, height / 2 + dy);
      ctx.rotate(((mt?.rotate ?? 0) * Math.PI) / 180);
      ctx.drawImage(mediaEl, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    drawCaptionOverlay(ctx, width, height, mediaEl.currentTime, activeWords, opts.style);
  };

  let rafId = 0;
  let stopped = false;

  const donePromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = () => reject(new Error("Browser MediaRecorder failed."));
  });

  const onAbort = () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    mediaEl.pause();
    if (recorder.state !== "inactive") recorder.stop();
  };
  opts.signal?.addEventListener("abort", onAbort, { once: true });

  recorder.start(250);
  await mediaEl.play().catch(() => {});

  const tick = () => {
    if (stopped) return;
    if (mediaEl.ended || mediaEl.currentTime >= mediaDuration - 0.04) {
      drawFrame();
      stopped = true;
      mediaEl.pause();
      if (recorder.state !== "inactive") recorder.stop();
      return;
    }
    drawFrame();
    const prog = Math.max(0, Math.min(0.99, mediaEl.currentTime / mediaDuration));
    const curFrame = Math.round(prog * totalFrames);
    const elapsedSec = Math.max(0.1, (performance.now() - t0) / 1000);
    opts.onProgress({
      currentFrame: curFrame,
      totalFrames,
      percent: Math.round(prog * 99),
      renderFps: Math.round(curFrame / elapsedSec),
      etaSeconds: prog > 0.02 ? Math.max(0, Math.round(((1 - prog) * elapsedSec) / prog)) : 0,
    });
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  try {
    const blob = await donePromise;
    if (opts.signal?.aborted) {
      throw new DOMException("Export cancelled", "AbortError");
    }
    const cleanTitle =
      (opts.title || "video")
        .replace(/[^a-zA-Z0-9\-_ ]+/g, "_")
        .trim()
        .replace(/\s+/g, "-") || "video";
    const filename = `${cleanTitle}-eternalDraft.${ext}`;
    const downloadUrl = URL.createObjectURL(blob);
    opts.onProgress({
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      renderFps: Math.round(totalFrames / Math.max(0.1, (performance.now() - t0) / 1000)),
      etaSeconds: 0,
    });
    return {
      downloadUrl,
      filename,
      width,
      height,
      durationSeconds: mediaDuration,
      fileSizeBytes: blob.size,
      elapsedSeconds: (performance.now() - t0) / 1000,
    };
  } finally {
    opts.signal?.removeEventListener("abort", onAbort);
    cancelAnimationFrame(rafId);
    mediaEl.pause();
    stream.getTracks().forEach((t) => t.stop());
    if (audioCtx) audioCtx.close().catch(() => {});
    if (createdObjectUrl) URL.revokeObjectURL(srcUrl);
  }
}
