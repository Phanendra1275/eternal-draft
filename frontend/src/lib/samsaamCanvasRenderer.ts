import {
  computeHeroPopMotion,
  computeSecondarySlideMotion,
} from "./captionAnimationMath";
import { isRegisteredCustomFont } from "./customFonts";
import { hasTeluguScript, isTeluguFont } from "./fonts";
import {
  assignPhraseToTemplateSlots,
  getHeroSlotKey,
  getMergedSamsaamSlot,
  MultiLineTemplateDef,
  TemplateGradient,
} from "./samsaamTemplates";
import { StyleConfig, WordItem } from "./types";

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
  if (family === "Instrument Serif" || family === "Playfair Display" || family === "DM Serif Display") {
    return `"${family}", Georgia, serif`;
  }
  if (
    family === "Pacifico" ||
    family === "Yellowtail" ||
    family === "Permanent Marker" ||
    family === "Rock Salt" ||
    family === "Lobster" ||
    family === "Caveat"
  ) {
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
 * Unified 2D Canvas MP4 export renderer matching MultiLineRemotionRenderer 1:1:
 * - Default Two-Tier Hero-Emphasis Physics:
 *   Hero / Emphasized words POP with fast overshoot bounce (`0.68 -> 1.09 -> 1.0`),
 *   drawn first so large red/display words layer behind crisp white filler lines!
 *   Regular filler words reveal word-by-word with quick fade + upward/horizontal slide.
 * - Samson Shadow & Samson Glow across every word.
 * - Exact visual parity for all 47 templates (hollow outline, skewed marker, chromatic Focus,
 *   Frame Pop crosshairs, Portugal flourish, Gamer cyan 3D bevel, Glass pill, Ripple red pill, etc.).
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
  // Default to "impact" overshoot pop on hero words + word-by-word reveal/slide on filler words!
  const animStyle = style.animationStyle ?? tpl.defaultAnimationStyle ?? "impact";
  const speedVal = Math.max(0.25, style.animationSpeed ?? tpl.defaultAnimationSpeed ?? 1);
  const wordEnterDur = Math.max(0.14, Math.min(0.45, (animStyle === "impact" ? 0.24 : 0.34) / speedVal));

  const segStart = line[0]?.start ?? 0;
  const elapsed = Math.max(0, currentTime - segStart);
  const rawRowP = clamp(elapsed / wordEnterDur, 0, 1);

  const cx = (width * (50 + (style.xPosition ?? tpl.defaultXPosition))) / 100;
  const cy = (height * (style.yPosition ?? tpl.defaultYPosition)) / 100;
  const maxW = width * 0.82;
  const heroLayerStyle = getMergedSamsaamSlot(tpl, style, getHeroSlotKey(tpl));

  const rows = assignPhraseToTemplateSlots(
    line,
    tpl,
    style.captionSettings?.maxCharsPerLine ?? 18
  );
  if (!rows.length) return;

  let flatCursor = 0;
  const rowMetas = rows.map((rowSlot, rIdx) => {
    const rowWords = rowSlot.words;
    const layerKey = rowSlot.layerKey;
    const ls = getMergedSamsaamSlot(tpl, style, layerKey);
    const isHeroRow = rowSlot.isHeroRow;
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
    const lenScale = rawStr.length > 12 ? Math.max(0.52, 13.5 / rawStr.length) : 1;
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
      return { w, txt, mw: ctx.measureText(txt).width, flatIdx: flatCursor++ };
    });
    const rowW = wordItems.reduce((sum, it) => sum + it.mw, 0) + spW * Math.max(0, wordItems.length - 1);
    const lhMult = isTelugu ? Math.max(1.24, ls.lineHeight ?? 1.24) : Math.max(0.8, ls.lineHeight ?? 0.94);
    const lh = fs * lhMult;
    return { rIdx, isHeroRow, rowWords, ls, fam, fs, lh, spW, wordItems, rowW, isTelugu, prefix };
  });

  // Apply -11 * scaleFactor tight Latin vertical overlap margin around hero layer
  const overlapPull =
    rows.length > 1 && !rowMetas.some((m) => m.isTelugu) ? -11 * scaleFactor : 0;
  const totalH = rowMetas.reduce((s, m) => s + m.lh, 0) + overlapPull * Math.max(0, rowMetas.length - 1);
  const widestW = Math.max(...rowMetas.map((m) => m.rowW), 80 * scaleFactor);

  // Precompute Y center of each row in original vertical order
  let yAccum = -totalH / 2;
  const rowY = rowMetas.map((m, idx) => {
    const extraPull = idx > 0 ? overlapPull : 0;
    const y = yAccum + extraPull + m.lh / 2 + (!m.isTelugu ? (m.ls.overlapOffsetY ?? 0) * scaleFactor : 0);
    yAccum += extraPull + m.lh;
    return y;
  });

  ctx.save();
  ctx.globalAlpha = exitAlpha;
  ctx.translate(cx, cy);

  // Card / Container Backgrounds behind text block
  if (tpl.boxStyle === "ink-card") {
    const px = 38 * scaleFactor;
    const py = 24 * scaleFactor;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 36 * scaleFactor;
    ctx.shadowOffsetY = 14 * scaleFactor;
    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, -widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2, 14 * scaleFactor);
    ctx.fill();
    ctx.restore();
  } else if (tpl.boxStyle === "focus-blue") {
    const px = 52 * scaleFactor;
    const py = 22 * scaleFactor;
    ctx.save();
    if (isPremium) {
      ctx.shadowColor = "rgba(29,99,237,0.52)";
      ctx.shadowBlur = 42 * scaleFactor;
      ctx.shadowOffsetY = 12 * scaleFactor;
    }
    ctx.fillStyle = "#1D63ED";
    ctx.fillRect(-widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2);
    ctx.restore();
  } else if (tpl.boxStyle === "glass") {
    const px = 52 * scaleFactor;
    const py = 24 * scaleFactor;
    ctx.save();
    if (isPremium) {
      ctx.shadowColor = "rgba(0,0,0,0.48)";
      ctx.shadowBlur = 42 * scaleFactor;
      ctx.shadowOffsetY = 14 * scaleFactor;
    }
    ctx.fillStyle = "rgba(20,24,34,0.62)";
    roundRect(ctx, -widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2, 999);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = Math.max(1.5, 2 * scaleFactor);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.stroke();
    ctx.restore();
  } else if (tpl.boxStyle === "creative-green") {
    const px = 42 * scaleFactor;
    const py = 20 * scaleFactor;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 32 * scaleFactor;
    ctx.shadowOffsetY = 12 * scaleFactor;
    ctx.fillStyle = "#1E3F2C";
    roundRect(ctx, -widestW / 2 - px, -totalH / 2 - py, widestW + px * 2, totalH + py * 2, 22 * scaleFactor);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.lineWidth = Math.max(1.5, 3 * scaleFactor);
    ctx.strokeStyle = "rgba(209,250,229,0.85)";
    ctx.stroke();
    ctx.restore();
  } else if (tpl.boxStyle === "frame-tags") {
    const px = 30 * scaleFactor;
    const py = 18 * scaleFactor;
    const bx = -widestW / 2 - px;
    const by = -totalH / 2 - py;
    const bw = widestW + px * 2;
    const bh = totalH + py * 2;
    const col = isPremium ? "#C6F836" : "#CA8A04";
    const sq = Math.max(6, 10 * scaleFactor);
    ctx.save();
    // Extended crosshair guide lines
    ctx.strokeStyle = hexToRgba(col, 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-width * 0.45, by);
    ctx.lineTo(width * 0.45, by);
    ctx.moveTo(-width * 0.45, by + bh);
    ctx.lineTo(width * 0.45, by + bh);
    ctx.moveTo(bx, -totalH * 0.9);
    ctx.lineTo(bx, totalH * 0.9);
    ctx.moveTo(bx + bw, -totalH * 0.9);
    ctx.lineTo(bx + bw, totalH * 0.9);
    ctx.stroke();
    // Box + vertex squares
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.5, 2 * scaleFactor);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = col;
    [
      [bx, by],
      [bx + bw, by],
      [bx, by + bh],
      [bx + bw, by + bh],
      [0, by],
      [0, by + bh],
    ].forEach(([vx, vy]) => {
      ctx.fillRect(vx - sq / 2, vy - sq / 2, sq, sq);
    });
    ctx.restore();
  }

  // Layering & Depth: draw Hero row FIRST so oversized red/display text overlaps slightly BEHIND white filler lines!
  const drawOrder = [...rowMetas].sort((a, b) => (a.isHeroRow === b.isHeroRow ? a.rIdx - b.rIdx : a.isHeroRow ? -1 : 1));

  drawOrder.forEach((m) => {
    const y = rowY[m.rIdx];
    ctx.save();
    if (m.ls.rotateDeg) {
      ctx.translate(0, y);
      ctx.rotate((m.ls.rotateDeg * Math.PI) / 180);
      ctx.translate(0, -y);
    }

    // Skewed royal-blue highlighter stroke for Marker
    if (tpl.boxStyle === "marker-stroke") {
      const wipe = clamp(rawRowP * 1.15, 0, 1);
      const px = 20 * scaleFactor;
      const py = 6 * scaleFactor;
      ctx.save();
      ctx.translate(0, y);
      ctx.rotate(((m.rIdx % 2 === 0 ? -1.4 : 1.0) * Math.PI) / 180);
      ctx.fillStyle = "#2563EB";
      roundRect(ctx, -m.rowW / 2 - px, -m.fs * 0.58 - py, (m.rowW + px * 2) * wipe, m.fs * 1.16 + py * 2, 5 * scaleFactor);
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

    const isSpread =
      ((tpl.specialFx === "spread-bottom" && m.rIdx === 1) ||
        (tpl.specialFx === "spread-top" && m.rIdx === 0)) &&
      m.wordItems.length > 1;
    const spreadBoxW = Math.max(m.rowW, widestW * 0.9);
    const totalWordsOnlyW = m.wordItems.reduce((s, it) => s + it.mw, 0);
    const spreadGap = isSpread ? Math.max(m.spW, (spreadBoxW - totalWordsOnlyW) / (m.wordItems.length - 1)) : m.spW;

    const startX = isSpread
      ? -spreadBoxW / 2
      : m.ls.align === "left"
        ? -widestW / 2
        : m.ls.align === "right"
          ? widestW / 2 - m.rowW
          : -m.rowW / 2;
    let x = startX;

    m.wordItems.forEach((it) => {
      const wIdx = it.flatIdx;
      const isAct = wIdx === activeIdx;
      const isSpoken = wIdx <= activeIdx;
      const isEmph = Boolean(it.w.emphasized);
      const isHeroWord = m.isHeroRow || isEmph;
      const wStyle = isEmph && !m.isHeroRow ? heroLayerStyle : m.ls;
      const midX = x + it.mw / 2;

      // Exact shared motion math matching MultiLineRemotionRenderer 1:1
      const wStart = it.w.start ?? segStart + wIdx * 0.08;
      const wElapsed = Math.max(0, currentTime - wStart);

      let wx = midX;
      let wy = y;
      let ws = 1;
      let wAlpha = 1;

      if (tpl.wordMode === "dim-unspoken") {
        wAlpha = isSpoken ? 1 : 0.35;
      } else if (tpl.wordMode === "ink-fill") {
        wAlpha = 1;
      } else if (isHeroWord) {
        const hp = computeHeroPopMotion(wElapsed, speedVal, animStyle);
        if (currentTime < wStart || hp.opacity <= 0.01) {
          x += it.mw + spreadGap;
          return;
        }
        wAlpha = hp.opacity;
        ws = hp.scale;
      } else {
        const ss = computeSecondarySlideMotion(wElapsed, speedVal);
        if (currentTime < wStart || ss.opacity <= 0.01) {
          x += it.mw + spreadGap;
          return;
        }
        wAlpha = ss.opacity;
        wx += ss.translateX * scaleFactor;
        wy += ss.translateY * scaleFactor;
      }

      ctx.save();
      ctx.globalAlpha *= wAlpha;
      ctx.translate(wx, wy);
      if (ws !== 1) ctx.scale(ws, ws);
      if (isEmph && !m.isHeroRow) {
        const hFam = resolveCanvasFont(wStyle.fontFamily, m.isTelugu);
        const hFs = Math.max(m.fs, Math.round(wStyle.fontSize * scaleFactor * (m.isTelugu ? 0.84 : 1)));
        ctx.font = `${wStyle.italic ? "italic " : ""}${wStyle.fontWeight} ${hFs}px ${hFam}`;
      }

      if (tpl.wordMode === "hollow-emphasis" && (isAct || isEmph)) {
        ctx.lineWidth = Math.max(1.5, 3.2 * scaleFactor);
        ctx.strokeStyle = m.ls.highlightColor || "#FACC15";
        if (isPremium) {
          ctx.shadowColor = hexToRgba(m.ls.highlightColor || "#FACC15", 0.45);
          ctx.shadowBlur = 18 * scaleFactor;
        }
        ctx.strokeText(it.txt, 0, 0);
        ctx.restore();
        x += it.mw + spreadGap;
        return;
      }

      if (tpl.wordMode === "active-pill" && isAct) {
        const px = 14 * scaleFactor;
        const py = 6 * scaleFactor;
        ctx.fillStyle = m.ls.highlightColor || "#EF0000";
        if (isPremium) {
          ctx.shadowColor = hexToRgba(m.ls.highlightColor || "#EF0000", 0.6);
          ctx.shadowBlur = 20 * scaleFactor;
        }
        roundRect(ctx, -it.mw / 2 - px, -m.fs * 0.55 - py, it.mw + px * 2, m.fs * 1.1 + py * 2, 8 * scaleFactor);
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(it.txt, 0, 0);
        ctx.restore();
        x += it.mw + spreadGap;
        return;
      }

      if (tpl.wordMode === "ink-fill") {
        ctx.fillStyle = isSpoken ? "#111827" : "#B0B7C3";
        ctx.fillText(it.txt, 0, 0);
        ctx.restore();
        x += it.mw + spreadGap;
        return;
      }

      const highlightNow = tpl.wordMode === "highlight-active" ? isAct || isEmph : isEmph;
      const baseFill = highlightNow ? wStyle.highlightColor : wStyle.textColor;

      if (tpl.specialFx === "chromatic-focus") {
        ctx.fillStyle = "rgba(56,189,248,0.82)";
        ctx.fillText(it.txt, -2.2 * scaleFactor, 0);
        ctx.fillStyle = "rgba(244,63,94,0.72)";
        ctx.fillText(it.txt, 2.2 * scaleFactor, 0);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(it.txt, 0, 0);
        ctx.restore();
        x += it.mw + spreadGap;
        return;
      }

      if (tpl.specialFx === "extrude-cyan") {
        const steps = isPremium ? 6 : 3;
        ctx.fillStyle = "#0A5C66";
        for (let s = steps; s >= 1; s--) {
          ctx.fillText(it.txt, s * 1.4 * scaleFactor, s * 1.5 * scaleFactor);
        }
      } else {
        // Exact soft black drop shadow hierarchy:
        // - Hero words: 0 10px 28px rgba(0,0,0,0.78)
        // - Secondary words: 0 4px 14px rgba(0,0,0,0.85)
        const shOp = wStyle.shadowOpacity ?? (isHeroWord ? 0.78 : 0.85);
        if (shOp > 0.02) {
          ctx.shadowColor = hexToRgba(wStyle.shadowColor || "#000000", shOp);
          ctx.shadowBlur = (wStyle.shadowSoftness ?? (isHeroWord ? 28 : 14)) * scaleFactor;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = (wStyle.shadowLength ?? (isHeroWord ? 10 : 4)) * scaleFactor;
          ctx.fillStyle = baseFill;
          ctx.fillText(it.txt, 0, 0);
        }
      }

      if (isPremium && (wStyle.glowSpread ?? 0) > 1 && wStyle.glowColor) {
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.shadowColor = hexToRgba(
          highlightNow && tpl.wordMode === "highlight-active" ? wStyle.highlightColor : wStyle.glowColor,
          wStyle.glowOpacity ?? 0.48
        );
        ctx.shadowBlur = (wStyle.glowSpread ?? 20) * scaleFactor;
        ctx.fillStyle = baseFill;
        ctx.fillText(it.txt, 0, 0);
      }

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      if (wStyle.strokeWidth) {
        ctx.lineWidth = Math.max(1, wStyle.strokeWidth * scaleFactor);
        ctx.strokeStyle = wStyle.strokeColor || "#000000";
        ctx.strokeText(it.txt, 0, 0);
      }

      if (isPremium && wStyle.gradient) {
        ctx.fillStyle = makeCanvasGradient(ctx, wStyle.gradient, 0, 0, it.mw, m.fs);
      } else if (isPremium && wStyle.shineEnabled && !m.isTelugu) {
        const sp = (elapsed * 0.85) % 1;
        const bc = (sp - 0.5) * it.mw * 1.6;
        const grad = ctx.createLinearGradient(bc - m.fs * 0.5, -m.fs * 0.5, bc + m.fs * 0.5, m.fs * 0.5);
        grad.addColorStop(0, baseFill);
        grad.addColorStop(0.5, "#FFFFFF");
        grad.addColorStop(1, baseFill);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = baseFill;
      }
      ctx.fillText(it.txt, 0, 0);
      ctx.restore();

      x += it.mw + spreadGap;
    });

    // Portugal delicate white flourish underline
    if (tpl.specialFx === "swoosh-white" && m.rIdx === rowMetas.length - 1) {
      const sy = y + m.fs * 0.52;
      const hw = Math.max(85 * scaleFactor, m.rowW * 0.48);
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = Math.max(1.5, 2.2 * scaleFactor);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-hw * 0.8, sy);
      ctx.lineTo(hw * 0.85, sy - 3 * scaleFactor);
      ctx.lineTo(-hw * 0.45, sy + 7 * scaleFactor);
      ctx.lineTo(hw * 0.9, sy + 10 * scaleFactor);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  });

  ctx.restore();
}
