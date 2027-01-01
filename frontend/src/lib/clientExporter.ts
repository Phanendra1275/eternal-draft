import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { attachAudioDspChain } from "./audioDsp";
import { hydrateCustomFonts } from "./customFonts";
import { interpolateFaceXNorm } from "./faceTracking";
import { isNativeApp, nativeSaveAndShareText } from "./native";
import { findSfxById, hydrateCustomSfx, renderSfxAudioBuffer } from "./sfxEngine";
import { drawTemplateCaptionOverlay } from "./templateCanvasRenderer";
import { AspectRatio, ExportResolution, SilenceItem, StyleConfig, WordItem } from "./types";

async function preloadTemplateFonts(style: StyleConfig): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  await hydrateCustomFonts().catch(() => {});
  const families = new Set<string>([
    "Anton",
    "Archivo Black",
    "Baloo 2",
    "Bebas Neue",
    "Caveat",
    "Fredoka",
    "Great Vibes",
    "Alex Brush",
    "Inter",
    "Kanit",
    "Lato",
    "Montserrat",
    "Oswald",
    "Pacifico",
    "Pinyon Script",
    "Playfair Display",
    "Plus Jakarta Sans",
    "Poppins",
    "Syne",
    "Urbanist",
    "Yellowtail",
    "Noto Sans Telugu",
    "Anek Telugu",
    "Ramabhadra",
    "Tiro Telugu",
  ]);
  if (style.fontFamily) families.add(style.fontFamily);
  if (style.layers?.line1?.fontFamily) families.add(style.layers.line1.fontFamily);
  if (style.layers?.line2?.fontFamily) families.add(style.layers.line2.fontFamily);
  if (style.layers?.line3?.fontFamily) families.add(style.layers.line3.fontFamily);
  await Promise.allSettled(
    Array.from(families).map((f) =>
      Promise.race([
        document.fonts.load(`900 64px "${f}"`),
        document.fonts.load(`600 64px "${f}"`),
        document.fonts.load(`italic 900 64px "${f}"`),
        document.fonts.load(`400 64px "${f}"`),
        new Promise<void>((resolve) => setTimeout(resolve, 1800)),
      ])
    )
  );
  await document.fonts.ready.catch(() => {});
}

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

function sanitizeFilename(title: string): string {
  return (
    (title || "video")
      .replace(/[^a-zA-Z0-9\-_ ]+/g, "_")
      .trim()
      .replace(/\s+/g, "-") || "video"
  );
}

function subtractProtectedSpans(
  base: [number, number],
  protectedSpans: Array<[number, number]>
): Array<[number, number]> {
  let segs: Array<[number, number]> = [base];
  for (const [ps, pe] of protectedSpans) {
    const next: Array<[number, number]> = [];
    for (const [bs, be] of segs) {
      if (pe <= bs || ps >= be) {
        next.push([bs, be]);
      } else {
        if (ps > bs) next.push([bs, ps]);
        if (pe < be) next.push([pe, be]);
      }
    }
    segs = next;
    if (!segs.length) break;
  }
  return segs.filter(([s, e]) => e - s >= 0.12);
}

