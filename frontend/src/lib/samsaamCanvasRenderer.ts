import { isRegisteredCustomFont } from "./customFonts";
import { hasTeluguScript, isTeluguFont } from "./fonts";
import {
  assignPhraseToTemplateSlots,
  getMergedSamsaamSlot,
  MultiLineTemplateDef,
  TemplateGradient,
} from "./samsaamTemplates";
import { LineLayerKey, StyleConfig, WordItem } from "./types";

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgba(hex: string | undefined, alpha: number): string {
  if (!hex) return `rgba(255,255,255,${alpha})`;
  if (hex.startsWith("rgba(") || hex.startsWith("rgb(")) return hex;
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(3)})`;
}

function roundRect(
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

function resolveCanvasFont(family: string, isTelugu: boolean): string {
  if (isRegisteredCustomFont(family)) {
    return `"${family}", "Noto Sans Telugu", sans-serif`;
  }
  if (isTelugu) {
    if (isTeluguFont(family)) {
      return `"${family}", "Noto Sans Telugu", sans-serif`;
    }
    return `"Ramabhadra", "Anek Telugu", "Noto Sans Telugu", sans-serif`;
  }
  if (family === "Instrument Serif" || family === "Playfair Display") {
    return `"${family}", Georgia, serif`;
  }
  if (family === "Pacifico" || family === "Yellowtail" || family === "Permanent Marker" || family === "Caveat") {
    return `"${family}", cursive`;
  }
  return `"${family}", "Plus Jakarta Sans", "Poppins", sans-serif`;
}

function makeCanvasGradient(
  ctx: CanvasRenderingContext2D,
  g: TemplateGradient,
  x: number,
  y: number,
  w: number,
  h: number
): CanvasGradient {
  const isHoriz = Math.abs(g.angle - 90) < 30;
  const grad = isHoriz
    ? ctx.createLinearGradient(x - w / 2, y, x + w / 2, y)
    : ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
  for (const s of g.stops) {
    grad.addColorStop(clamp(s.offset, 0, 1), s.color);
  }
  return grad;
}

/**
 * Unified 2D Canvas MP4 export renderer for all 46 multi-line creator templates.
 * Matches MultiLineRemotionRenderer 1:1 (gradients, Ink Card, Focus, Glass,
 * Creative, Marker wipe, FrameTags wireframe, Cygle red active pill, Portugal
 * curved swoosh, Gamer cyan 3D bevel extrusion, Shine sweep, Telugu safety).
 */
export function renderSamsaamTemplateOnCanvas(
  ctx: CanvasRenderingContext2D,
  tpl: MultiLineTemplateDef,
  line: WordItem[],
  style: StyleConfig,
  width: number,
  height: number,
  currentTime: number,
  activeIdx: number,
  exitAlpha: number
): void {
  const scaleFactor = width / 1080;
  const isPremium = (style.fxMode ?? "premium") === "premium";
  const animStyle = style.animationStyle ?? tpl.defaultAnimationStyle ?? "smooth";
  const speedVal = Math.max(0.25, style.animationSpeed ?? tpl.defaultAnimationSpeed ?? 1);
  const enterDur = Math.max(0.18, Math.min(0.85, (animStyle === "impact" ? 0.34 : 0.5) / speedVal));

  const segStart = line[0]?.start ?? 0;
  const elapsed = Math.max(0, currentTime - segStart);
  const rawP = clamp(elapsed / enterDur, 0, 1);
  const eased =
    animStyle === "impact"
      ? (() => {
          const c1 = 1.9;
          const c3 = c1 + 1;
          return rawP >= 1 ? 1 : 1 + c3 * Math.pow(rawP - 1, 3) + c1 * Math.pow(rawP - 1, 2);
        })()
      : 1 - Math.pow(1 - rawP, 4);

  const entryScale = animStyle === "impact" ? 0.8 + 0.2 * eased : 0.96 + 0.04 * eased;
  const entryTy = (animStyle === "impact" ? 26 : 36) * (1 - eased) * scaleFactor;
  const entryOpacity = clamp(rawP * 2.2, 0, 1);

  const cx = (width * (50 + (style.xPosition ?? tpl.defaultXPosition))) / 100;
  const cy = (height * (style.yPosition ?? tpl.defaultYPosition)) / 100;
  const maxW = width * 0.88;

  const rows = assignPhraseToTemplateSlots(
    line,
    tpl,
    style.captionSettings?.maxCharsPerLine ?? 18
  );
  if (!rows.length) return;

  // Measure each row upfront so cards/frames wrap cleanly around the text block
  const rowMetas = rows.map((rowWords, rIdx) => {
    const layerKey: LineLayerKey = rIdx === 0 ? "line1" : rIdx === 1 ? "line2" : "line3";
    const ls = getMergedSamsaamSlot(tpl, style, layerKey);
    const rawStr = rowWords
      .map((w) =>
        ls.uppercase
          ? w.text.toUpperCase()
          : style.textTransform === "lowercase"
            ? w.text.toLowerCase()
            : w.text
      )
      .join(" ");
    const isTelugu = hasTeluguScript(rawStr);
    const fam = resolveCanvasFont(ls.fontFamily, isTelugu);
    const lenScale = rawStr.length > 14 ? Math.max(0.56, 15 / rawStr.length) : 1;
    let fs = Math.max(
      20 * scaleFactor,
      Math.round(ls.fontSize * scaleFactor * (isTelugu ? 0.84 : 1) * lenScale)
    );
    const prefix = ls.italic ? "italic " : "";
    ctx.font = `${prefix}${ls.fontWeight} ${fs}px ${fam}`;
    if ("letterSpacing" in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        isTelugu ? "0px" : `${((ls.letterSpacing ?? 0) * scaleFactor).toFixed(1)}px`;
    }
    const measuredFull = ctx.measureText(rawStr).width;
    if (measuredFull > maxW && measuredFull > 0) {
      fs = Math.max(Math.round(18 * scaleFactor), Math.floor(fs * (maxW / measuredFull)));
      ctx.font = `${prefix}${ls.fontWeight} ${fs}px ${fam}`;
    }

    const spW = fs * 0.24 + (ls.wordSpacing ?? 0) * scaleFactor;
    const wordItems = rowWords.map((w) => {
      const txt = ls.uppercase
        ? w.text.toUpperCase()
        : style.textTransform === "lowercase"
          ? w.text.toLowerCase()
          : w.text;
      return { w, txt, mw: ctx.measureText(txt).width };
    });
    const rowW = wordItems.reduce((sum, it) => sum + it.mw, 0) + spW * Math.max(0, wordItems.length - 1);
    const lhMult = isTelugu ? Math.max(1.24, ls.lineHeight ?? 1.24) : Math.max(0.84, ls.lineHeight ?? 1.0);
    const lh = fs * lhMult;
    return { rowWords, ls, fam, fs, lh, spW, wordItems, rowW, isTelugu, prefix };
  });

  const totalH = rowMetas.reduce((s, m) => s + m.lh, 0);
  const widestW = Math.max(...rowMetas.map((m) => m.rowW), 80 * scaleFactor);

  ctx.save();
  ctx.globalAlpha = exitAlpha * entryOpacity;
  ctx.translate(cx, cy + entryTy);
  if (entryScale !== 1) ctx.scale(entryScale, entryScale);

  // Draw Card / Container Backgrounds behind the text block
  if (tpl.boxStyle === "ink-card") {
    const px = 38 * scaleFactor;
    const py = 24 * scaleFactor;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 36 * scaleFactor;
    ctx.shadowOffsetY = 14 * scaleFactor;
    ctx.fillStyle = "#F3F4F6";
    roundRect(ctx, -widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2, 18 * scaleFactor);
    ctx.fill();
    ctx.restore();
  } else if (tpl.boxStyle === "focus-blue") {
    const px = 48 * scaleFactor;
    const py = 22 * scaleFactor;
    ctx.save();
    if (isPremium) {
      ctx.shadowColor = "rgba(37,99,235,0.55)";
      ctx.shadowBlur = 42 * scaleFactor;
      ctx.shadowOffsetY = 12 * scaleFactor;
    }
    ctx.fillStyle = "#2563EB";
    roundRect(ctx, -widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2, 12 * scaleFactor);
    ctx.fill();
    ctx.restore();
  } else if (tpl.boxStyle === "glass") {
    const px = 46 * scaleFactor;
    const py = 24 * scaleFactor;
    ctx.save();
    if (isPremium) {
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 40 * scaleFactor;
      ctx.shadowOffsetY = 14 * scaleFactor;
    }
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    roundRect(ctx, -widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2, 28 * scaleFactor);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = Math.max(1.5, 2 * scaleFactor);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.stroke();
    ctx.restore();
  } else if (tpl.boxStyle === "creative-green") {
    const px = 40 * scaleFactor;
    const py = 20 * scaleFactor;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 32 * scaleFactor;
    ctx.shadowOffsetY = 12 * scaleFactor;
    ctx.fillStyle = "rgba(20,83,45,0.92)";
    roundRect(ctx, -widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2, 22 * scaleFactor);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = Math.max(1.5, 3 * scaleFactor);
    ctx.strokeStyle = "rgba(74,222,128,0.58)";
    ctx.stroke();
    ctx.restore();
  } else if (tpl.boxStyle === "frame-tags") {
    const px = 32 * scaleFactor;
    const py = 18 * scaleFactor;
    const bx = -widestW / 2 - px;
    const by = -totalH / 2 - py;
    const bw = widestW + px * 2;
    const bh = totalH + py * 2;
    const col = isPremium ? "#A3E635" : "#CA8A04";
    const sq = Math.max(6, 10 * scaleFactor);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.5, 2 * scaleFactor);
    if (isPremium) {
      ctx.shadowColor = "rgba(163,230,53,0.3)";
      ctx.shadowBlur = 18 * scaleFactor;
    }
    ctx.strokeRect(bx, by, bw, bh);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = col;
    [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]].forEach(([vx, vy]) => {
      ctx.fillRect(vx - sq / 2, vy - sq / 2, sq, sq);
    });
    // Outer vertical guide ticks
    ctx.beginPath();
    ctx.moveTo(0, by - 12 * scaleFactor);
    ctx.lineTo(0, by);
    ctx.moveTo(0, by + bh);
    ctx.lineTo(0, by + bh + 12 * scaleFactor);
    ctx.stroke();
    ctx.restore();
  }

  let cursorY = -totalH / 2;
  let flatIdx = 0;

  rowMetas.forEach((m, rIdx) => {
    const y = cursorY + m.lh / 2 + (m.ls.overlapOffsetY ?? 0) * scaleFactor;
    ctx.save();
    if (m.ls.rotateDeg) {
      ctx.translate(0, y);
      ctx.rotate((m.ls.rotateDeg * Math.PI) / 180);
      ctx.translate(0, -y);
    }

    // Marker left-to-right royal-blue highlighter stroke behind row
    if (tpl.boxStyle === "marker-stroke") {
      const wipe = clamp(rawP * 1.15, 0, 1);
      const px = 18 * scaleFactor;
      const py = 6 * scaleFactor;
      ctx.save();
      ctx.fillStyle = "#2563EB";
      roundRect(ctx, -m.rowW / 2 - px, y - m.fs * 0.58 - py, (m.rowW + px * 2) * wipe, m.fs * 1.16 + py * 2, 8 * scaleFactor);
      ctx.fill();
      ctx.restore();
    }

    ctx.font = `${m.prefix}${m.ls.fontWeight} ${m.fs}px ${m.fam}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    if ("letterSpacing" in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        m.isTelugu ? "0px" : `${((m.ls.letterSpacing ?? 0) * scaleFactor).toFixed(1)}px`;
    }

    const startX =
      m.ls.align === "left"
        ? -widestW / 2
        : m.ls.align === "right"
          ? widestW / 2 - m.rowW
          : -m.rowW / 2;
    let x = startX;

    m.wordItems.forEach((it) => {
      const wIdx = flatIdx++;
      const isAct = wIdx === activeIdx;
      const isSpoken = wIdx <= activeIdx;
      const isEmph = Boolean(it.w.emphasized);
      const midX = x + it.mw / 2;

      ctx.save();
      // Active crimson pill for Cygle
      if (tpl.wordMode === "active-pill" && isAct) {
        const px = 14 * scaleFactor;
        const py = 6 * scaleFactor;
        ctx.fillStyle = m.ls.highlightColor || "#EF4444";
        if (isPremium) {
          ctx.shadowColor = hexToRgba(m.ls.highlightColor || "#EF4444", 0.65);
          ctx.shadowBlur = 20 * scaleFactor;
        }
        roundRect(ctx, x - px, y - m.fs * 0.55 - py, it.mw + px * 2, m.fs * 1.1 + py * 2, 10 * scaleFactor);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(it.txt, midX, y);
        ctx.restore();
        x += it.mw + m.spW;
        return;
      }

      if (tpl.wordMode === "ink-fill") {
        ctx.fillStyle = isSpoken ? "#111827" : "#9CA3AF";
        ctx.fillText(it.txt, midX, y);
        ctx.restore();
        x += it.mw + m.spW;
        return;
      }

      if (tpl.wordMode === "dim-unspoken") {
        ctx.globalAlpha *= isSpoken ? 1 : 0.35;
      }

      const highlightNow = tpl.wordMode === "highlight-active" ? isAct || isEmph : isEmph;
      const baseFill = highlightNow ? m.ls.highlightColor : m.ls.textColor;

      // Gamer cyan 3D bevel extrusion
      if (tpl.specialFx === "extrude-cyan") {
        const steps = isPremium ? 6 : 3;
        ctx.fillStyle = "#0E7490";
        for (let s = steps; s >= 1; s--) {
          ctx.fillText(it.txt, midX + s * 1.4 * scaleFactor, y + s * 1.5 * scaleFactor);
        }
      } else if ((m.ls.shadowOpacity ?? 0.78) > 0.02) {
        ctx.shadowColor = hexToRgba(m.ls.shadowColor || "#000000", m.ls.shadowOpacity ?? 0.78);
        ctx.shadowBlur = (m.ls.shadowSoftness ?? 12) * scaleFactor;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = (m.ls.shadowLength ?? 4) * scaleFactor;
        ctx.fillStyle = baseFill;
        ctx.fillText(it.txt, midX, y);
      }

      // Outer glow bloom (Premium Mode)
      if (isPremium && (m.ls.glowSpread ?? 0) > 1 && m.ls.glowColor) {
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.shadowColor = hexToRgba(
          highlightNow && tpl.wordMode === "highlight-active" ? m.ls.highlightColor : m.ls.glowColor,
          m.ls.glowOpacity ?? 0.45
        );
        ctx.shadowBlur = (m.ls.glowSpread ?? 18) * scaleFactor;
        ctx.fillStyle = baseFill;
        ctx.fillText(it.txt, midX, y);
      }

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Stroke glass or outline
      if (tpl.specialFx === "stroke-glass") {
        ctx.lineWidth = Math.max(1.5, 2.5 * scaleFactor);
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.strokeText(it.txt, midX, y);
      } else if (m.ls.strokeWidth) {
        ctx.lineWidth = Math.max(1, m.ls.strokeWidth * scaleFactor);
        ctx.strokeStyle = m.ls.strokeColor || "#000000";
        ctx.strokeText(it.txt, midX, y);
      }

      // Gradient fill or metallic Shine light sweep (Premium Mode)
      if (isPremium && m.ls.gradient) {
        ctx.fillStyle = makeCanvasGradient(ctx, m.ls.gradient, midX, y, it.mw, m.fs);
      } else if (isPremium && m.ls.shineEnabled && !m.isTelugu) {
        const sp = (elapsed * 0.85) % 1;
        const bc = midX + (sp - 0.5) * it.mw * 1.6;
        const grad = ctx.createLinearGradient(bc - m.fs * 0.5, y - m.fs * 0.5, bc + m.fs * 0.5, y + m.fs * 0.5);
        grad.addColorStop(0, baseFill);
        grad.addColorStop(0.5, "#FFFFFF");
        grad.addColorStop(1, baseFill);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = baseFill;
      }
      ctx.fillText(it.txt, midX, y);
      ctx.restore();

      x += it.mw + m.spW;
    });

    // Portugal hand-drawn red curved swoosh underline
    if (tpl.specialFx === "swoosh-red" && rIdx === 1) {
      const sw = Math.max(120 * scaleFactor, m.rowW * 0.9);
      const sy = y + m.fs * 0.48;
      ctx.save();
      ctx.strokeStyle = "#EF4444";
      ctx.lineWidth = Math.max(3, 5 * scaleFactor);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-sw / 2, sy + 6 * scaleFactor);
      ctx.quadraticCurveTo(0, sy - 10 * scaleFactor, sw / 2, sy + 8 * scaleFactor);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    cursorY += m.lh;
  });

  ctx.restore();
}
