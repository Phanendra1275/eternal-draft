"use client";

import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getFontCssStack, hasTeluguScript, isTeluguFont } from "@/lib/fonts";
import { StyleConfig, WordItem } from "@/lib/types";

export const CRIMSON_HERO_META = {
  id: "crimson-hero",
  name: "Crimson Hero",
  category: "Creator Motion",
  locked: false,
  fontFamily: "Poppins",
  secondaryFont: "Plus Jakarta Sans",
  textColor: "#FFFFFF",
  highlightColor: "#E50914",
  textTransform: "lowercase" as const,
  wordsPerLine: 5,
  defaultFontSize: 48,
  defaultXPosition: 0,
  defaultYPosition: 62,
  defaultSpeed: 1.0,
  defaultIntensity: 1.0,
  defaultGlow: 16,
};

export function isCrimsonHeroTemplate(templateId?: string | null): boolean {
  return templateId === CRIMSON_HERO_META.id;
}

export const CRIMSON_EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const telSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("te", { granularity: "grapheme" })
    : null;

function splitGraphemes(text: string): string[] {
  if (!telSegmenter) return Array.from(text);
  return Array.from(telSegmenter.segment(text), (s) => s.segment);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || "#E50914").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [229, 9, 20];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export interface CrimsonGradientPalette {
  top: string;
  mid: string;
  bottom: string;
  glowRgb1: [number, number, number];
  glowRgb2: [number, number, number];
  sheenRgb: string;
}

/**
 * Derive exact 3-stop vertical gradient + dual bloom tints from `highlightColor`.
 * Default `#E50914` returns the exact reference stops `#FF3333 -> #E50914 -> #8B0409`.
 */
export function deriveCrimsonHeroGradient(highlightColor?: string): CrimsonGradientPalette {
  const raw = (highlightColor || CRIMSON_HERO_META.highlightColor).trim().toUpperCase();
  if (raw === "#E50914") {
    return {
      top: "#FF3333",
      mid: "#E50914",
      bottom: "#8B0409",
      glowRgb1: [255, 34, 34],
      glowRgb2: [220, 10, 20],
      sheenRgb: "rgba(255,214,214,0.22)",
    };
  }
  const [r, g, b] = parseHexRgb(raw);
  // Boost top stop cleanly toward bright luminous highlight
  const topR = clamp(r + (255 - r) * 0.22 + 12, 0, 255);
  const topG = clamp(g + (255 - g) * 0.16, 0, 255);
  const topB = clamp(b + (255 - b) * 0.16, 0, 255);
  // Deepen bottom stop richly while keeping chromatic depth
  const botR = clamp(r * 0.56, 0, 255);
  const botG = clamp(g * 0.44, 0, 255);
  const botB = clamp(b * 0.44, 0, 255);

  const glow1: [number, number, number] = [
    Math.round(clamp(r + (255 - r) * 0.15, 0, 255)),
    Math.round(clamp(g + (255 - g) * 0.1, 0, 255)),
    Math.round(clamp(b + (255 - b) * 0.1, 0, 255)),
  ];
  const glow2: [number, number, number] = [
    Math.round(clamp(r * 0.88, 0, 255)),
    Math.round(clamp(g * 0.75, 0, 255)),
    Math.round(clamp(b * 0.75, 0, 255)),
  ];
  return {
    top: rgbToHex(topR, topG, topB),
    mid: rgbToHex(r, g, b),
    bottom: rgbToHex(botR, botG, botB),
    glowRgb1: glow1,
    glowRgb2: glow2,
    sheenRgb: `rgba(${Math.round(clamp(r + (255 - r) * 0.7, 0, 255))},${Math.round(clamp(g + (255 - g) * 0.7, 0, 255))},${Math.round(clamp(b + (255 - b) * 0.7, 0, 255))},0.22)`,
  };
}

export interface CrimsonHeroSlots {
  leadWords: WordItem[];
  heroWords: WordItem[];
  tailWords: WordItem[];
}