function mergeKeepSegments(
  words: WordItem[],
  silences: SilenceItem[],
  duration: number,
  applyAutoTrim: boolean
): Array<[number, number]> {
  const safeDur = Math.max(0.2, duration || 0.2);
  if (!applyAutoTrim) return [[0, safeDur]];

  // Protect non-cut spoken words (with 50ms breath padding) so silence cuts never clip/drop words
  const rawProtected: Array<[number, number]> = [];
  for (const w of words) {
    if (!w.isCut && w.end > w.start) {
      rawProtected.push([Math.max(0, w.start - 0.05), Math.min(safeDur, w.end + 0.05)]);
    }
  }
  rawProtected.sort((a, b) => a[0] - b[0]);
  const protectedSpans: Array<[number, number]> = [];
  for (const [ps, pe] of rawProtected) {
    if (protectedSpans.length && ps <= protectedSpans[protectedSpans.length - 1][1] + 0.04) {
      protectedSpans[protectedSpans.length - 1][1] = Math.max(
        protectedSpans[protectedSpans.length - 1][1],
        pe
      );
    } else {
      protectedSpans.push([ps, pe]);
    }
  }

  const cuts: Array<[number, number]> = [];
  for (const w of words) {
    if (w.isCut && w.end > w.start) cuts.push([Math.max(0, w.start), Math.min(safeDur, w.end)]);
  }
  for (const s of silences) {
    if (s.isCut && s.end > s.start) {
      cuts.push(...subtractProtectedSpans([Math.max(0, s.start), Math.min(safeDur, s.end)], protectedSpans));
    }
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
  if (safeDur - cursor >= 0.05) keeps.push([cursor, safeDur]);
  return keeps.length ? keeps : [[0, safeDur]];
}

function mapSourceToTrimmed(t: number, keeps: Array<[number, number]>): number {
  let offset = 0;
  for (const [s, e] of keeps) {
    if (t < s) return offset;
    if (t >= s && t <= e) return offset + (t - s);
    offset += e - s;
  }
  return offset;
}

function mapTrimmedToSource(t: number, keeps: Array<[number, number]>): number {
  let acc = 0;
  for (const [s, e] of keeps) {
    const len = e - s;
    if (t <= acc + len) {
      return s + Math.max(0, t - acc);
    }
    acc += len;
  }
  return keeps.length ? keeps[keeps.length - 1][1] : t;
}

function getRemappedWords(
  words: WordItem[],
  silences: SilenceItem[],
  duration: number,
  applyAutoTrim: boolean
): WordItem[] {
  const keeps = mergeKeepSegments(words, silences, duration, applyAutoTrim);
  return words
    .filter((w) => !w.isCut)
    .map((w) => {
      const ns = applyAutoTrim ? mapSourceToTrimmed(w.start, keeps) : w.start;
      const ne = applyAutoTrim ? mapSourceToTrimmed(w.end, keeps) : w.end;
      const minDur = Math.max(0.09, Math.min(0.35, w.end - w.start));
      return { ...w, start: ns, end: ne > ns + 0.08 ? ne : ns + minDur };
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

export function downloadTextFile(
  content: string,
  filename: string,
  mime = "text/plain;charset=utf-8"
): void {
  if (isNativeApp()) {
    nativeSaveAndShareText(content, filename).catch((err) => {
      console.error("[downloadTextFile] native share failed:", err);
    });
    return;
  }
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

function getCanvasDims(
  ratio: AspectRatio,
  resolution: ExportResolution,
  sourceW = 1080,
  sourceH = 1920
): { width: number; height: number } {
  const mult = resolution === "4k" ? 2 : resolution === "2k" ? 4 / 3 : 1;
  const maxLong = resolution === "4k" ? 3840 : resolution === "2k" ? 2560 : 1920;
  if (ratio === "original" && sourceW > 0 && sourceH > 0) {
    // Cap long edge to the requested tier so a 4K source video NEVER doubles into 8K (7680x4320)
    const fitRatio = Math.min(mult, maxLong / Math.max(sourceW, sourceH));
    return {
      width: Math.max(2, Math.round(sourceW * fitRatio) & ~1),
      height: Math.max(2, Math.round(sourceH * fitRatio) & ~1),
    };
  }
  const base =
    ratio === "16:9"
      ? { w: 1920, h: 1080 }
      : ratio === "1:1"
        ? { w: 1080, h: 1080 }
        : ratio === "4:5"
          ? { w: 1080, h: 1350 }
          : { w: 1080, h: 1920 };
  return {
    width: Math.max(2, Math.round(base.w * mult) & ~1),
    height: Math.max(2, Math.round(base.h * mult) & ~1),
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawVideoFrameWithTransform(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mediaEl: HTMLVideoElement | ImageBitmap | null,
  canvasBg: string,
  style: StyleConfig,
  explicitSrcW?: number,
  explicitSrcH?: number,
  currentSrcTimeSec?: number
) {
  ctx.fillStyle = canvasBg || "#0b0b0d";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = width * height >= 4_000_000 ? "medium" : "high";

  if (!mediaEl) return;
  const srcWidth =
    explicitSrcW ??
    (mediaEl instanceof HTMLVideoElement ? mediaEl.videoWidth : mediaEl.width);
  const srcHeight =
    explicitSrcH ??
    (mediaEl instanceof HTMLVideoElement ? mediaEl.videoHeight : mediaEl.height);
  if (srcWidth <= 0 || srcHeight <= 0) return;

  const mt = style.mediaTransform;
  const cTop = Math.max(0, Math.min(48, mt?.cropTop ?? 0)) / 100;
  const cRight = Math.max(0, Math.min(48, mt?.cropRight ?? 0)) / 100;
  const cBottom = Math.max(0, Math.min(48, mt?.cropBottom ?? 0)) / 100;
  const cLeft = Math.max(0, Math.min(48, mt?.cropLeft ?? 0)) / 100;

  const sx = srcWidth * cLeft;
  const sy = srcHeight * cTop;
  const sw = Math.max(2, srcWidth * Math.max(0.05, 1 - cLeft - cRight));
  const sh = Math.max(2, srcHeight * Math.max(0.05, 1 - cTop - cBottom));

  const faceLockOn = Boolean(style.audioEffects?.faceLock);
  const scaleVal = ((mt?.scale ?? 100) / 100) * (faceLockOn ? 1.06 : 1);
  const wMul = (mt?.width ?? 100) / 100;
  const hMul = (mt?.height ?? 100) / 100;
  const fitCover = mt?.fitMode === "cover" || faceLockOn;
  const srcAR = sw / sh;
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
  let facePanPx = 0;
  if (faceLockOn && style.faceTrackKeyframes?.length && typeof currentSrcTimeSec === "number") {
    const xNorm = interpolateFaceXNorm(style.faceTrackKeyframes, currentSrcTimeSec);
    const maxPan = Math.max(0, (drawW - width) / 2);
    facePanPx = Math.max(-maxPan, Math.min(maxPan, (0.5 - xNorm) * drawW));
  }
  const dx = ((mt?.x ?? 0) / 1080) * width + facePanPx;
  const dy = ((mt?.y ?? 0) / 1080) * width;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, (mt?.opacity ?? 100) / 100));
  ctx.translate(width / 2 + dx, height / 2 + dy);
  ctx.rotate(((mt?.rotate ?? 0) * Math.PI) / 180);
  ctx.drawImage(mediaEl, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function findActiveWordIndexInChunk(chunk: WordItem[], currentTime: number): number {
  if (!chunk.length) return -1;
  for (let i = 0; i < chunk.length; i++) {
    const w = chunk[i];
    if (currentTime >= w.start && currentTime < w.end) return i;
    const next = chunk[i + 1];
    if (next && currentTime >= w.end && currentTime < next.start) return i;
  }
  return currentTime >= chunk[chunk.length - 1].end ? chunk.length - 1 : 0;
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  trimmedTime: number,
  words: WordItem[],
  style: StyleConfig
) {
  const perLine = Math.max(1, Math.min(5, style.wordsPerLine || 3));
  let activeLine: WordItem[] | null = null;
  let activeGroupIndex = 0;
  let activeWordIdx = -1;

  for (let i = 0, g = 0; i < words.length; i += perLine, g++) {
    const chunk = words.slice(i, i + perLine);
    if (!chunk.length) continue;
    const nextStart = i + perLine < words.length ? words[i + perLine].start : null;
    const chunkEnd = chunk[chunk.length - 1].end;
    const bridgeGap = style.closeGap !== false ? 0.6 : 0.08;
    const windowEnd = Math.max(
      chunk[0].start + 0.09,
      nextStart !== null ? Math.min(nextStart, chunkEnd + bridgeGap) : chunkEnd + 0.25
    );
    if (trimmedTime >= chunk[0].start && trimmedTime < windowEnd) {
      activeLine = chunk;
      activeGroupIndex = g;
      activeWordIdx = findActiveWordIndexInChunk(chunk, trimmedTime);
      break;
    }
  }
  if (!activeLine) return;

  const scaleFactor = width / 1080;
  const hasTelugu = activeLine.some((w) => /[\u0C00-\u0C7F]/.test(w.text));
  let fontSize = Math.round((style.fontSize || 48) * scaleFactor * 1.18);
  const maxBoxWidth = width * 0.84;

  const baseFamily = hasTelugu
    ? `"${style.fontFamily}", "Noto Sans Telugu", "Anek Telugu", "Ramabhadra", sans-serif`
    : `"${style.fontFamily}", "Poppins", "Montserrat", "Inter", sans-serif`;

  const centerX = ((50 + (style.xPosition ?? 0)) / 100) * width;
  const centerY = (style.yPosition / 100) * height;
  const isCrimsonHero = style.templateId === "crimson-hero";
  const isMotionOrbit = style.templateId === "motion-orbit";
  const isTxtfx = style.templateId.startsWith("txt") || isMotionOrbit || isCrimsonHero;
  const glowRadius = Math.max(8, (style.glowIntensity ?? 16) * scaleFactor);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  if (isCrimsonHero) {
    drawTemplateCaptionOverlay(ctx, width, height, trimmedTime, words, style);
    ctx.restore();
    return;
  }

  if (isMotionOrbit) {
    const beat = activeGroupIndex % 3;
    ctx.font = `900 ${fontSize}px ${hasTelugu ? baseFamily : `"Fredoka", "Anton", ${baseFamily}`}`;
    const lineH = fontSize * (hasTelugu ? 1.32 : 1.12);
    const startY = centerY - ((activeLine.length - 1) * lineH) / 2;

    if (beat === 0) {
      // Beat A: Yellow orbital ellipse behind Lime / White / Violet stack
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(-0.18);
      ctx.strokeStyle = "#FACC15";
      ctx.lineWidth = Math.max(3, 4 * scaleFactor);
      ctx.beginPath();
      ctx.ellipse(0, 0, maxBoxWidth * 0.48, Math.max(fontSize * 1.6, lineH * activeLine.length * 0.56), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (beat === 1) {
      // Beat B: Purple zigzag underline beneath bright yellow script line
      ctx.save();
      ctx.strokeStyle = "#9333EA";
      ctx.lineWidth = Math.max(5, 6 * scaleFactor);
      ctx.lineCap = "round";
      const zigY = centerY + (activeLine.length * lineH) * 0.42;
      const zigW = maxBoxWidth * 0.5;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const zx = centerX - zigW / 2 + (zigW / 8) * i;
        const zy = zigY + (i % 2 === 0 ? -6 : 6) * scaleFactor;
        if (i === 0) ctx.moveTo(zx, zy);
        else ctx.lineTo(zx, zy);
      }
      ctx.stroke();
      ctx.restore();
    }

    activeLine.forEach((w, idx) => {
      const txt = applyTextTransform(w.text, style.textTransform);
      const isAct = idx === activeWordIdx;
      const y = startY + idx * lineH;
      const fill =
        beat === 0
          ? idx === 0
            ? "#A3E635"
            : idx === activeLine!.length - 1
              ? "#8B5CF6"
              : "#FFFFFF"
          : beat === 1
            ? idx === 0
              ? "#A3E635"
              : "#FDE047"
            : "#FFFFFF";

      ctx.save();
      if (beat === 2 && idx === activeLine!.length - 1) {
        const mW = Math.min(maxBoxWidth, ctx.measureText(txt).width + 52 * scaleFactor);
        const mH = fontSize * 1.38;
        ctx.fillStyle = "#D946EF";
        ctx.shadowColor = "rgba(217,70,239,0.55)";
        ctx.shadowBlur = glowRadius;
        drawRoundedRect(ctx, centerX - mW / 2, y - mH / 2, mW, mH, mH / 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else if (isAct) {
        ctx.translate(centerX, y);
        ctx.scale(1.07, 1.07);
        ctx.translate(-centerX, -y);
      }
      ctx.lineWidth = Math.max(4, 6 * scaleFactor);
      ctx.strokeStyle = "#0A0A0A";
      ctx.strokeText(txt, centerX, y);
      ctx.shadowColor = isAct ? fill : "rgba(0,0,0,0.6)";
      ctx.shadowBlur = isAct ? glowRadius : 6 * scaleFactor;
      ctx.fillStyle = fill;
      ctx.fillText(txt, centerX, y);
      ctx.restore();
    });
    ctx.restore();
    return;
  }

  // Standard & TXTFX styled captions with dynamic width auto-fit & glow
  ctx.font = `800 ${fontSize}px ${baseFamily}`;
  const longest = activeLine.reduce((maxW, w) => {
    const tw = ctx.measureText(applyTextTransform(w.text, style.textTransform)).width;
    return Math.max(maxW, tw);
  }, 0);
  if (isTxtfx && longest > maxBoxWidth) {
    fontSize = Math.max(Math.round(24 * scaleFactor), Math.floor(fontSize * (maxBoxWidth / longest)));
    ctx.font = `800 ${fontSize}px ${baseFamily}`;
  }

  const lineHeight = fontSize * (hasTelugu ? 1.34 : 1.18);

  if (isTxtfx && activeLine.length > 1) {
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
      if (style.bgColor && style.bgColor !== "transparent" && style.bgOpacity > 0.05) {
        const bw = ctx.measureText(txt).width + 32 * scaleFactor;
        const bh = fontSize * 1.28;
        ctx.globalAlpha = style.bgOpacity;
        ctx.fillStyle = style.bgColor;
        drawRoundedRect(ctx, centerX - bw / 2, y - bh / 2, bw, bh, 12 * scaleFactor);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.lineWidth = Math.max(3, (style.strokeWidth || 2) * 2.4 * scaleFactor);
      ctx.strokeStyle = style.strokeColor || "#000000";
      ctx.strokeText(txt, centerX, y);
      // Outer bloom glow + crisp core
      ctx.shadowColor = isAct ? style.highlightColor : "rgba(0,0,0,0.85)";
      ctx.shadowBlur = isAct ? glowRadius * 1.1 : 8 * scaleFactor;
      ctx.fillStyle = isAct ? style.highlightColor : style.textColor;
      ctx.fillText(txt, centerX, y);
      if (isAct) {
        ctx.shadowBlur = 0;
        ctx.fillText(txt, centerX, y);
      }
      ctx.restore();
    });
  } else {
    const rendered = activeLine.map((w) => applyTextTransform(w.text, style.textTransform));
    const spaceW = ctx.measureText(" ").width * 1.15;
    let totalW = rendered.reduce((sum, t) => sum + ctx.measureText(t).width, 0) + spaceW * (rendered.length - 1);
    if (totalW > maxBoxWidth) {
      fontSize = Math.max(Math.round(22 * scaleFactor), Math.floor(fontSize * (maxBoxWidth / totalW)));
      ctx.font = `800 ${fontSize}px ${baseFamily}`;
      totalW = rendered.reduce((sum, t) => sum + ctx.measureText(t).width, 0) + spaceW * (rendered.length - 1);
    }
    const widths = rendered.map((t) => ctx.measureText(t).width);
    const spW = ctx.measureText(" ").width * 1.15;
    const sumW = widths.reduce((a, b) => a + b, 0) + spW * Math.max(0, rendered.length - 1);
    if (style.bgColor && style.bgColor !== "transparent" && style.bgOpacity > 0.05) {
      const bw = sumW + 38 * scaleFactor;
      const bh = fontSize * 1.38;
      ctx.save();
      ctx.globalAlpha = style.bgOpacity;
      ctx.fillStyle = style.bgColor;
      drawRoundedRect(ctx, centerX - bw / 2, centerY - bh / 2, bw, bh, 14 * scaleFactor);
      ctx.fill();
      ctx.restore();
    }
    let x = centerX - sumW / 2;
    rendered.forEach((txt, idx) => {
      const isAct = idx === activeWordIdx;
      const midX = x + widths[idx] / 2;
      ctx.save();
      if (isAct) {
        ctx.translate(midX, centerY);
        ctx.scale(1.07, 1.07);
        ctx.translate(-midX, -centerY);
      }
      ctx.lineWidth = Math.max(3, (style.strokeWidth || 2) * 2.2 * scaleFactor);
      ctx.strokeStyle = style.strokeColor || "#000000";
      ctx.strokeText(txt, midX, centerY);
      ctx.shadowColor = isAct ? style.highlightColor : "rgba(0,0,0,0.85)";
      ctx.shadowBlur = isAct ? glowRadius : 8 * scaleFactor;
      ctx.fillStyle = isAct ? style.highlightColor : style.textColor;
      ctx.fillText(txt, midX, centerY);
      ctx.restore();
      x += widths[idx] + spW;
    });
  }
  ctx.restore();
}

export interface BrowserExportOptions {
  mediaSource: File | Blob | string;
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
  sfxMutedTracks?: { track1?: boolean; track2?: boolean };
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
  engine: "webcodecs" | "mediarecorder";
}

async function selectVideoEncoderConfig(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined") return null;
  // Match H.264 level to pixel count: Level 4.0/4.2 first for 1080p, Level 5.1 first for 2K/4K.
  // Use latencyMode: "realtime" to forbid B-frames — mp4-muxer does NOT receive compositionTimeOffset
  // from WebCodecs EncodedVideoChunk, so B-frames cause frozen/out-of-order video playback!
  const isHighRes = width * height >= 2_500_000;
  const codecs = isHighRes
    ? ["avc1.640033", "avc1.640034", "avc1.64002a", "avc1.4d0033", "avc1.42001f"]
    : ["avc1.640028", "avc1.64002a", "avc1.4d002a", "avc1.640033", "avc1.42001f"];
  const hwModes: HardwareAcceleration[] = ["prefer-hardware", "no-preference"];
  const bitrateModes: Array<BitrateMode | undefined> = ["variable", undefined];
  for (const codec of codecs) {
    for (const hardwareAcceleration of hwModes) {
      for (const bitrateMode of bitrateModes) {
        const cfg: VideoEncoderConfig = {
          codec,
          width,
          height,
          bitrate,
          ...(bitrateMode ? { bitrateMode } : {}),
          framerate: fps,
          latencyMode: "realtime",
          hardwareAcceleration,
          avc: { format: "avc" },
        };
        try {
          const res = await VideoEncoder.isConfigSupported(cfg);
          if (res.supported) return res.config || cfg;
        } catch {
          // Try next codec candidate
        }
      }
    }
  }
  return null;
}

async function selectAudioEncoderConfig(
  sampleRate: number,
  numberOfChannels: number
): Promise<{ codec: "aac" | "opus"; config: AudioEncoderConfig } | null> {
  if (typeof AudioEncoder === "undefined") return null;
  const candidates: Array<{ codec: "aac" | "opus"; mime: string }> = [
    { codec: "aac", mime: "mp4a.40.2" },
    { codec: "opus", mime: "opus" },
  ];
  for (const c of candidates) {
    const config: AudioEncoderConfig = {
      codec: c.mime,
      sampleRate,
      numberOfChannels,
      bitrate: 192_000,
    };
    try {
      const res = await AudioEncoder.isConfigSupported(config);
      if (res.supported) return { codec: c.codec, config: res.config || config };
    } catch {
      // Try next codec candidate
    }
  }
  return null;
}

async function decodeAudioForWebCodecs(
  blob: Blob
): Promise<AudioBuffer | null> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const arr = await blob.arrayBuffer();
    const ctx = new AudioCtx();
    try {
      const buf = await ctx.decodeAudioData(arr);
      return buf;
    } finally {
      ctx.close().catch(() => {});
    }
  } catch {
    return null;
  }
}

/**
 * Render the master stereo audio track with:
 * - Auto-Trim keep-segment splicing
 * - All 7 toggleable WebAudio DSP stages (Audio Clean, Denoise, De-reverb, Enhance Speech, De-esser, De-hum, Loudness)
 * - Unmuted SFX 1 & SFX 2 clips mixed at exact trimmed timeline offsets!
 */
async function renderProcessedMasterAudio(
  sourceBuffer: AudioBuffer | null,
  keeps: Array<[number, number]>,
  trimmedDuration: number,
  opts: BrowserExportOptions
): Promise<AudioBuffer | null> {
  const fx = opts.style.audioEffects ?? {};
  const hasDsp = Boolean(
    fx.audioClean || fx.denoise || fx.dereverb || fx.enhanceSpeech || fx.deesser || fx.dehum || fx.loudness
  );
  const sfxClips = (opts.style.sfxClips ?? []).filter((c) =>
    c.track === 1 ? !opts.sfxMutedTracks?.track1 : !opts.sfxMutedTracks?.track2
  );
  if (!hasDsp && sfxClips.length === 0) {
    return sourceBuffer;
  }
  const sampleRate = sourceBuffer?.sampleRate || 48000;
  const totalSamples = Math.max(1, Math.ceil(trimmedDuration * sampleRate));
  const channels = sourceBuffer ? Math.min(2, sourceBuffer.numberOfChannels) : 2;
  try {
    const offline = new OfflineAudioContext(channels, totalSamples, sampleRate);

    // 1. Source audio routed through 7-stage DSP chain
    if (sourceBuffer) {
      let cursorOut = 0;
      const dspBus = offline.createGain();
      dspBus.gain.value = 1;
      attachAudioDspChain(offline, dspBus, offline.destination, fx);
      for (const [ks, ke] of keeps) {
        const dur = Math.max(0, ke - ks);
        if (dur < 0.02) continue;
        const src = offline.createBufferSource();
        src.buffer = sourceBuffer;
        src.connect(dspBus);
        src.start(cursorOut, ks, dur);
        cursorOut += dur;
      }
    }

    // 2. Mix all unmuted SFX 1 & SFX 2 clips cleanly at trimmed offsets
    if (sfxClips.length > 0) {
      await hydrateCustomSfx().catch(() => {});
      for (const clip of sfxClips) {
        const meta = findSfxById(clip.soundId);
        if (!meta) continue;
        const sfxBuf = await renderSfxAudioBuffer(meta, sampleRate);
        if (!sfxBuf) continue;
        const trimmedStart = opts.applyAutoTrim
          ? mapSourceToTrimmed(clip.start, keeps)
          : clip.start;
        if (trimmedStart >= trimmedDuration) continue;
        const sfxSrc = offline.createBufferSource();
        sfxSrc.buffer = sfxBuf;
        const g = offline.createGain();
        g.gain.value = Math.max(0, Math.min(1.5, clip.volume ?? 0.85));
        sfxSrc.connect(g);
        g.connect(offline.destination);
        sfxSrc.start(Math.max(0, trimmedStart), 0, Math.min(sfxBuf.duration, clip.duration || sfxBuf.duration));
      }
    }

    return await offline.startRendering();
  } catch {
    return sourceBuffer;
  }
}

async function waitForSeek(video: HTMLVideoElement, targetSec: number): Promise<void> {
  const clamped = Math.max(0, Math.min(Math.max(0, (video.duration || targetSec) - 0.01), targetSec));
  if (Math.abs(video.currentTime - clamped) < 0.008 && video.readyState >= 2) {
    return;
  }
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 4000);
    video.addEventListener("seeked", () => {
      window.clearTimeout(timer);
      const waitFrame = () => {
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => resolve());
        } else {
          resolve();
        }
      };
      if (video.readyState >= 2) {
        waitFrame();
      } else {
        video.addEventListener("loadeddata", waitFrame, { once: true });
      }
    }, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      window.clearTimeout(timer);
      resolve();
    }
  });
}

/**
 * TIER 1: Hardware-accelerated WebCodecs + mp4-muxer -> real H.264 .mp4 faster than real time.
 */
async function exportWithWebCodecs(
  opts: BrowserExportOptions,
  sourceBlob: Blob
): Promise<BrowserExportResult> {
  const t0 = performance.now();
  const fps = 30;
  const srcUrl = URL.createObjectURL(sourceBlob);
  let videoEl: HTMLVideoElement | null = null;

  try {
    await preloadTemplateFonts(opts.style);

    let sourceW = 1080;
    let sourceH = 1920;
    let sourceDur = Math.max(0.5, opts.duration || 0.5);

    if (opts.mediaType === "video") {
      videoEl = document.createElement("video");
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.preload = "auto";
      videoEl.src = srcUrl;
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("Video metadata timeout")), 8000);
        videoEl!.addEventListener(
          "loadedmetadata",
          () => {
            window.clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
        videoEl!.addEventListener(
          "error",
          () => {
            window.clearTimeout(timer);
            reject(new Error("Failed to decode video metadata"));
          },
          { once: true }
        );
        videoEl!.load();
      });
      sourceW = videoEl.videoWidth || 1080;
      sourceH = videoEl.videoHeight || 1920;
      if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
        sourceDur = videoEl.duration;
      }
    }

    // Try requested resolution first with crisp, universally decodable bitrates
    // (4K @ 24 Mbps Level 5.1 -> 2K @ 16 Mbps -> 1080p @ 10 Mbps).
    const targetBitrateForRes = (res: ExportResolution): number =>
      res === "4k" ? 24_000_000 : res === "2k" ? 16_000_000 : 10_000_000;
    const resLadder: ExportResolution[] =
      opts.resolution === "4k"
        ? ["4k", "2k", "1080p"]
        : opts.resolution === "2k"
          ? ["2k", "1080p"]
          : ["1080p"];
    let dims = getCanvasDims(opts.aspectRatio, resLadder[0], sourceW, sourceH);
    let videoConfig: VideoEncoderConfig | null = null;
    for (const candidateRes of resLadder) {
      const candidateDims = getCanvasDims(opts.aspectRatio, candidateRes, sourceW, sourceH);
      const cfg = await selectVideoEncoderConfig(
        candidateDims.width,
        candidateDims.height,
        fps,
        targetBitrateForRes(candidateRes)
      );
      if (cfg) {
        dims = candidateDims;
        videoConfig = cfg;
        break;
      }
    }
    if (!videoConfig) {
      throw new Error("WebCodecs H.264 encoder unavailable");
    }

    const { width, height } = dims;
    const keeps = mergeKeepSegments(opts.words, opts.silences, sourceDur, opts.applyAutoTrim);
    const trimmedDuration = Math.max(0.2, keeps.reduce((sum, [s, e]) => sum + (e - s), 0));
    const remappedWords = getRemappedWords(opts.words, opts.silences, sourceDur, opts.applyAutoTrim);
    const totalFrames = Math.max(1, Math.round(trimmedDuration * fps));
    const frameDurUs = Math.round(1_000_000 / fps);

    // Decode source audio, apply 7-stage WebAudio DSP chain, and mix unmuted SFX 1 / SFX 2 clips
    const rawAudioBuffer = await decodeAudioForWebCodecs(sourceBlob);
    const fx = opts.style.audioEffects ?? {};
    const hasDsp = Boolean(
      fx.audioClean || fx.denoise || fx.dereverb || fx.enhanceSpeech || fx.deesser || fx.dehum || fx.loudness
    );
    const hasActiveSfx = (opts.style.sfxClips ?? []).some((c) =>
      c.track === 1 ? !opts.sfxMutedTracks?.track1 : !opts.sfxMutedTracks?.track2
    );
    const processedFullAudio = hasDsp || hasActiveSfx;
    const audioBuffer = await renderProcessedMasterAudio(rawAudioBuffer, keeps, trimmedDuration, opts);
    const audioKeeps: Array<[number, number]> = processedFullAudio ? [[0, trimmedDuration]] : keeps;
    const audioSel =
      audioBuffer && audioBuffer.length > 0
        ? await selectAudioEncoderConfig(audioBuffer.sampleRate, Math.min(2, audioBuffer.numberOfChannels))
        : null;

    const target = new ArrayBufferTarget();
    const canUseRVFC =
      Boolean(videoEl) &&
      typeof (videoEl as HTMLVideoElement & { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback === "function";

    const muxer = new Muxer({
      target,
      video: {
        codec: "avc",
        width,
        height,
        // On rVFC keep mp4-muxer's default 57600 timescale so 24/25/29.97/30/50/60fps
        // timestamps never quantize to 30Hz ticks (eliminates uneven frame judder).
        ...(canUseRVFC ? {} : { frameRate: fps }),
      },
      ...(audioSel && audioBuffer
        ? {
            audio: {
              codec: audioSel.codec,
              numberOfChannels: Math.min(2, audioBuffer.numberOfChannels),
              sampleRate: audioBuffer.sampleRate,
            },
          }
        : {}),
      fastStart: "in-memory",
    });

    let videoEncodeError: Error | null = null;
    let lastMuxedVideoTs = -1;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          // Enforce strictly monotonic chunk timestamps matching frame 0 = 0 so mp4-muxer
          // never rejects or stalls on encoder timestamp jitter.
          const rawTs = Math.max(0, Math.round(chunk.timestamp));
          const safeTs =
            lastMuxedVideoTs < 0 ? 0 : rawTs <= lastMuxedVideoTs ? lastMuxedVideoTs + 1000 : rawTs;
          lastMuxedVideoTs = safeTs;
          muxer.addVideoChunk(chunk, meta, safeTs);
        } catch (err) {
          videoEncodeError = err instanceof Error ? err : new Error(String(err));
        }
      },
      error: (err) => {
        videoEncodeError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure(videoConfig);

    let audioEncoder: AudioEncoder | null = null;
    let pumpAudioUpTo = (_sec: number) => {};
    if (audioSel && audioBuffer) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          try {
            muxer.addAudioChunk(chunk, meta);
          } catch {
            // Keep exporting crisp video even if an audio chunk errors
          }
        },
        error: () => {
          // Keep exporting crisp video even if an audio chunk errors
        },
      });
      audioEncoder.configure(audioSel.config);

      // Interleave AAC audio chunks concurrently with video chunks so Windows/Chrome/Android
      // players never stall seeking across a massive non-interleaved trailing audio block.
      const channels = Math.min(2, audioBuffer.numberOfChannels);
      const sr = audioBuffer.sampleRate;
      const chunkFrames = 1024;
      let aSegIdx = 0;
      let aSegPos = audioKeeps.length ? Math.max(0, Math.floor(audioKeeps[0][0] * sr)) : 0;
      let aOutSamples = 0;
      pumpAudioUpTo = (targetSec: number) => {
        if (!audioEncoder) return;
        try {
          while (aSegIdx < audioKeeps.length && aOutSamples / sr < targetSec) {
            if (opts.signal?.aborted) break;
            const s1 = Math.min(audioBuffer.length, Math.floor(audioKeeps[aSegIdx][1] * sr));
            if (aSegPos >= s1) {
              aSegIdx++;
              if (aSegIdx < audioKeeps.length) {
                aSegPos = Math.max(0, Math.floor(audioKeeps[aSegIdx][0] * sr));
              }
              continue;
            }
            const len = Math.min(chunkFrames, s1 - aSegPos);
            const planar = new Float32Array(len * channels);
            for (let ch = 0; ch < channels; ch++) {
              const chData = audioBuffer.getChannelData(ch);
              planar.set(chData.subarray(aSegPos, aSegPos + len), ch * len);
            }
            const audioData = new AudioData({
              format: "f32-planar",
              sampleRate: sr,
              numberOfFrames: len,
              numberOfChannels: channels,
              timestamp: Math.round((aOutSamples / sr) * 1_000_000),
              data: planar,
            });
            audioEncoder.encode(audioData);
            audioData.close();
            aSegPos += len;
            aOutSamples += len;
          }
        } catch {
          // Keep exporting video even if an audio chunk fails
        }
      };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false, colorSpace: "srgb" });
    if (!ctx) throw new Error("2D canvas context unavailable");
    const pixelCount = width * height;
    const isHighRes = pixelCount >= 2_500_000;
    const is4k = pixelCount >= 4_000_000;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = is4k ? "medium" : "high";
    // Tight VRAM-safe encoder backpressure across ALL resolutions so decoded video frames never freeze
    const maxQueueSize = is4k ? 3 : isHighRes ? 5 : 6;
    const resumeQueueSize = is4k ? 1 : 2;
    const watchdogMs = is4k ? 25_000 : 15_000;

    let encodedFrames = 0;

    if (canUseRVFC && videoEl) {
      // Native frame-exact capture: requestVideoFrameCallback fires once per freshly decoded
      // source video frame at exact source cadence (24/25/30/60fps) -> ZERO duplicates, ZERO seek stalls!
      type RVFCMeta = { mediaTime: number };
      type RVFCVideo = HTMLVideoElement & {
        requestVideoFrameCallback: (cb: (now: number, meta: RVFCMeta) => void) => number;
        cancelVideoFrameCallback?: (id: number) => void;
      };
      const rvfcVideo = videoEl as RVFCVideo;
      // Scale playback speed down by pixel count so decoders & canvas never drop or stall frames
      // (timestamps come from metadata.mediaTime, so output speed stays exactly 1.0x!).
      rvfcVideo.playbackRate = is4k ? 0.25 : isHighRes ? 0.4 : 0.5;
      // Keep the hidden decoder UN-OCCLUDED above the opaque page background so Desktop Chrome/Edge
      // (D3D11/DirectComposition) never triggers occluded-video frame throttling while rVFC advances!
      rvfcVideo.style.cssText =
        "position:fixed;right:0;bottom:0;width:64px;height:36px;opacity:0.01;pointer-events:none;z-index:2147483647;";
      document.body.appendChild(rvfcVideo);

      if (keeps.length > 0 && keeps[0][0] > 0.04) {
        await waitForSeek(rvfcVideo, keeps[0][0]);
      } else {
        await waitForSeek(rvfcVideo, 0);
      }

      // Warm up font rasterizer + GPU canvas pipeline BEFORE starting playback so frame 0..5 never skip
      drawVideoFrameWithTransform(ctx, width, height, rvfcVideo, opts.canvasBg, opts.style);
      drawTemplateCaptionOverlay(ctx, width, height, 0, remappedWords, opts.style);
      ctx.clearRect(0, 0, width, height);

      let finished = false;
      let keepIdx = 0;
      let lastOutTime = -1;
      let lastKeyframeOutTime = -10;
      let lastSeekTarget = -1;
      let rvfcHandle = 0;
      let backpressurePaused = false;
      let lastProgressAt = 0;
      const estimatedTotalFrames = Math.max(1, Math.round(trimmedDuration * fps));

      await new Promise<void>((resolve, reject) => {
        const stopAll = (err?: unknown) => {
          if (finished) return;
          finished = true;
          rvfcVideo.pause();
          if (rvfcHandle && typeof rvfcVideo.cancelVideoFrameCallback === "function") {
            try {
              rvfcVideo.cancelVideoFrameCallback(rvfcHandle);
            } catch {
              // ignore
            }
          }
          opts.signal?.removeEventListener("abort", onAbort);
          rvfcVideo.removeEventListener("ended", onEnded);
          rvfcVideo.removeEventListener("error", onErr);
          window.clearInterval(watchdog);
          if (err) reject(err);
          else resolve();
        };

        const onAbort = () => stopAll(new DOMException("Export cancelled", "AbortError"));
        const onEnded = () => stopAll();
        const onErr = () => stopAll(new Error("Video decoding error during export"));

        let lastCallbackWall = performance.now();
        const watchdog = window.setInterval(() => {
          if (finished || backpressurePaused) return;
          // If playback reached the tail of the video without firing ended, finalize cleanly
          if (rvfcVideo.ended || rvfcVideo.currentTime >= sourceDur - 0.05) {
            stopAll();
            return;
          }
          if (performance.now() - lastCallbackWall > watchdogMs) {
            stopAll(new Error("Timed out waiting for decoded video frame"));
          }
        }, 1000);

        opts.signal?.addEventListener("abort", onAbort, { once: true });
        rvfcVideo.addEventListener("ended", onEnded, { once: true });
        rvfcVideo.addEventListener("error", onErr, { once: true });

        const onFrame = (_now: number, metadata: RVFCMeta) => {
          if (finished) return;
          lastCallbackWall = performance.now();

          if (opts.signal?.aborted) {
            stopAll(new DOMException("Export cancelled", "AbortError"));
            return;
          }
          if (videoEncodeError) {
            stopAll(videoEncodeError);
            return;
          }

          const srcTime = metadata.mediaTime;
          while (keepIdx < keeps.length && srcTime > keeps[keepIdx][1] + 0.01) {
            keepIdx++;
          }
          if (keepIdx >= keeps.length) {
            stopAll();
            return;
          }
          if (srcTime < keeps[keepIdx][0] - 0.02) {
            if (Math.abs(lastSeekTarget - keeps[keepIdx][0]) > 0.02) {
              lastSeekTarget = keeps[keepIdx][0];
              rvfcVideo.currentTime = keeps[keepIdx][0];
            }
            rvfcHandle = rvfcVideo.requestVideoFrameCallback(onFrame);
            return;
          }
          lastSeekTarget = -1;

          const outTime = mapSourceToTrimmed(srcTime, keeps);
          // Reject any non-monotonic / duplicate frame timestamp mathematically
          if (lastOutTime >= 0 && outTime <= lastOutTime + 0.008) {
            rvfcHandle = rvfcVideo.requestVideoFrameCallback(onFrame);
            return;
          }

          // Preserve exact source->trimmed timestamp alignment with the PCM audio track (no artificial 100ms clamp!).
          // First chunk must be 0 under mp4-muxer's default strict firstTimestampBehavior.
          const timestampUs = lastOutTime < 0 ? 0 : Math.round(Math.max(0, outTime) * 1_000_000);
          const durationUs =
            lastOutTime < 0
              ? Math.max(16_000, Math.round(1_000_000 / fps))
              : Math.max(16_000, Math.round((outTime - lastOutTime) * 1_000_000));

          const encodeFromSource = (imgSrc: HTMLVideoElement | ImageBitmap, bmpToClose?: ImageBitmap) => {
            if (finished) {
              bmpToClose?.close();
              return;
            }
            try {
              drawVideoFrameWithTransform(ctx, width, height, imgSrc, opts.canvasBg, opts.style, undefined, undefined, srcTime);
              bmpToClose?.close();
              bmpToClose = undefined;
              drawTemplateCaptionOverlay(ctx, width, height, outTime, remappedWords, opts.style);

              const isKeyFrame = encodedFrames === 0 || outTime - lastKeyframeOutTime >= 1.0;
              const frame = new VideoFrame(canvas, { timestamp: timestampUs, duration: durationUs });
              videoEncoder.encode(frame, { keyFrame: isKeyFrame });
              frame.close();
              pumpAudioUpTo(outTime + 0.35);

              if (isKeyFrame) lastKeyframeOutTime = outTime;
              lastOutTime = outTime;
              encodedFrames++;

              const nowMs = performance.now();
              if (nowMs - lastProgressAt >= 180 || outTime >= trimmedDuration - 0.08) {
                lastProgressAt = nowMs;
                const prog = Math.max(0, Math.min(0.98, outTime / trimmedDuration));
                const elapsedSec = Math.max(0.1, (nowMs - t0) / 1000);
                opts.onProgress({
                  currentFrame: encodedFrames,
                  totalFrames: Math.max(encodedFrames, estimatedTotalFrames),
                  percent: Math.min(97, Math.round(prog * 96)),
                  renderFps: Math.round(encodedFrames / elapsedSec),
                  etaSeconds: prog > 0.03 ? Math.max(0, Math.round(((1 - prog) * elapsedSec) / prog)) : 0,
                });
              }

              if (srcTime >= sourceDur - 0.03) {
                stopAll();
                return;
              }

              // Backpressure guard: keep 4K/2K VRAM queue tight so decoded video frames never freeze
              if (videoEncoder.encodeQueueSize > maxQueueSize || backpressurePaused) {
                backpressurePaused = true;
                rvfcVideo.pause();
                const drain = () => {
                  if (finished) return;
                  if (videoEncodeError) {
                    stopAll(videoEncodeError);
                    return;
                  }
                  if (videoEncoder.encodeQueueSize <= resumeQueueSize) {
                    backpressurePaused = false;
                    lastCallbackWall = performance.now();
                    rvfcHandle = rvfcVideo.requestVideoFrameCallback(onFrame);
                    rvfcVideo.play().catch((e) => stopAll(e));
                  } else {
                    window.setTimeout(drain, 15);
                  }
                };
                window.setTimeout(drain, 15);
                return;
              }

              rvfcHandle = rvfcVideo.requestVideoFrameCallback(onFrame);
            } catch (err) {
              bmpToClose?.close();
              stopAll(err);
            }
          };

          // Always materialize the exact decoded frame via createImageBitmap while pausing playback
          // briefly so Chromium NEVER draws a stale/uncommitted GPU texture beneath moving captions
          // at 1080p, 2K, OR 4K.
          if (typeof createImageBitmap === "function") {
            backpressurePaused = true;
            rvfcVideo.pause();
            createImageBitmap(rvfcVideo)
              .then((bmp) => {
                if (finished) {
                  bmp.close();
                  return;
                }
                encodeFromSource(bmp, bmp);
              })
              .catch(() => {
                encodeFromSource(rvfcVideo);
              });
            return;
          }

          encodeFromSource(rvfcVideo);
        };

        rvfcHandle = rvfcVideo.requestVideoFrameCallback(onFrame);
        rvfcVideo.play().catch((err) => stopAll(err));
      });
    } else {
      // Fallback for audio-only exports or legacy browsers without requestVideoFrameCallback
      for (let i = 0; i < totalFrames; i++) {
        if (opts.signal?.aborted) {
          videoEncoder.close();
          audioEncoder?.close();
          throw new DOMException("Export cancelled", "AbortError");
        }
        if (videoEncodeError) throw videoEncodeError;

        const outTime = i / fps;
        if (videoEl) {
          const srcTime = mapTrimmedToSource(outTime, keeps);
          await waitForSeek(videoEl, srcTime);
        }

        drawVideoFrameWithTransform(ctx, width, height, videoEl, opts.canvasBg, opts.style);
        drawTemplateCaptionOverlay(ctx, width, height, outTime, remappedWords, opts.style);

        const frame = new VideoFrame(canvas, {
          timestamp: i * frameDurUs,
          duration: frameDurUs,
        });
        videoEncoder.encode(frame, { keyFrame: i % 30 === 0 });
        frame.close();
        pumpAudioUpTo(outTime + 0.35);
        encodedFrames++;

        while (videoEncoder.encodeQueueSize > 8) {
          await new Promise((r) => setTimeout(r, 8));
        }

        if (i % 2 === 0 || i === totalFrames - 1) {
          const prog = (i + 1) / totalFrames;
          const elapsedSec = Math.max(0.1, (performance.now() - t0) / 1000);
          opts.onProgress({
            currentFrame: i + 1,
            totalFrames,
            percent: Math.min(97, Math.round(prog * 96)),
            renderFps: Math.round((i + 1) / elapsedSec),
            etaSeconds: prog > 0.03 ? Math.max(0, Math.round(((1 - prog) * elapsedSec) / prog)) : 0,
          });
        }
      }
    }

    if (opts.signal?.aborted) {
      videoEncoder.close();
      audioEncoder?.close();
      throw new DOMException("Export cancelled", "AbortError");
    }

    // Flush any remaining tail audio chunks so audio duration matches trimmed video
    if (audioEncoder && audioBuffer) {
      try {
        pumpAudioUpTo(Number.POSITIVE_INFINITY);
        await audioEncoder.flush();
      } catch {
        // Video-only still succeeds cleanly if audio flush fails
      } finally {
        audioEncoder.close();
      }
    }

    await videoEncoder.flush();
    videoEncoder.close();
    muxer.finalize();

    const mp4Blob = new Blob([target.buffer], { type: "video/mp4" });
    const filename = `${sanitizeFilename(opts.title)}-eternalDraft.mp4`;
    const downloadUrl = URL.createObjectURL(mp4Blob);

    opts.onProgress({
      currentFrame: encodedFrames || totalFrames,
      totalFrames: encodedFrames || totalFrames,
      percent: 100,
      renderFps: Math.round((encodedFrames || totalFrames) / Math.max(0.1, (performance.now() - t0) / 1000)),
      etaSeconds: 0,
    });

    return {
      downloadUrl,
      filename,
      width,
      height,
      durationSeconds: trimmedDuration,
      fileSizeBytes: mp4Blob.size,
      elapsedSeconds: (performance.now() - t0) / 1000,
      engine: "webcodecs",
    };
  } finally {
    if (videoEl) {
      videoEl.pause();
      videoEl.remove();
      videoEl.src = "";
      videoEl.load();
    }
    URL.revokeObjectURL(srcUrl);
  }
}

