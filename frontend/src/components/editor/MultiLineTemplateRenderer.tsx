"use client";

import React, { useEffect, useRef, useState } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { isRegisteredCustomFont } from "@/lib/customFonts";
import { getFontCssStack, hasTeluguScript, isTeluguFont, loadGoogleFont } from "@/lib/fonts";
import {
  assignPhraseToTemplateSlots,
  getMergedSamsaamSlot,
  MultiLineSlotStyle,
  MultiLineTemplateDef,
  TemplateGradient,
} from "@/lib/samsaamTemplates";
import { LineLayerKey, StyleConfig, WordItem } from "@/lib/types";

function hexToRgba(hex: string | undefined, alpha: number): string {
  if (!hex) return `rgba(255,255,255,${alpha})`;
  if (hex.startsWith("rgba(") || hex.startsWith("rgb(")) return hex;
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function gradientToCss(g: TemplateGradient): string {
  const stops = g.stops.map((s) => `${s.color} ${Math.round(s.offset * 100)}%`).join(", ");
  return `linear-gradient(${g.angle}deg, ${stops})`;
}

function resolveFontStack(family: string, textIsTelugu: boolean): string {
  if (isRegisteredCustomFont(family)) {
    return `"${family}", "Noto Sans Telugu", sans-serif`;
  }
  if (textIsTelugu) {
    if (isTeluguFont(family)) return getFontCssStack(family);
    return `var(--font-telugu-ramabhadra), "Ramabhadra", "Noto Sans Telugu", sans-serif`;
  }
  if (family === "Instrument Serif" || family === "Playfair Display") {
    return `"${family}", Georgia, serif`;
  }
  if (family === "Pacifico" || family === "Yellowtail" || family === "Permanent Marker" || family === "Caveat") {
    return `"${family}", cursive`;
  }
  return `"${family}", "Plus Jakarta Sans", "Poppins", sans-serif`;
}

function buildTextShadow(
  ls: MultiLineSlotStyle,
  scale: number,
  isPremium: boolean,
  extrudeCyan?: boolean
): string | undefined {
  const parts: string[] = [];
  if (extrudeCyan) {
    const steps = isPremium ? 6 : 3;
    for (let i = 1; i <= steps; i++) {
      parts.push(`${(i * 1.1 * scale).toFixed(1)}px ${(i * 1.2 * scale).toFixed(1)}px 0px #0E7490`);
    }
    if (isPremium) {
      parts.push(`0 0 ${Math.round(24 * scale)}px rgba(34,211,238,0.62)`);
    }
    return parts.join(", ");
  }
  if ((ls.shadowOpacity ?? 0.78) > 0.02) {
    const y = Math.round((ls.shadowLength ?? 4) * scale);
    const b = Math.round((ls.shadowSoftness ?? 12) * scale);
    parts.push(`0 ${y}px ${b}px ${hexToRgba(ls.shadowColor || "#000000", ls.shadowOpacity ?? 0.78)}`);
  }
  if (isPremium && (ls.glowSpread ?? 0) > 1 && ls.glowColor) {
    parts.push(`0 0 ${Math.round((ls.glowSpread ?? 16) * scale)}px ${hexToRgba(ls.glowColor, ls.glowOpacity ?? 0.45)}`);
    parts.push(`0 0 ${Math.round((ls.glowSpread ?? 16) * 1.65 * scale)}px ${hexToRgba(ls.glowColor, (ls.glowOpacity ?? 0.45) * 0.45)}`);
  }
  return parts.length ? parts.join(", ") : undefined;
}

const PortugalSwooshSvg: React.FC<{ widthPx: number }> = ({ widthPx }) => (
  <svg
    width={widthPx}
    height={Math.max(8, Math.round(widthPx * 0.09))}
    viewBox="0 0 180 18"
    fill="none"
    className="mx-auto -mt-1 pointer-events-none"
    aria-hidden="true"
  >
    <path
      d="M6 12C54 2 126 1 174 13"
      stroke="#EF4444"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
  </svg>
);

const FrameTagsBox: React.FC<{ children: React.ReactNode; scale: number; isPremium: boolean }> = ({
  children,
  scale,
  isPremium,
}) => {
  const sq = Math.max(4, Math.round(8 * scale));
  const half = -Math.round(sq / 2);
  const borderCol = isPremium ? "#A3E635" : "#CA8A04";
  return (
    <div
      style={{
        position: "relative",
        border: `${Math.max(1, 1.5 * scale)}px solid ${borderCol}`,
        padding: `${Math.round(14 * scale)}px ${Math.round(28 * scale)}px`,
        boxShadow: isPremium ? `0 0 ${Math.round(18 * scale)}px rgba(163,230,53,0.22)` : undefined,
      }}
    >
      {/* Corner Vertex Squares */}
      {[
        { top: half, left: half },
        { top: half, right: half },
        { bottom: half, left: half },
        { bottom: half, right: half },
      ].map((pos, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            width: sq,
            height: sq,
            backgroundColor: borderCol,
            border: "1px solid #08090D",
            ...pos,
          }}
        />
      ))}
      {/* Subtle Outer Guide Ticks */}
      <span
        style={{
          position: "absolute",
          top: -Math.round(8 * scale),
          left: "50%",
          width: 1,
          height: Math.round(7 * scale),
          backgroundColor: borderCol,
          opacity: 0.75,
        }}
      />
      <span
        style={{
          position: "absolute",
          bottom: -Math.round(8 * scale),
          left: "50%",
          width: 1,
          height: Math.round(7 * scale),
          backgroundColor: borderCol,
          opacity: 0.75,
        }}
      />
      {children}
    </div>
  );
};