/**
 * Clean 3-slot phrase grouping adapting smoothly for 1–5 word segments
 * (and gracefully for longer arrays if ever supplied).
 */
export function splitCrimsonHeroSlots(line: WordItem[]): CrimsonHeroSlots {
  const n = line.length;
  if (n <= 0) return { leadWords: [], heroWords: [], tailWords: [] };
  if (n === 1) return { leadWords: [], heroWords: line, tailWords: [] };
  if (n === 2) return { leadWords: [line[0]], heroWords: [line[1]], tailWords: [] };
  if (n === 3) return { leadWords: [line[0]], heroWords: [line[1]], tailWords: [line[2]] };
  if (n === 4) return { leadWords: line.slice(0, 2), heroWords: [line[2]], tailWords: [line[3]] };
  if (n === 5) return { leadWords: line.slice(0, 2), heroWords: [line[2]], tailWords: line.slice(3, 5) };
  const leadEnd = Math.ceil(n * 0.35);
  const heroEnd = Math.min(n - 1, leadEnd + Math.max(1, Math.round(n * 0.25)));
  return {
    leadWords: line.slice(0, leadEnd),
    heroWords: line.slice(leadEnd, heroEnd),
    tailWords: line.slice(heroEnd),
  };
}

/**
 * Estimate lowercase geometric-sans width in em units so narrow glyphs (`i`, `l`, `t`)
 * keep full punch while long words (`animations`, `everything`) always stay inside 82%.
 */
