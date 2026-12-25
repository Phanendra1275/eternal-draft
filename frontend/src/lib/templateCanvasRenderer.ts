import { hasTeluguScript, isTeluguFont } from "./fonts";
import { StyleConfig, WordItem } from "./types";

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeOutCubic(t: number): number {
  const p = clamp(t, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

function easeOutBack(t: number): number {
  const p = clamp(t, 0, 1);
  const c1 = 1.70158;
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

/**
 * Draw crisp text with optional outer bloom glow, deep drop shadow, stroke,
 * and diagonal AE-style specular light sweep sheen.
 */
function drawStyledText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    font: string;
    sizePx: number;
    weight?: string;
    italic?: boolean;
    fill: string;
    glowColor?: string;
    glowBlur?: number;
    strokeColor?: string;
    strokeWidth?: number;
    shadowOffsetY?: number;
    shadowBlur?: number;
    shinePhase?: number; // 0..1 right-to-left diagonal shine
    shineColor?: string;
    scaleX?: number;
    scaleY?: number;
    rotateRad?: number;
    alpha?: number;
    align?: CanvasTextAlign;
  }
): void {
  if (!text) return;
  const weight = opts.weight || "900";
  const prefix = opts.italic ? "italic " : "";
  ctx.save();
  ctx.globalAlpha = clamp(opts.alpha ?? 1, 0, 1);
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

  const w = Math.max(20, ctx.measureText(text).width);

  // Pass 1: Deep drop shadow for contrast over bright footage
  ctx.shadowColor = "rgba(0,0,0,0.86)";
  ctx.shadowBlur = opts.shadowBlur ?? Math.max(6, opts.sizePx * 0.16);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = opts.shadowOffsetY ?? Math.max(3, opts.sizePx * 0.06);
  if (opts.strokeColor && (opts.strokeWidth ?? 0) > 0) {
    ctx.lineWidth = opts.strokeWidth!;
    ctx.strokeStyle = opts.strokeColor;
    ctx.strokeText(text, 0, 0);
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.001)";
    ctx.fillText(text, 0, 0);
  }

  // Pass 2: Soft colored glow bloom (when requested)
  if (opts.glowColor && (opts.glowBlur ?? 0) > 1) {
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowColor = hexToRgba(opts.glowColor, 0.78);
    ctx.shadowBlur = opts.glowBlur!;
    ctx.fillStyle = opts.fill;
    ctx.fillText(text, 0, 0);
  }

  // Pass 3: Razor-sharp core fill with optional CC Light Sweep gradient sheen
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (typeof opts.shinePhase === "number" && opts.shineColor) {
    // Move bright highlight band smoothly from RIGHT edge -> LEFT edge
    const bandCenter = (1 - clamp(opts.shinePhase, 0, 1)) * (w * 1.4) - w * 0.7;
    const bandHalf = Math.max(18, w * 0.18);
    const grad = ctx.createLinearGradient(
      bandCenter - bandHalf,
      -opts.sizePx * 0.5,
      bandCenter + bandHalf,
      opts.sizePx * 0.5
    );
    grad.addColorStop(0, opts.fill);
    grad.addColorStop(0.36, opts.fill);
    grad.addColorStop(0.5, opts.shineColor);
    grad.addColorStop(0.64, opts.fill);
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

/**
 * Draw per-character randomized fade/blur (matches AE Randomize Order in TxtfxRenderer).
 */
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
    seed?: number;
    scaleX?: number;
  }
): void {
  const weight = opts.weight || "900";
  const prefix = opts.italic ? "italic " : "";
  ctx.save();
  ctx.font = `${prefix}${weight} ${opts.sizePx}px ${opts.font}`;
  const chars = splitGraphemes(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0);
  ctx.translate(cx, cy);
  if ((opts.scaleX ?? 1) !== 1) ctx.scale(opts.scaleX ?? 1, 1);
  let cursor = -totalW / 2;
  const delay = opts.delay ?? 0;
  const dur = opts.dur ?? 9;
  const spread = opts.spread ?? 7;
  const seed = opts.seed ?? 54;
  chars.forEach((ch, i) => {
    const p = easeOutCubic((opts.lineFrame - (delay + randOrder(i, seed) * spread)) / dur);
    const midX = cursor + widths[i] / 2;
    if (p > 0.01) {
      drawStyledText(ctx, ch, midX, 0, {
        font: opts.font,
        sizePx: opts.sizePx,
        weight,
        italic: opts.italic,
        fill: opts.fill,
        glowColor: opts.glowColor,
        glowBlur: opts.glowBlur,
        alpha: p,
      });
    }
    cursor += widths[i];
  });
  ctx.restore();
}

