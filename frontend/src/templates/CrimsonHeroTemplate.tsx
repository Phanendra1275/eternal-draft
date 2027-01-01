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
  rimTop: string;
  top: string;
  mid: string;
  lower: string;
  bottom: string;
  bevelShadow: string;
  glowRgbHot: [number, number, number];
  glowRgbCore: [number, number, number];
  glowRgbMid: [number, number, number];
  glowRgbWide: [number, number, number];
  sheenRgb: string;
}

/**
 * Derive rich sculpted 3D crimson gradient + 4-tier Deep Glow palette from `highlightColor`.
 * Default `#E50914` preserves pure blazing crimson all the way through the letter body
 * (no muddy dark bottom) with crisp hot-rose top bevel rim & deep wine edge shadow.
 */
export function deriveCrimsonHeroGradient(highlightColor?: string): CrimsonGradientPalette {
  const raw = (highlightColor || CRIMSON_HERO_META.highlightColor).trim().toUpperCase();
  if (raw === "#E50914") {
    return {
      rimTop: "#FF8F8F",
      top: "#FF2222",
      mid: "#F5060E",
      lower: "#D90008",
      bottom: "#A80006",
      bevelShadow: "#5C0004",
      glowRgbHot: [255, 42, 42],
      glowRgbCore: [255, 12, 20],
      glowRgbMid: [222, 0, 12],
      glowRgbWide: [185, 0, 10],
      sheenRgb: "rgba(255,200,200,0.42)",
    };
  }
  const [r, g, b] = parseHexRgb(raw);
  const mixWhite = (ch: number, amt: number) => clamp(ch + (255 - ch) * amt, 0, 255);
  const scale = (ch: number, f: number) => clamp(ch * f, 0, 255);
  return {
    rimTop: rgbToHex(mixWhite(r, 0.56), mixWhite(g, 0.52), mixWhite(b, 0.52)),
    top: rgbToHex(mixWhite(r, 0.16), mixWhite(g, 0.10), mixWhite(b, 0.10)),
    mid: rgbToHex(r, g, b),
    lower: rgbToHex(scale(r, 0.88), scale(g, 0.82), scale(b, 0.82)),
    bottom: rgbToHex(scale(r, 0.68), scale(g, 0.58), scale(b, 0.58)),
    bevelShadow: rgbToHex(scale(r, 0.36), scale(g, 0.28), scale(b, 0.28)),
    glowRgbHot: [Math.round(mixWhite(r, 0.2)), Math.round(mixWhite(g, 0.14)), Math.round(mixWhite(b, 0.14))],
    glowRgbCore: [Math.round(r), Math.round(g), Math.round(b)],
    glowRgbMid: [Math.round(scale(r, 0.88)), Math.round(scale(g, 0.78)), Math.round(scale(b, 0.78))],
    glowRgbWide: [Math.round(scale(r, 0.74)), Math.round(scale(g, 0.62)), Math.round(scale(b, 0.62))],
    sheenRgb: `rgba(${Math.round(mixWhite(r, 0.76))},${Math.round(mixWhite(g, 0.72))},${Math.round(mixWhite(b, 0.72))},0.42)`,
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
  // Tight punchy After Effects timing matching reference 24fps breakdown
  const subEnterFrames = Math.max(3, Math.round(0.14 * fps));
  const heroCharEnterFrames = Math.max(3, Math.round(0.13 * fps));

  const allText = line.map((w) => w.text).join(" ");
  const isTelugu = hasTeluguScript(allText);
  const customTeluguFont = isTeluguFont(styleConfig.fontFamily)
    ? getFontCssStack(styleConfig.fontFamily)
    : null;

  const heroFont = isTelugu ? customTeluguFont || TELUGU_HERO_FONT : LATIN_HERO_FONT;
  const subFont = isTelugu ? customTeluguFont || TELUGU_SUB_FONT : LATIN_SUB_FONT;

  // Keep user fontSize slider proportional around native 1080x1920 spec (48px slider -> 126px hero / 42px lead & tail)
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

  const targetHeroPx = Math.round(126 * sizeRatio * scaleFactor);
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

  // Saturated blazing crimson core with hot-rose top bevel lip (matches macro close-up)
  const heroGradientCss = `linear-gradient(180deg, ${gradient.rimTop} 0%, ${gradient.top} 9%, ${gradient.mid} 46%, ${gradient.lower} 80%, ${gradient.bottom} 100%)`;

  const [hr, hg, hb] = gradient.glowRgbHot;
  const [cr, cg, cb] = gradient.glowRgbCore;
  const [mr, mg, mb] = gradient.glowRgbMid;
  const [wr, wg, wb] = gradient.glowRgbWide;

  const px = (v: number) => (v * scaleFactor).toFixed(1);
  const gp = (v: number) => (v * glowScale * scaleFactor).toFixed(1);

  // 4-tier optical Deep Glow + crisp grounding contact shadow (zero muddy wash)
  const heroGlowShadow =
    glowScale > 0.02
      ? [
          `0 ${px(4)}px ${px(10)}px rgba(0,0,0,0.92)`,
          `0 ${px(12)}px ${px(28)}px rgba(0,0,0,0.72)`,
          `0 0 ${gp(8)}px rgba(${hr},${hg},${hb},0.72)`,
          `0 0 ${gp(22)}px rgba(${cr},${cg},${cb},0.50)`,
          `0 0 ${gp(48)}px rgba(${mr},${mg},${mb},0.32)`,
          `0 0 ${gp(88)}px rgba(${wr},${wg},${wb},0.18)`,
        ].join(", ")
      : `0 ${px(4)}px ${px(10)}px rgba(0,0,0,0.92), 0 ${px(12)}px ${px(28)}px rgba(0,0,0,0.72)`;

  // Subtle white Deep Glow on crisp lead/tail typography
  const subTextShadow =
    glowScale > 0.02
      ? `0 0 ${gp(8)}px rgba(255,255,255,0.34), 0 0 ${gp(18)}px rgba(255,255,255,0.14), 0 ${px(3)}px ${px(11)}px rgba(0,0,0,0.90)`
      : `0 ${px(3)}px ${px(11)}px rgba(0,0,0,0.90)`;

  // Fast atmospheric ambient spill behind the hero lockup (pulses gently on hero arrival)
  const heroStartSec = heroWords[0]?.start ?? lineStart;
  const heroStartFrame = Math.max(0, (heroStartSec - lineStart) * fps);
  const bloomIn = isOutside
    ? 1
    : interpolate(lineFrame, [heroStartFrame, heroStartFrame + Math.round(0.24 * fps)], [0, 1], {
        easing: CRIMSON_EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
  const bloomPulse = isOutside
    ? 1
    : 1 + 0.08 * Math.sin(Math.max(0, (lineFrame - heroStartFrame) / fps) * 4.5);

  // Sculpted 3D Acrylic CC Light Sweep: crisp narrow ribbon sweeps across right after fast reveal
  const sweepStartF = heroStartFrame + Math.round(0.06 * fps);
  const sweepDurF = Math.max(18, Math.round(0.68 * fps));
  const sheenPosPct = isOutside
    ? 30
    : interpolate(lineFrame, [sweepStartF, sweepStartF + sweepDurF], [-40, 145], {
        easing: CRIMSON_EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
  const sheenGradientCss = `linear-gradient(110deg, transparent 41%, ${gradient.sheenRgb.replace("0.42", "0.24")} 47%, rgba(255,255,255,0.44) 50%, ${gradient.sheenRgb.replace("0.42", "0.20")} 53%, transparent 59%)`;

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

  // Fast silky per-word entrance for lead & tail lines
  const getWordEntrance = (wordStart: number) => {
    if (isOutside) {
      return { opacity: 1, translateY: 0, translateX: 0, scale: 1, blurPx: 0 };
    }
    const wordStartFrame = Math.max(0, (wordStart - lineStart) * fps);
    const p = interpolate(lineFrame, [wordStartFrame, wordStartFrame + subEnterFrames], [0, 1], {
      easing: CRIMSON_EASE_OUT,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return {
      opacity: p,
      translateY: (1 - p) * 8 * scaleFactor,
      translateX: (1 - p) * -4 * scaleFactor,
      scale: 0.95 + 0.05 * p,
      blurPx: p >= 0.985 ? 0 : (1 - p) * 5,
    };
  };

  // Subtle interlocking tightness with crisp clearance above ascenders / below descenders
  const leadMarginBottom = isTelugu ? Math.round(4 * scaleFactor) : Math.round(-2 * scaleFactor);
  const tailMarginTop = isTelugu ? Math.round(4 * scaleFactor) : 0;
  const heroLineHeight = isTelugu ? 1.18 : 0.9;
  const subLineHeight = isTelugu ? 1.24 : 1.1;
  const vertPad = isTelugu ? Math.round(14 * scaleFactor) : Math.round(8 * scaleFactor);
  const bevelStrokePx = Math.max(0.75, 1.4 * scaleFactor);
  const bevelOffsetX = (1.2 * scaleFactor).toFixed(2);
  const bevelOffsetY = (1.6 * scaleFactor).toFixed(2);
  const rimOffsetX = (-0.8 * scaleFactor).toFixed(2);
  const rimOffsetY = (-1.1 * scaleFactor).toFixed(2);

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
          zIndex: 4,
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
                transform: `translate3d(${anim.translateX.toFixed(2)}px, ${anim.translateY.toFixed(2)}px, 0) scale(${anim.scale.toFixed(3)})`,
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

  // Render sculpted Hero layers: 4-tier Deep Glow, 3D bevel dark edge, crisp hot-rose rim,
  // blazing vertical gradient core, and sweeping glossy CC Light Sweep specular glint.
  const renderHeroWords = (mode: "glow" | "bevelShadow" | "rim" | "gradient" | "sheen") => {
    return heroWords.map((w, wIdx) => {
      const display = formatCrimsonWord(w.text, styleConfig.textTransform, isTelugu);
      const wordStartFrame = Math.max(0, (w.start - lineStart) * fps);
      const wordDurFrames = Math.max(heroCharEnterFrames, (w.end - w.start) * fps);
      const graphemes = splitGraphemes(display);

      const applyModeStyle = (base: React.CSSProperties): React.CSSProperties => {
        if (mode === "glow") {
          return {
            ...base,
            color: "transparent",
            textShadow: heroGlowShadow,
          };
        }
        if (mode === "bevelShadow") {
          return {
            ...base,
            color: gradient.bevelShadow,
            WebkitTextStroke: `${(bevelStrokePx * 1.15).toFixed(2)}px ${gradient.bevelShadow}`,
            transform: `${base.transform || ""} translate3d(${bevelOffsetX}px, ${bevelOffsetY}px, 0)`,
          };
        }
        if (mode === "rim") {
          return {
            ...base,
            color: "transparent",
            WebkitTextStroke: `${(bevelStrokePx * 0.95).toFixed(2)}px rgba(255,180,180,0.45)`,
            transform: `${base.transform || ""} translate3d(${rimOffsetX}px, ${rimOffsetY}px, 0)`,
          };
        }
        if (mode === "sheen") {
          return {
            ...base,
            backgroundImage: sheenGradientCss,
            backgroundSize: "240% 100%",
            backgroundPosition: `${sheenPosPct.toFixed(1)}% 0%`,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          };
        }
        return {
          ...base,
          backgroundImage: heroGradientCss,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        };
      };

      // Telugu keeps unbroken ligature/conjunct shaping with fast horizontal clip reveal
      if (isTelugu) {
        const revealDur = Math.max(
          heroCharEnterFrames + 2,
          Math.min(wordDurFrames * 0.65, Math.round(0.32 * fps))
        );
        const revealP = isOutside
          ? 1
          : interpolate(lineFrame, [wordStartFrame, wordStartFrame + revealDur], [0, 1], {
              easing: CRIMSON_EASE_OUT,
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
        const anim = getWordEntrance(w.start);
        const baseSpanStyle: React.CSSProperties = {
          display: "inline-block",
          whiteSpace: "nowrap",
          opacity: anim.opacity,
          transform: `translate3d(${anim.translateX.toFixed(2)}px, ${anim.translateY.toFixed(2)}px, 0) scale(${anim.scale.toFixed(3)})`,
          clipPath:
            revealP >= 0.999 ? undefined : `inset(-22% ${((1 - revealP) * 100).toFixed(2)}% -22% 0%)`,
          filter: anim.blurPx > 0.05 ? `blur(${anim.blurPx.toFixed(2)}px)` : undefined,
          paddingTop: Math.round(4 * scaleFactor),
          paddingBottom: Math.round(4 * scaleFactor),
        };
        return (
          <span key={w.id} style={applyModeStyle(baseSpanStyle)}>
            {display}
          </span>
        );
      }

      // Latin: FAST punchy left-to-right feathered character reveal (~0.24–0.34s total!)
      // matching the reference 24fps breakdown (`hours` locks in ~330ms, `high quality` ~400ms)
      const charCount = Math.max(1, graphemes.length);
      const perCharStep = Math.max(1.0, Math.min(1.6, wordDurFrames / Math.max(4, charCount * 1.6)));
      const maxSpan = Math.min(Math.round(0.30 * fps), Math.max(heroCharEnterFrames, (charCount - 1) * perCharStep));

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
            let settleScale = 1;
            if (!isOutside) {
              const cStart =
                wordStartFrame + (charCount > 1 ? (cIdx / (charCount - 1)) * maxSpan : 0);
              p = interpolate(lineFrame, [cStart, cStart + heroCharEnterFrames], [0, 1], {
                easing: CRIMSON_EASE_OUT,
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              // Crisp micro-pop settle (0.90 -> 1.025 -> 1.0) on each letter entering
              const popPhase = interpolate(
                lineFrame,
                [cStart, cStart + heroCharEnterFrames * 0.72, cStart + heroCharEnterFrames * 1.35],
                [0, 1, 2],
                { easing: CRIMSON_EASE_OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" }
              );
              settleScale =
                popPhase <= 1
                  ? 0.90 + 0.125 * popPhase
                  : 1.025 - 0.025 * (popPhase - 1);
            }
            const ty = (1 - p) * 9 * scaleFactor;
            const tx = (1 - p) * -6 * scaleFactor;
            const blurPx = p >= 0.985 ? 0 : (1 - p) * 7.5;
            const baseChStyle: React.CSSProperties = {
              display: "inline-block",
              opacity: p,
              transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${settleScale.toFixed(3)})`,
              filter: blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
              willChange: "transform, opacity, filter",
            };
            const glyph = ch === " " ? "\u00A0" : ch;
            return (
              <span key={cIdx} style={applyModeStyle(baseChStyle)}>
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
          position: "relative",
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "stretch",
          maxWidth: "100%",
        }}
      >
        {/* Atmospheric Deep Glow wash behind hero (inverse-square crimson spill) */}
        {glowScale > 0.02 && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "50%",
              top: "52%",
              width: "136%",
              height: "165%",
              transform: `translate(-50%, -50%) scale(${(0.92 + 0.08 * bloomIn) * bloomPulse})`,
              background: `radial-gradient(ellipse 52% 46% at 50% 50%, rgba(${cr},${cg},${cb},${(0.32 * Math.min(1.4, glowScale)).toFixed(3)}) 0%, rgba(${wr},${wg},${wb},${(0.14 * Math.min(1.4, glowScale)).toFixed(3)}) 46%, transparent 74%)`,
              opacity: bloomIn,
              pointerEvents: "none",
              zIndex: 0,
            }}
          />
        )}

        {/* Line 1: Small white lead-in line, flush left */}
        {renderSubLine(leadWords, leadFontSize, "flex-start", {
          marginBottom: leadMarginBottom,
        })}

        {/* Line 2: Sculpted 3D crimson hero with 4-tier Deep Glow, bevel rim & light sweep */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            display: "inline-flex",
            justifyContent: "center",
            alignSelf: "center",
            paddingLeft: Math.round(6 * scaleFactor),
            paddingRight: Math.round(6 * scaleFactor),
            paddingTop: Math.round(6 * scaleFactor),
            paddingBottom: Math.round(6 * scaleFactor),
          }}
        >
          {/* Tier 1: Contact shadow + 4-tier optical Deep Glow directly behind text */}
          <div
            aria-hidden="true"
            style={{
              ...heroBaseStyle,
              position: "absolute",
              inset: 0,
              paddingLeft: Math.round(6 * scaleFactor),
              paddingRight: Math.round(6 * scaleFactor),
              paddingTop: Math.round(6 * scaleFactor),
              paddingBottom: Math.round(6 * scaleFactor),
              pointerEvents: "none",
              zIndex: 0,
            }}
          >
            {renderHeroWords("glow")}
          </div>

          {/* Tier 2: Deep 3D extruded bevel shadow edge (bottom-right) */}
          <div
            aria-hidden="true"
            style={{
              ...heroBaseStyle,
              position: "absolute",
              inset: 0,
              paddingLeft: Math.round(6 * scaleFactor),
              paddingRight: Math.round(6 * scaleFactor),
              paddingTop: Math.round(6 * scaleFactor),
              paddingBottom: Math.round(6 * scaleFactor),
              pointerEvents: "none",
              zIndex: 1,
            }}
          >
            {renderHeroWords("bevelShadow")}
          </div>

          {/* Tier 3: Crisp upper-left glossy specular bevel rim */}
          <div
            aria-hidden="true"
            style={{
              ...heroBaseStyle,
              position: "absolute",
              inset: 0,
              paddingLeft: Math.round(6 * scaleFactor),
              paddingRight: Math.round(6 * scaleFactor),
              paddingTop: Math.round(6 * scaleFactor),
              paddingBottom: Math.round(6 * scaleFactor),
              pointerEvents: "none",
              zIndex: 2,
            }}
          >
            {renderHeroWords("rim")}
          </div>

          {/* Tier 4: Sharp blazing crimson vertical gradient fill */}
          <div
            style={{
              ...heroBaseStyle,
              position: "relative",
              zIndex: 3,
            }}
          >
            {renderHeroWords("gradient")}
          </div>

          {/* Tier 5: Sculpted CC Light Sweep diagonal glossy sheen */}
          <div
            aria-hidden="true"
            style={{
              ...heroBaseStyle,
              position: "absolute",
              inset: 0,
              paddingLeft: Math.round(6 * scaleFactor),
              paddingRight: Math.round(6 * scaleFactor),
              paddingTop: Math.round(6 * scaleFactor),
              paddingBottom: Math.round(6 * scaleFactor),
              pointerEvents: "none",
              zIndex: 4,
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
        className="pointer-events-none absolute inset-0 opacity-85"
        style={{
          background:
            "radial-gradient(ellipse 72% 52% at 50% 54%, rgba(255,14,22,0.36) 0%, rgba(185,0,10,0.14) 50%, transparent 78%)",
        }}
      />
      <div className="relative z-10 inline-flex flex-col items-stretch max-w-full gap-[2px]">
        <span
          style={{
            fontFamily: LATIN_SUB_FONT,
            fontWeight: 600,
            letterSpacing: "-0.025em",
            textShadow:
              "0 0 6px rgba(255,255,255,0.3), 0 2px 8px rgba(0,0,0,0.9)",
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
                "0 2px 6px rgba(0,0,0,0.9), 0 0 6px rgba(255,42,42,0.7), 0 0 16px rgba(255,12,20,0.5), 0 0 32px rgba(210,0,12,0.3)",
            }}
            className={`absolute inset-x-0 top-[2px] whitespace-nowrap ${
              compact ? "text-[22px]" : "text-[29px]"
            }`}
          >
            captions
          </span>
          <span
            aria-hidden="true"
            style={{
              fontFamily: LATIN_HERO_FONT,
              fontWeight: 900,
              letterSpacing: "-0.045em",
              lineHeight: 0.92,
              color: "#5C0004",
              transform: "translate(0.7px, 0.9px)",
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
              backgroundImage:
                "linear-gradient(180deg, #FF8F8F 0%, #FF2222 10%, #F5060E 46%, #D90008 82%, #A80006 100%)",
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
            textShadow:
              "0 0 6px rgba(255,255,255,0.3), 0 2px 8px rgba(0,0,0,0.9)",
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