// Map speedUi (0..100, default 50) to duration multiplier (1.8x slow -> 0.45x snappy)
export function speedPctToDurationMult(speedPct: number): number {
  const clamped = Math.max(0, Math.min(100, speedPct));
  return 1.8 - (clamped / 100) * 1.35;
}

/**
 * Live CSS/DOM preview box rendered inside each Template Card (`h-[116px] #08090D`).
 * Animates gently on hover and continuously when selected!
 */
export const MultiLinePreviewCard: React.FC<{
  tpl: MultiLineTemplateDef;
  selected: boolean;
  hovered: boolean;
  animationStyle: "smooth" | "impact";
  speedPct: number;
  fxMode: "light" | "premium";
}> = ({ tpl, selected, hovered, animationStyle, speedPct, fxMode }) => {
  const [phase, setPhase] = useState(1);
  const rafRef = useRef<number | null>(null);
  const isPremium = fxMode === "premium";

  useEffect(() => {
    loadGoogleFont(tpl.layers.line1.fontFamily || "Plus Jakarta Sans");
    loadGoogleFont(tpl.layers.line2.fontFamily || "Archivo Black");
    loadGoogleFont(tpl.layers.line3.fontFamily || "Plus Jakarta Sans");
  }, [tpl]);

  useEffect(() => {
    const active = selected || hovered;
    if (!active) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setPhase(1);
      return;
    }
    const start = performance.now();
    const cycleMs = Math.max(900, Math.round(1650 * speedPctToDurationMult(speedPct)));
    const tick = (now: number) => {
      const elapsed = (now - start) % cycleMs;
      setPhase(Math.min(1, elapsed / (cycleMs * 0.42)));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [selected, hovered, speedPct]);

  // Smooth damped glide vs Impact spring overshoot
  const eased =
    animationStyle === "impact"
      ? (() => {
          const p = phase;
          const c1 = 2.05;
          const c3 = c1 + 1;
          return p >= 1 ? 1 : 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
        })()
      : 1 - Math.pow(1 - phase, 4);

  const scale = animationStyle === "impact" ? 0.84 + 0.16 * eased : 0.96 + 0.04 * eased;
  const ty = animationStyle === "impact" ? (1 - eased) * 8 : (1 - eased) * 12;
  const opacity = Math.min(1, phase * 2.1);

  // Convert 1080-base font sizes down neatly for ~260x116 card preview box
  const s = 0.255;

  const renderSlotText = (
    text: string,
    ls: MultiLineSlotStyle,
    slotIdx: number
  ) => {
    if (!text) return null;
    const fs = Math.max(8, Math.round((ls.fontSize ?? 64) * s));
    const display = ls.uppercase ? text.toUpperCase() : text;
    const hasGrad = isPremium && Boolean(ls.gradient);
    const hasStrokeGlass = tpl.specialFx === "stroke-glass";
    const words = display.split(/\s+/);

    const wrapStyle: React.CSSProperties = {
      fontFamily: resolveFontStack(ls.fontFamily || "Plus Jakarta Sans", false),
      fontWeight: ls.fontWeight ?? 700,
      fontSize: `${fs}px`,
      fontStyle: ls.italic ? "italic" : "normal",
      letterSpacing: `${((ls.letterSpacing ?? 0) * s).toFixed(1)}px`,
      lineHeight: Math.max(0.84, ls.lineHeight ?? 1.0),
      transform: [
        ls.overlapOffsetY ? `translateY(${Math.round(ls.overlapOffsetY * s)}px)` : "",
        ls.rotateDeg ? `rotate(${ls.rotateDeg}deg)` : "",
      ]
        .filter(Boolean)
        .join(" ") || undefined,
      WebkitTextStroke: hasStrokeGlass
        ? "1px rgba(255,255,255,0.9)"
        : ls.strokeWidth
          ? `${Math.max(0.5, ls.strokeWidth * s).toFixed(1)}px ${ls.strokeColor || "#000000"}`
          : undefined,
      paintOrder: "stroke fill",
      textAlign: ls.align ?? "center",
      width: ls.align === "left" || ls.align === "right" ? "100%" : undefined,
      display: tpl.specialFx === "spread-top" && slotIdx === 1 ? "flex" : "block",
      justifyContent: tpl.specialFx === "spread-top" && slotIdx === 1 ? "space-between" : undefined,
    };

    if (tpl.specialFx === "spread-top" && slotIdx === 1) {
      return (
        <div key={slotIdx} style={{ ...wrapStyle, width: "86%", color: ls.textColor }}>
          {words.map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
      );
    }

    if (tpl.boxStyle === "marker-stroke") {
      return (
        <div key={slotIdx} style={{ ...wrapStyle, marginTop: slotIdx > 0 ? 3 : 0 }}>
          <span
            style={{
              backgroundColor: "#2563EB",
              padding: "1px 6px",
              borderRadius: 3,
              color: "#FFFFFF",
              boxShadow: isPremium ? "0 0 12px rgba(37,99,235,0.5)" : undefined,
            }}
          >
            {display}
          </span>
        </div>
      );
    }

    if (tpl.wordMode === "dim-unspoken" || tpl.wordMode === "ink-fill" || tpl.wordMode === "active-pill" || tpl.wordMode === "highlight-active") {
      const targetWord = tpl.previewHighlightWord?.toLowerCase();
      return (
        <div key={slotIdx} style={{ ...wrapStyle, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.22em" }}>
          {words.map((w, i) => {
            const clean = w.replace(/[.,!?;:]/g, "").toLowerCase();
            const isTarget = targetWord
              ? clean === targetWord.replace(/[.,!?;:]/g, "").toLowerCase()
              : i === Math.min(1, words.length - 1);
            if (tpl.wordMode === "active-pill" && isTarget) {
              return (
                <span
                  key={i}
                  style={{
                    backgroundColor: "#EF4444",
                    color: "#FFFFFF",
                    padding: "0px 6px",
                    borderRadius: 5,
                    boxShadow: isPremium ? "0 0 10px rgba(239,68,68,0.6)" : undefined,
                  }}
                >
                  {w}
                </span>
              );
            }
            if (tpl.wordMode === "ink-fill") {
              return (
                <span key={i} style={{ color: i <= 2 ? "#111827" : "#9CA3AF" }}>
                  {w}
                </span>
              );
            }
            if (tpl.wordMode === "dim-unspoken") {
              return (
                <span key={i} style={{ color: "#FFFFFF", opacity: i <= 1 ? 1 : 0.35 }}>
                  {w}
                </span>
              );
            }
            return (
              <span
                key={i}
                style={{
                  color: isTarget ? ls.highlightColor || "#22C55E" : ls.textColor || "#FFFFFF",
                  textShadow:
                    isTarget && isPremium && ls.glowColor
                      ? `0 0 12px ${hexToRgba(ls.glowColor, ls.glowOpacity ?? 0.65)}`
                      : buildTextShadow(ls, s, false),
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
      );
    }

    return (
      <div
        key={slotIdx}
        style={{
          ...wrapStyle,
          color: hasGrad ? "transparent" : ls.textColor,
          backgroundImage: hasGrad && ls.gradient ? gradientToCss(ls.gradient) : undefined,
          WebkitBackgroundClip: hasGrad ? "text" : undefined,
          backgroundClip: hasGrad ? "text" : undefined,
          filter:
            hasGrad && isPremium && ls.glowColor
              ? `drop-shadow(0 0 ${Math.round((ls.glowSpread ?? 16) * s)}px ${hexToRgba(ls.glowColor, (ls.glowOpacity ?? 0.45) * 0.85)})`
              : undefined,
          textShadow: hasGrad
            ? undefined
            : buildTextShadow(ls, s, isPremium, tpl.specialFx === "extrude-cyan"),
        }}
      >
        {display}
        {tpl.specialFx === "swoosh-red" && slotIdx === 1 && <PortugalSwooshSvg widthPx={88} />}
      </div>
    );
  };

  const innerContent = (
    <div
      className="w-full flex flex-col items-center justify-center px-2"
      style={{
        opacity,
        transform: `translateY(${ty.toFixed(1)}px) scale(${scale.toFixed(3)})`,
      }}
    >
      {tpl.previewLines[0] && renderSlotText(tpl.previewLines[0], tpl.layers.line1, 0)}
      {tpl.previewLines[1] && renderSlotText(tpl.previewLines[1], tpl.layers.line2, 1)}
      {tpl.previewLines[2] && renderSlotText(tpl.previewLines[2], tpl.layers.line3, 2)}
    </div>
  );

  // Authentic box backgrounds matching each template card in the reference strips
  let stageBg = "#08090D";
  if (tpl.boxStyle === "glass" && isPremium) {
    stageBg = "radial-gradient(ellipse at 30% 45%, rgba(56,189,248,0.22), transparent 58%), radial-gradient(ellipse at 72% 55%, rgba(251,191,36,0.16), transparent 60%), #08090D";
  } else if (tpl.layers.line2.glowColor && isPremium && tpl.boxStyle === "none") {
    stageBg = `radial-gradient(ellipse at center, ${hexToRgba(tpl.layers.line2.glowColor, 0.14)} 0%, #08090D 72%)`;
  }

  return (
    <div
      style={{ background: stageBg }}
      className="h-[116px] rounded-xl border border-white/[0.05] flex flex-col items-center justify-center px-3 overflow-hidden relative select-none"
    >
      {tpl.boxStyle === "ink-card" ? (
        <div className="bg-[#F3F4F6] rounded-lg px-4 py-2 shadow-xl max-w-[94%]">
          {innerContent}
        </div>
      ) : tpl.boxStyle === "focus-blue" ? (
        <div
          className="bg-[#2563EB] rounded-md px-5 py-2"
          style={{ boxShadow: isPremium ? "0 10px 28px rgba(37,99,235,0.52)" : undefined }}
        >
          {innerContent}
        </div>
      ) : tpl.boxStyle === "glass" ? (
        <div
          className="rounded-2xl px-5 py-2.5 border border-white/25"
          style={{
            backgroundColor: "rgba(255,255,255,0.12)",
            backdropFilter: isPremium ? "blur(16px)" : undefined,
            boxShadow: isPremium ? "0 12px 32px rgba(0,0,0,0.45)" : undefined,
          }}
        >
          {innerContent}
        </div>
      ) : tpl.boxStyle === "creative-green" ? (
        <div className="bg-[#14532D]/90 border-2 border-[#4ADE80]/55 rounded-xl px-4 py-2 shadow-lg">
          {innerContent}
        </div>
      ) : tpl.boxStyle === "frame-tags" ? (
        <FrameTagsBox scale={0.45} isPremium={isPremium}>
          {innerContent}
        </FrameTagsBox>
      ) : (
        innerContent
      )}
    </div>
  );
};

interface MultiLineRemotionRendererProps {
  tpl: MultiLineTemplateDef;
  line: WordItem[];
  styleConfig: StyleConfig;
  activeWordIndex: number;
  windowEnd?: number;
  isStaticPreview?: boolean;
}

/**
 * Live Remotion / DOM renderer for all 46 multi-line creator templates.
 * Reacts live to Smooth | Impact, Close Gap, Speed (0-100), Light | Premium FX,
 * manual Settings -> LAYERS overrides, and Telugu Unicode safe fonts/line heights.
 */
export const MultiLineRemotionRenderer: React.FC<MultiLineRemotionRendererProps> = ({
  tpl,
  line,
  styleConfig,
  activeWordIndex,
  windowEnd,
  isStaticPreview = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const currentTime = frame / fps;
  const scaleFactor = width / 1080;

  const isPremium = (styleConfig.fxMode ?? "premium") === "premium";
  const animStyle = styleConfig.animationStyle ?? tpl.defaultAnimationStyle ?? "smooth";
  const speedVal = Math.max(0.25, styleConfig.animationSpeed ?? tpl.defaultAnimationSpeed ?? 1);
  // animationSpeed stores 0.55..2.22 (higher = faster). Convert cleanly to enter duration
  const enterDur = Math.max(0.18, Math.min(0.85, (animStyle === "impact" ? 0.34 : 0.5) / speedVal));

  const segStart = line[0]?.start ?? 0;
  const elapsed = Math.max(0, currentTime - segStart);
  const rawP = isStaticPreview ? 1 : Math.max(0, Math.min(1, elapsed / enterDur));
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
  const entryOpacity = Math.min(1, rawP * 2.2);
  const entryBlur =
    !isStaticPreview && isPremium && animStyle === "smooth" && rawP < 0.75
      ? (1 - rawP / 0.75) * 6 * scaleFactor
      : 0;

  const exitAlpha =
    windowEnd && !isStaticPreview && currentTime > windowEnd - 0.14
      ? Math.max(0, Math.min(1, (windowEnd - currentTime) / 0.14))
      : 1;

  const rows = assignPhraseToTemplateSlots(
    line,
    tpl,
    styleConfig.captionSettings?.maxCharsPerLine ?? 18
  );

  const posX = 50 + (styleConfig.xPosition ?? tpl.defaultXPosition);
  const posY = styleConfig.yPosition ?? tpl.defaultYPosition;

  // Flat index offset per row so word-timed active highlight/pill tracks accurately
  const rowOffsets = rows.map((_, rIdx) =>
    rows.slice(0, rIdx).reduce((acc, r) => acc + r.length, 0)
  );

  const renderRow = (rowWords: WordItem[], rIdx: number) => {
    const layerKey: LineLayerKey = rIdx === 0 ? "line1" : rIdx === 1 ? "line2" : "line3";
    const ls = getMergedSamsaamSlot(tpl, styleConfig, layerKey);
    const rawStr = rowWords.map((w) => w.text).join(" ");
    const isTelugu = hasTeluguScript(rawStr);
    const fam = resolveFontStack(ls.fontFamily, isTelugu);
    const lenScale = rawStr.length > 14 ? Math.max(0.56, 15 / rawStr.length) : 1;
    const fontSizePx = Math.max(
      20 * scaleFactor,
      Math.round(ls.fontSize * scaleFactor * (isTelugu ? 0.84 : 1) * lenScale)
    );
    // Telugu Unicode safety: guarantee lineHeight >= 1.24 (>= 1.15)
    const lineHeight = isTelugu ? Math.max(1.24, ls.lineHeight ?? 1.24) : Math.max(0.84, ls.lineHeight ?? 1.0);
    const hasGrad = isPremium && Boolean(ls.gradient);
    const justify =
      ls.align === "left" ? "flex-start" : ls.align === "right" ? "flex-end" : "center";

    // Marker left-to-right highlighter wipe progress
    const markerWipePct =
      tpl.boxStyle === "marker-stroke"
        ? isStaticPreview
          ? 100
          : Math.min(100, Math.round(rawP * 115))
        : 100;

    // Animated metallic light-sweep shine (Premium Mode)
    const showShine = isPremium && Boolean(ls.shineEnabled) && !hasGrad && !isTelugu;
    const shineOffset = -30 + ((elapsed * 120) % 160);

    const rowInner = (
      <div
        key={`${layerKey}-${rIdx}`}
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: justify,
          alignItems: "baseline",
          columnGap: `${Math.max(5, Math.round(fontSizePx * 0.24 + (ls.wordSpacing ?? 0) * scaleFactor))}px`,
          rowGap: `${Math.round(4 * scaleFactor)}px`,
          lineHeight,
          transform: [
            ls.overlapOffsetY ? `translateY(${Math.round(ls.overlapOffsetY * scaleFactor)}px)` : "",
            ls.rotateDeg ? `rotate(${ls.rotateDeg}deg)` : "",
          ]
            .filter(Boolean)
            .join(" ") || undefined,
          width: "100%",
        }}
      >
        {rowWords.map((word, wIdx) => {
          const flatIdx = rowOffsets[rIdx] + wIdx;
          const isAct = flatIdx === activeWordIndex;
          const isSpoken = flatIdx <= activeWordIndex || isStaticPreview;
          const isEmph = Boolean(word.emphasized);
          const display = ls.uppercase
            ? word.text.toUpperCase()
            : styleConfig.textTransform === "lowercase"
              ? word.text.toLowerCase()
              : word.text;

          const baseTextStyle: React.CSSProperties = {
            fontFamily: fam,
            fontWeight: ls.fontWeight,
            fontSize: `${fontSizePx}px`,
            fontStyle: ls.italic ? "italic" : "normal",
            textDecoration: ls.underline ? "underline" : "none",
            letterSpacing: isTelugu ? "0px" : `${((ls.letterSpacing ?? 0) * scaleFactor).toFixed(1)}px`,
            WebkitTextStroke:
              tpl.specialFx === "stroke-glass"
                ? `${Math.max(1, 2 * scaleFactor).toFixed(1)}px rgba(255,255,255,0.9)`
                : ls.strokeWidth
                  ? `${Math.max(0.8, ls.strokeWidth * scaleFactor).toFixed(1)}px ${ls.strokeColor || "#000000"}`
                  : undefined,
            paintOrder: "stroke fill",
            display: "inline-block",
          };

          if (tpl.wordMode === "active-pill" && isAct) {
            return (
              <span
                key={word.id}
                style={{
                  ...baseTextStyle,
                  backgroundColor: ls.highlightColor || "#EF4444",
                  color: "#FFFFFF",
                  padding: `${Math.round(4 * scaleFactor)}px ${Math.round(14 * scaleFactor)}px`,
                  borderRadius: `${Math.round(10 * scaleFactor)}px`,
                  boxShadow: isPremium ? `0 0 ${Math.round(22 * scaleFactor)}px ${hexToRgba(ls.highlightColor || "#EF4444", 0.6)}` : undefined,
                  transform: `scale(${animStyle === "impact" ? 1.07 : 1.03})`,
                }}
              >
                {display}
              </span>
            );
          }

          if (tpl.wordMode === "ink-fill") {
            return (
              <span
                key={word.id}
                style={{
                  ...baseTextStyle,
                  color: isSpoken ? "#111827" : "#9CA3AF",
                }}
              >
                {display}
              </span>
            );
          }

          if (tpl.wordMode === "dim-unspoken") {
            return (
              <span
                key={word.id}
                style={{
                  ...baseTextStyle,
                  color: "#FFFFFF",
                  opacity: isSpoken ? 1 : 0.35,
                }}
              >
                {display}
              </span>
            );
          }

          if (tpl.wordMode === "highlight-active") {
            const highlightNow = isAct || isEmph;
            return (
              <span
                key={word.id}
                style={{
                  ...baseTextStyle,
                  color: highlightNow ? ls.highlightColor : ls.textColor,
                  textShadow: highlightNow
                    ? buildTextShadow(
                        { ...ls, glowColor: ls.highlightColor, glowSpread: ls.glowSpread ?? 20 },
                        scaleFactor,
                        isPremium
                      )
                    : buildTextShadow(ls, scaleFactor, false),
                  transform: isAct && animStyle === "impact" ? "scale(1.06)" : undefined,
                }}
              >
                {display}
              </span>
            );
          }

          return (
            <span
              key={word.id}
              style={{
                ...baseTextStyle,
                color: hasGrad || showShine ? "transparent" : isEmph ? ls.highlightColor : ls.textColor,
                backgroundImage: hasGrad && ls.gradient
                  ? gradientToCss(ls.gradient)
                  : showShine
                    ? `linear-gradient(110deg, ${isEmph ? ls.highlightColor : ls.textColor} ${shineOffset - 18}%, #FFFFFF ${shineOffset}%, ${isEmph ? ls.highlightColor : ls.textColor} ${shineOffset + 18}%)`
                    : undefined,
                WebkitBackgroundClip: hasGrad || showShine ? "text" : undefined,
                backgroundClip: hasGrad || showShine ? "text" : undefined,
                filter:
                  hasGrad && isPremium && ls.glowColor
                    ? `drop-shadow(0 0 ${Math.round((ls.glowSpread ?? 18) * scaleFactor)}px ${hexToRgba(ls.glowColor, ls.glowOpacity ?? 0.48)})`
                    : undefined,
                textShadow:
                  hasGrad || showShine
                    ? undefined
                    : buildTextShadow(ls, scaleFactor, isPremium, tpl.specialFx === "extrude-cyan"),
              }}
            >
              {display}
            </span>
          );
        })}
      </div>
    );

    if (tpl.boxStyle === "marker-stroke") {
      return (
        <div
          key={`marker-${rIdx}`}
          style={{
            position: "relative",
            display: "inline-block",
            padding: `${Math.round(5 * scaleFactor)}px ${Math.round(18 * scaleFactor)}px`,
            marginBottom: `${Math.round(6 * scaleFactor)}px`,
            overflow: "hidden",
            borderRadius: `${Math.round(8 * scaleFactor)}px`,
          }}
        >
          <span
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: "#2563EB",
              width: `${markerWipePct}%`,
              borderRadius: `${Math.round(8 * scaleFactor)}px`,
              zIndex: 0,
            }}
          />
          <div style={{ position: "relative", zIndex: 1 }}>{rowInner}</div>
        </div>
      );
    }

    return (
      <React.Fragment key={`rowwrap-${rIdx}`}>
        {rowInner}
        {tpl.specialFx === "swoosh-red" && rIdx === 1 && (
          <PortugalSwooshSvg widthPx={Math.round(280 * scaleFactor)} />
        )}
      </React.Fragment>
    );
  };

  const body = (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
      {rows.map((rw, rIdx) => renderRow(rw, rIdx))}
    </div>
  );

  let wrappedBody = body;
  if (tpl.boxStyle === "ink-card") {
    wrappedBody = (
      <div
        style={{
          backgroundColor: "#F3F4F6",
          borderRadius: `${Math.round(18 * scaleFactor)}px`,
          padding: `${Math.round(22 * scaleFactor)}px ${Math.round(38 * scaleFactor)}px`,
          boxShadow: `0 ${Math.round(18 * scaleFactor)}px ${Math.round(44 * scaleFactor)}px rgba(0,0,0,0.45)`,
          maxWidth: "100%",
        }}
      >
        {body}
      </div>
    );
  } else if (tpl.boxStyle === "focus-blue") {
    wrappedBody = (
      <div
        style={{
          backgroundColor: "#2563EB",
          borderRadius: `${Math.round(12 * scaleFactor)}px`,
          padding: `${Math.round(22 * scaleFactor)}px ${Math.round(48 * scaleFactor)}px`,
          boxShadow: isPremium
            ? `0 ${Math.round(18 * scaleFactor)}px ${Math.round(48 * scaleFactor)}px rgba(37,99,235,0.5)`
            : undefined,
        }}
      >
        {body}
      </div>
    );
  } else if (tpl.boxStyle === "glass") {
    wrappedBody = (
      <div
        style={{
          backgroundColor: "rgba(255,255,255,0.12)",
          backdropFilter: isPremium ? `blur(${Math.round(22 * scaleFactor)}px)` : undefined,
          WebkitBackdropFilter: isPremium ? `blur(${Math.round(22 * scaleFactor)}px)` : undefined,
          border: `${Math.max(1, 2 * scaleFactor)}px solid rgba(255,255,255,0.28)`,
          borderRadius: `${Math.round(28 * scaleFactor)}px`,
          padding: `${Math.round(24 * scaleFactor)}px ${Math.round(46 * scaleFactor)}px`,
          boxShadow: isPremium
            ? `0 ${Math.round(20 * scaleFactor)}px ${Math.round(52 * scaleFactor)}px rgba(0,0,0,0.48)`
            : undefined,
        }}
      >
        {body}
      </div>
    );
  } else if (tpl.boxStyle === "creative-green") {
    wrappedBody = (
      <div
        style={{
          backgroundColor: "rgba(20,83,45,0.92)",
          border: `${Math.max(1.5, 3 * scaleFactor)}px solid rgba(74,222,128,0.55)`,
          borderRadius: `${Math.round(22 * scaleFactor)}px`,
          padding: `${Math.round(20 * scaleFactor)}px ${Math.round(40 * scaleFactor)}px`,
          boxShadow: `0 ${Math.round(14 * scaleFactor)}px ${Math.round(36 * scaleFactor)}px rgba(0,0,0,0.45)`,
        }}
      >
        {body}
      </div>
    );
  } else if (tpl.boxStyle === "frame-tags") {
    wrappedBody = (
      <FrameTagsBox scale={scaleFactor} isPremium={isPremium}>
        {body}
      </FrameTagsBox>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        left: `${posX}%`,
        top: `${posY}%`,
        transform: `translate(-50%, -50%) translateY(${entryTy.toFixed(1)}px) scale(${entryScale.toFixed(3)})`,
        width: "90%",
        display: "flex",
        justifyContent: "center",
        opacity: entryOpacity * exitAlpha,
        filter: entryBlur > 0.3 ? `blur(${entryBlur.toFixed(1)}px)` : undefined,
        pointerEvents: "none",
      }}
    >
      {wrappedBody}
    </div>
  );
};