/**
 * Draw exact TXTFX / Motion Orbit / Fluxo / Promo animated caption overlay on Canvas 2D.
 * Mirrors CaptionComposition.tsx + TxtfxRenderer.tsx + MotionOrbitTemplate.tsx so every
 * browser WebCodecs MP4 export looks crisp, vibrant, and template-faithful on Vercel & 512MB hosts.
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

  const perLine = Math.max(1, Math.min(5, style.wordsPerLine || 3));
  const lines: WordItem[][] = [];
  for (let i = 0; i < activeWords.length; i += perLine) {
    lines.push(activeWords.slice(i, i + perLine));
  }

  // Strict monotonic line lookup matching CaptionComposition.tsx
  let lineIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineStart = line[0].start;
    const lineEnd = line[line.length - 1].end;
    const nextLine = lines[i + 1];
    const windowEnd = nextLine ? nextLine[0].start : lineEnd + 0.35;
    if (currentTime >= lineStart && currentTime < windowEnd) {
      lineIndex = i;
      break;
    }
    if (i === lines.length - 1 && currentTime >= lineEnd) {
      lineIndex = i;
    }
  }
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
  const isOutside = currentTime < lineStart || currentTime >= lineEnd + 0.16;
  const exitAlpha = isOutside
    ? 1
    : currentTime > lineEnd - 0.02
      ? clamp(1 - (currentTime - (lineEnd - 0.02)) / 0.16, 0, 1)
      : 1;

  // Smooth right-to-left diagonal shine phase (loops every ~2.4s)
  const shineCycle = ((currentTime - lineStart) * speed) % 2.4;
  const shinePhase = clamp(shineCycle / 1.65, 0, 1);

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
  const baseHero = Math.round((style.fontSize || 48) * scaleFactor * 2.15);
  const minPx = Math.round(24 * scaleFactor);
  const gapScale = isTelugu ? 1.25 : 1.0;

  const tpl = (style.templateId || "txt1").toLowerCase();

  ctx.save();
  ctx.globalAlpha = exitAlpha;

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
      const orbitProg = isOutside ? 1 : easeOutCubic(lineFrame / 22);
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
      const p2 = isOutside ? 1 : easeOutCubic((lineFrame - 3) / 10);
      const fs1 = l1Txt ? fitTextSize(ctx, l1Txt, baseOrbitHero * 0.72, maxW, "700", false, F_ROUNDED, minPx) : 0;
      const fs2 = l2Txt ? fitTextSize(ctx, l2Txt, baseOrbitHero * 0.88, maxW, "700", false, F_IMPACT, minPx) : 0;
      const fs3 = fitTextSize(ctx, heroTxt, baseOrbitHero * 1.24, maxW, "900", false, F_IMPACT, minPx);

      const y1 = cy - (fs2 * 0.56 + fs1 * 0.58) * gapScale;
      const y2 = cy - fs3 * 0.06;
      const y3 = cy + (fs2 * 0.54 + fs3 * 0.52) * gapScale;

      if (l1Txt) {
        drawStyledText(ctx, l1Txt, cx, l1Txt && !l2Txt ? cy - fs3 * 0.55 * gapScale : y1, {
          font: F_ROUNDED, sizePx: fs1, weight: "700", fill: "#A3E635",
          strokeColor: "#111827", strokeWidth: 4 * scaleFactor,
          scaleX: 0.6 + 0.4 * p1, scaleY: 0.6 + 0.4 * p1, alpha: clamp(p1 * 1.4, 0, 1),
        });
      }
      if (l2Txt) {
        drawStyledText(ctx, l2Txt, cx, y2, {
          font: F_IMPACT, sizePx: fs2, weight: "700", fill: "#FFFFFF",
          alpha: p2,
        });
      }
      drawStyledText(ctx, heroTxt, cx, y3, {
        font: F_IMPACT, sizePx: fs3, weight: "900", fill: "#8B5CF6",
        strokeColor: "#1E1B4B", strokeWidth: 5 * scaleFactor,
        glowColor: "#8B5CF6", glowBlur: 14 * scaleFactor,
        shinePhase: isOutside ? 0.45 : shinePhase, shineColor: "#DDD6FE",
      });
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
      const scriptReveal = isOutside ? 1 : easeOutCubic((currentTime - (scriptStart - 0.04)) / Math.max(0.18, scriptEnd - scriptStart));
      const starScale = isOutside ? 1 : Math.max(0, easeOutBack(lineFrame / 14));

      // 12-point electric blue starburst badge behind top-left
      ctx.save();
      ctx.translate(cx - maxW * 0.36, cy - 38 * scaleFactor);
      ctx.rotate((-8 * Math.PI) / 180);
      ctx.scale(starScale, starScale);
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 12 * scaleFactor;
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
        drawStyledText(ctx, isTelugu ? l1Txt : l1Txt.toUpperCase(), cx, y1, {
          font: F_ROUNDED, sizePx: fs1, weight: "800", fill: "#A3E635",
          alpha: isOutside ? 1 : easeOutCubic(lineFrame / 12),
        });
      }

      // Clipped yellow brush script write-on
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - width * 0.48, y2 - fs2, width * 0.96 * scriptReveal, fs2 * 2);
      ctx.clip();
      drawStyledText(ctx, scriptTxt, cx, y2, {
        font: F_ORBIT_SCRIPT, sizePx: fs2, weight: isTelugu ? "600" : "400",
        fill: "#FDE047", glowColor: "#FDE047", glowBlur: 12 * scaleFactor,
      });
      ctx.restore();

      // Pulsing yellow horizontal dash on right edge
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

      // Hand-drawn purple zigzag scribble underline
      const zigProg = isOutside ? 1 : easeOutCubic((scriptReveal - 0.12) / 0.88);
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
        ctx.shadowColor = "rgba(0,0,0,0.6)";
        ctx.shadowBlur = 6 * scaleFactor;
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
    const leadTxt = lead.map((w) => (isTelugu ? w.text : w.text.toUpperCase())).join(" ");
    const pillTxt = pill.map((w) => (isTelugu ? w.text : w.text.toUpperCase())).join(" ");

    // Wide thin purple orbital arc behind lockup
    const arcProg = isOutside ? 1 : easeOutCubic(lineFrame / 20);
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

    const fsLead = leadTxt ? fitTextSize(ctx, leadTxt, baseOrbitHero * 0.88, maxW, "800", false, F_IMPACT, minPx) : 0;
    const fsPill = fitTextSize(ctx, pillTxt, baseOrbitHero * 0.92, maxW * 0.82, "900", false, F_IMPACT, minPx);
    const yLead = cy - fsPill * 0.72 * gapScale;
    const yPill = cy + (leadTxt ? fsLead * 0.36 : 0) * gapScale;

    if (leadTxt) {
      drawStyledText(ctx, leadTxt, cx, yLead, {
        font: F_IMPACT, sizePx: fsLead, weight: "800", fill: "#FFFFFF",
      });
    }
    const pillStart = pill[0]?.start ?? lineStart;
    const pScale = isOutside ? 1 : clamp(easeOutBack((currentTime - pillStart) * fps / 12), 0.75, 1.08);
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
      shadowBlur: 4 * scaleFactor, shadowOffsetY: 2 * scaleFactor,
    });
    ctx.restore();
    ctx.restore();
    return;
  }

  // =========================================================================
  // TXTFX 1–22 (Exact Preset Layouts, Fonts, Colors, Echoes, Script Overlaps, Light Sweeps)
  // =========================================================================
  const drawScriptOverlap = (
    mainFont: string,
    mainColor: string,
    scriptColor: string,
    glowColor: string,
    mainMult: number,
    scriptMult: number,
    subTopFrac: number,
    subAlignXOffset = 0,
    mainGlow = false,
    mainShine = "#FFE4E6",
    scriptShine?: string
  ) => {
    const mainRaw = line.length >= 3 ? `${w0} ${w1}` : w0;
    const subRaw = line.length >= 3 ? w2 : w1;
    const mainTxt = isTelugu ? mainRaw : mainRaw.toUpperCase();
    const subTxt = isTelugu ? subRaw : (tpl === "txt17" ? subRaw : subRaw.toLowerCase());
    const fsMain = fitTextSize(ctx, mainTxt, baseHero * mainMult, maxW, "900", false, mainFont, minPx);
    const mainY = cy - (subTxt ? fsMain * 0.08 : 0);
    const mainScale = isOutside ? 1 : 0.92 + 0.08 * easeOutCubic(lineFrame / 22);
    if (isOutside || lineFrame >= 16) {
      drawStyledText(ctx, mainTxt, cx, mainY, {
        font: mainFont, sizePx: fsMain, weight: "900", fill: mainColor,
        glowColor: mainGlow ? mainColor : undefined, glowBlur: mainGlow ? glow * 0.85 : 0,
        scaleX: mainScale, scaleY: mainScale,
        shinePhase: isOutside ? 0.44 : shinePhase, shineColor: mainShine,
      });
    } else {
      drawRandomRevealText(ctx, mainTxt, cx, mainY, {
        font: mainFont, sizePx: fsMain, fill: mainColor,
        glowColor: mainGlow ? mainColor : undefined, glowBlur: mainGlow ? glow * 0.85 : 0,
        lineFrame, spread: 7, dur: 9,
      });
    }
    if (subTxt) {
      const fsSub = fitTextSize(ctx, subTxt, baseHero * scriptMult, maxW * 0.92, isTelugu ? "600" : "400", false, F_SCRIPT, minPx);
      const subY = mainY + fsMain * (isTelugu ? 0.72 : subTopFrac);
      const subReveal = isOutside ? 1 : easeOutCubic((lineFrame - 4) / 14);
      drawStyledText(ctx, subTxt, cx + subAlignXOffset, subY, {
        font: F_SCRIPT, sizePx: fsSub, weight: isTelugu ? "600" : "400", fill: scriptColor,
        glowColor, glowBlur: Math.max(8 * scaleFactor, glow * 0.85),
        alpha: subReveal,
        scaleX: 0.78 + 0.22 * subReveal, scaleY: 0.78 + 0.22 * subReveal,
        shinePhase: scriptShine ? (isOutside ? 0.45 : shinePhase) : undefined,
        shineColor: scriptShine,
      });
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
    }
  ) => {
    const t0 = isTelugu ? w0 : (opts?.lowerCorners ? w0.toLowerCase() : w0.toUpperCase());
    const t1 = isTelugu ? w1 : w1.toUpperCase();
    const t2 = isTelugu ? w2 : (opts?.lowerCorners ? w2.toLowerCase() : w2.toUpperCase());
    if (opts?.echoColor && (t1 || t0)) {
      const echoTxt = (t1 || t0).toUpperCase();
      const fsEcho = fitTextSize(ctx, echoTxt, baseHero * 2.1, width * 0.94, "900", false, F_IMPACT, minPx);
      drawStyledText(ctx, echoTxt, cx, cy, {
        font: F_IMPACT, sizePx: fsEcho, fill: opts.echoColor, shadowBlur: 0, shadowOffsetY: 0,
      });
    }
    const fs0 = t0 ? fitTextSize(ctx, t0, baseHero * topMult, maxW, "900", Boolean(opts?.topItalic), topFont, minPx) : 0;
    const fs1 = t1 ? fitTextSize(ctx, t1, baseHero * heroMult, maxW, "900", Boolean(opts?.heroItalic), heroFont, minPx) : 0;
    const fs2 = t2 ? fitTextSize(ctx, t2, baseHero * topMult, maxW, "900", Boolean(opts?.topItalic), topFont, minPx) : 0;
    const mult = (opts?.overlap ? 0.72 : 1.06) * gapScale;
    const y0 = t1 ? cy - (fs0 * 0.44 + fs1 * 0.44) * mult : cy;
    const y2 = t1 ? cy + (fs1 * 0.44 + fs2 * 0.44) * mult : cy;

    if (t0) {
      drawStyledText(ctx, t0, cx + (opts?.lowerCorners ? -maxW * 0.16 : 0), y0, {
        font: topFont, sizePx: fs0, weight: "900", italic: opts?.topItalic, fill: topColor,
        scaleX: opts?.topScaleX, alpha: isOutside ? 1 : easeOutCubic((lineFrame - 1) / 11),
      });
    }
    if (t2) {
      drawStyledText(ctx, t2, cx + (opts?.lowerCorners ? maxW * 0.16 : 0), y2, {
        font: topFont, sizePx: fs2, weight: "900", italic: opts?.topItalic, fill: topColor,
        scaleX: opts?.topScaleX, alpha: isOutside ? 1 : easeOutCubic((lineFrame - 3) / 11),
      });
    }
    if (t1) {
      drawStyledText(ctx, t1, cx, cy, {
        font: heroFont, sizePx: fs1, weight: "900", italic: opts?.heroItalic, fill: heroColor,
        glowColor, glowBlur: Math.max(8 * scaleFactor, glow * 0.85),
        scaleX: opts?.topScaleX ? 1.18 : 1,
        rotateRad: opts?.heroRotateDeg ? (opts.heroRotateDeg * Math.PI) / 180 : 0,
        shinePhase: isOutside ? 0.42 : shinePhase, shineColor: opts?.heroShine || "#FFFFFF",
      });
    }
  };

  switch (tpl) {
    case "txt1":
      drawStack3(F_INTER, F_AKIRA, "#FFFFFF", "#00BDFF", "#00BDFF", 0.86, 1.0, { heroShine: "#E0F7FF" });
      break;
    case "txt2":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#FF0000", "#FF0000", 0.5, 1.24, { heroShine: "#FFD6D6" });
      break;
    case "txt3":
      drawStack3(F_LATO, F_IMPACT, "#FFFFFF", "#FF0000", "#FF0000", 0.82, 1.22, { topItalic: true, heroShine: "#FFE4E6" });
      break;
    case "txt4":
      drawStack3(F_IMPACT, F_AKIRA, "#FFFFFF", "#FFFFFF", "#FFFFFF", 0.82, 0.86, {
        echoColor: "rgba(255,255,255,0.16)", topScaleX: 1.15, heroShine: "#E0F2FE",
      });
      break;
    case "txt5":
      drawScriptOverlap(F_IMPACT, "#FF0000", "#FFFFFF", "#FFFFFF", 1.32, 1.15, 0.52, 0, false, "#FFE4E6");
      break;
    case "txt6":
      drawStack3(F_AKIRA, F_IMPACT, "#FFFFFF", "#2E00FF", "#2E00FF", 0.68, 1.18, { topScaleX: 1.16, heroShine: "#C4B5FD" });
      break;
    case "txt7":
      drawScriptOverlap(F_IMPACT, "#FF0000", "#FFFFFF", "#FF0000", 1.36, 0.82, 0.56, 0, true, "#FFE4E6");
      break;
    case "txt8":
      drawScriptOverlap(F_PLAYFAIR, "#FF0000", "#FFFFFF", "#A200FF", 1.15, 1.15, 0.14, 0, false, "#FFE4E6", "#E9D5FF");
      break;
    case "txt9":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#387EFF", "#387EFF", 0.88, 1.18, { overlap: true, heroShine: "#E0F2FE" });
      break;
    case "txt10": {
      const combined = line.map((w) => (isTelugu ? w.text : w.text.toUpperCase())).join(" ");
      const fsEcho = fitTextSize(ctx, combined, baseHero * 1.9, width * 0.94, "900", false, F_IMPACT, minPx);
      drawStyledText(ctx, combined, cx, cy, {
        font: F_IMPACT, sizePx: fsEcho, fill: "rgba(192,0,255,0.13)", shadowBlur: 0, shadowOffsetY: 0,
      });
      const fs = fitTextSize(ctx, combined, baseHero * 1.08, maxW, "900", false, F_IMPACT, minPx);
      ctx.font = `900 ${fs}px ${F_IMPACT}`;
      const gap = fs * 0.24;
      const ws = line.map((w) => (isTelugu ? w.text : w.text.toUpperCase()));
      const widths = ws.map((t) => ctx.measureText(t).width);
      let cursor = cx - (widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, ws.length - 1)) / 2;
      ws.forEach((txt, i) => {
        const isFirst = i === 0;
        drawStyledText(ctx, txt, cursor + widths[i] / 2, cy, {
          font: F_IMPACT, sizePx: fs, fill: isFirst ? "#E879F9" : "#FFFFFF",
          glowColor: isFirst ? "#C000FF" : "#FFFFFF", glowBlur: isFirst ? glow : 10 * scaleFactor,
          shinePhase: isOutside ? 0.44 : shinePhase, shineColor: isFirst ? "#FAE8FF" : "#E0F2FE",
        });
        cursor += widths[i] + gap;
      });
      break;
    }
    case "txt11":
      drawStack3(F_PLAYFAIR, F_PLAYFAIR, "#FFFFFF", "#FF0006", "#FF0006", 0.5, 1.28, {
        lowerCorners: true, heroShine: "#FFE4E6",
      });
      break;
    case "txt12": {
      const bottom = [w1, w2].filter(Boolean).join(" ");
      const t0 = isTelugu ? w0 : w0.toUpperCase();
      const tb = isTelugu ? bottom : bottom.toUpperCase();
      const fs0 = t0 ? fitTextSize(ctx, t0, baseHero * 1.08, maxW, "900", false, F_IMPACT, minPx) : 0;
      const fsB = tb ? fitTextSize(ctx, tb, baseHero * 1.18, maxW, "900", false, F_IMPACT, minPx) : 0;
      if (t0) {
        drawStyledText(ctx, t0, cx, cy - (tb ? fsB * 0.44 * gapScale : 0), {
          font: F_IMPACT, sizePx: fs0, fill: "#FFD200", glowColor: "#FFD200", glowBlur: glow * 0.8,
          shinePhase: isOutside ? 0.44 : shinePhase, shineColor: "#FEF9C3",
        });
      }
      if (tb) {
        drawStyledText(ctx, tb, cx, cy + (t0 ? fs0 * 0.44 * gapScale : 0), {
          font: F_IMPACT, sizePx: fsB, fill: "#FF0000",
          shinePhase: isOutside ? 0.44 : shinePhase, shineColor: "#FFE4E6",
        });
      }
      break;
    }
    case "txt13":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#01FF00", "#01FF00", 0.96, 1.18, { overlap: true, heroShine: "#DCFCE7" });
      break;
    case "txt14":
      drawStack3(F_AKIRA, F_AKIRA, "#FFFFFF", "#00FF36", "#00FF36", 1.0, 1.12, {
        overlap: true, heroRotateDeg: 16, heroShine: "#DCFCE7",
      });
      break;
    case "txt15":
      drawScriptOverlap(F_PLAYFAIR, "#FFFFFF", "#FF0000", "#FF0000", 0.96, 1.18, 0.56, -maxW * 0.08, false, "#FFFFFF", "#FFE4E6");
      break;
    case "txt16":
      drawStack3(F_SCRIPT, F_IMPACT, "#FFA000", "#FFA000", "#FFA000", 0.72, 1.32, {
        lowerCorners: true, overlap: true, heroShine: "#FEF3C7",
      });
      break;
    case "txt17": {
      const t0 = isTelugu ? w0 : w0.toUpperCase();
      const t2 = isTelugu ? w2 : w2.toUpperCase();
      const fs0 = t0 ? fitTextSize(ctx, t0, baseHero * 0.96, maxW, "900", false, F_IMPACT, minPx) : 0;
      const fs2 = t2 ? fitTextSize(ctx, t2, baseHero * 0.96, maxW, "900", false, F_IMPACT, minPx) : 0;
      if (t0) drawStyledText(ctx, t0, cx - maxW * 0.14, cy - fs0 * 0.52 * gapScale, { font: F_IMPACT, sizePx: fs0, fill: "#FFFFFF" });
      if (t2) drawStyledText(ctx, t2, cx + maxW * 0.14, cy + fs2 * 0.52 * gapScale, { font: F_IMPACT, sizePx: fs2, fill: "#FFFFFF" });
      if (w1) {
        const fs1 = fitTextSize(ctx, w1, baseHero * 1.38, maxW * 0.92, isTelugu ? "600" : "400", false, F_SCRIPT, minPx);
        drawStyledText(ctx, w1, cx, cy, {
          font: F_SCRIPT, sizePx: fs1, weight: isTelugu ? "600" : "400", fill: "#0067FF",
          glowColor: "#0067FF", glowBlur: Math.max(10 * scaleFactor, glow * 0.85),
          rotateRad: (-5 * Math.PI) / 180,
          shinePhase: isOutside ? 0.44 : shinePhase, shineColor: "#E0F7FF",
        });
      }
      break;
    }
    case "txt18":
      drawStack3(F_IMPACT, F_IMPACT, "#EB9AFF", "#EA00FF", "#EA00FF", 0.82, 1.24, { heroShine: "#FAE8FF" });
      break;
    case "txt19":
      drawStack3(F_IMPACT, F_IMPACT, "#FFFFFF", "#FF0000", "#FF0000", 0.96, 1.18, { overlap: true, heroShine: "#FFE4E6" });
      break;
    case "txt20":
      drawScriptOverlap(F_IMPACT, "#FFFFFF", "#FF0000", "#FF0000", 1.12, 1.16, 0.16, 0, false, "#FFFFFF", "#FFE4E6");
      break;
    case "txt21":
      drawStack3(F_INTER, F_INTER, "#FFFFFF", "#4A35FF", "#4A35FF", 0.8, 1.24, {
        topItalic: true, heroItalic: true, overlap: true, heroShine: "#E0E7FF",
      });
      break;
    case "txt22":
      drawStack3(F_INTER, F_INTER, "#FFFFFF", "#FFFFFF", "#FFFFFF", 0.88, 0.72, {
        topItalic: true, heroItalic: true, echoColor: "rgba(255,255,255,0.12)", heroShine: "#E0F2FE",
      });
      break;
    default: {
      // Styled Fluxo / Promo / Custom templates with dynamic font, active word pop & shine sweep
      const activeIdx = Math.max(
        0,
        line.findIndex((w, i) => {
          const next = line[i + 1];
          return currentTime >= w.start && currentTime < (next ? next.start : lineEnd + 0.35);
        })
      );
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
          font: family,
          sizePx: fs,
          fill: isAct ? style.highlightColor : style.textColor,
          glowColor: isAct ? style.highlightColor : undefined,
          glowBlur: isAct ? Math.max(10 * scaleFactor, glow) : 0,
          strokeColor: style.strokeColor || "#000000",
          strokeWidth: (style.strokeWidth || 2) * 1.4 * scaleFactor,
          scaleX: popScale,
          scaleY: popScale,
          shinePhase: isAct ? (isOutside ? 0.45 : shinePhase) : undefined,
          shineColor: "#FFFFFF",
        });
        cursor += widths[i] + gap;
      });
      break;
    }
  }

  ctx.restore();
}