export function estimateCrimsonTextEm(text: string, isTelugu: boolean, isHero: boolean): number {
  const gs = splitGraphemes(text);
  if (isTelugu) {
    return Math.max(1.2, gs.length * (isHero ? 0.84 : 0.72));
  }
  let em = 0;
  for (const ch of gs) {
    if (ch === " ") em += 0.26;
    else if (/[ilj!.,:;'"|]/.test(ch)) em += isHero ? 0.29 : 0.27;
    else if (/[ftr]/.test(ch)) em += isHero ? 0.42 : 0.38;
    else if (/[mwMW]/.test(ch)) em += isHero ? 0.88 : 0.78;
    else if (/[A-Z]/.test(ch)) em += isHero ? 0.68 : 0.62;
    else em += isHero ? 0.57 : 0.52;
  }
  // Subtract slight tight tracking (-0.045em hero, -0.025em lead/tail)
  const trackingAdj = gs.length * (isHero ? -0.04 : -0.02);
  return Math.max(1.0, em + trackingAdj);
}

function formatCrimsonWord(
  text: string,
  textTransform: StyleConfig["textTransform"] | undefined,
  isTelugu: boolean
): string {
  if (isTelugu) return text;
  if (textTransform === "uppercase") return text.toUpperCase();
  return text.toLowerCase();
}

const LATIN_HERO_FONT = `var(--font-poppins), "Poppins", "Plus Jakarta Sans", sans-serif`;
const LATIN_SUB_FONT = `var(--font-plus-jakarta-sans), "Plus Jakarta Sans", "Poppins", sans-serif`;
const TELUGU_HERO_FONT = `var(--font-telugu-ramabhadra), "Ramabhadra", "Noto Sans Telugu", sans-serif`;
const TELUGU_SUB_FONT = `var(--font-telugu-anek), "Anek Telugu", "Noto Sans Telugu", sans-serif`;

interface CrimsonHeroTemplateProps {
  line: WordItem[];
  styleConfig: StyleConfig;
  scaledFontSize: number;
  windowEnd?: number;
  isStaticPreview?: boolean;
}

export const CrimsonHeroTemplate: React.FC<CrimsonHeroTemplateProps> = ({
  line,
  styleConfig,
  scaledFontSize,
  windowEnd,
  isStaticPreview,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const rawTime = frame / fps;

  if (!line.length) return null;

  const scaleFactor = width / 1080;
  const speed = styleConfig.animationSpeed ?? CRIMSON_HERO_META.defaultSpeed;
  const lineStart = line[0].start;
  const lineEnd = line[line.length - 1].end;
  const effectiveWindowEnd = Math.max(lineStart + 0.09, windowEnd ?? lineEnd + 0.25);
  const isOutside = isStaticPreview ?? rawTime < lineStart;

  const effectiveTime = isOutside ? Math.max(lineEnd, lineStart + 1.0) : rawTime;
  const lineFrame = Math.max(0, (effectiveTime - lineStart) * fps * speed);
  const enterFrames = Math.max(4, Math.round(0.18 * fps));

  const allText = line.map((w) => w.text).join(" ");
  const isTelugu = hasTeluguScript(allText);
  const customTeluguFont = isTeluguFont(styleConfig.fontFamily)
    ? getFontCssStack(styleConfig.fontFamily)
    : null;

  const heroFont = isTelugu ? customTeluguFont || TELUGU_HERO_FONT : LATIN_HERO_FONT;
  const subFont = isTelugu ? customTeluguFont || TELUGU_SUB_FONT : LATIN_SUB_FONT;

  // Keep user fontSize slider proportional around native 1080x1920 spec (48px slider -> 124px hero / 42px lead & tail)
  const baseSliderPx = Math.max(24, styleConfig.fontSize || CRIMSON_HERO_META.defaultFontSize);
  const sizeRatio = scaledFontSize / Math.max(1, CRIMSON_HERO_META.defaultFontSize * scaleFactor);
  const maxWidthPx = width * 0.82;

  const { leadWords, heroWords, tailWords } = splitCrimsonHeroSlots(line);
  const leadDisplayText = leadWords
    .map((w) => formatCrimsonWord(w.text, styleConfig.textTransform, isTelugu))
    .join(" ");
  const heroDisplayText = heroWords
    .map((w) => formatCrimsonWord(w.text, styleConfig.textTransform, isTelugu))
    .join(" ");
  const tailDisplayText = tailWords
    .map((w) => formatCrimsonWord(w.text, styleConfig.textTransform, isTelugu))
    .join(" ");

  const targetHeroPx = Math.round(124 * sizeRatio * scaleFactor);
  const targetSubPx = Math.round(42 * sizeRatio * scaleFactor);
  const minHeroPx = Math.round(32 * scaleFactor);
  const minSubPx = Math.round(20 * scaleFactor);

  // Auto-fit strictly inside 82% width so long words never clip horizontally
  const heroEm = estimateCrimsonTextEm(heroDisplayText, isTelugu, true);
  const heroFontSize = Math.min(
    targetHeroPx,
    Math.max(minHeroPx, Math.floor((maxWidthPx * 0.98) / heroEm))
  );

  const fitSubSize = (txt: string) => {
    if (!txt) return targetSubPx;
    const em = estimateCrimsonTextEm(txt, isTelugu, false);
    return Math.min(
      targetSubPx,
      Math.max(minSubPx, Math.floor((maxWidthPx * 0.96) / em))
    );
  };
  const leadFontSize = fitSubSize(leadDisplayText);
  const tailFontSize = fitSubSize(tailDisplayText);

  const subColor = styleConfig.textColor || CRIMSON_HERO_META.textColor;
  const gradient = deriveCrimsonHeroGradient(styleConfig.highlightColor);
  const glowScale = clamp(
    (styleConfig.glowIntensity ?? CRIMSON_HERO_META.defaultGlow) / CRIMSON_HERO_META.defaultGlow,
    0,
    2.5
  );

  const heroGradientCss = `linear-gradient(180deg, ${gradient.top} 0%, ${gradient.mid} 55%, ${gradient.bottom} 100%)`;
  const [g1r, g1g, g1b] = gradient.glowRgb1;
  const [g2r, g2g, g2b] = gradient.glowRgb2;
  const r1 = (12 * glowScale * scaleFactor).toFixed(1);
  const r2 = (28 * glowScale * scaleFactor).toFixed(1);
  const dropY = (10 * scaleFactor).toFixed(1);
  const dropBlur = (26 * scaleFactor).toFixed(1);
  const heroGlowShadow =
    glowScale > 0.02
      ? `0 0 ${r1}px rgba(${g1r},${g1g},${g1b},0.48), 0 0 ${r2}px rgba(${g2r},${g2g},${g2b},0.24), 0 ${dropY}px ${dropBlur}px rgba(0,0,0,0.68)`
      : `0 ${dropY}px ${dropBlur}px rgba(0,0,0,0.68)`;

  const subTextShadow = `0 ${(3 * scaleFactor).toFixed(1)}px ${(12 * scaleFactor).toFixed(1)}px rgba(0,0,0,0.75)`;

  // Subtle diagonal specular glint sweeping across hero (captured from reference video)
  const totalPhraseFrames = Math.max(24, (effectiveWindowEnd - lineStart) * fps);
  const sheenPosPct = isOutside
    ? 62
    : interpolate(lineFrame, [0, Math.min(totalPhraseFrames, 54)], [-35, 135], {
        easing: CRIMSON_EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
  const sheenGradientCss = `linear-gradient(112deg, transparent 38%, ${gradient.sheenRgb} 49%, rgba(255,255,255,0.22) 52%, transparent 62%)`;

  // Smooth exit dissolve over final Math.round(0.14 * fps) frames
  const exitFrames = Math.max(3, Math.round(0.14 * fps));
  const windowEndFrame = effectiveWindowEnd * fps;
  const exitStartFrame = Math.max(lineStart * fps, windowEndFrame - exitFrames);
  const exitProgress = isOutside
    ? 0
    : interpolate(frame, [exitStartFrame, windowEndFrame], [0, 1], {
        easing: CRIMSON_EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
  const exitOpacity = 1 - exitProgress;
  const exitTranslateY = -6 * scaleFactor * exitProgress;

  // Per-word entrance helper (exact 0.18s cubic-bezier(0.16, 1, 0.3, 1))
  const getWordEntrance = (wordStart: number) => {
    if (isOutside) {
      return { opacity: 1, translateY: 0, scale: 1, blurPx: 0 };
    }
    const wordStartFrame = Math.max(0, (wordStart - lineStart) * fps);
    const p = interpolate(lineFrame, [wordStartFrame, wordStartFrame + enterFrames], [0, 1], {
      easing: CRIMSON_EASE_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return {
      opacity: p,
      translateY: (1 - p) * 14 * scaleFactor,
      scale: 0.94 + 0.06 * p,
      blurPx: p >= 0.995 ? 0 : (1 - p) * 6,
    };
  };

  // Keep reference spacing exact for Latin with clean ascender/descender clearance,
  // and prevent Telugu vowel/conjunct clipping
  const leadMarginBottom = isTelugu ? Math.round(4 * scaleFactor) : Math.round(-2 * scaleFactor);
  const tailMarginTop = isTelugu ? Math.round(4 * scaleFactor) : 0;
  const heroLineHeight = isTelugu ? 1.18 : 0.9;
  const subLineHeight = isTelugu ? 1.24 : 1.12;
  const vertPad = isTelugu ? Math.round(14 * scaleFactor) : Math.round(8 * scaleFactor);

  // Guard against accidental NaN slider value
  void baseSliderPx;

  const renderSubLine = (
    wordsList: WordItem[],
    fontSize: number,
    alignSelf: "flex-start" | "flex-end",
    marginStyle: React.CSSProperties
  ) => {
    if (!wordsList.length) return null;
    return (
      <div
        style={{
          alignSelf,
          display: "inline-flex",
          flexWrap: "nowrap",
          alignItems: "baseline",
          gap: Math.round(fontSize * 0.25),
          fontFamily: subFont,
          fontWeight: 600,
          fontSize,
          lineHeight: subLineHeight,
          letterSpacing: isTelugu ? "0em" : "-0.025em",
          color: subColor,
          textTransform: "none",
          textShadow: subTextShadow,
          whiteSpace: "nowrap",
          position: "relative",
          zIndex: 3,
          paddingLeft: alignSelf === "flex-start" && !isTelugu ? Math.round(4 * scaleFactor) : 0,
          paddingTop: isTelugu ? Math.round(4 * scaleFactor) : 0,
          paddingBottom: isTelugu ? Math.round(4 * scaleFactor) : 0,
          ...marginStyle,
        }}
      >
        {wordsList.map((w) => {
          const text = formatCrimsonWord(w.text, styleConfig.textTransform, isTelugu);
          const anim = getWordEntrance(w.start);
          return (
            <span
              key={w.id}
              style={{
                display: "inline-block",
                opacity: anim.opacity,
                transform: `translateY(${anim.translateY.toFixed(2)}px) scale(${anim.scale.toFixed(3)})`,
                filter: anim.blurPx > 0.05 ? `blur(${anim.blurPx.toFixed(2)}px)` : undefined,
                willChange: "transform, opacity, filter",
              }}
            >
              {text}
            </span>
          );
        })}
      </div>
    );
  };

  // Render Hero layer (used identically for glow pass behind, sharp gradient core, and glossy sheen)
  const renderHeroWords = (mode: "glow" | "gradient" | "sheen") => {
    return heroWords.map((w, wIdx) => {
      const display = formatCrimsonWord(w.text, styleConfig.textTransform, isTelugu);
      const wordStartFrame = Math.max(0, (w.start - lineStart) * fps);
      const wordDurFrames = Math.max(enterFrames, (w.end - w.start) * fps);
      const graphemes = splitGraphemes(display);

      // Telugu keeps unbroken ligature/conjunct shaping with smooth horizontal clip reveal
      if (isTelugu) {
        const revealP = isOutside
          ? 1
          : interpolate(
              lineFrame,
              [wordStartFrame, wordStartFrame + Math.max(enterFrames, wordDurFrames * 0.78)],
              [0, 1],
              { easing: CRIMSON_EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );
        const anim = getWordEntrance(w.start);
        const baseSpanStyle: React.CSSProperties = {
          display: "inline-block",
          whiteSpace: "nowrap",
          opacity: anim.opacity,
          transform: `translateY(${anim.translateY.toFixed(2)}px) scale(${anim.scale.toFixed(3)})`,
          clipPath: revealP >= 0.999 ? undefined : `inset(-20% ${((1 - revealP) * 100).toFixed(2)}% -20% 0%)`,
          filter: anim.blurPx > 0.05 ? `blur(${anim.blurPx.toFixed(2)}px)` : undefined,
          paddingTop: Math.round(4 * scaleFactor),
          paddingBottom: Math.round(4 * scaleFactor),
        };
        if (mode === "glow") {
          return (
            <span
              key={w.id}
              style={{
                ...baseSpanStyle,
                color: "transparent",
                textShadow: heroGlowShadow,
              }}
            >
              {display}
            </span>
          );
        }
        if (mode === "sheen") {
          return (
            <span
              key={w.id}
              style={{
                ...baseSpanStyle,
                backgroundImage: sheenGradientCss,
                backgroundSize: "240% 100%",
                backgroundPosition: `${sheenPosPct.toFixed(1)}% 0%`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              {display}
            </span>
          );
        }
        return (
          <span
            key={w.id}
            style={{
              ...baseSpanStyle,
              backgroundImage: heroGradientCss,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            {display}
          </span>
        );
      }

      // Latin: smooth left-to-right per-character reveal across active word duration,
      // keeping already-revealed letters razor-sharp at opacity: 1.
      const charCount = Math.max(1, graphemes.length);
      const staggerSpan =
        charCount > 1
          ? Math.min(Math.max(enterFrames * 0.85, wordDurFrames * 0.72), Math.round(0.48 * fps))
          : 0;
      const charEnterDur = Math.max(4, Math.min(enterFrames, Math.round(0.16 * fps)));

      return (
        <span
          key={`${w.id}-${wIdx}`}
          style={{
            display: "inline-flex",
            alignItems: "baseline",
            whiteSpace: "nowrap",
          }}
        >
          {graphemes.map((ch, cIdx) => {
            let p = 1;
            if (!isOutside) {
              const cStart =
                wordStartFrame + (charCount > 1 ? (cIdx / (charCount - 1)) * staggerSpan : 0);
              p = interpolate(lineFrame, [cStart, cStart + charEnterDur], [0, 1], {
                easing: CRIMSON_EASE_OUT,
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
            }
            const ty = (1 - p) * 14 * scaleFactor;
            const sc = 0.94 + 0.06 * p;
            const blurPx = p >= 0.995 ? 0 : (1 - p) * 6;
            const chStyle: React.CSSProperties = {
              display: "inline-block",
              opacity: p,
              transform: `translateY(${ty.toFixed(2)}px) scale(${sc.toFixed(3)})`,
              filter: blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
              willChange: "transform, opacity, filter",
            };
            const glyph = ch === " " ? "\u00A0" : ch;
            if (mode === "glow") {
              return (
                <span
                  key={cIdx}
                  style={{
                    ...chStyle,
                    color: "transparent",
                    textShadow: heroGlowShadow,
                  }}
                >
                  {glyph}
                </span>
              );
            }
            if (mode === "sheen") {
              return (
                <span
                  key={cIdx}
                  style={{
                    ...chStyle,
                    backgroundImage: sheenGradientCss,
                    backgroundSize: "240% 100%",
                    backgroundPosition: `${sheenPosPct.toFixed(1)}% 0%`,
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                  }}
                >
                  {glyph}
                </span>
              );
            }
            return (
              <span
                key={cIdx}
                style={{
                  ...chStyle,
                  backgroundImage: heroGradientCss,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                {glyph}
              </span>
            );
          })}
        </span>
      );
    });
  };

  const heroBaseStyle: React.CSSProperties = {
    display: "inline-flex",
    flexWrap: "nowrap",
    alignItems: "baseline",
    justifyContent: "center",
    gap: Math.round(heroFontSize * 0.24),
    fontFamily: heroFont,
    fontWeight: isTelugu ? 400 : 900,
    fontSize: heroFontSize,
    lineHeight: heroLineHeight,
    letterSpacing: isTelugu ? "0em" : "-0.045em",
    textTransform: "none",
    whiteSpace: "nowrap",
  };

  return (
    <div
      style={{
        position: "absolute",
        left: `${50 + (styleConfig.xPosition ?? CRIMSON_HERO_META.defaultXPosition)}%`,
        top: `${styleConfig.yPosition ?? CRIMSON_HERO_META.defaultYPosition}%`,
        transform: `translate(-50%, calc(-50% + ${exitTranslateY.toFixed(2)}px))`,
        width: "82%",
        maxWidth: "82%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: exitOpacity,
        pointerEvents: "none",
        paddingTop: vertPad,
        paddingBottom: vertPad,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "stretch",
          maxWidth: "100%",
        }}
      >
        {/* Line 1: Small white lead-in line, flush left */}
        {renderSubLine(leadWords, leadFontSize, "flex-start", {
          marginBottom: leadMarginBottom,
        })}

        {/* Line 2: Oversized lowercase crimson hero with gradient core + controlled bloom */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            display: "inline-flex",
            justifyContent: "center",
            alignSelf: "center",
            paddingLeft: Math.round(4 * scaleFactor),
            paddingRight: Math.round(4 * scaleFactor),
            paddingTop: Math.round(6 * scaleFactor),
            paddingBottom: Math.round(6 * scaleFactor),
          }}
        >
          {/* Controlled outer bloom + grounding shadow pass directly behind text */}
          <div
            aria-hidden="true"
            style={{
              ...heroBaseStyle,
              position: "absolute",
              inset: 0,
              paddingLeft: Math.round(4 * scaleFactor),
              paddingRight: Math.round(4 * scaleFactor),
              paddingTop: Math.round(6 * scaleFactor),
              paddingBottom: Math.round(6 * scaleFactor),
              pointerEvents: "none",
              zIndex: 0,
            }}
          >
            {renderHeroWords("glow")}
          </div>

          {/* Sharp vertical gradient fill directly above glow */}
          <div
            style={{
              ...heroBaseStyle,
              position: "relative",
              zIndex: 1,
            }}
          >
            {renderHeroWords("gradient")}
          </div>

          {/* Subtle glossy diagonal glint matching the reference video */}
          <div
            aria-hidden="true"
            style={{
              ...heroBaseStyle,
              position: "absolute",
              inset: 0,
              paddingLeft: Math.round(4 * scaleFactor),
              paddingRight: Math.round(4 * scaleFactor),
              paddingTop: Math.round(6 * scaleFactor),
              paddingBottom: Math.round(6 * scaleFactor),
              pointerEvents: "none",
              zIndex: 2,
            }}
          >
            {renderHeroWords("sheen")}
          </div>
        </div>

        {/* Line 3: Small white tail follow-up line, flush right */}
        {renderSubLine(tailWords, tailFontSize, "flex-end", {
          marginTop: tailMarginTop,
        })}
      </div>
    </div>
  );
};

/**
 * Crisp live CSS preview card glyph used inside StudioInspector Templates tab.
 */
export const CrimsonHeroPreviewGlyph: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div
      className={`relative w-full h-full flex items-center justify-center overflow-hidden select-none ${
        compact ? "px-2 py-1" : "px-3 py-2"
      }`}
    >
      {/* Soft ambient crimson backing glow matching the reference frame tone */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(ellipse 68% 48% at 50% 54%, rgba(229,9,20,0.28) 0%, rgba(139,4,9,0.08) 52%, transparent 78%)",
        }}
      />
      <div className="relative z-10 inline-flex flex-col items-stretch max-w-full gap-[2px]">
        <span
          style={{
            fontFamily: LATIN_SUB_FONT,
            fontWeight: 600,
            letterSpacing: "-0.025em",
            textShadow: "0 2px 8px rgba(0,0,0,0.8)",
          }}
          className={`self-start text-white leading-none whitespace-nowrap ${
            compact ? "text-[8px]" : "text-[10px]"
          }`}
        >
          if you want your
        </span>

        <span className="relative inline-block self-center py-[2px]">
          <span
            aria-hidden="true"
            style={{
              fontFamily: LATIN_HERO_FONT,
              fontWeight: 900,
              letterSpacing: "-0.045em",
              lineHeight: 0.92,
              color: "transparent",
              textShadow:
                "0 0 8px rgba(255,34,34,0.48), 0 0 18px rgba(220,10,20,0.24), 0 5px 14px rgba(0,0,0,0.7)",
            }}
            className={`absolute inset-x-0 top-[2px] whitespace-nowrap ${
              compact ? "text-[22px]" : "text-[29px]"
            }`}
          >
            captions
          </span>
          <span
            style={{
              fontFamily: LATIN_HERO_FONT,
              fontWeight: 900,
              letterSpacing: "-0.045em",
              lineHeight: 0.92,
              backgroundImage: "linear-gradient(180deg, #FF3333 0%, #E50914 55%, #8B0409 100%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
            className={`relative z-10 block whitespace-nowrap ${
              compact ? "text-[22px]" : "text-[29px]"
            }`}
          >
            captions
          </span>
        </span>

        <span
          style={{
            fontFamily: LATIN_SUB_FONT,
            fontWeight: 600,
            letterSpacing: "-0.025em",
            textShadow: "0 2px 8px rgba(0,0,0,0.8)",
          }}
          className={`self-end text-white leading-none whitespace-nowrap ${
            compact ? "text-[8px]" : "text-[10px]"
          }`}
        >
          to look like
        </span>
      </div>
    </div>
  );
};