function pickRecorderMime(): { mimeType: string; ext: "mp4" | "webm" } {
  const candidates: Array<{ mimeType: string; ext: "mp4" | "webm" }> = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4;codecs=avc1", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    try {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    } catch {
      // Continue checking
    }
  }
  return { mimeType: "video/webm", ext: "webm" };
}

/**
 * TIER 2: Universal safe MediaRecorder fallback (fresh offscreen video/audio stream).
 */
async function exportWithMediaRecorder(
  opts: BrowserExportOptions,
  sourceBlob: Blob
): Promise<BrowserExportResult> {
  const t0 = performance.now();
  const fps = 30;
  const safeRes: ExportResolution = opts.resolution === "4k" ? "1080p" : opts.resolution;
  const srcUrl = URL.createObjectURL(sourceBlob);

  const mediaEl = document.createElement(opts.mediaType === "audio" ? "audio" : "video");
  if (mediaEl instanceof HTMLVideoElement) {
    mediaEl.playsInline = true;
  }
  mediaEl.preload = "auto";
  mediaEl.src = srcUrl;
  mediaEl.muted = false;

  let audioCtx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let rafId = 0;

  try {
    await preloadTemplateFonts(opts.style);

    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("Could not load media metadata")), 8000);
      mediaEl.addEventListener(
        "loadedmetadata",
        () => {
          window.clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
      mediaEl.addEventListener(
        "error",
        () => {
          window.clearTimeout(timer);
          reject(new Error("Could not decode media in browser"));
        },
        { once: true }
      );
      mediaEl.load();
    });

    const sourceW = mediaEl instanceof HTMLVideoElement ? mediaEl.videoWidth || 1080 : 1080;
    const sourceH = mediaEl instanceof HTMLVideoElement ? mediaEl.videoHeight || 1920 : 1920;
    const { width, height } = getCanvasDims(opts.aspectRatio, safeRes, sourceW, sourceH);
    const sourceDur =
      Number.isFinite(mediaEl.duration) && mediaEl.duration > 0
        ? mediaEl.duration
        : Math.max(0.5, opts.duration || 0.5);

    const keeps = mergeKeepSegments(opts.words, opts.silences, sourceDur, opts.applyAutoTrim);
    const trimmedDuration = Math.max(0.2, keeps.reduce((sum, [s, e]) => sum + (e - s), 0));
    const remappedWords = getRemappedWords(opts.words, opts.silences, sourceDur, opts.applyAutoTrim);
    const totalFrames = Math.max(1, Math.round(trimmedDuration * fps));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Browser canvas rendering unavailable");

    stream = canvas.captureStream(fps);

    // Optional audio track (safely wrapped so silent videos or Safari limits never crash recording)
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaElementSource(mediaEl);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        dest.stream.getAudioTracks().forEach((track) => stream!.addTrack(track));
      }
    } catch {
      // Proceed silently with video track only
    }

    const { mimeType, ext } = pickRecorderMime();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 12_000_000,
        audioBitsPerSecond: 192_000,
      });
    } catch {
      recorder = new MediaRecorder(stream);
    }

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }));
      recorder.onerror = () => reject(new Error("MediaRecorder failed during recording"));
    });

    let stopped = false;
    const onAbort = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      mediaEl.pause();
      if (recorder.state !== "inactive") recorder.stop();
    };
    opts.signal?.addEventListener("abort", onAbort, { once: true });

    let segIdx = 0;
    const drawTick = () => {
      if (stopped) return;
      if (segIdx < keeps.length) {
        const [ss, se] = keeps[segIdx];
        if (mediaEl.currentTime < ss - 0.04) {
          mediaEl.currentTime = ss;
        } else if (mediaEl.currentTime >= se - 0.02) {
          segIdx++;
          if (segIdx < keeps.length) {
            mediaEl.currentTime = keeps[segIdx][0];
          } else {
            stopped = true;
            mediaEl.pause();
            if (recorder.state !== "inactive") recorder.stop();
            return;
          }
        }
      }
      if (mediaEl.ended || mediaEl.currentTime >= sourceDur - 0.04) {
        drawVideoFrameWithTransform(
          ctx,
          width,
          height,
          mediaEl instanceof HTMLVideoElement ? mediaEl : null,
          opts.canvasBg,
          opts.style
        );
        drawTemplateCaptionOverlay(
          ctx,
          width,
          height,
          mapSourceToTrimmed(mediaEl.currentTime, keeps),
          remappedWords,
          opts.style
        );
        stopped = true;
        mediaEl.pause();
        if (recorder.state !== "inactive") recorder.stop();
        return;
      }

      const trimmedT = mapSourceToTrimmed(mediaEl.currentTime, keeps);
      drawVideoFrameWithTransform(
        ctx,
        width,
        height,
        mediaEl instanceof HTMLVideoElement ? mediaEl : null,
        opts.canvasBg,
        opts.style
      );
      drawTemplateCaptionOverlay(ctx, width, height, trimmedT, remappedWords, opts.style);

      const prog = Math.max(0, Math.min(0.99, trimmedT / trimmedDuration));
      const curFrame = Math.round(prog * totalFrames);
      const elapsedSec = Math.max(0.1, (performance.now() - t0) / 1000);
      opts.onProgress({
        currentFrame: curFrame,
        totalFrames,
        percent: Math.round(prog * 99),
        renderFps: Math.round(curFrame / elapsedSec),
        etaSeconds: prog > 0.02 ? Math.max(0, Math.round(((1 - prog) * elapsedSec) / prog)) : 0,
      });

      rafId = requestAnimationFrame(drawTick);
    };

    if (keeps.length > 0 && keeps[0][0] > 0.05) {
      mediaEl.currentTime = keeps[0][0];
    }
    recorder.start(250);
    await mediaEl.play().catch(() => {});
    rafId = requestAnimationFrame(drawTick);

    try {
      const outBlob = await donePromise;
      if (opts.signal?.aborted) {
        throw new DOMException("Export cancelled", "AbortError");
      }
      const finalExt = outBlob.type.includes("mp4") ? "mp4" : ext;
      const filename = `${sanitizeFilename(opts.title)}-eternalDraft.${finalExt}`;
      const downloadUrl = URL.createObjectURL(outBlob);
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
        durationSeconds: trimmedDuration,
        fileSizeBytes: outBlob.size,
        elapsedSeconds: (performance.now() - t0) / 1000,
        engine: "mediarecorder",
      };
    } finally {
      opts.signal?.removeEventListener("abort", onAbort);
    }
  } finally {
    cancelAnimationFrame(rafId);
    mediaEl.pause();
    mediaEl.src = "";
    mediaEl.load();
    stream?.getTracks().forEach((t) => t.stop());
    if (audioCtx) audioCtx.close().catch(() => {});
    URL.revokeObjectURL(srcUrl);
  }
}

