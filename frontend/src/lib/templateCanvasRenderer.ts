import {
  computeCaptionMotion,
  isPerLetterAnimation,
} from "./captionAnimationMath";
import {
  buildCaptionSegments,
  resolveTemplateForTime,
  splitSegmentIntoLines,
} from "./captionUtils";
import { isRegisteredCustomFont } from "./customFonts";
import {
  CRIMSON_HERO_META,
  deriveCrimsonHeroGradient,
  splitCrimsonHeroSlots,
} from "@/templates/CrimsonHeroTemplate";
import { renderSamsaamTemplateOnCanvas } from "./samsaamCanvasRenderer";
import { getSamsaamTemplate } from "./samsaamTemplates";
import {
  getStudioTemplate,
  isStudioTemplate,
  mergeLayerStyle,
} from "@/templates/studio/types";
import { hasTeluguScript, isTeluguFont } from "./fonts";
import { LineLayerKey, StyleConfig, WordItem } from "./types";

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Matches Remotion AE_EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1)
function easeAEOut(t: number): number {
  const p = clamp(t, 0, 1);
  return 1 - Math.pow(1 - p, 4.2);
}

function easeOutBack(t: number): number {
  const p = clamp(t, 0, 1);
  const c1 = 1.65;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

function randOrder(idx: number, seed = 54): number {
  return ((idx * 37 + seed) % 13) / 13;
}

const telSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("te", { granularity: "grapheme" })
    : null;

function splitGraphemes(text: string): string[] {
  if (!telSegmenter) return Array.from(text);
  return Array.from(telSegmenter.segment(text), (s) => s.segment);
}

function buildFontStack(family: string, role: "display" | "serif" | "script", isTelugu: boolean, userFont: string): string {
  if (isTelugu) {
    if (isTeluguFont(userFont)) {
      return `"${userFont}", "Noto Sans Telugu", "Anek Telugu", sans-serif`;
    }
    if (role === "serif") return `"Tiro Telugu", "Noto Serif Telugu", "Noto Sans Telugu", serif`;
    if (role === "script") return `"Ponnala", "Akaya Telivigala", "Noto Sans Telugu", cursive`;
    return `"Ramabhadra", "Anek Telugu", "Noto Sans Telugu", sans-serif`;
  }
  if (role === "script") {
    return `"${family}", "Pinyon Script", "Yellowtail", "Great Vibes", "Alex Brush", cursive`;
  }
  if (role === "serif") {
    return `"${family}", "Playfair Display", Georgia, serif`;
  }
  return `"${family}", "Anton", "Archivo Black", "Inter", sans-serif`;
}

function fitTextSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  desiredPx: number,
  maxWidth: number,
  weight: string,
  italic: boolean,
  family: string,
  minPx: number
): number {
  let px = Math.round(desiredPx);
  const stylePrefix = italic ? "italic " : "";
  ctx.font = `${stylePrefix}${weight} ${px}px ${family}`;
  const measured = ctx.measureText(text).width;
  if (measured > maxWidth && measured > 0) {
    px = Math.max(minPx, Math.floor(px * (maxWidth / measured)));
    ctx.font = `${stylePrefix}${weight} ${px}px ${family}`;
  }
  return px;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || "#FFFFFF").replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const r = parseInt(full.slice(0, 2), 16) || 255;
  const g = parseInt(full.slice(2, 4), 16) || 255;
  const b = parseInt(full.slice(4, 6), 16) || 255;
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(3)})`;
}

interface DrawTextOpts {
  font: string;
  sizePx: number;
  weight?: string;
  italic?: boolean;
  fill: string;
  glowColor?: string;
  glowBlur?: number;
  glowAlpha?: number;
  strokeColor?: string;
  strokeWidth?: number;
  shadowOffsetY?: number;
  shadowBlur?: number;
  shadowAlpha?: number;
  shinePhase?: number; // 0..1 right-to-left diagonal shine
  shineColor?: string;
  scaleX?: number;
  scaleY?: number;
  rotateRad?: number;
  alpha?: number;
  blurPx?: number;
  align?: CanvasTextAlign;
  letterSpacingPx?: number;
  clipRevealFrac?: number; // 0..1 left-to-right wipe
}

/**
 * Draw crisp studio text with true multi-pass drop shadow (opaque fill so Canvas 2D
 * does NOT multiply shadow alpha by 0.001!), soft colored glow bloom, optional stroke,
 * Gaussian blur, clip wipe, and diagonal 115deg AE CC Light Sweep sheen.
 */
function drawStyledText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: DrawTextOpts
): void {
  if (!text) return;
  const alpha = clamp(opts.alpha ?? 1, 0, 1);
  if (alpha <= 0.01) return;

  const weight = opts.weight || "900";
  const prefix = opts.italic ? "italic " : "";
  const extraSpace = opts.letterSpacingPx ?? 0;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (opts.rotateRad) ctx.rotate(opts.rotateRad);
  if ((opts.scaleX ?? 1) !== 1 || (opts.scaleY ?? 1) !== 1) {
    ctx.scale(opts.scaleX ?? 1, opts.scaleY ?? 1);
  }
  ctx.font = `${prefix}${weight} ${opts.sizePx}px ${opts.font}`;
  ctx.textAlign = opts.align || "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;

  const supportsLetterSpacing = "letterSpacing" in ctx;
  if (supportsLetterSpacing) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      extraSpace !== 0 ? `${extraSpace.toFixed(1)}px` : "0px";
  }

  const measuredW = Math.max(20, ctx.measureText(text).width);
  if (typeof opts.clipRevealFrac === "number") {
    const f = clamp(opts.clipRevealFrac, 0, 1);
    if (f <= 0.005) {
      ctx.restore();
      return;
    }
    const leftEdge = opts.align === "left" ? -16 : -measuredW * 0.56 - 16;
    ctx.beginPath();
    ctx.rect(leftEdge, -opts.sizePx * 1.1, (measuredW * 1.12 + 32) * f, opts.sizePx * 2.2);
    ctx.clip();
  }

  const blurPx = opts.blurPx ?? 0;

  // Pass 1: Real deep cinema drop shadow (opaque fill so Canvas 2D renders full 0.88 shadow alpha!)
  const shadAlpha = opts.shadowAlpha ?? 0.88;
  if (shadAlpha > 0.02) {
    ctx.shadowColor = `rgba(0,0,0,${shadAlpha.toFixed(2)})`;
    ctx.shadowBlur = opts.shadowBlur ?? Math.max(10, opts.sizePx * 0.16);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = opts.shadowOffsetY ?? Math.max(4, opts.sizePx * 0.055);
    if (opts.strokeColor && (opts.strokeWidth ?? 0) > 0) {
      ctx.lineWidth = opts.strokeWidth!;
      ctx.strokeStyle = opts.strokeColor;
      ctx.strokeText(text, 0, 0);
    }
    ctx.fillStyle = opts.fill;
    ctx.fillText(text, 0, 0);
  }

  // Pass 2: Soft colored outer glow bloom + fast feathered entrance bloom (avoids slow
  // full-canvas CPU ctx.filter blur convolutions so rVFC maintains 100% native 25/30fps smoothness!)
  const effectiveGlowBlur = Math.max(opts.glowBlur ?? 0, blurPx > 0.3 ? blurPx * 2.2 : 0);
  const effectiveGlowColor = opts.glowColor || (blurPx > 0.3 ? opts.fill : undefined);
  if (effectiveGlowColor && effectiveGlowBlur > 1) {
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowColor = hexToRgba(effectiveGlowColor, opts.glowAlpha ?? (opts.glowColor ? 0.82 : 0.65));
    ctx.shadowBlur = effectiveGlowBlur;
    ctx.fillStyle = opts.fill;
    ctx.fillText(text, 0, 0);
  }

  // Pass 3: Razor-sharp core fill + optional 115deg diagonal CC Light Sweep sheen
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (typeof opts.shinePhase === "number" && opts.shineColor) {
    // Soft diagonal specular highlight sweeping smoothly across the word (115deg)
    const p = clamp(opts.shinePhase, 0, 1);
    const bandCenter = (0.5 - p) * (measuredW * 1.5);
    const bandHalf = Math.max(26, measuredW * 0.22);
    const slope = opts.sizePx * 0.34;
    const grad = ctx.createLinearGradient(
      bandCenter - bandHalf - slope,
      -opts.sizePx * 0.55,
      bandCenter + bandHalf + slope,
      opts.sizePx * 0.55
    );
    grad.addColorStop(0, opts.fill);
    grad.addColorStop(0.32, opts.fill);
    grad.addColorStop(0.5, opts.shineColor);
    grad.addColorStop(0.68, opts.fill);
    grad.addColorStop(1, opts.fill);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = opts.fill;
  }

  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** Per-grapheme layout helper keeping exact character metrics aligned with center draw */
function measureGraphemeLayout(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  sizePx: number,
  weight: string,
  italic: boolean
): { chars: string[]; widths: number[]; totalW: number } {
  const prefix = italic ? "italic " : "";
  ctx.save();
  ctx.font = `${prefix}${weight} ${sizePx}px ${font}`;
  const chars = splitGraphemes(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0);
  ctx.restore();
  return { chars, widths, totalW };
}

/** 1. AE Randomized Per-Letter Opacity + Blur Fade (TXT 1, 5, 6, 7, 8, 9, 10, 13, 15) */
function drawRandomRevealText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  opts: {
    font: string;
    sizePx: number;
    weight?: string;
    italic?: boolean;
    fill: string;
    glowColor?: string;
    glowBlur?: number;
    lineFrame: number;
    delay?: number;
    dur?: number;
    spread?: number;
    blur?: number;
    intensity?: number;
    seed?: number;
    scale?: number;
    scaleX?: number;
  }
): void {
  const weight = opts.weight || "900";
  const { chars, widths, totalW } = measureGraphemeLayout(
    ctx,
    text,
    opts.font,
    opts.sizePx,
    weight,
    Boolean(opts.italic)
  );
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale((opts.scaleX ?? 1) * (opts.scale ?? 1), opts.scale ?? 1);
  let cursor = -totalW / 2;
  const delay = opts.delay ?? 0;
  const dur = opts.dur ?? 8;
  const spread = opts.spread ?? 6;
  const maxBlur = opts.blur ?? 0;
  const intensity = opts.intensity ?? 1;
  const seed = opts.seed ?? 54;
  chars.forEach((ch, i) => {
    const p = easeAEOut((opts.lineFrame - (delay + randOrder(i, seed) * spread)) / dur);
    if (p > 0.01 && ch !== " ") {
      drawStyledText(ctx, ch, cursor + widths[i] / 2, 0, {
        font: opts.font,
        sizePx: opts.sizePx,
        weight,
        italic: opts.italic,
        fill: opts.fill,
        glowColor: opts.glowColor,
        glowBlur: opts.glowBlur,
        alpha: p,
        blurPx: maxBlur > 0 ? (1 - p) * maxBlur * intensity : 0,
      });
    }
    cursor += widths[i];
  });
  ctx.restore();
}

/** 2. AE Smooth Ramp-Up Cascade (scale 0.72->1, blur 7->0, rise) (TXT 5, 7, 8, 9, 12, 15, 20, 21) */
function drawRampCharsText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  opts: {
    font: string;
    sizePx: number;
    weight?: string;
    italic?: boolean;
    fill: string;
    glowColor?: string;
    glowBlur?: number;
    lineFrame: number;
    delay?: number;
    step?: number;
    dur?: number;
    startScale?: number;
    blur?: number;
    risePx?: number;
    intensity?: number;
    scaleFactor: number;
  }
): void {
  const weight = opts.weight || "400";
  const { chars, widths, totalW } = measureGraphemeLayout(
    ctx,
    text,
    opts.font,
    opts.sizePx,
    weight,
    Boolean(opts.italic)
  );
  ctx.save();
  ctx.translate(cx, cy);
  let cursor = -totalW / 2;
  const delay = opts.delay ?? 4;
  const step = opts.step ?? 1.4;
  const dur = opts.dur ?? 12;
  const startScale = opts.startScale ?? 0.72;
  const maxBlur = opts.blur ?? 6;
  const risePx = (opts.risePx ?? 8) * opts.scaleFactor;
  const intensity = opts.intensity ?? 1;

  chars.forEach((ch, i) => {
    const p = easeAEOut((opts.lineFrame - (delay + i * step)) / dur);
    if (p > 0.01 && ch !== " ") {
      const sc = startScale + (1 - startScale) * p;
      const ty = (1 - p) * risePx * intensity;
      drawStyledText(ctx, ch, cursor + widths[i] / 2, ty, {
        font: opts.font,
        sizePx: opts.sizePx,
        weight,
        italic: opts.italic,
        fill: opts.fill,
        glowColor: opts.glowColor,
        glowBlur: opts.glowBlur,
        alpha: p,
        scaleX: sc,
        scaleY: sc,
        blurPx: (1 - p) * maxBlur * intensity,
      });
    }
    cursor += widths[i];
  });
  ctx.restore();
}

/** 3. AE Per-Character Rotation Wave Pop (TXT 3, 4, 16) */
function drawRotateCharsText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  opts: {
    font: string;
    sizePx: number;
    weight?: string;
    fill: string;
    glowColor?: string;
    glowBlur?: number;
    lineFrame: number;
    delay?: number;
    step?: number;
    dur?: number;
    fromDeg?: number;
    fromY?: number;
    fromX?: number;
    startScale?: number;
    intensity?: number;
    scaleFactor: number;
  }
): void {
  const weight = opts.weight || "900";
  const { chars, widths, totalW } = measureGraphemeLayout(ctx, text, opts.font, opts.sizePx, weight, false);
  ctx.save();
  ctx.translate(cx, cy);
  let cursor = -totalW / 2;
  const delay = opts.delay ?? 0;
  const step = opts.step ?? 1.5;
  const dur = opts.dur ?? 13;
  const fromDeg = opts.fromDeg ?? 28;
  const fromY = (opts.fromY ?? 22) * opts.scaleFactor;
  const fromX = (opts.fromX ?? 0) * opts.scaleFactor;
  const startScale = opts.startScale ?? 0.35;
  const intensity = opts.intensity ?? 1;

  chars.forEach((ch, i) => {
    const p = easeAEOut((opts.lineFrame - (delay + i * step)) / dur);
    if (p > 0.01 && ch !== " ") {
      const deg = (1 - p) * fromDeg * intensity;
      const sc = startScale + (1 - startScale) * p;
      const tx = (1 - p) * fromX * intensity;
      const ty = (1 - p) * fromY * intensity;
      drawStyledText(ctx, ch, cursor + widths[i] / 2 + tx, ty, {
        font: opts.font,
        sizePx: opts.sizePx,
        weight,
        fill: opts.fill,
        glowColor: opts.glowColor,
        glowBlur: opts.glowBlur,
        alpha: p,
        scaleX: sc,
        scaleY: sc,
        rotateRad: (deg * Math.PI) / 180,
      });
    }
    cursor += widths[i];
  });
  ctx.restore();
}

/**
 * Draw exact TXTFX / Motion Orbit / Fluxo / Promo animated caption overlay on Canvas 2D.
 * Mirrors CaptionComposition.tsx + TxtfxRenderer.tsx + MotionOrbitTemplate.tsx with full
 * multi-pass shadows, Gaussian blur-ins, per-character AE cascades, glow blooms, and
 * 115deg diagonal CC Light Sweep shines.
 */
export function drawTemplateCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  words: WordItem[],
  style: StyleConfig
): void {
  const activeWords = words.filter((w) => !w.isCut);
  if (!activeWords.length) return;

  const hiddenSet = new Set(style.hiddenLineKeys ?? []);
  const segments = buildCaptionSegments(activeWords, {
    captionSettings: style.captionSettings,
    fallbackWordsPerLine: style.wordsPerLine || 3,
    includeCut: false,
  }).filter((s) => !hiddenSet.has(s.key));
  const lines = segments.map((s) => s.words);
  if (!lines.length) return;

  // Strict monotonic line lookup aligned with CaptionComposition.tsx (exact [lineStart, windowEnd))
  if (currentTime < lines[0][0].start) return;
  let lineIndex = -1;
  let windowEnd = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineStart = line[0].start;
    const lineEnd = line[line.length - 1].end;
    const nextLine = lines[i + 1];
    const bridgeGap = style.closeGap !== false ? 0.6 : 0.08;
    const candidateEnd = Math.max(
      lineStart + 0.09,
      nextLine ? Math.min(nextLine[0].start, lineEnd + bridgeGap) : lineEnd + 0.25
    );
    if (currentTime >= lineStart && currentTime < candidateEnd) {
      lineIndex = i;
      windowEnd = candidateEnd;
      break;
    }
  }
  if (lineIndex === -1) return;
  const line = lines[lineIndex];
  if (!line || !line.length) return;

  const lineStart = line[0].start;
  const lineEnd = line[line.length - 1].end;
  const fps = 30;
  const speed = style.animationSpeed ?? 1;
  const intensity = style.intensity ?? 1;
  const scaleFactor = width / 1080;
  const glow = Math.round((style.glowIntensity ?? 14) * scaleFactor);
  const lineFrame = Math.max(0, (currentTime - lineStart) * fps * speed);
  const isOutside = false;
  const exitFadeStart = Math.max(lineStart, windowEnd - 0.14);
  const exitAlpha =
    currentTime > exitFadeStart
      ? clamp((windowEnd - currentTime) / Math.max(0.01, windowEnd - exitFadeStart), 0, 1)
      : 1;

  // Exact Remotion CC Light Sweep cadence: 56 frames sweep + 24 frames calm pause
  const shineCycleFrames = Math.max(0, lineFrame - 4) % 80;
  const shinePhase = isOutside ? 0.42 : easeAEOut(clamp(shineCycleFrames / 56, 0, 1));

  const w0 = line[0]?.text ?? "";
  const w1 = line[1]?.text ?? "";
  const w2 = line[2]?.text ?? "";
  const isTelugu = hasTeluguScript(line.map((w) => w.text).join(" "));
  const userFont = style.fontFamily || "Poppins";

  const F_IMPACT = buildFontStack("Anton", "display", isTelugu, userFont);
  const F_AKIRA = buildFontStack("Archivo Black", "display", isTelugu, userFont);
  const F_LATO = buildFontStack("Lato", "display", isTelugu, userFont);
  const F_INTER = buildFontStack("Inter", "display", isTelugu, userFont);
  const F_PLAYFAIR = buildFontStack("Playfair Display", "serif", isTelugu, userFont);
  const F_SCRIPT = buildFontStack("Pinyon Script", "script", isTelugu, userFont);
  const F_ROUNDED = buildFontStack("Fredoka", "display", isTelugu, userFont);
  const F_ORBIT_SCRIPT = buildFontStack("Yellowtail", "script", isTelugu, userFont);

  const cx = ((50 + (style.xPosition ?? 0)) / 100) * width;
  const cy = (style.yPosition / 100) * height;
  const maxW = width * 0.82;
  const baseHero = Math.round((style.fontSize || 48) * scaleFactor * 2.25);
  const minPx = Math.round(24 * scaleFactor);
  const gapScale = isTelugu ? 1.25 : 1.0;

  const tpl = resolveTemplateForTime(style, currentTime).toLowerCase();

  ctx.save();
  ctx.globalAlpha = exitAlpha;

  // =========================================================================
  // 46-TEMPLATE MULTI-LINE CREATOR ENGINE (Blueberry, Real Estate, Viral, Cygle, Glass, FrameTags, etc.)
  // Exact parity with MultiLineRemotionRenderer (gradients, boxes, sweeps, Light/Premium FX, Telugu safety)
  // =========================================================================
  const samsaamTpl = getSamsaamTemplate(tpl);
  if (samsaamTpl) {
    let samsaamActiveIdx = 0;
    for (let i = 0; i < line.length; i++) {
      const w = line[i];
      if (currentTime >= w.start && currentTime < w.end) {
        samsaamActiveIdx = i;
        break;
      }
      const next = line[i + 1];
      if (next && currentTime >= w.end && currentTime < next.start) {
        samsaamActiveIdx = i;
        break;
      }
      if (i === line.length - 1 && currentTime >= w.end) {
        samsaamActiveIdx = i;
      }
    }
    renderSamsaamTemplateOnCanvas(
      ctx,
      samsaamTpl,
      line,
      style,
      width,
      height,
      currentTime,
      samsaamActiveIdx,
      exitAlpha
    );
    ctx.restore();
    return;
  }

  // =========================================================================
  // STUDIO MULTI-LINE TEMPLATES (legacy st-* fallback)
  // =========================================================================
  if (isStudioTemplate(tpl)) {
    const stMeta = getStudioTemplate(tpl)!;
    const rows = splitSegmentIntoLines(line, {
      maxCharsPerLine: style.captionSettings?.maxCharsPerLine ?? 18,
      maxLines: style.captionSettings?.maxLines ?? 2,
    }).filter((r) => r.length > 0);
    const mode = style.animationStyle === "impact" ? "impact" : "smooth";
    const activePreset =
      style.animationPreset || style.wordAnimationId || style.lineAnimationId || "appear";
    const animScope = style.animationScope || (isPerLetterAnimation(activePreset) ? "word" : "line");
    const isLetterMode = isPerLetterAnimation(activePreset);
    const enterDur = Math.max(0.32, Math.min(0.68, (mode === "impact" ? 0.36 : 0.5) / Math.max(0.25, speed)));
    const segProg = clamp((currentTime - lineStart) / enterDur, 0, 1);

    const lineMotion = animScope === "word"
      ? { opacity: 1, translateX: 0, translateY: 0, scale: 1, rotateDeg: 0, skewX: 0, blurPx: 0, clipProgress: 1 }
      : computeCaptionMotion({ presetId: activePreset, progress: segProg, speed: 1, mode });

    ctx.save();
    ctx.globalAlpha = exitAlpha * lineMotion.opacity;
    ctx.translate(cx + lineMotion.translateX * scaleFactor, cy + lineMotion.translateY * scaleFactor);
    if (lineMotion.rotateDeg) ctx.rotate((lineMotion.rotateDeg * Math.PI) / 180);
    if (lineMotion.scale !== 1) ctx.scale(lineMotion.scale, lineMotion.scale);
    ctx.translate(-cx, -cy);

    const rowMetas = rows.map((rowWords, rIdx) => {
      const layerKey: LineLayerKey = rIdx === 0 ? "line1" : rIdx === 1 ? "line2" : "line3";
      const ls = mergeLayerStyle(stMeta, style, layerKey);
      const rowStr = rowWords.map((w) => (ls.uppercase ? w.text.toUpperCase() : style.textTransform === "lowercase" ? w.text.toLowerCase() : w.text)).join(" ");
      const rowIsTe = hasTeluguScript(rowStr);
      const fam = isRegisteredCustomFont(ls.fontFamily)
        ? `"${ls.fontFamily}", "Noto Sans Telugu", sans-serif`
        : rowIsTe
          ? isTeluguFont(ls.fontFamily)
            ? `"${ls.fontFamily}", "Noto Sans Telugu", sans-serif`
            : `"Ramabhadra", "Noto Sans Telugu", sans-serif`
          : `"${ls.fontFamily}", "Plus Jakarta Sans", "Poppins", sans-serif`;
      const desired = Math.max(18 * scaleFactor, ls.fontSize * scaleFactor * (rowIsTe ? 0.86 : 1));
      const fs = fitTextSize(
        ctx,
        rowStr,
        desired,
        width * 0.88,
        String(ls.fontWeight || 800),
        Boolean(ls.italic),
        fam,
        Math.round(18 * scaleFactor)
      );
      const lh = fs * (rowIsTe ? Math.max(1.24, ls.lineHeight ?? 1.24) : ls.lineHeight ?? 1.06);
      return { rowWords, ls, fam, fs, lh };
    });

    const totalBlockH = rowMetas.reduce((sum, m) => sum + m.lh, 0);
    let cursorY = cy - totalBlockH / 2;
    let flatWordCursor = 0;
    const totalWordCount = Math.max(1, line.length);

    rowMetas.forEach((m) => {
      const y = cursorY + m.lh / 2;
      const prefix = m.ls.italic ? "italic " : "";
      ctx.font = `${prefix}${m.ls.fontWeight || 800} ${m.fs}px ${m.fam}`;
      if ("letterSpacing" in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          `${((m.ls.letterSpacing ?? 0) * scaleFactor).toFixed(1)}px`;
      }
      const spW = m.fs * 0.24 + (m.ls.wordSpacing ?? 0) * scaleFactor;
      const items = m.rowWords.map((w) => {
        const txt = m.ls.uppercase
          ? w.text.toUpperCase()
          : style.textTransform === "lowercase"
            ? w.text.toLowerCase()
            : w.text;
        return { w, txt, mw: ctx.measureText(txt).width };
      });
      const rowW = items.reduce((sum, it) => sum + it.mw, 0) + spW * Math.max(0, items.length - 1);
      let x =
        m.ls.align === "left"
          ? width * 0.06
          : m.ls.align === "right"
            ? width * 0.94 - rowW
            : cx - rowW / 2;

      items.forEach((it) => {
        const wIdx = flatWordCursor++;
        const midX = x + it.mw / 2;
        const fill = it.w.emphasized ? m.ls.highlightColor : m.ls.textColor;
        const hasPill =
          Boolean(m.ls.bgColor && m.ls.bgColor !== "transparent" && (m.ls.bgOpacity ?? 0) > 0.04);
        if (hasPill) {
          ctx.save();
          ctx.globalAlpha *= m.ls.bgOpacity ?? 0.65;
          ctx.fillStyle = m.ls.bgColor!;
          drawRoundedRectPath(ctx, x - 10 * scaleFactor, y - m.fs * 0.66, it.mw + 20 * scaleFactor, m.fs * 1.32, 10 * scaleFactor);
          ctx.fill();
          ctx.restore();
        }
        if (isLetterMode) {
          const chars = splitGraphemes(it.txt);
          let chX = x;
          chars.forEach((ch, cIdx) => {
            const cw = ctx.measureText(ch).width;
            const cm = computeCaptionMotion({
              presetId: activePreset,
              progress: segProg,
              charIndex: wIdx * 4 + cIdx,
              charCount: Math.max(chars.length, totalWordCount * 4),
              speed: 1,
              mode,
            });
            drawStyledText(ctx, ch, chX + cw / 2 + cm.translateX * scaleFactor, y + cm.translateY * scaleFactor, {
              font: m.fam,
              sizePx: m.fs,
              weight: String(m.ls.fontWeight || 800),
              italic: Boolean(m.ls.italic),
              fill,
              glowColor: m.ls.glowColor,
              glowBlur: (m.ls.glowSpread ?? 0) * scaleFactor,
              glowAlpha: m.ls.glowOpacity ?? 0.35,
              shadowOffsetY: (m.ls.shadowLength ?? 4) * scaleFactor,
              shadowBlur: (m.ls.shadowSoftness ?? 12) * scaleFactor,
              shadowAlpha: m.ls.shadowOpacity ?? 0.78,
              scaleX: cm.scale,
              scaleY: cm.scale,
              rotateRad: (cm.rotateDeg * Math.PI) / 180,
              alpha: cm.opacity,
              blurPx: cm.blurPx * scaleFactor,
            });
            chX += cw;
          });
        } else {
          const wm = animScope === "word"
            ? computeCaptionMotion({
                presetId: activePreset,
                progress: segProg,
                wordIndex: wIdx,
                wordCount: totalWordCount,
                speed: 1,
                mode,
              })
            : { opacity: 1, translateX: 0, translateY: 0, scale: 1, rotateDeg: 0, skewX: 0, blurPx: 0, clipProgress: 1 };
          drawStyledText(ctx, it.txt, midX + wm.translateX * scaleFactor, y + wm.translateY * scaleFactor, {
            font: m.fam,
            sizePx: m.fs,
            weight: String(m.ls.fontWeight || 800),
            italic: Boolean(m.ls.italic),
            fill,
            glowColor: m.ls.glowColor,
            glowBlur: (m.ls.glowSpread ?? 0) * scaleFactor,
            glowAlpha: m.ls.glowOpacity ?? 0.35,
            shadowOffsetY: (m.ls.shadowLength ?? 4) * scaleFactor,
            shadowBlur: (m.ls.shadowSoftness ?? 12) * scaleFactor,
            shadowAlpha: m.ls.shadowOpacity ?? 0.78,
            letterSpacingPx: (m.ls.letterSpacing ?? 0) * scaleFactor,
            shinePhase: m.ls.shineEnabled ? shinePhase : undefined,
            shineColor: m.ls.shineEnabled ? "#FFFFFF" : undefined,
            strokeColor: style.strokeWidth > 0 ? style.strokeColor || "#000000" : undefined,
            strokeWidth: style.strokeWidth > 0 ? style.strokeWidth * 0.9 * scaleFactor : 0,
            scaleX: wm.scale,
            scaleY: wm.scale,
            rotateRad: (wm.rotateDeg * Math.PI) / 180,
            alpha: wm.opacity,
            blurPx: wm.blurPx * scaleFactor,
            clipRevealFrac: wm.clipProgress < 0.995 ? wm.clipProgress : undefined,
          });
        }
        if (m.ls.underline) {
          ctx.save();
          ctx.strokeStyle = fill;
          ctx.lineWidth = Math.max(2, m.fs * 0.06);
          ctx.beginPath();
          ctx.moveTo(x, y + m.fs * 0.44);
          ctx.lineTo(x + it.mw, y + m.fs * 0.44);
          ctx.stroke();
          ctx.restore();
        }
        x += it.mw + spW;
      });
      cursorY += m.lh;
    });

    ctx.restore();
    ctx.restore();
    return;
  }

  // =========================================================================
  // CRIMSON HERO LOCKUP (Sculpted 3D Bevel + Controlled Glow + Slow Smooth Glide)
  // =========================================================================
  if (tpl === CRIMSON_HERO_META.id) {
    const subEnterFrames = Math.max(5, Math.round(0.24 * fps));
    const heroCharEnterFrames = Math.max(6, Math.round(0.28 * fps));
    const exitFrames = Math.max(4, Math.round(0.2 * fps));
    const exitProg =
      currentTime > windowEnd - exitFrames / fps
        ? clamp(
            easeAEOut((currentTime - (windowEnd - exitFrames / fps)) / Math.max(0.01, exitFrames / fps)),
            0,
            1
          )
        : 0;
    ctx.globalAlpha = 1 - exitProg;
    const exitShiftY = -6 * scaleFactor * exitProg;

    const customTeluguStack = isTeluguFont(userFont)
      ? `"${userFont}", "Noto Sans Telugu", sans-serif`
      : null;
    const heroFont = isTelugu
      ? customTeluguStack || `"Ramabhadra", "Noto Sans Telugu", sans-serif`
      : `"Poppins", "Plus Jakarta Sans", sans-serif`;
    const subFont = isTelugu
      ? customTeluguStack || `"Anek Telugu", "Noto Sans Telugu", sans-serif`
      : `"Plus Jakarta Sans", "Poppins", sans-serif`;

    const fmtWord = (raw: string) => {
      if (isTelugu) return raw;
      if (style.textTransform === "uppercase") return raw.toUpperCase();
      return raw.toLowerCase();
    };

    const { leadWords, heroWords, tailWords } = splitCrimsonHeroSlots(line);
    const leadTxt = leadWords.map((w) => fmtWord(w.text)).join(" ");
    const heroTxt = heroWords.map((w) => fmtWord(w.text)).join(" ");
    const tailTxt = tailWords.map((w) => fmtWord(w.text)).join(" ");

    const sizeRatio = Math.max(24, style.fontSize || CRIMSON_HERO_META.defaultFontSize) / CRIMSON_HERO_META.defaultFontSize;
    const targetHeroPx = Math.round(126 * sizeRatio * scaleFactor);
    const targetSubPx = Math.round(42 * sizeRatio * scaleFactor);
    const minHeroPx = Math.round(32 * scaleFactor);
    const minSubPx = Math.round(20 * scaleFactor);

    const setTrack = (em: number, px: number) => {
      if ("letterSpacing" in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
          isTelugu ? "0px" : `${(em * px).toFixed(2)}px`;
      }
    };

    const heroWeight = isTelugu ? "400" : "900";
    let heroFs = targetHeroPx;
    ctx.font = `${heroWeight} ${heroFs}px ${heroFont}`;
    setTrack(-0.045, heroFs);
    const rawHeroW = ctx.measureText(heroTxt).width;
    if (rawHeroW > maxW * 0.98 && rawHeroW > 0) {
      heroFs = Math.max(minHeroPx, Math.floor(heroFs * ((maxW * 0.98) / rawHeroW)));
    }

    const fitSub = (txt: string) => {
      if (!txt) return targetSubPx;
      let fs = targetSubPx;
      ctx.font = `600 ${fs}px ${subFont}`;
      setTrack(-0.025, fs);
      const w = ctx.measureText(txt).width;
      if (w > maxW * 0.96 && w > 0) {
        fs = Math.max(minSubPx, Math.floor(fs * ((maxW * 0.96) / w)));
      }
      return fs;
    };
    const leadFs = fitSub(leadTxt);
    const tailFs = fitSub(tailTxt);

    ctx.font = `${heroWeight} ${heroFs}px ${heroFont}`;
    setTrack(-0.045, heroFs);
    const heroW = ctx.measureText(heroTxt).width;
    ctx.font = `600 ${leadFs}px ${subFont}`;
    setTrack(-0.025, leadFs);
    const leadW = leadTxt ? ctx.measureText(leadTxt).width : 0;
    ctx.font = `600 ${tailFs}px ${subFont}`;
    setTrack(-0.025, tailFs);
    const tailW = tailTxt ? ctx.measureText(tailTxt).width : 0;

    const lockupW = Math.max(heroW, leadW, tailW);
    const leadGap = isTelugu ? 4 * scaleFactor : 8 * scaleFactor;
    const tailGap = isTelugu ? 4 * scaleFactor : 6 * scaleFactor;
    const heroBoxH = heroFs * (isTelugu ? 1.18 : 0.96);
    const leadBoxH = leadWords.length ? leadFs * (isTelugu ? 1.24 : 1.1) : 0;
    const tailBoxH = tailWords.length ? tailFs * (isTelugu ? 1.24 : 1.1) : 0;

    const totalH =
      (leadWords.length ? leadBoxH + leadGap : 0) +
      heroBoxH +
      (tailWords.length ? tailGap + tailBoxH : 0);
    const topY = cy + exitShiftY - totalH / 2;
    const leadY = topY + leadBoxH / 2;
    const heroY = topY + (leadWords.length ? leadBoxH + leadGap : 0) + heroBoxH / 2;
    const tailY = heroY + heroBoxH / 2 + tailGap + tailBoxH / 2;

    const subColor = style.textColor || CRIMSON_HERO_META.textColor;
    const gradPalette = deriveCrimsonHeroGradient(style.highlightColor);
    const glowScale = clamp(
      (style.glowIntensity ?? CRIMSON_HERO_META.defaultGlow) / CRIMSON_HERO_META.defaultGlow,
      0,
      2.5
    );
    const [hr, hg, hb] = gradPalette.glowRgbHot;
    const [cr, cg, cb] = gradPalette.glowRgbCore;
    const [mr, mg, mb] = gradPalette.glowRgbMid;
    const [wr, wg, wb] = gradPalette.glowRgbWide;

    // Restrained ambient crimson depth spill behind hero (zero overglow)
    const heroStartSec = heroWords[0]?.start ?? lineStart;
    const heroStartF = Math.max(0, (heroStartSec - lineStart) * fps);
    const bloomIn = easeAEOut((lineFrame - heroStartF) / Math.max(6, Math.round(0.42 * fps)));
    if (glowScale > 0.02 && bloomIn > 0.01) {
      ctx.save();
      const radX = Math.max(160 * scaleFactor, lockupW * 0.64);
      const radY = Math.max(90 * scaleFactor, totalH * 0.82);
      ctx.translate(cx, heroY);
      ctx.scale(1, radY / radX);
      const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, radX);
      const wa = Math.min(1.3, glowScale) * bloomIn;
      wash.addColorStop(0, `rgba(${cr},${cg},${cb},${(0.14 * wa).toFixed(3)})`);
      wash.addColorStop(0.44, `rgba(${wr},${wg},${wb},${(0.05 * wa).toFixed(3)})`);
      wash.addColorStop(0.68, "rgba(0,0,0,0)");
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(0, 0, radX, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const drawSubRow = (
      wordsList: WordItem[],
      fs: number,
      rowY: number,
      align: "left" | "right"
    ) => {
      if (!wordsList.length) return;
      ctx.save();
      ctx.font = `600 ${fs}px ${subFont}`;
      setTrack(-0.025, fs);
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      const spW = fs * 0.25;
      const items = wordsList.map((w) => {
        const t = fmtWord(w.text);
        return { w, t, mw: ctx.measureText(t).width };
      });
      const rowW =
        items.reduce((sum, it) => sum + it.mw, 0) + spW * Math.max(0, items.length - 1);
      let curX =
        align === "left"
          ? cx - lockupW / 2 + (!isTelugu ? 4 * scaleFactor : 0)
          : cx + lockupW / 2 - rowW;

      for (const it of items) {
        const wStartF = Math.max(0, (it.w.start - lineStart) * fps);
        const p = easeAEOut((lineFrame - wStartF) / subEnterFrames);
        if (p > 0.01) {
          const midX = curX + it.mw / 2;
          const ty = (1 - p) * 10 * scaleFactor;
          const tx = (1 - p) * -3 * scaleFactor;
          const sc = 0.96 + 0.04 * p;
          ctx.save();
          ctx.globalAlpha *= p;
          ctx.translate(midX + tx, rowY + ty);
          ctx.scale(sc, sc);
          // Grounding shadow
          ctx.shadowColor = "rgba(0,0,0,0.88)";
          ctx.shadowBlur = 10 * scaleFactor;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 3 * scaleFactor;
          ctx.fillStyle = subColor;
          ctx.fillText(it.t, 0, 0);
          // Restrained subtle white lift (no fuzzy bloom)
          if (glowScale > 0.02) {
            ctx.shadowOffsetY = 0;
            ctx.shadowColor = "rgba(255,255,255,0.14)";
            ctx.shadowBlur = 5 * glowScale * scaleFactor;
            ctx.fillText(it.t, 0, 0);
          }
          // Razor-sharp core
          ctx.shadowColor = "transparent";
          ctx.shadowBlur = 0;
          ctx.fillText(it.t, 0, 0);
          ctx.restore();
        }
        curX += it.mw + spW;
      }
      ctx.restore();
    };

    // Lead line (flush left)
    drawSubRow(leadWords, leadFs, leadY, "left");

    // Hero line (4-tier Deep Glow + 3D bevel edge + hot-rose rim + blazing crimson + CC Light Sweep)
    if (heroWords.length) {
      ctx.save();
      ctx.font = `${heroWeight} ${heroFs}px ${heroFont}`;
      setTrack(-0.045, heroFs);
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";

      const sweepStartF = heroStartF + Math.round(0.14 * fps);
      const sweepDurF = Math.max(30, Math.round(1.15 * fps));
      const sheenFrac = easeAEOut(clamp((lineFrame - sweepStartF) / sweepDurF, 0, 1));
      const wordGap = heroFs * 0.24;
      const wordMetrics = heroWords.map((w) => {
        const t = fmtWord(w.text);
        return { w, t, mw: ctx.measureText(t).width };
      });
      const totalHeroRowW =
        wordMetrics.reduce((s, m) => s + m.mw, 0) +
        wordGap * Math.max(0, wordMetrics.length - 1);
      const bevelStroke = Math.max(0.9, 1.6 * scaleFactor);

      const drawHeroGlyph = (text: string, xPos: number, yPos: number, sc: number, p: number) => {
        ctx.save();
        ctx.globalAlpha *= p;
        ctx.translate(xPos, yPos);
        ctx.scale(sc, sc);
        ctx.lineJoin = "round";

        // 1. Contact shadow + deep grounding shadow
        ctx.shadowColor = "rgba(0,0,0,0.88)";
        ctx.shadowBlur = 10 * scaleFactor;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 4 * scaleFactor;
        ctx.fillStyle = gradPalette.bevelShadow;
        ctx.fillText(text, 0, 0);

        ctx.shadowColor = "rgba(0,0,0,0.62)";
        ctx.shadowBlur = 26 * scaleFactor;
        ctx.shadowOffsetY = 12 * scaleFactor;
        ctx.fillText(text, 0, 0);

        // 2. Restrained controlled depth glow (zero overglow)
        if (glowScale > 0.02) {
          ctx.shadowOffsetY = 0;
          ctx.shadowColor = `rgba(${mr},${mg},${mb},0.10)`;
          ctx.shadowBlur = 38 * glowScale * scaleFactor;
          ctx.fillStyle = gradPalette.mid;
          ctx.fillText(text, 0, 0);

          ctx.shadowColor = `rgba(${cr},${cg},${cb},0.22)`;
          ctx.shadowBlur = 18 * glowScale * scaleFactor;
          ctx.fillText(text, 0, 0);

          ctx.shadowColor = `rgba(${hr},${hg},${hb},0.34)`;
          ctx.shadowBlur = 6 * glowScale * scaleFactor;
          ctx.fillText(text, 0, 0);
        }

        // 3. 3D extruded bevel dark edge (bottom-right)
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.lineWidth = bevelStroke * 1.15;
        ctx.strokeStyle = gradPalette.bevelShadow;
        ctx.strokeText(text, 1.2 * scaleFactor, 1.6 * scaleFactor);
        ctx.fillStyle = gradPalette.bevelShadow;
        ctx.fillText(text, 1.2 * scaleFactor, 1.6 * scaleFactor);

        // 4. Subtle upper-left specular bevel rim
        ctx.lineWidth = bevelStroke * 0.9;
        ctx.strokeStyle = "rgba(255,180,180,0.45)";
        ctx.strokeText(text, -0.8 * scaleFactor, -1.1 * scaleFactor);

        // 5. Sharp blazing crimson vertical gradient core
        const vGrad = ctx.createLinearGradient(0, -heroFs * 0.48, 0, heroFs * 0.48);
        vGrad.addColorStop(0, gradPalette.rimTop);
        vGrad.addColorStop(0.09, gradPalette.top);
        vGrad.addColorStop(0.46, gradPalette.mid);
        vGrad.addColorStop(0.8, gradPalette.lower);
        vGrad.addColorStop(1, gradPalette.bottom);
        ctx.fillStyle = vGrad;
        ctx.fillText(text, 0, 0);

        // 6. Sculpted diagonal CC Light Sweep glossy ribbon clipped to glyph
        const glintX = (-0.75 + sheenFrac * 1.6) * Math.max(heroFs * 2.5, totalHeroRowW);
        const relGlint = glintX - (xPos - cx);
        const bandHalf = Math.max(heroFs * 0.56, totalHeroRowW * 0.14);
        if (Math.abs(relGlint) < bandHalf * 2.2) {
          const sGrad = ctx.createLinearGradient(
            relGlint - bandHalf,
            -heroFs * 0.5,
            relGlint + bandHalf,
            heroFs * 0.5
          );
          sGrad.addColorStop(0, "rgba(255,255,255,0)");
          sGrad.addColorStop(0.45, gradPalette.sheenRgb.replace("0.42", "0.18"));
          sGrad.addColorStop(0.5, "rgba(255,255,255,0.32)");
          sGrad.addColorStop(0.55, gradPalette.sheenRgb.replace("0.42", "0.15"));
          sGrad.addColorStop(0.62, "rgba(255,255,255,0)");
          sGrad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = sGrad;
          ctx.fillText(text, 0, 0);
        }
        ctx.restore();
      };

      let curX = cx - totalHeroRowW / 2;
      for (const wm of wordMetrics) {
        const wStartF = Math.max(0, (wm.w.start - lineStart) * fps);
        const wDurF = Math.max(heroCharEnterFrames, (wm.w.end - wm.w.start) * fps);

        if (isTelugu) {
          // Unbroken Telugu conjunct shaping with slow silky horizontal clip reveal
          const p = easeAEOut((lineFrame - wStartF) / heroCharEnterFrames);
          const revealDur = Math.max(
            heroCharEnterFrames,
            Math.min(wDurF * 0.88, Math.round(0.55 * fps))
          );
          const revealF = easeAEOut((lineFrame - wStartF) / revealDur);
          if (p > 0.01 && revealF > 0.005) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(
              curX - 24 * scaleFactor,
              heroY - heroFs * 0.95,
              (wm.mw + 48 * scaleFactor) * revealF,
              heroFs * 1.9
            );
            ctx.clip();
            drawHeroGlyph(
              wm.t,
              curX + wm.mw / 2,
              heroY + (1 - p) * 12 * scaleFactor,
              0.95 + 0.05 * p,
              p
            );
            ctx.restore();
          }
        } else {
          // Latin: slow silky-smooth left-to-right character glide (zero overshoot bounce)
          const chars = splitGraphemes(wm.t);
          const charCount = Math.max(1, chars.length);
          const maxSpan = Math.min(
            Math.round(0.56 * fps),
            Math.max(heroCharEnterFrames * 0.75, Math.min(wDurF * 0.85, (charCount - 1) * 2.2))
          );
          const widths = chars.map((ch) => ctx.measureText(ch).width);
          const sumChW = widths.reduce((a, b) => a + b, 0);
          const advScale = sumChW > 0 ? wm.mw / sumChW : 1;
          let chX = curX;
          chars.forEach((ch, cIdx) => {
            const cStart =
              wStartF + (charCount > 1 ? (cIdx / (charCount - 1)) * maxSpan : 0);
            const p = easeAEOut((lineFrame - cStart) / heroCharEnterFrames);
            const sc = 0.95 + 0.05 * p;
            const adv = widths[cIdx] * advScale;
            if (p > 0.01 && ch !== " ") {
              drawHeroGlyph(
                ch,
                chX + adv / 2 + (1 - p) * -4 * scaleFactor,
                heroY + (1 - p) * 12 * scaleFactor,
                sc,
                p
              );
            }
            chX += adv;
          });
        }

        curX += wm.mw + wordGap;
      }
      ctx.restore();
    }

    // Tail line (flush right)
    drawSubRow(tailWords, tailFs, tailY, "right");

    ctx.restore();
    return;
  }

  // =========================================================================
  // MOTION ORBIT (Exact 3-Beat Alternating Vector Graphics + Typography)
  // =========================================================================
  if (tpl === "motion-orbit") {
    const beat = Math.abs(lineIndex) % 3;
    const baseOrbitHero = Math.round((style.fontSize || 48) * scaleFactor * 1.9);

    if (beat === 0) {
      let l1 = "";
      let l2 = "";
      let heroWord = line[line.length - 1];
      if (line.length === 2) {
        l1 = line[0].text;
        heroWord = line[1];
      } else if (line.length === 3) {
        l1 = line[0].text;
        l2 = line[1].text;
        heroWord = line[2];
      } else if (line.length >= 4) {
        l1 = `${line[0].text} ${line[1].text}`;
        l2 = line.length >= 5 ? `${line[2].text} ${line[3].text}` : line[2].text;
        heroWord = line[line.length - 1];
      }

      const l1Txt = isTelugu ? l1 : l1.toUpperCase();
      const l2Txt = isTelugu ? l2 : l2.toUpperCase();
      const heroTxt = isTelugu ? heroWord.text : heroWord.text.toUpperCase();

      // Yellow tilted elliptical orbital ring drawing behind stack
      const orbitProg = isOutside ? 1 : easeAEOut(lineFrame / 22);
      ctx.save();
      ctx.translate(cx, cy + 4 * scaleFactor);
      ctx.rotate((-11 * Math.PI) / 180);
      ctx.strokeStyle = "#FACC15";
      ctx.lineWidth = Math.max(2, 3.5 * scaleFactor);
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(250,204,21,0.5)";
      ctx.shadowBlur = 8 * scaleFactor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 282 * scaleFactor, 94 * scaleFactor, 0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * orbitProg);
      ctx.stroke();
      ctx.restore();

      const p1 = isOutside ? 1 : easeOutBack(lineFrame / 14);
      const p2 = isOutside ? 1 : easeAEOut((lineFrame - 3) / 10);
      const fs1 = l1Txt ? fitTextSize(ctx, l1Txt, baseOrbitHero * 0.72, maxW, "700", false, F_ROUNDED, minPx) : 0;
      const fs2 = l2Txt ? fitTextSize(ctx, l2Txt, baseOrbitHero * 0.88, maxW, "700", false, F_IMPACT, minPx) : 0;
      const fs3 = fitTextSize(ctx, heroTxt, baseOrbitHero * 1.24, maxW, "900", false, F_IMPACT, minPx);

      const y1 = cy - (fs2 * 0.56 + fs1 * 0.58) * gapScale;
      const y2 = cy - fs3 * 0.06;
      const y3 = cy + (fs2 * 0.54 + fs3 * 0.52) * gapScale;

      if (l1Txt) {
        drawStyledText(ctx, l1Txt, cx, !l2Txt ? cy - fs3 * 0.55 * gapScale : y1, {
          font: F_ROUNDED, sizePx: fs1, weight: "700", fill: "#A3E635",
          strokeColor: "#111827", strokeWidth: 4 * scaleFactor,
          scaleX: 0.6 + 0.4 * p1, scaleY: 0.6 + 0.4 * p1, alpha: clamp(p1 * 1.4, 0, 1),
        });
      }
      if (l2Txt) {
        drawStyledText(ctx, l2Txt, cx, y2 + (1 - p2) * 14 * scaleFactor, {
          font: F_IMPACT, sizePx: fs2, weight: "700", fill: "#FFFFFF", alpha: p2,
        });
      }
      // Hero word letter-by-letter pop reveal
      if (isOutside) {
        drawStyledText(ctx, heroTxt, cx, y3, {
          font: F_IMPACT, sizePx: fs3, weight: "900", fill: "#8B5CF6",
          strokeColor: "#1E1B4B", strokeWidth: 5 * scaleFactor,
          glowColor: "#8B5CF6", glowBlur: 14 * scaleFactor,
          shinePhase: 0.45, shineColor: "#DDD6FE",
        });
      } else {
        const heroStartF = Math.max(0, (heroWord.start - lineStart) * fps);
        const heroDurF = Math.max(8, (heroWord.end - heroWord.start) * fps);
        const { chars, widths, totalW } = measureGraphemeLayout(ctx, heroTxt, F_IMPACT, fs3, "900", false);
        let curX = cx - totalW / 2;
        chars.forEach((ch, i) => {
          const chStart = heroStartF + (i / Math.max(1, chars.length)) * heroDurF * 0.68;
          const cp = easeAEOut((lineFrame - chStart) / 7);
          if (cp > 0.01 && ch !== " ") {
            drawStyledText(ctx, ch, curX + widths[i] / 2, y3 + (1 - cp) * 16 * scaleFactor, {
              font: F_IMPACT, sizePx: fs3, weight: "900", fill: "#8B5CF6",
              strokeColor: "#1E1B4B", strokeWidth: 5 * scaleFactor,
              glowColor: "#8B5CF6", glowBlur: 12 * scaleFactor,
              alpha: cp, scaleX: 0.65 + 0.35 * cp, scaleY: 0.65 + 0.35 * cp,
            });
          }
          curX += widths[i];
        });
      }
      ctx.restore();
      return;
    }

    if (beat === 1) {
      const lead = line.length === 1 ? [] : line.slice(0, line.length === 2 ? 1 : line.length === 3 ? 2 : Math.ceil(line.length / 2));
      const script = line.length === 1 ? line : line.slice(lead.length);
      const l1Txt = lead.map((w) => w.text).join(" ");
      const scriptTxt = script.map((w) => w.text).join(" ");
      const scriptStart = script[0]?.start ?? lineStart;
      const scriptEnd = script[script.length - 1]?.end ?? lineEnd;
      const scriptReveal = isOutside ? 1 : easeAEOut((currentTime - (scriptStart - 0.04)) / Math.max(0.18, scriptEnd - scriptStart));
      const starScale = isOutside ? 1 : Math.max(0, easeOutBack(lineFrame / 14));

      // 12-point electric blue starburst badge behind top-left
      ctx.save();
      ctx.translate(cx - maxW * 0.36, cy - 38 * scaleFactor);
      ctx.rotate((-8 * Math.PI) / 180);
      ctx.scale(starScale, starScale);
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = 14 * scaleFactor;
      ctx.beginPath();
      const outerR = 44 * scaleFactor;
      const innerR = 24 * scaleFactor;
      for (let i = 0; i < 24; i++) {
        const ang = (i * Math.PI) / 12 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = r * Math.cos(ang);
        const py = r * Math.sin(ang);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "#2563EB";
      ctx.fill();
      ctx.lineWidth = 4 * scaleFactor;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
      ctx.restore();

      const fs1 = l1Txt ? fitTextSize(ctx, isTelugu ? l1Txt : l1Txt.toUpperCase(), baseOrbitHero * 0.76, maxW, "800", false, F_ROUNDED, minPx) : 0;
      const fs2 = fitTextSize(ctx, scriptTxt, baseOrbitHero * (isTelugu ? 0.96 : 1.18), maxW * 0.9, isTelugu ? "600" : "400", false, F_ORBIT_SCRIPT, minPx);
      const y1 = cy - fs2 * 0.42 * gapScale;
      const y2 = cy + (l1Txt ? fs1 * 0.34 : 0) * gapScale;

      if (l1Txt) {
        const lp = isOutside ? 1 : easeAEOut(lineFrame / 12);
        drawStyledText(ctx, isTelugu ? l1Txt : l1Txt.toUpperCase(), cx, y1 + (1 - lp) * 20 * scaleFactor, {
          font: F_ROUNDED, sizePx: fs1, weight: "800", fill: "#A3E635", alpha: lp,
        });
      }

      drawStyledText(ctx, scriptTxt, cx, y2, {
        font: F_ORBIT_SCRIPT, sizePx: fs2, weight: isTelugu ? "600" : "400",
        fill: "#FDE047", glowColor: "#FDE047", glowBlur: 12 * scaleFactor,
        clipRevealFrac: scriptReveal,
      });

      if (scriptReveal > 0.25) {
        const dashW = 28 * scaleFactor * (0.85 + 0.15 * Math.sin(currentTime * 6.5));
        ctx.save();
        ctx.fillStyle = "#FACC15";
        ctx.shadowColor = "rgba(250,204,21,0.6)";
        ctx.shadowBlur = 10 * scaleFactor;
        ctx.font = `${isTelugu ? "600" : "400"} ${fs2}px ${F_ORBIT_SCRIPT}`;
        const textW = ctx.measureText(scriptTxt).width;
        drawRoundedRectPath(ctx, cx + textW / 2 + 22 * scaleFactor, y2 - 3 * scaleFactor, dashW, 6 * scaleFactor, 3 * scaleFactor);
        ctx.fill();
        ctx.restore();
      }

      const zigProg = isOutside ? 1 : easeAEOut((scriptReveal - 0.12) / 0.88);
      if (zigProg > 0.02) {
        const pts: Array<[number, number]> = [
          [-172, 6], [-118, -5], [-74, 7], [-8, -6], [42, 6], [104, -5], [172, 4],
        ];
        ctx.save();
        ctx.translate(cx, y2 + fs2 * 0.56);
        ctx.strokeStyle = "#9333EA";
        ctx.lineWidth = 6 * scaleFactor;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.shadowBlur = 8 * scaleFactor;
        const maxIdx = zigProg * (pts.length - 1);
        ctx.beginPath();
        ctx.moveTo(pts[0][0] * scaleFactor, pts[0][1] * scaleFactor);
        for (let i = 1; i < pts.length; i++) {
          if (i <= maxIdx) {
            ctx.lineTo(pts[i][0] * scaleFactor, pts[i][1] * scaleFactor);
          } else {
            const frac = maxIdx - (i - 1);
            if (frac > 0) {
              const ix = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * frac;
              const iy = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * frac;
              ctx.lineTo(ix * scaleFactor, iy * scaleFactor);
            }
            break;
          }
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // Beat C: White lead + Magenta Pill Badge + Purple Orbital Arc
    const lead = line.length === 1 ? [] : line.slice(0, line.length === 2 ? 1 : line.length === 3 ? 2 : Math.ceil(line.length / 2));
    const pill = line.length === 1 ? line : line.slice(lead.length);
    const pillTxt = pill.map((w) => (isTelugu ? w.text : w.text.toUpperCase())).join(" ");

    const arcProg = isOutside ? 1 : easeAEOut(lineFrame / 20);
    ctx.save();
    ctx.translate(cx - 350 * scaleFactor, cy - 110 * scaleFactor);
    ctx.strokeStyle = "#A855F7";
    ctx.lineWidth = Math.max(2, 3.5 * scaleFactor);
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(168,85,247,0.55)";
    ctx.shadowBlur = 8 * scaleFactor;
    ctx.beginPath();
    const steps = 32;
    const maxS = Math.max(1, Math.round(steps * arcProg));
    for (let s = 0; s <= maxS; s++) {
      const t = s / steps;
      const u = 1 - t;
      const bx = u * u * u * 24 + 3 * u * u * t * 145 + 3 * u * t * t * 555 + t * t * t * 676;
      const by = u * u * u * 176 + 3 * u * u * t * -8 + 3 * u * t * t * -12 + t * t * t * 168;
      if (s === 0) ctx.moveTo(bx * scaleFactor, by * scaleFactor);
      else ctx.lineTo(bx * scaleFactor, by * scaleFactor);
    }
    ctx.stroke();
    ctx.restore();

    const fsLead = lead.length ? fitTextSize(ctx, lead.map((w) => (isTelugu ? w.text : w.text.toUpperCase())).join(" "), baseOrbitHero * 0.88, maxW, "800", false, F_IMPACT, minPx) : 0;
    const fsPill = fitTextSize(ctx, pillTxt, baseOrbitHero * 0.92, maxW * 0.82, "900", false, F_IMPACT, minPx);
    const yLead = cy - fsPill * 0.72 * gapScale;
    const yPill = cy + (lead.length ? fsLead * 0.36 : 0) * gapScale;

    if (lead.length) {
      ctx.font = `800 ${fsLead}px ${F_IMPACT}`;
      const gap = 12 * scaleFactor;
      const lws = lead.map((w) => (isTelugu ? w.text : w.text.toUpperCase()));
      const ws = lws.map((t) => ctx.measureText(t).width);
      let cursor = cx - (ws.reduce((a, b) => a + b, 0) + gap * Math.max(0, ws.length - 1)) / 2;
      lead.forEach((w, idx) => {
        const wStartF = Math.max(0, (w.start - lineStart) * fps);
        const wp = isOutside ? 1 : easeAEOut((lineFrame - wStartF) / 8);
        drawStyledText(ctx, lws[idx], cursor + ws[idx] / 2, yLead + (1 - wp) * 10 * scaleFactor, {
          font: F_IMPACT, sizePx: fsLead, weight: "800", fill: "#FFFFFF", alpha: wp,
        });
        cursor += ws[idx] + gap;
      });
    }

    const pillStart = pill[0]?.start ?? lineStart;
    const pScale = isOutside ? 1 : clamp(easeOutBack(((currentTime - pillStart) * fps) / 12), 0.72, 1.08);
    ctx.save();
    ctx.translate(cx, yPill);
    ctx.scale(pScale, pScale);
    ctx.font = `900 ${fsPill}px ${F_IMPACT}`;
    const pillW = Math.min(maxW, ctx.measureText(pillTxt).width + 54 * scaleFactor);
    const pillH = fsPill * (isTelugu ? 1.48 : 1.32);
    ctx.fillStyle = "#D946EF";
    ctx.shadowColor = "rgba(217,70,239,0.58)";
    ctx.shadowBlur = 18 * scaleFactor;
    drawRoundedRectPath(ctx, -pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();
    drawStyledText(ctx, pillTxt, 0, 0, {
      font: F_IMPACT, sizePx: fsPill, weight: "900", fill: "#FFFFFF",
      shadowBlur: 5 * scaleFactor, shadowOffsetY: 2 * scaleFactor, shadowAlpha: 0.65,
    });
    ctx.restore();
    ctx.restore();
    return;
  }

  // =========================================================================
  // TXTFX 1–22 (Exact Remotion AE Choreography, Shadows, Glows & Script Cascades)
  // =========================================================================
  const drawScriptOverlap = (opts: {
    mainFont: string;
    mainColor: string;
    scriptColor: string;
    glowColor: string;
    mainMult: number;
    scriptMult: number;
    subTopFrac: number;
    subAlignXOffset?: number;
    mainGlow?: boolean;
    mainBlur?: number;
    scriptBlur?: number;
    scriptDelay?: number;
    mainShine?: string;
    scriptShine?: string;
  }) => {
    const mainRaw = line.length >= 3 ? `${w0} ${w1}` : w0;
    const subRaw = line.length >= 3 ? w2 : w1;
    const mainTxt = isTelugu ? mainRaw : mainRaw.toUpperCase();
    const subTxt = isTelugu ? subRaw : (tpl === "txt17" ? subRaw : subRaw.toLowerCase());
    const fsMain = fitTextSize(ctx, mainTxt, baseHero * opts.mainMult, maxW, "900", false, opts.mainFont, minPx);
    const mainY = cy - (subTxt ? fsMain * 0.08 : 0);
    const pMain = isOutside ? 1 : easeAEOut(lineFrame / 22);
    const mainScale = tpl === "txt7" ? 1.14 - 0.14 * pMain : 0.92 + 0.08 * pMain;

    if (isOutside || lineFrame >= 16) {
      drawStyledText(ctx, mainTxt, cx, mainY, {
        font: opts.mainFont, sizePx: fsMain, weight: "900", fill: opts.mainColor,
        glowColor: opts.mainGlow ? opts.mainColor : undefined,
        glowBlur: opts.mainGlow ? glow * 0.85 : 0,
        scaleX: mainScale, scaleY: mainScale,
        shinePhase: opts.mainShine ? shinePhase : undefined, shineColor: opts.mainShine,
        shadowBlur: 18 * scaleFactor, shadowOffsetY: 6 * scaleFactor,
      });
    } else {
      drawRandomRevealText(ctx, mainTxt, cx, mainY, {
        font: opts.mainFont, sizePx: fsMain, fill: opts.mainColor,
        glowColor: opts.mainGlow ? opts.mainColor : undefined,
        glowBlur: opts.mainGlow ? glow * 0.85 : 0,
        lineFrame, spread: 6, dur: 9, blur: opts.mainBlur ?? 0, intensity, scale: mainScale,
      });
    }

    if (subTxt) {
      const fsSub = fitTextSize(ctx, subTxt, baseHero * opts.scriptMult, maxW * 0.92, isTelugu ? "600" : "400", false, F_SCRIPT, minPx);
      const subY = mainY + fsMain * (isTelugu ? 0.72 : opts.subTopFrac);
      const subX = cx + (opts.subAlignXOffset ?? 0);
      if (isOutside || lineFrame >= 22) {
        drawStyledText(ctx, subTxt, subX, subY, {
          font: F_SCRIPT, sizePx: fsSub, weight: isTelugu ? "600" : "400", fill: opts.scriptColor,
          glowColor: opts.glowColor, glowBlur: Math.max(10 * scaleFactor, glow * 0.9),
          shinePhase: opts.scriptShine ? shinePhase : undefined, shineColor: opts.scriptShine,
          shadowBlur: 14 * scaleFactor, shadowOffsetY: 4 * scaleFactor,
        });
      } else {
        drawRampCharsText(ctx, subTxt, subX, subY, {
          font: F_SCRIPT, sizePx: fsSub, weight: isTelugu ? "600" : "400", fill: opts.scriptColor,
          glowColor: opts.glowColor, glowBlur: Math.max(10 * scaleFactor, glow * 0.9),
          lineFrame, delay: opts.scriptDelay ?? 4, step: 1.5, dur: 14,
          startScale: 0.72, blur: opts.scriptBlur ?? 7, intensity, scaleFactor,
        });
      }
    }
  };

  const drawStack3 = (
    topFont: string,
    heroFont: string,
    topColor: string,
    heroColor: string,
    glowColor: string,
    topMult: number,
    heroMult: number,
    opts?: {
      topItalic?: boolean;
      heroItalic?: boolean;
      heroShine?: string;
      heroRotateDeg?: number;
      echoColor?: string;
      topScaleX?: number;
      overlap?: boolean;
      lowerCorners?: boolean;
      heroAnim?: "rotate" | "random" | "sweepLeft" | "sweepRight" | "drop" | "wipe" | "ramp" | "spring";
      topAnim?: "blurSlideX" | "blurSlideY" | "random" | "ramp" | "blur";
      trackSettle?: boolean;
    }
  ) => {
    const t0 = isTelugu ? w0 : (opts?.lowerCorners ? w0.toLowerCase() : w0.toUpperCase());
    const t1 = isTelugu ? w1 : w1.toUpperCase();
    const t2 = isTelugu ? w2 : (opts?.lowerCorners ? w2.toLowerCase() : w2.toUpperCase());

    if (opts?.echoColor && (t1 || t0)) {
      const echoTxt = (t1 || t0).toUpperCase();
      const fsEcho = fitTextSize(ctx, echoTxt, baseHero * 2.2, width * 0.94, "900", false, heroFont, minPx);
      const echoScale = isOutside ? 1.08 : 0.92 + 0.2 * easeAEOut(lineFrame / 38);
      drawStyledText(ctx, echoTxt, cx, cy, {
        font: heroFont, sizePx: fsEcho, fill: opts.echoColor,
        scaleX: echoScale, scaleY: echoScale, shadowAlpha: 0, alpha: isOutside ? 1 : easeAEOut(lineFrame / 16),
      });
    }

    const fs0 = t0 ? fitTextSize(ctx, t0, baseHero * topMult, maxW, "900", Boolean(opts?.topItalic), topFont, minPx) : 0;
    const fs1 = t1 ? fitTextSize(ctx, t1, baseHero * heroMult, maxW, "900", Boolean(opts?.heroItalic), heroFont, minPx) : 0;
    const fs2 = t2 ? fitTextSize(ctx, t2, baseHero * topMult, maxW, "900", Boolean(opts?.topItalic), topFont, minPx) : 0;
    const mult = (opts?.overlap ? 0.68 : 0.98) * gapScale;
    const y0 = t1 ? cy - (fs0 * 0.44 + fs1 * 0.44) * mult : cy;
    const y2 = t1 ? cy + (fs1 * 0.44 + fs2 * 0.44) * mult : cy;
    const trackPx = opts?.trackSettle && !isOutside ? (1 - easeAEOut(lineFrame / 18)) * 0.2 * fs1 * intensity : 0;

    const drawSide = (txt: string, side: -1 | 1, yy: number, fs: number, delay: number) => {
      const xx = cx + (opts?.lowerCorners ? side * maxW * 0.16 : 0);
      if (isOutside || lineFrame >= 18) {
        drawStyledText(ctx, txt, xx, yy, {
          font: topFont, sizePx: fs, weight: "900", italic: opts?.topItalic, fill: topColor,
          scaleX: opts?.topScaleX, letterSpacingPx: trackPx,
          glowColor: tpl === "txt14" ? "#FFFFFF" : undefined, glowBlur: tpl === "txt14" ? glow : 0,
        });
        return;
      }
      const p = easeAEOut((lineFrame - delay) / 14);
      if (opts?.topAnim === "random") {
        drawRandomRevealText(ctx, txt, xx, yy, {
          font: topFont, sizePx: fs, italic: opts?.topItalic, fill: topColor,
          lineFrame, delay, spread: 7, dur: 9, seed: side < 0 ? 54 : 29, scaleX: opts?.topScaleX,
        });
      } else if (opts?.topAnim === "ramp") {
        drawRampCharsText(ctx, txt, xx, yy, {
          font: topFont, sizePx: fs, weight: "900", italic: opts?.topItalic, fill: topColor,
          lineFrame, delay, step: 1.4, dur: 12, startScale: 0.78, blur: 5, intensity, scaleFactor,
        });
      } else if (opts?.topAnim === "blurSlideX") {
        drawStyledText(ctx, txt, xx + side * (1 - p) * 34 * scaleFactor * intensity, yy, {
          font: topFont, sizePx: fs, weight: "900", italic: opts?.topItalic, fill: topColor,
          scaleX: opts?.topScaleX, alpha: p, blurPx: (1 - p) * 8 * intensity,
        });
      } else if (opts?.topAnim === "blur") {
        drawStyledText(ctx, txt, xx, yy, {
          font: topFont, sizePx: fs, weight: "900", italic: opts?.topItalic, fill: topColor,
          alpha: p, blurPx: (1 - p) * 14 * intensity,
          glowColor: "#FFFFFF", glowBlur: glow,
        });
      } else {
        drawStyledText(ctx, txt, xx, yy + side * (1 - p) * 26 * scaleFactor * intensity, {
          font: topFont, sizePx: fs, weight: "900", italic: opts?.topItalic, fill: topColor,
          scaleX: opts?.topScaleX, letterSpacingPx: trackPx, alpha: p,
          blurPx: (1 - p) * 4 * intensity,
        });
      }
    };

    if (t0) drawSide(t0, -1, y0, fs0, 2);
    if (t2) drawSide(t2, 1, y2, fs2, 4);

    if (t1) {
      const heroGlow = Math.max(8 * scaleFactor, glow * 0.85);
      if (isOutside || lineFrame >= 19) {
        drawStyledText(ctx, t1, cx, cy, {
          font: heroFont, sizePx: fs1, weight: "900", italic: opts?.heroItalic, fill: heroColor,
          glowColor, glowBlur: heroGlow, letterSpacingPx: trackPx * 0.8,
          scaleX: opts?.topScaleX ? 1.18 : 1,
          rotateRad: opts?.heroRotateDeg ? (opts.heroRotateDeg * Math.PI) / 180 : 0,
          shinePhase, shineColor: opts?.heroShine || "#FFFFFF",
        });
      } else if (opts?.heroAnim === "rotate") {
        drawRotateCharsText(ctx, t1, cx, cy, {
          font: heroFont, sizePx: fs1, fill: heroColor, glowColor, glowBlur: heroGlow * 0.7,
          lineFrame, delay: 1, step: 1.5, dur: 13, fromDeg: 30, fromY: 24, fromX: 16, intensity, scaleFactor,
        });
      } else if (opts?.heroAnim === "random") {
        drawRandomRevealText(ctx, t1, cx, cy, {
          font: heroFont, sizePx: fs1, fill: heroColor, glowColor, glowBlur: heroGlow,
          lineFrame, spread: 7, dur: 9, intensity,
        });
      } else if (opts?.heroAnim === "wipe") {
        drawStyledText(ctx, t1, cx, cy, {
          font: heroFont, sizePx: fs1, weight: "900", italic: opts?.heroItalic, fill: heroColor,
          clipRevealFrac: easeAEOut((lineFrame - 3) / 16), shinePhase, shineColor: opts?.heroShine,
        });
      } else {
        const p = easeOutBack(lineFrame / 14);
        const pE = easeAEOut(lineFrame / 14);
        const dx = opts?.heroAnim === "sweepRight" ? (1 - p) * 90 * scaleFactor : opts?.heroAnim === "sweepLeft" ? -(1 - p) * 70 * scaleFactor : 0;
        const dy = opts?.heroAnim === "drop" ? (1 - p) * -42 * scaleFactor : 0;
        const sc = opts?.heroAnim === "spring" ? 0.82 + 0.18 * p : opts?.heroAnim === "drop" ? 1.18 - 0.18 * p : 1;
        drawStyledText(ctx, t1, cx + dx, cy + dy, {
          font: heroFont, sizePx: fs1, weight: "900", italic: opts?.heroItalic, fill: heroColor,
          glowColor, glowBlur: heroGlow, letterSpacingPx: trackPx * 0.8,
          alpha: clamp(pE * 1.4, 0, 1), scaleX: (opts?.topScaleX ? 1.18 : 1) * sc, scaleY: sc,
          rotateRad: opts?.heroRotateDeg ? (opts.heroRotateDeg * Math.PI) / 180 : 0,
          shinePhase, shineColor: opts?.heroShine || "#FFFFFF",
        });
      }
    }
  };

  switch (tpl) {
    case "txt1":
      drawStack3(F_INTER, F_AKIRA, "#FFFFFF", "#00BDFF", "#00BDFF", 0.9, 1.02, {
        heroShine: "#E0F7FF", topAnim: "random", heroAnim: "spring",
      });
      break;
    case "txt2":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#FF0000", "#FF0000", 0.48, 1.24, {
        heroShine: "#FFD6D6", topAnim: "blurSlideY", heroAnim: "drop",
      });
      break;
    case "txt3":
      drawStack3(F_LATO, F_IMPACT, "#FFFFFF", "#FF0000", "#FF0000", 0.82, 1.22, {
        topItalic: true, heroShine: "#FFE4E6", topAnim: "blurSlideX", heroAnim: "rotate",
      });
      break;
    case "txt4":
      drawStack3(F_IMPACT, F_AKIRA, "#FFFFFF", "#FFFFFF", "#FFFFFF", 0.82, 0.88, {
        echoColor: "rgba(255,255,255,0.16)", topScaleX: 1.15, heroShine: "#E0F2FE",
        topAnim: "blurSlideY", heroAnim: "rotate",
      });
      break;
    case "txt5":
      drawScriptOverlap({
        mainFont: F_IMPACT, mainColor: "#FF0000", scriptColor: "#FFFFFF", glowColor: "#FFFFFF",
        mainMult: 1.32, scriptMult: 1.15, subTopFrac: 0.44, mainShine: "#FFE4E6", scriptDelay: 5,
      });
      break;
    case "txt6":
      drawStack3(F_AKIRA, F_IMPACT, "#FFFFFF", "#2E00FF", "#2E00FF", 0.68, 1.18, {
        topScaleX: 1.16, heroShine: "#C4B5FD", topAnim: "random", heroAnim: "sweepRight",
      });
      break;
    case "txt7":
      drawScriptOverlap({
        mainFont: F_IMPACT, mainColor: "#FF0000", scriptColor: "#FFFFFF", glowColor: "#FF0000",
        mainMult: 1.36, scriptMult: 0.82, subTopFrac: 0.56, mainGlow: true, mainBlur: 4, mainShine: "#FFE4E6", scriptDelay: 5,
      });
      break;
    case "txt8":
      drawScriptOverlap({
        mainFont: F_PLAYFAIR, mainColor: "#FF0000", scriptColor: "#FFFFFF", glowColor: "#A200FF",
        mainMult: 1.15, scriptMult: 1.15, subTopFrac: 0.14, mainBlur: 6, scriptBlur: 12, mainShine: "#FFE4E6", scriptShine: "#E9D5FF", scriptDelay: 4,
      });
      break;
    case "txt9":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#387EFF", "#387EFF", 0.9, 1.18, {
        overlap: true, heroShine: "#E0F2FE", topAnim: "ramp", heroAnim: "random",
      });
      break;
    case "txt10": {
      const combined = line.map((w) => (isTelugu ? w.text : w.text.toUpperCase())).join(" ");
      const fsEcho = fitTextSize(ctx, combined, baseHero * 2.0, width * 0.94, "900", false, F_IMPACT, minPx);
      drawStyledText(ctx, combined, cx, cy, {
        font: F_IMPACT, sizePx: fsEcho, fill: "rgba(192,0,255,0.12)", shadowAlpha: 0,
      });
      const fs = fitTextSize(ctx, combined, baseHero * 1.12, maxW, "900", false, F_IMPACT, minPx);
      ctx.font = `900 ${fs}px ${F_IMPACT}`;
      const gap = fs * 0.24;
      const ws = line.map((w) => (isTelugu ? w.text : w.text.toUpperCase()));
      const widths = ws.map((t) => ctx.measureText(t).width);
      let cursor = cx - (widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, ws.length - 1)) / 2;
      ws.forEach((txt, i) => {
        const isFirst = i === 0;
        const sc = isOutside ? 1 : 0.92 + 0.08 * easeAEOut(lineFrame / 28);
        if (isOutside || lineFrame >= 16) {
          drawStyledText(ctx, txt, cursor + widths[i] / 2, cy, {
            font: F_IMPACT, sizePx: fs, fill: isFirst ? "#E879F9" : "#FFFFFF",
            glowColor: isFirst ? "#C000FF" : "#FFFFFF", glowBlur: isFirst ? glow : 12 * scaleFactor,
            scaleX: sc, scaleY: sc, shinePhase, shineColor: isFirst ? "#FAE8FF" : "#E0F2FE",
          });
        } else {
          drawRandomRevealText(ctx, txt, cursor + widths[i] / 2, cy, {
            font: F_IMPACT, sizePx: fs, fill: isFirst ? "#E879F9" : "#FFFFFF",
            glowColor: isFirst ? "#C000FF" : "#FFFFFF", glowBlur: isFirst ? glow : 12 * scaleFactor,
            lineFrame, delay: i * 3, spread: 7, dur: 9, scale: sc,
          });
        }
        cursor += widths[i] + gap;
      });
      break;
    }
    case "txt11":
      drawStack3(F_PLAYFAIR, F_PLAYFAIR, "#FFFFFF", "#FF0006", "#FF0006", 0.48, 1.28, {
        lowerCorners: true, heroShine: "#FFE4E6", topAnim: "blurSlideX",
      });
      break;
    case "txt12": {
      const bottom = [w1, w2].filter(Boolean).join(" ");
      const t0 = isTelugu ? w0 : w0.toUpperCase();
      const tb = isTelugu ? bottom : bottom.toUpperCase();
      const fs0 = t0 ? fitTextSize(ctx, t0, baseHero * 1.08, maxW, "900", false, F_IMPACT, minPx) : 0;
      const fsB = tb ? fitTextSize(ctx, tb, baseHero * 1.18, maxW, "900", false, F_IMPACT, minPx) : 0;
      const yTop = cy - (tb ? fsB * 0.46 * gapScale : 0);
      const yBot = cy + (t0 ? fs0 * 0.46 * gapScale : 0);
      if (t0) {
        if (isOutside || lineFrame >= 16) {
          drawStyledText(ctx, t0, cx, yTop, {
            font: F_IMPACT, sizePx: fs0, fill: "#FFD200", glowColor: "#FFD200", glowBlur: glow * 0.85,
            shinePhase, shineColor: "#FEF9C3",
          });
        } else {
          drawRampCharsText(ctx, t0, cx, yTop, {
            font: F_IMPACT, sizePx: fs0, weight: "900", fill: "#FFD200", glowColor: "#FFD200", glowBlur: glow * 0.85,
            lineFrame, delay: 0, step: 1.5, dur: 11, startScale: 0.86, blur: 4, intensity, scaleFactor,
          });
        }
      }
      if (tb) {
        if (isOutside || lineFrame >= 18) {
          drawStyledText(ctx, tb, cx, yBot, {
            font: F_IMPACT, sizePx: fsB, fill: "#FF0000", shinePhase, shineColor: "#FFE4E6",
          });
        } else {
          drawRampCharsText(ctx, tb, cx, yBot, {
            font: F_IMPACT, sizePx: fsB, weight: "900", fill: "#FF0000",
            lineFrame, delay: 4, step: 1.3, dur: 12, startScale: 0.88, blur: 3, intensity, scaleFactor,
          });
        }
      }
      break;
    }
    case "txt13":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#01FF00", "#01FF00", 1.0, 1.18, {
        overlap: true, heroShine: "#DCFCE7", topAnim: "blurSlideX", heroAnim: "random",
      });
      break;
    case "txt14":
      drawStack3(F_AKIRA, F_AKIRA, "#FFFFFF", "#00FF36", "#00FF36", 1.04, 1.12, {
        overlap: true, heroRotateDeg: 16, heroShine: "#DCFCE7", topAnim: "blur",
      });
      break;
    case "txt15":
      drawScriptOverlap({
        mainFont: F_PLAYFAIR, mainColor: "#FFFFFF", scriptColor: "#FF0000", glowColor: "#FF0000",
        mainMult: 0.96, scriptMult: 1.18, subTopFrac: 0.54, subAlignXOffset: -maxW * 0.08,
        mainShine: "#FFFFFF", scriptShine: "#FFE4E6", scriptDelay: 6,
      });
      break;
    case "txt16":
      drawStack3(F_SCRIPT, F_IMPACT, "#FFA000", "#FFA000", "#FFA000", 0.72, 1.32, {
        lowerCorners: true, overlap: true, heroShine: "#FEF3C7", topAnim: "blurSlideX", heroAnim: "rotate",
      });
      break;
    case "txt17": {
      const t0 = isTelugu ? w0 : w0.toUpperCase();
      const t2 = isTelugu ? w2 : w2.toUpperCase();
      const fs0 = t0 ? fitTextSize(ctx, t0, baseHero * 0.96, maxW, "900", false, F_IMPACT, minPx) : 0;
      const fs2 = t2 ? fitTextSize(ctx, t2, baseHero * 0.96, maxW, "900", false, F_IMPACT, minPx) : 0;
      const p0 = isOutside ? 1 : easeAEOut(lineFrame / 14);
      const p2 = isOutside ? 1 : easeAEOut((lineFrame - 3) / 14);
      if (t0) drawStyledText(ctx, t0, cx - maxW * 0.14 - (1 - p0) * 24 * scaleFactor, cy - fs0 * 0.52 * gapScale, { font: F_IMPACT, sizePx: fs0, fill: "#FFFFFF", alpha: p0 });
      if (t2) drawStyledText(ctx, t2, cx + maxW * 0.14 + (1 - p2) * 24 * scaleFactor, cy + fs2 * 0.52 * gapScale, { font: F_IMPACT, sizePx: fs2, fill: "#FFFFFF", alpha: p2 });
      if (w1) {
        const fs1 = fitTextSize(ctx, w1, baseHero * 1.38, maxW * 0.92, isTelugu ? "600" : "400", false, F_SCRIPT, minPx);
        const p1 = isOutside ? 1 : easeAEOut((lineFrame - 2) / 16);
        drawStyledText(ctx, w1, cx, cy, {
          font: F_SCRIPT, sizePx: fs1, weight: isTelugu ? "600" : "400", fill: "#0067FF",
          glowColor: "#0067FF", glowBlur: Math.max(10 * scaleFactor, glow * 0.85),
          rotateRad: (-5 * Math.PI) / 180, scaleX: 0.9 + 0.1 * p1, scaleY: 0.9 + 0.1 * p1,
          shinePhase, shineColor: "#E0F7FF",
        });
      }
      break;
    }
    case "txt18":
      drawStack3(F_IMPACT, F_IMPACT, "#EB9AFF", "#EA00FF", "#EA00FF", 0.82, 1.24, {
        heroShine: "#FAE8FF", trackSettle: true,
      });
      break;
    case "txt19":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#FF0000", "#FF0000", 0.98, 1.18, {
        overlap: true, heroShine: "#FFE4E6", topAnim: "blurSlideY", heroAnim: "drop",
      });
      break;
    case "txt20":
      drawScriptOverlap({
        mainFont: F_IMPACT, mainColor: "#FFFFFF", scriptColor: "#FF0000", glowColor: "#FF0000",
        mainMult: 1.12, scriptMult: 1.16, subTopFrac: 0.14, scriptShine: "#FFE4E6", scriptDelay: 4,
      });
      break;
    case "txt21":
      drawStack3(F_INTER, F_INTER, "#FFFFFF", "#4A35FF", "#4A35FF", 0.8, 1.24, {
        topItalic: true, heroItalic: true, overlap: true, heroShine: "#E0E7FF",
        topAnim: "ramp", heroAnim: "sweepLeft",
      });
      break;
    case "txt22":
      drawStack3(F_INTER, F_INTER, "#FFFFFF", "#FFFFFF", "#FFFFFF", 0.88, 0.72, {
        topItalic: true, heroItalic: true, echoColor: "rgba(255,255,255,0.12)",
        heroShine: "#E0F2FE", topAnim: "blurSlideY", heroAnim: "wipe",
      });
      break;
    default: {
      // Dedicated faithful Canvas 2D renderers for all 20 Fluxo (fc-*) and 10 Promo (pr-*) templates
      const F_BEBAS = buildFontStack("Bebas Neue", "display", isTelugu, userFont);
      const F_MONTS = buildFontStack("Montserrat", "display", isTelugu, userFont);
      const F_JAKARTA = buildFontStack("Plus Jakarta Sans", "display", isTelugu, userFont);
      const F_CAVEAT = buildFontStack("Caveat", "script", isTelugu, userFont);
      const wordsTxt = line.map((w) => w.text);
      const fullTxt = wordsTxt.join(" ");
      const topTxt = wordsTxt.length >= 2 ? wordsTxt[0] : "";
      const heroTxt = wordsTxt.length >= 2 ? wordsTxt.slice(1).join(" ") : wordsTxt[0] || "";
      const pReveal = isOutside ? 1 : easeAEOut(lineFrame / 14);
      const pPop = isOutside ? 1 : easeOutBack(lineFrame / 14);
      const baseNonTxt = Math.round((style.fontSize || 48) * scaleFactor * 1.48);

      const activeIdx = Math.max(
        0,
        line.findIndex((w, i) => {
          const next = line[i + 1];
          return currentTime >= w.start && currentTime < (next ? next.start : lineEnd + 0.35);
        })
      );

      const drawGradientHero = (
        txt: string,
        font: string,
        sizePx: number,
        yy: number,
        stops: string[],
        glowCol: string,
        italic = false,
        weight = "900",
        horizontal = false
      ) => {
        if (!txt) return;
        ctx.save();
        ctx.translate(cx, yy);
        const sc = 0.88 + 0.12 * pPop;
        ctx.scale(sc, sc);
        ctx.font = `${italic ? "italic " : ""}${weight} ${sizePx}px ${font}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const textW = Math.max(40, ctx.measureText(txt).width);
        const grad = horizontal
          ? ctx.createLinearGradient(-textW * 0.5, 0, textW * 0.5, 0)
          : ctx.createLinearGradient(0, -sizePx * 0.55, 0, sizePx * 0.55);
        stops.forEach((col, i) => {
          grad.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), col);
        });
        ctx.globalAlpha *= pReveal;
        // Shadow pass
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = Math.max(10 * scaleFactor, sizePx * 0.16);
        ctx.shadowOffsetY = Math.max(4 * scaleFactor, sizePx * 0.055);
        ctx.fillStyle = stops[stops.length - 1];
        ctx.fillText(txt, 0, 0);
        // Colored bloom glow pass
        ctx.shadowOffsetY = 0;
        ctx.shadowColor = hexToRgba(glowCol, 0.72);
        ctx.shadowBlur = Math.max(10 * scaleFactor, glow * 0.9);
        ctx.fillStyle = stops[0];
        ctx.fillText(txt, 0, 0);
        // Crisp gradient core
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.fillStyle = grad;
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      };

      const drawPromoTwoLine = (
        lead: string,
        hero: string,
        heroFont: string,
        stops: string[],
        glowCol: string,
        opts?: {
          upper?: boolean;
          heroItalic?: boolean;
          leadNormal?: boolean;
          leadFont?: string;
          leadAlignLeft?: boolean;
          diamonds?: boolean;
          heroMult?: number;
          leadMult?: number;
          heroWeight?: string;
          horizontal?: boolean;
        }
      ) => {
        const hText = opts?.upper ? (isTelugu ? hero : hero.toUpperCase()) : hero;
        const lFont = opts?.leadFont ?? F_INTER;
        const lSize = lead
          ? fitTextSize(ctx, lead, baseNonTxt * (opts?.leadMult ?? 0.68), maxW, "700", !opts?.leadNormal, lFont, minPx)
          : 0;
        const hSize = fitTextSize(ctx, hText, baseNonTxt * (opts?.heroMult ?? 1.38), maxW, opts?.heroWeight ?? "900", Boolean(opts?.heroItalic), heroFont, minPx);
        const yLead = cy - (hSize * 0.44 + lSize * 0.36) * gapScale;
        const yHero = lead ? cy + lSize * 0.32 * gapScale : cy;
        if (lead || opts?.diamonds) {
          const leadCore = lead ? (opts?.upper && opts?.diamonds ? (isTelugu ? lead : lead.toUpperCase()) : lead) : "";
          const leadDisplay = opts?.diamonds ? (leadCore ? `${leadCore}  ◆◆◆` : "◆◆◆") : leadCore;
          ctx.font = `${opts?.leadNormal ? "" : "italic "}800 ${lSize || Math.round(baseNonTxt * 0.46)}px ${lFont}`;
          const heroMeasW = (() => {
            ctx.font = `${opts?.heroItalic ? "italic " : ""}${opts?.heroWeight ?? "900"} ${hSize}px ${heroFont}`;
            return ctx.measureText(hText).width;
          })();
          ctx.font = `${opts?.leadNormal ? "" : "italic "}800 ${lSize || Math.round(baseNonTxt * 0.46)}px ${lFont}`;
          const leadMeasW = ctx.measureText(leadDisplay).width;
          const leadX = opts?.leadAlignLeft ? cx - heroMeasW * 0.5 + leadMeasW * 0.5 : cx;
          drawStyledText(ctx, leadDisplay, leadX, yLead + (1 - pReveal) * 10 * scaleFactor, {
            font: lFont,
            sizePx: lSize || Math.round(baseNonTxt * 0.46),
            weight: "800",
            italic: !opts?.leadNormal,
            fill: opts?.diamonds && !leadCore ? "#34D399" : "#FFFFFF",
            glowColor: opts?.diamonds ? "#34D399" : undefined,
            glowBlur: opts?.diamonds ? glow * 0.6 : 0,
            alpha: pReveal,
          });
        }
        drawGradientHero(hText, heroFont, hSize, yHero, stops, glowCol, Boolean(opts?.heroItalic), opts?.heroWeight ?? "900", Boolean(opts?.horizontal));
      };

      const drawOverlapScript = (
        mainTxt: string,
        subTxt: string,
        mainFont: string,
        scriptFont: string,
        mainCol: string,
        subCol: string,
        glowCol: string,
        opts?: { mainMult?: number; subMult?: number; subYOff?: number; subRotateDeg?: number }
      ) => {
        const fsMain = fitTextSize(ctx, mainTxt, baseNonTxt * (opts?.mainMult ?? 1.4), maxW, "900", false, mainFont, minPx);
        drawStyledText(ctx, mainTxt, cx, cy, {
          font: mainFont,
          sizePx: fsMain,
          weight: "900",
          fill: mainCol,
          glowColor: mainCol,
          glowBlur: Math.max(8 * scaleFactor, glow * 0.65),
          alpha: pReveal,
          shinePhase,
          shineColor: "#FFFFFF",
        });
        if (subTxt) {
          const fsSub = fitTextSize(ctx, subTxt, baseNonTxt * (opts?.subMult ?? 1.35), maxW * 0.92, isTelugu ? "600" : "400", false, scriptFont, minPx);
          drawStyledText(ctx, subTxt, cx, cy + (opts?.subYOff ?? fsMain * 0.34), {
            font: scriptFont,
            sizePx: fsSub,
            weight: isTelugu ? "600" : "700",
            fill: subCol,
            glowColor: glowCol,
            glowBlur: Math.max(8 * scaleFactor, glow * 0.8),
            rotateRad: ((opts?.subRotateDeg ?? -4) * Math.PI) / 180,
            scaleX: 0.88 + 0.12 * pPop,
            scaleY: 0.88 + 0.12 * pPop,
            alpha: pReveal,
          });
        }
      };

      const lo = (s: string) => (isTelugu ? s : s.toLowerCase());
      const up = (s: string) => (isTelugu ? s : s.toUpperCase());

      // --- 10 PROMO HOOK TEMPLATES (pr-*) ---
      if (tpl === "pr-short-form") {
        drawPromoTwoLine(topTxt, heroTxt, F_AKIRA, ["#FEF08A", "#FACC15"], "#FACC15", { upper: true, heroItalic: true, leadMult: 0.72, heroMult: 1.4 });
        break;
      }
      if (tpl === "pr-viral-edit") {
        drawPromoTwoLine(topTxt, heroTxt, F_AKIRA, ["#3B82F6", "#C084FC", "#4F46E5"], "#8B5CF6", { upper: true, heroItalic: true, leadMult: 0.7, heroMult: 1.38, horizontal: true });
        break;
      }
      if (tpl === "pr-retention") {
        drawPromoTwoLine(topTxt, heroTxt, F_PLAYFAIR, ["#F87171", "#DC2626", "#991B1B"], "#EF4444", { heroItalic: true, leadNormal: true, leadMult: 0.48, heroMult: 1.6, heroWeight: "700" });
        break;
      }
      if (tpl === "pr-attention") {
        drawPromoTwoLine(topTxt, heroTxt, F_AKIRA, ["#DCFCE7", "#4ADE80", "#16A34A"], "#4ADE80", { upper: true, heroItalic: true, leadMult: 0.68, heroMult: 1.38 });
        break;
      }
      if (tpl === "pr-glowing-text") {
        drawPromoTwoLine(topTxt, heroTxt, F_SCRIPT, ["#FEF9C3", "#FDBA74", "#EA580C"], "#FB923C", { leadNormal: true, leadFont: F_JAKARTA, leadMult: 0.9, heroMult: 1.72, heroWeight: isTelugu ? "600" : "400", horizontal: true });
        break;
      }
      if (tpl === "pr-nonstop-feeling") {
        drawPromoTwoLine(topTxt, heroTxt, F_IMPACT, ["#FFFFFF", "#6EE7B7", "#10B981"], "#34D399", { upper: true, diamonds: true, leadMult: 0.58, heroMult: 2.0 });
        break;
      }
      if (tpl === "pr-transitions") {
        drawPromoTwoLine(topTxt, heroTxt, F_AKIRA, ["#E0E7FF", "#A5B4FC", "#7C3AED"], "#818CF8", { upper: true, heroItalic: true, leadMult: 0.64, heroMult: 1.3 });
        break;
      }
      if (tpl === "pr-success") {
        drawPromoTwoLine(topTxt, heroTxt, F_AKIRA, ["#FEF9C3", "#FACC15", "#CA8A04"], "#FACC15", { upper: true, heroItalic: true, leadNormal: true, leadAlignLeft: true, leadMult: 0.64, heroMult: 1.44 });
        break;
      }
      if (tpl === "pr-infinite") {
        const fs = fitTextSize(ctx, fullTxt, baseNonTxt * 0.96, maxW, "800", false, F_JAKARTA, minPx);
        drawGradientHero(fullTxt, F_JAKARTA, fs, cy, ["#EC4899", "#A855F7", "#3B82F6"], "#A855F7", false, "800", true);
        break;
      }
      if (tpl === "pr-preset-ice") {
        drawPromoTwoLine(topTxt, heroTxt, F_PLAYFAIR, ["#F0F9FF", "#7DD3FC", "#0284C7"], "#38BDF8", { leadNormal: true, leadFont: F_JAKARTA, leadMult: 0.88, heroMult: 1.5, heroWeight: "900" });
        break;
      }

      // --- 20 FLUXO SIGNATURE TEMPLATES (fc-*) ---
      if (tpl === "fc-lyrical-pop") {
        const l1 = lo(w0);
        const l2 = lo([w1, w2].filter(Boolean).join("   "));
        const l3 = lo(wordsTxt.slice(3).join(" "));
        const rows = [l1, l2, l3].filter(Boolean);
        const longest = rows.reduce((a, b) => (a.length >= b.length ? a : b), fullTxt);
        const fs = fitTextSize(ctx, longest, baseNonTxt * 1.05, maxW, "500", false, F_INTER, minPx);
        ctx.font = `500 ${fs}px ${F_INTER}`;
        const maxRowW = Math.max(...rows.map((r) => ctx.measureText(r).width));
        const leftX = cx - maxRowW * 0.5;
        const step = fs * (isTelugu ? 1.3 : 1.12);
        rows.forEach((r, i) => {
          const rw = ctx.measureText(r).width;
          drawStyledText(ctx, r, leftX + rw * 0.5, cy + (i - (rows.length - 1) / 2) * step, {
            font: F_INTER, sizePx: fs, weight: "500", fill: style.textColor || "#FFFFFF",
            glowColor: "#FFFFFF", glowBlur: glow * 0.45, alpha: pReveal,
          });
        });
        break;
      }
      if (tpl === "fc-center-script") {
        const pre = wordsTxt.length >= 2 ? lo(w0) : "";
        const hero = lo(wordsTxt.length >= 2 ? w1 : w0);
        const post = lo(wordsTxt.slice(2).join(" "));
        const smallFs = fitTextSize(ctx, fullTxt, baseNonTxt * 0.72, maxW, "700", false, F_INTER, minPx);
        const heroFs = fitTextSize(ctx, hero, baseNonTxt * 1.55, maxW * 0.66, "700", false, F_CAVEAT, minPx);
        ctx.font = `700 ${smallFs}px ${F_INTER}`;
        const preW = pre ? ctx.measureText(pre).width : 0;
        const postW = post ? ctx.measureText(post).width : 0;
        ctx.font = `700 ${heroFs}px ${F_CAVEAT}`;
        const heroW = ctx.measureText(hero).width;
        const gap = 14 * scaleFactor;
        const totalW = (pre ? preW + gap : 0) + heroW + (post ? gap + postW : 0);
        let xCur = cx - totalW * 0.5;
        if (pre) {
          drawStyledText(ctx, pre, xCur + preW * 0.5, cy - 14 * scaleFactor, { font: F_INTER, sizePx: smallFs, weight: "700", fill: "#FFFFFF", alpha: pReveal });
          xCur += preW + gap;
        }
        drawStyledText(ctx, hero, xCur + heroW * 0.5, cy, {
          font: F_CAVEAT, sizePx: heroFs, weight: "700", fill: "#EF233C",
          glowColor: "#EF233C", glowBlur: glow, rotateRad: (-3 * Math.PI) / 180,
          scaleX: 0.85 + 0.15 * pPop, scaleY: 0.85 + 0.15 * pPop, shinePhase, shineColor: "#FFE4E6",
        });
        xCur += heroW + gap;
        if (post) {
          drawStyledText(ctx, post, xCur + postW * 0.5, cy + 18 * scaleFactor, { font: F_INTER, sizePx: smallFs, weight: "700", fill: "#FFFFFF", alpha: pReveal });
        }
        break;
      }
      if (tpl === "fc-script-lessons") {
        const top = w0;
        const bot = wordsTxt.length >= 2 ? up(wordsTxt.slice(1).join(" ")) : "";
        const fsTop = fitTextSize(ctx, top, baseNonTxt * 1.55, maxW, isTelugu ? "600" : "400", false, F_SCRIPT, minPx);
        const fsBot = bot ? fitTextSize(ctx, bot, baseNonTxt * 1.35, maxW, "400", false, F_BEBAS, minPx) : 0;
        ctx.font = `${isTelugu ? "600" : "400"} ${fsTop}px ${F_SCRIPT}`;
        const topW = ctx.measureText(top).width;
        ctx.font = `400 ${fsBot || 12}px ${F_BEBAS}`;
        const botW = bot ? ctx.measureText(bot).width : 0;
        const blockW = Math.max(topW, botW + 18 * scaleFactor);
        const leftX = cx - blockW * 0.5;
        drawStyledText(ctx, top, leftX + topW * 0.5, bot ? cy - fsBot * 0.34 * gapScale : cy, {
          font: F_SCRIPT, sizePx: fsTop, weight: isTelugu ? "600" : "400", fill: "#FFFFFF",
          glowColor: "#FFFFFF", glowBlur: glow * 0.7, alpha: pReveal,
        });
        if (bot) {
          drawStyledText(ctx, bot, leftX + 18 * scaleFactor + botW * 0.5, cy + fsTop * 0.28 * gapScale, {
            font: F_BEBAS, sizePx: fsBot, weight: "400", fill: "#EF233C",
            glowColor: "#EF233C", glowBlur: glow * 0.7, alpha: pReveal,
          });
        }
        break;
      }
      if (tpl === "fc-hand-wiggle" || tpl === "fc-hand-underline") {
        const isUnd = tpl === "fc-hand-underline";
        const wigStep = isOutside ? 0 : Math.floor((currentTime * 30) / 4);
        const ang = (((wigStep * 17) % 5) - 2) * 0.011;
        const wigY = (((wigStep * 29) % 5) - 2) * 1.1 * scaleFactor;
        const txtArr = wordsTxt.map((t) => lo(t));
        const fs = fitTextSize(ctx, txtArr.join(" "), baseNonTxt * 1.15, maxW, "700", false, F_CAVEAT, minPx);
        ctx.save();
        ctx.translate(cx, cy + wigY);
        ctx.rotate(ang);
        ctx.font = `700 ${fs}px ${F_CAVEAT}`;
        const sp = fs * 0.3;
        const ws = txtArr.map((t) => ctx.measureText(t).width);
        let xCur = -(ws.reduce((a, b) => a + b, 0) + sp * Math.max(0, txtArr.length - 1)) / 2;
        txtArr.forEach((t, i) => {
          drawStyledText(ctx, t, xCur + ws[i] / 2, 0, {
            font: F_CAVEAT, sizePx: fs, weight: "700", fill: "#FFFFFF",
            glowColor: "#FFFFFF", glowBlur: 8 * scaleFactor,
          });
          if (isUnd && i === activeIdx) {
            ctx.save();
            ctx.strokeStyle = "#EF4444";
            ctx.lineWidth = Math.max(4, 5 * scaleFactor);
            ctx.lineCap = "round";
            const drawLen = ws[i] * clamp(easeAEOut((lineFrame - i * 2) / 10), 0.15, 1);
            ctx.beginPath();
            ctx.moveTo(xCur, fs * 0.44);
            ctx.quadraticCurveTo(xCur + drawLen * 0.5, fs * 0.32, xCur + drawLen, fs * 0.44);
            ctx.stroke();
            ctx.restore();
          }
          xCur += ws[i] + sp;
        });
        ctx.restore();
        break;
      }
      if (tpl === "fc-red-signature") {
        const base = wordsTxt.length > 1 ? wordsTxt.slice(0, wordsTxt.length - 1).join(" ") : w0;
        const ov = wordsTxt.length > 1 ? wordsTxt[wordsTxt.length - 1] : "";
        drawOverlapScript(up(base), ov, F_IMPACT, F_SCRIPT, "#DC2626", "#FFFFFF", "#FFFFFF", { mainMult: 1.38, subMult: 1.32, subYOff: 16 * scaleFactor, subRotateDeg: -4 });
        break;
      }
      if (tpl === "fc-glow-caps") {
        const mid = Math.ceil(wordsTxt.length / 2);
        const l1 = up(wordsTxt.slice(0, mid).join(" "));
        const l2 = up(wordsTxt.slice(mid).join(" "));
        const fs = fitTextSize(ctx, l1.length >= l2.length ? l1 : l2, baseNonTxt * 1.18, maxW, "800", false, F_MONTS, minPx);
        const step = fs * (isTelugu ? 1.28 : 1.06);
        drawStyledText(ctx, l1, cx, l2 ? cy - step * 0.5 : cy, { font: F_MONTS, sizePx: fs, weight: "800", fill: "#FFFFFF", glowColor: "#FFFFFF", glowBlur: glow, letterSpacingPx: 2 * scaleFactor, shinePhase, shineColor: "#E0F2FE" });
        if (l2) drawStyledText(ctx, l2, cx, cy + step * 0.5, { font: F_MONTS, sizePx: fs, weight: "800", fill: "#FFFFFF", glowColor: "#FFFFFF", glowBlur: glow, letterSpacingPx: 2 * scaleFactor, shinePhase, shineColor: "#E0F2FE" });
        break;
      }
      if (tpl === "fc-italic-glow") {
        const txtArr = wordsTxt.map((t) => lo(t));
        const fs = fitTextSize(ctx, txtArr.join(" "), baseNonTxt * 1.25, maxW, "800", true, F_INTER, minPx);
        ctx.font = `italic 800 ${fs}px ${F_INTER}`;
        const sp = fs * 0.32;
        const ws = txtArr.map((t) => ctx.measureText(t).width);
        let xCur = cx - (ws.reduce((a, b) => a + b, 0) + sp * Math.max(0, txtArr.length - 1)) / 2;
        txtArr.forEach((t, i) => {
          drawStyledText(ctx, t, xCur + ws[i] / 2, cy, {
            font: F_INTER, sizePx: fs, weight: "800", italic: true, fill: "#FFFFFF",
            glowColor: "#FFFFFF", glowBlur: glow, alpha: pReveal * (i <= activeIdx ? 1 : 0.72),
          });
          xCur += ws[i] + sp;
        });
        break;
      }
      if (tpl === "fc-mint-pop" || tpl === "fc-back-green") {
        const isMint = tpl === "fc-mint-pop";
        const lead = wordsTxt.length >= 2 ? lo(w0) : "";
        const heroRaw = wordsTxt.length >= 2 ? w1 : w0;
        const hero = isMint ? lo(heroRaw) : up(heroRaw);
        const tail = w2 ? lo(w2) : "";
        const lFont = isMint ? F_IMPACT : F_AKIRA;
        const fsH = fitTextSize(ctx, hero, baseNonTxt * (isMint ? 2.05 : 1.52), maxW, "900", false, lFont, minPx);
        const fsS = fitTextSize(ctx, lead || tail || hero, baseNonTxt * (isMint ? 0.78 : 0.62), maxW, isMint ? "800" : "600", false, F_INTER, minPx);
        ctx.font = `900 ${fsH}px ${lFont}`;
        const hW = Math.max(ctx.measureText(hero).width, maxW * 0.56);
        if (lead) {
          ctx.font = `${isMint ? "800" : "600"} ${fsS}px ${F_INTER}`;
          const lW = ctx.measureText(lead).width;
          drawStyledText(ctx, lead, cx - hW * 0.5 + lW * 0.5, cy - fsH * 0.5 * gapScale, { font: F_INTER, sizePx: fsS, weight: isMint ? "800" : "600", fill: "#FFFFFF", alpha: pReveal });
        }
        drawStyledText(ctx, hero, cx, cy, { font: lFont, sizePx: fsH, weight: "900", fill: "#22C55E", glowColor: "#22C55E", glowBlur: glow, shinePhase, shineColor: "#DCFCE7", scaleX: 0.85 + 0.15 * pPop, scaleY: 0.85 + 0.15 * pPop });
        if (tail) {
          ctx.font = `${isMint ? "800" : "600"} ${fsS}px ${F_INTER}`;
          const tW = ctx.measureText(tail).width;
          drawStyledText(ctx, tail, cx + hW * 0.5 - tW * 0.5, cy + fsH * 0.5 * gapScale, { font: F_INTER, sizePx: fsS, weight: isMint ? "800" : "600", fill: "#FFFFFF", alpha: pReveal });
        }
        break;
      }
      if (tpl === "fc-paper-tags") {
        const palette = ["#A05A38", "#7C4426", "#9A5B37", "#8B4E2F"];
        const tilts = [-0.061, 0.038, -0.036, 0.052];
        const fs = fitTextSize(ctx, fullTxt, baseNonTxt * 0.94, maxW * 1.1, "800", false, F_JAKARTA, minPx);
        ctx.font = `800 ${fs}px ${F_JAKARTA}`;
        const padX = 18 * scaleFactor;
        const padY = 8 * scaleFactor;
        const gapX = 10 * scaleFactor;
        const gapY = 12 * scaleFactor;
        const bh = fs + padY * 2;
        // Wrap tags neatly onto multiple rows so long lines never clip off 9:16 edges
        const rows: Array<Array<{ text: string; bw: number; idx: number }>> = [];
        let curRow: Array<{ text: string; bw: number; idx: number }> = [];
        let curW = 0;
        wordsTxt.forEach((t, idx) => {
          const bw = ctx.measureText(t).width + padX * 2;
          if (curRow.length && curW + gapX + bw > maxW) {
            rows.push(curRow);
            curRow = [{ text: t, bw, idx }];
            curW = bw;
          } else {
            curW += (curRow.length ? gapX : 0) + bw;
            curRow.push({ text: t, bw, idx });
          }
        });
        if (curRow.length) rows.push(curRow);
        const totalH = rows.length * bh + (rows.length - 1) * gapY;
        rows.forEach((row, rIdx) => {
          const rowW = row.reduce((a, b) => a + b.bw, 0) + gapX * Math.max(0, row.length - 1);
          let curX = cx - rowW * 0.5;
          const ry = cy - totalH * 0.5 + bh * 0.5 + rIdx * (bh + gapY);
          row.forEach(({ text, bw, idx }) => {
            const bx = curX + bw * 0.5;
            ctx.save();
            ctx.translate(bx, ry);
            ctx.rotate(tilts[idx % tilts.length]);
            const sc = idx === activeIdx ? 1.06 : 1;
            ctx.scale(sc, sc);
            ctx.fillStyle = palette[idx % palette.length];
            ctx.shadowColor = "rgba(0,0,0,0.55)";
            ctx.shadowBlur = 16 * scaleFactor;
            ctx.shadowOffsetY = 6 * scaleFactor;
            drawRoundedRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 4 * scaleFactor);
            ctx.fill();
            ctx.shadowColor = "transparent";
            ctx.font = `800 ${fs}px ${F_JAKARTA}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#FFFFFF";
            ctx.fillText(text, 0, 0);
            ctx.restore();
            curX += bw + gapX;
          });
        });
        break;
      }
      if (tpl === "fc-ekdam") {
        if (wordsTxt.length === 1) {
          const fs = fitTextSize(ctx, w0, baseNonTxt * 1.4, maxW, "800", true, F_JAKARTA, minPx);
          drawStyledText(ctx, w0, cx, cy, { font: F_JAKARTA, sizePx: fs, weight: "800", italic: true, fill: "#F97316", glowColor: "#F97316", glowBlur: glow * 0.7 });
        } else {
          drawStack3(F_INTER, F_JAKARTA, "#FFFFFF", "#F97316", "#F97316", 0.62, 1.38, { topItalic: true, heroItalic: true, heroShine: "#FFEDD5" });
        }
        break;
      }
      if (tpl === "fc-kinetic-stack") {
        drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#D9F936", "#D9F936", 1.15, 1.32, { heroShine: "#ECFCCB" });
        break;
      }
      if (tpl === "fc-trio-lockup") {
        const lead = wordsTxt.length >= 2 ? w0 : "";
        const hero = wordsTxt.length >= 2 ? w1 : w0;
        const fs0 = lead ? fitTextSize(ctx, lead, baseNonTxt * 0.85, maxW, "600", false, F_CAVEAT, minPx) : 0;
        const fs1 = fitTextSize(ctx, hero, baseNonTxt * 1.32, maxW, "900", false, F_INTER, minPx);
        const fs2 = w2 ? fitTextSize(ctx, up(w2), baseNonTxt * 0.46, maxW, "600", false, F_INTER, minPx) : 0;
        if (lead) drawStyledText(ctx, lead, cx, cy - fs1 * 0.62 * gapScale, { font: F_CAVEAT, sizePx: fs0, weight: "600", fill: "#FFFFFF", alpha: pReveal });
        drawStyledText(ctx, hero, cx, cy, { font: F_INTER, sizePx: fs1, weight: "900", fill: "#FFFFFF", glowColor: "#FFFFFF", glowBlur: glow * 0.6, alpha: pReveal });
        if (w2) drawStyledText(ctx, up(w2), cx, cy + fs1 * 0.62 * gapScale, { font: F_INTER, sizePx: fs2, weight: "500", fill: "#E4E4E7", letterSpacingPx: 5 * scaleFactor, alpha: pReveal });
        break;
      }
      if (tpl === "fc-neon-script") {
        const sub = wordsTxt.slice(1).join(" ");
        drawOverlapScript(lo(w0), lo(sub), F_AKIRA, F_SCRIPT, "#39FF14", "#FFFFFF", "#39FF14", { mainMult: 1.48, subMult: 1.05, subYOff: baseNonTxt * 0.44, subRotateDeg: -2 });
        break;
      }
      if (tpl === "fc-zyada") {
        const lead = wordsTxt.length >= 2 ? up(w0) : "";
        const bot = up(wordsTxt.length >= 2 ? wordsTxt.slice(1).join(" ") : w0);
        drawPromoTwoLine(lead, bot, F_AKIRA, ["#22C55E", "#22C55E"], "#22C55E", { upper: true, leadNormal: true, leadMult: 0.68, heroMult: 1.2 });
        break;
      }
      if (tpl === "fc-magazine") {
        const lead = wordsTxt.length >= 2 ? w0 : "";
        const hero = up(wordsTxt.length >= 2 ? w1 : w0);
        const tail = w2 || "";
        const fsH = fitTextSize(ctx, hero, baseNonTxt * 1.28, maxW, "900", true, F_MONTS, minPx);
        const fs0 = lead ? fitTextSize(ctx, lead, baseNonTxt * 0.85, maxW, isTelugu ? "600" : "400", false, F_SCRIPT, minPx) : 0;
        const fs2 = tail ? fitTextSize(ctx, tail, baseNonTxt * 0.72, maxW, isTelugu ? "600" : "400", false, F_SCRIPT, minPx) : 0;
        ctx.font = `italic 900 ${fsH}px ${F_MONTS}`;
        const hW = ctx.measureText(hero).width;
        const rightEdge = cx + hW * 0.5;
        if (lead) {
          ctx.font = `${isTelugu ? "600" : "400"} ${fs0}px ${F_SCRIPT}`;
          const lW = ctx.measureText(lead).width;
          drawStyledText(ctx, lead, rightEdge - lW * 0.5, cy - fsH * 0.54 * gapScale, { font: F_SCRIPT, sizePx: fs0, weight: isTelugu ? "600" : "400", fill: "#FFFFFF", alpha: pReveal });
        }
        drawStyledText(ctx, hero, cx, cy, { font: F_MONTS, sizePx: fsH, weight: "900", italic: true, fill: "#FFFFFF", alpha: pReveal });
        if (tail) {
          ctx.font = `${isTelugu ? "600" : "400"} ${fs2}px ${F_SCRIPT}`;
          const tW = ctx.measureText(tail).width;
          drawStyledText(ctx, tail, rightEdge - tW * 0.5, cy + fsH * 0.54 * gapScale, { font: F_SCRIPT, sizePx: fs2, weight: isTelugu ? "600" : "400", fill: "#FFFFFF", alpha: pReveal });
        }
        break;
      }
      if (tpl === "fc-felt-forever") {
        const lead = wordsTxt.length >= 2 ? lo(w0) : "";
        const hero = wordsTxt.length >= 2 ? w1 : w0;
        const tail = lo(wordsTxt.slice(2).join(" "));
        const fs0 = lead ? fitTextSize(ctx, lead, baseNonTxt * 0.66, maxW, "800", true, F_INTER, minPx) : 0;
        const fsH = fitTextSize(ctx, hero, baseNonTxt * 1.85, maxW, isTelugu ? "600" : "400", false, F_SCRIPT, minPx);
        const fsT = tail ? fitTextSize(ctx, tail, baseNonTxt * 0.62, maxW, "800", false, F_INTER, minPx) : 0;
        if (lead) drawStyledText(ctx, lead, cx, cy - fsH * 0.44 * gapScale, { font: F_INTER, sizePx: fs0, weight: "800", italic: true, fill: "#FFFFFF", alpha: pReveal });
        drawStyledText(ctx, hero, cx, cy, { font: F_SCRIPT, sizePx: fsH, weight: isTelugu ? "600" : "400", fill: "#FFFFFF", glowColor: "#FFFFFF", glowBlur: glow * 0.65, alpha: pReveal });
        if (tail) drawStyledText(ctx, tail, cx, cy + fsH * 0.44 * gapScale, { font: F_INTER, sizePx: fsT, weight: "800", fill: "#FFFFFF", alpha: pReveal });
        break;
      }
      if (tpl === "fc-editorial-justify") {
        const topWords = wordsTxt.length >= 2 ? wordsTxt.slice(0, wordsTxt.length - 1) : [];
        const botW = up(wordsTxt[wordsTxt.length - 1] || w0);
        const fsTop = topWords.length ? fitTextSize(ctx, topWords.join(" "), baseNonTxt * 0.68, maxW, "500", false, F_INTER, minPx) : 0;
        const fsBot = fitTextSize(ctx, botW, baseNonTxt * 0.82, maxW, "700", false, F_INTER, minPx);
        const boxW = maxW * 0.94;
        const leftE = cx - boxW * 0.5;
        const rightE = cx + boxW * 0.5;
        if (topWords.length) {
          ctx.font = `500 ${fsTop}px ${F_INTER}`;
          const ws = topWords.map((t) => ctx.measureText(t).width);
          const sumW = ws.reduce((a, b) => a + b, 0);
          const stepGap = topWords.length > 1 ? Math.max(8 * scaleFactor, (boxW - sumW) / (topWords.length - 1)) : 0;
          let xCur = topWords.length > 1 ? leftE : cx - sumW * 0.5;
          topWords.forEach((t, i) => {
            drawStyledText(ctx, t, xCur + ws[i] * 0.5, cy - fsBot * 0.62 * gapScale, { font: F_INTER, sizePx: fsTop, weight: "500", fill: "#FFFFFF", alpha: pReveal });
            xCur += ws[i] + stepGap;
          });
        }
        drawStyledText(ctx, botW, cx, topWords.length ? cy + fsTop * 0.52 * gapScale : cy, {
          font: F_INTER, sizePx: fsBot, weight: "700", fill: "#FFFFFF", letterSpacingPx: 2.5 * scaleFactor, alpha: pReveal,
        });
        void rightE;
        break;
      }
      if (tpl === "fc-yellow-signature") {
        const base = wordsTxt.length > 1 ? wordsTxt.slice(0, wordsTxt.length - 1).join(" ") : w0;
        const ov = wordsTxt.length > 1 ? wordsTxt[wordsTxt.length - 1] : "";
        drawOverlapScript(up(base), ov, F_IMPACT, F_CAVEAT, "#FDE047", "#EF233C", "#EF233C", { mainMult: 1.56, subMult: 1.48, subYOff: 22 * scaleFactor, subRotateDeg: -7 });
        break;
      }

      // Generic fallback for any future custom template
      const family = buildFontStack(userFont, "display", isTelugu, userFont);
      const rendered = line.map((w) => {
        if (style.textTransform === "uppercase") return w.text.toUpperCase();
        if (style.textTransform === "lowercase") return w.text.toLowerCase();
        return w.text;
      });
      const combined = rendered.join(" ");
      const fs = fitTextSize(ctx, combined, Math.round((style.fontSize || 48) * scaleFactor * 1.24), maxW, "900", false, family, minPx);
      ctx.font = `900 ${fs}px ${family}`;
      const gap = fs * 0.28;
      const widths = rendered.map((t) => ctx.measureText(t).width);
      const totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, rendered.length - 1);

      if (style.bgColor && style.bgColor !== "transparent" && style.bgOpacity > 0.05) {
        ctx.save();
        ctx.globalAlpha = style.bgOpacity;
        ctx.fillStyle = style.bgColor;
        drawRoundedRectPath(ctx, cx - totalW / 2 - 20 * scaleFactor, cy - fs * 0.72, totalW + 40 * scaleFactor, fs * 1.44, 16 * scaleFactor);
        ctx.fill();
        ctx.restore();
      }

      let cursor = cx - totalW / 2;
      rendered.forEach((txt, i) => {
        const isAct = i === activeIdx;
        const popScale = isAct ? 1 + 0.08 * clamp(intensity, 0.2, 1.5) : 1;
        drawStyledText(ctx, txt, cursor + widths[i] / 2, cy, {
          font: family, sizePx: fs,
          fill: isAct ? style.highlightColor : style.textColor,
          glowColor: isAct ? style.highlightColor : undefined,
          glowBlur: isAct ? Math.max(10 * scaleFactor, glow) : 0,
          strokeColor: style.strokeColor || "#000000",
          strokeWidth: (style.strokeWidth || 2) * 1.2 * scaleFactor,
          scaleX: popScale, scaleY: popScale,
          shinePhase: isAct ? shinePhase : undefined, shineColor: "#FFFFFF",
        });
        cursor += widths[i] + gap;
      });
      break;
    }
  }

  ctx.restore();
}