/**
 * Standalone two-tier in-browser MP4 exporter:
 * - Tier 1: Hardware-accelerated WebCodecs + mp4-muxer (produces real H.264 .mp4 faster than real time)
 * - Tier 2: Universal MediaRecorder fallback when WebCodecs is unavailable or rejects codec config
 */
export async function exportVideoInBrowser(
  opts: BrowserExportOptions
): Promise<BrowserExportResult> {
  // Always normalize to a local Blob so the canvas is never tainted across origins
  let sourceBlob: Blob;
  if (opts.mediaSource instanceof Blob) {
    sourceBlob = opts.mediaSource;
  } else {
    const res = await fetch(opts.mediaSource, { mode: "cors" });
    if (!res.ok) {
      throw new Error(`Could not load media for browser export (HTTP ${res.status})`);
    }
    sourceBlob = await res.blob();
  }

  // Try WebCodecs cleanly down the resolution ladder (e.g. 4K -> 2K -> 1080p) before
  // ever falling back to MediaRecorder, so a flaky hardware 4K encoder never causes frozen frames.
  const attemptOrder: ExportResolution[] =
    opts.resolution === "4k"
      ? ["4k", "2k", "1080p"]
      : opts.resolution === "2k"
        ? ["2k", "1080p"]
        : ["1080p"];
  for (const res of attemptOrder) {
    try {
      return await exportWithWebCodecs({ ...opts, resolution: res }, sourceBlob);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
      console.warn(`[clientExporter] WebCodecs failed at ${res}, trying next fallback:`, err);
    }
  }
  return await exportWithMediaRecorder(opts, sourceBlob);
}
