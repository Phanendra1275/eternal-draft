"use client";

import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getFontCssStack, hasTeluguScript, isTeluguFont, resolveTeluguAwareFont } from "@/lib/fonts";
import { StyleConfig, WordItem } from "@/lib/types";
import { PromoTemplateId } from "./types";

interface PromoRendererProps {
  templateId: PromoTemplateId;
  line: WordItem[];
  styleConfig: StyleConfig;
  scaledFontSize: number;
  solidExport?: boolean;
  windowEnd?: number;
  isStaticPreview?: boolean;
}

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const BASE_FONT_INTER = `"Inter", "Plus Jakarta Sans", sans-serif`;
const BASE_FONT_ARCHIVO = `"Archivo Black", "Montserrat", sans-serif`;
const BASE_FONT_ANTON = `"Anton", "Bebas Neue", sans-serif`;
const BASE_FONT_PLAYFAIR = `"Playfair Display", Georgia, serif`;
const BASE_FONT_SCRIPT = `"Pinyon Script", "Great Vibes", cursive`;
const BASE_FONT_JAKARTA = `"Plus Jakarta Sans", "Inter", sans-serif`;

// Clean 2-line split [topLine, heroLine]
function splitTwoLine(words: string[]): [string, string] {
  if (words.length === 0) return ["", ""];
  if (words.length === 1) return ["", words[0]];
  return [words[0], words.slice(1).join(" ")];
}

export const PromoRenderer: React.FC<PromoRendererProps> = ({
  templateId,
  line,
  styleConfig,
  scaledFontSize,
  solidExport = false,
  windowEnd,
  isStaticPreview,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const rawTime = frame / fps;

  const lineStart = line[0]?.start ?? 0;
  const lineEnd = line[line.length - 1]?.end ?? lineStart + 1.5;
  const effectiveWindowEnd = Math.max(lineStart + 0.09, windowEnd ?? lineEnd + 0.25);
  const isOutside = isStaticPreview ?? rawTime < lineStart;
  const lf = isOutside ? 22 : Math.max(0, (rawTime - lineStart) * fps);
  const speed = styleConfig.animationSpeed ?? 1;
  const exitFadeStart = Math.max(lineStart, effectiveWindowEnd - 0.14);
  const exitOpacity = isOutside
    ? 1
    : interpolate(rawTime, [exitFadeStart, effectiveWindowEnd], [1, 0], {
        easing: EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const reveal = (delay = 0, dur = 16) =>
    isOutside
      ? 1
      : interpolate(lf * speed - delay, [0, dur], [0, 1], {
          easing: EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  const slideY = (delay = 0, from = 16) =>
    interpolate(reveal(delay, 16), [0, 1], [from, 0]);

  // Smooth AE CC Light Sweep (Right -> Center -> Left) with calm 24-frame pause
  const sweepDur = 56;
  const sweepPause = 24;
  const cyclePos = (frame * speed) % (sweepDur + sweepPause);
  const sweepP = interpolate(cyclePos, [0, sweepDur], [0, 1], {
    easing: EASE_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shineBgX = (sweepP * 100).toFixed(2);

  // Subtle living glow breath (clean, restrained, never muddy)
  const scaleFactor = width / 1080;
  const glowBreath = 1 + 0.2 * Math.sin((frame / fps) * 2.4);
  const baseGlow = Math.min(20, Math.max(0, (styleConfig.glowIntensity ?? 12) * 1.05));
  const g = Math.round(baseGlow * glowBreath) * scaleFactor;

  // Glossy specular shine layered cleanly over any base linear-gradient.
  // In transparent VP9 alpha overlays (`solidExport`), avoid `WebkitTextFillColor: transparent`
  // because Chromium software compositing can render clipped/invisible glyphs over alpha.
  const extractMidHex = (gradient: string): string => {
    const matches = gradient.match(/#[0-9a-fA-F]{6}/g) || [];
    return matches[Math.min(1, matches.length - 1)] || matches[0] || "#FFFFFF";
  };

  const shinyGradient = (
    baseGradient: string,
    glowRgba: string,
    sheenOpacity = 0.72
  ): React.CSSProperties => {
    if (solidExport) {
      const solidHex = extractMidHex(baseGradient);
      return {
        color: solidHex,
        WebkitTextFillColor: solidHex,
        textShadow: `0 0 ${Math.round(g * 1.1)}px ${glowRgba}, 0 4px 12px rgba(0,0,0,0.75)`,
      };
    }
    return {
      backgroundImage: `linear-gradient(108deg, rgba(255,255,255,0) 36%, rgba(255,255,255,${sheenOpacity}) 50%, rgba(255,255,255,0) 64%), ${baseGradient}`,
      backgroundSize: "300% 100%, 100% 100%",
      backgroundPosition: `${shineBgX}% 0%, 0% 0%`,
      backgroundRepeat: "no-repeat, no-repeat",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      color: "transparent",
      filter: `drop-shadow(0 0 ${g}px ${glowRgba}) drop-shadow(0 4px 12px rgba(0,0,0,0.68))`,
      willChange: "background-position, filter",
    };
  };

  const maxWidthPx = width * 0.84;
  const base = Math.round(scaledFontSize * 1.38);

  const fit = (text: string, mult = 1, charFactor = 0.56) => {
    const len = Math.max(1, text.length);
    return Math.min(
      Math.round(base * mult),
      Math.floor(maxWidthPx / Math.max(len * charFactor, 3.8))
    );
  };

  const words = line.map((w) => w.text);
  const [top, hero] = splitTwoLine(words);
  const full = words.join(" ");
  const isTelugu = hasTeluguScript(full);
  const customTelugu = isTeluguFont(styleConfig.fontFamily) ? getFontCssStack(styleConfig.fontFamily) : null;
  const FONT_INTER = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_INTER;
  const FONT_ARCHIVO = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_ARCHIVO;
  const FONT_ANTON = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_ANTON;
  const FONT_PLAYFAIR = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "serif", isTelugu) || BASE_FONT_PLAYFAIR;
  const FONT_SCRIPT = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "script", isTelugu) || BASE_FONT_SCRIPT;
  const FONT_JAKARTA = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_JAKARTA;
  const up = (s: string) => (isTelugu ? s : s.toUpperCase());

  const wrap = (children: React.ReactNode) => (
    <div
      style={{
        position: "absolute",
        left: `${50 + (styleConfig.xPosition ?? 0)}%`,
        top: `${styleConfig.yPosition}%`,
        transform: "translate(-50%, -50%)",
        width: "86%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        pointerEvents: "none",
        overflow: "visible",
        opacity: exitOpacity,
      }}
    >
      {children}
    </div>
  );

  const topLeadStyle = (fontSize: number, alignSelf?: "flex-start"): React.CSSProperties => ({
    alignSelf,
    fontFamily: FONT_INTER,
    fontWeight: 700,
    fontStyle: "italic",
    fontSize,
    color: "#FFFFFF",
    opacity: reveal(0),
    transform: `translateY(${slideY(0, 10)}px)`,
    textShadow: `0 0 ${Math.round(g * 0.6)}px rgba(255,255,255,0.28), 0 2px 10px rgba(0,0,0,0.78)`,
    marginBottom: "-4px",
  });

  switch (templateId) {
    case "pr-short-form":
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && <span style={topLeadStyle(fit(top, 0.72, 0.5))}>{top}</span>}
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontStyle: "italic",
              fontSize: fit(hero, 1.4, 0.62),
              lineHeight: 0.94,
              letterSpacing: "-0.02em",
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 14)}px)`,
              ...shinyGradient(
                "linear-gradient(180deg, #FEF08A 0%, #FACC15 100%)",
                "rgba(250,204,21,0.42)"
              ),
            }}
          >
            {hero.toUpperCase()}
          </span>
        </div>
      );

    case "pr-viral-edit":
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && <span style={topLeadStyle(fit(top, 0.7, 0.5))}>{top}</span>}
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontStyle: "italic",
              fontSize: fit(hero, 1.38, 0.62),
              lineHeight: 0.94,
              letterSpacing: "-0.02em",
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 14)}px)`,
              ...shinyGradient(
                "linear-gradient(90deg, #3B82F6 0%, #C084FC 48%, #4F46E5 100%)",
                "rgba(139,92,246,0.44)"
              ),
            }}
          >
            {hero.toUpperCase()}
          </span>
        </div>
      );

    case "pr-retention":
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && (
            <span style={{ ...topLeadStyle(fit(top, 0.48, 0.52)), fontStyle: "normal", marginBottom: "-8px", zIndex: 2 }}>
              {top}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_PLAYFAIR,
              fontWeight: 700,
              fontStyle: "italic",
              fontSize: fit(hero, 1.6, 0.5),
              lineHeight: 0.94,
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 12)}px)`,
              ...shinyGradient(
                "linear-gradient(180deg, #F87171 0%, #DC2626 60%, #991B1B 100%)",
                "rgba(239,68,68,0.44)"
              ),
            }}
          >
            {hero}
          </span>
        </div>
      );

    case "pr-attention":
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && <span style={topLeadStyle(fit(top, 0.68, 0.5))}>{top}</span>}
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontStyle: "italic",
              fontSize: fit(hero, 1.38, 0.62),
              lineHeight: 0.94,
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 14)}px)`,
              ...shinyGradient(
                "linear-gradient(180deg, #DCFCE7 0%, #4ADE80 65%, #16A34A 100%)",
                "rgba(74,222,128,0.42)"
              ),
            }}
          >
            {hero.toUpperCase()}
          </span>
        </div>
      );

    case "pr-glowing-text": {
      const scriptTxt = hero || full;
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && (
            <span
              style={{
                ...topLeadStyle(fit(top, 0.9, 0.54)),
                fontFamily: FONT_JAKARTA,
                fontStyle: "normal",
                marginBottom: "-16px",
                zIndex: 2,
              }}
            >
              {top}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_SCRIPT,
              fontSize: fit(scriptTxt, 1.72, 0.42),
              lineHeight: 0.92,
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 12)}px)`,
              ...shinyGradient(
                "linear-gradient(90deg, #FEF9C3 0%, #FDBA74 52%, #EA580C 100%)",
                "rgba(251,146,60,0.46)",
                0.78
              ),
            }}
          >
            {scriptTxt}
          </span>
        </div>
      );
    }

    case "pr-nonstop-feeling":
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              opacity: reveal(0),
              transform: `translateY(${slideY(0, 8)}px)`,
            }}
          >
            {top && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 800,
                fontStyle: "italic",
                fontSize: fit(top, 0.58, 0.62),
                letterSpacing: "0.06em",
                color: "#FFFFFF",
                textShadow: `0 0 ${Math.round(g * 0.5)}px rgba(255,255,255,0.28), 0 2px 8px rgba(0,0,0,0.75)`,
              }}
            >
              {up(top)}
            </span>
            )}
            <span
              style={{
                color: "#34D399",
                fontSize: "14px",
                letterSpacing: "2px",
                textShadow: `0 0 ${g}px rgba(52,211,153,0.6)`,
              }}
            >
              ◆◆◆
            </span>
          </div>
          <span
            style={{
              fontFamily: FONT_ANTON,
              fontSize: fit(hero, 2.0, 0.44),
              lineHeight: 0.88,
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 14)}px)`,
              ...shinyGradient(
                "linear-gradient(180deg, #FFFFFF 0%, #6EE7B7 55%, #10B981 100%)",
                "rgba(52,211,153,0.42)"
              ),
            }}
          >
            {up(hero)}
          </span>
        </div>
      );

    case "pr-transitions":
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && <span style={topLeadStyle(fit(top, 0.64, 0.5))}>{top}</span>}
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontStyle: "italic",
              fontSize: fit(hero, 1.3, 0.64),
              lineHeight: 0.94,
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 14)}px)`,
              ...shinyGradient(
                "linear-gradient(180deg, #E0E7FF 0%, #A5B4FC 55%, #7C3AED 100%)",
                "rgba(129,140,248,0.44)"
              ),
            }}
          >
            {hero.toUpperCase()}
          </span>
        </div>
      );

    case "pr-success":
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && (
            <span style={{ ...topLeadStyle(fit(top, 0.64, 0.5), "flex-start"), fontStyle: "normal" }}>
              {top}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontStyle: "italic",
              fontSize: fit(hero, 1.44, 0.64),
              lineHeight: 0.94,
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 14)}px)`,
              ...shinyGradient(
                "linear-gradient(180deg, #FEF9C3 0%, #FACC15 62%, #CA8A04 100%)",
                "rgba(250,204,21,0.42)"
              ),
            }}
          >
            {hero.toUpperCase()}
          </span>
        </div>
      );

    case "pr-infinite":
      return wrap(
        <span
          style={{
            fontFamily: FONT_JAKARTA,
            fontWeight: 800,
            fontSize: fit(full, 0.96, 0.54),
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            opacity: reveal(0),
            transform: `translateY(${slideY(0, 12)}px)`,
            ...shinyGradient(
              "linear-gradient(90deg, #EC4899 0%, #A855F7 50%, #3B82F6 100%)",
              "rgba(168,85,247,0.42)"
            ),
          }}
        >
          {full}
        </span>
      );

    case "pr-preset-ice": {
      const iceWord = hero || full;
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {top && (
            <span style={{ ...topLeadStyle(fit(top, 0.88, 0.52)), fontFamily: FONT_JAKARTA, fontStyle: "normal" }}>
              {top}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_PLAYFAIR,
              fontWeight: 900,
              fontSize: fit(iceWord, 1.5, 0.54),
              lineHeight: 0.95,
              opacity: reveal(2),
              transform: `translateY(${slideY(2, 14)}px)`,
              ...shinyGradient(
                "linear-gradient(180deg, #F0F9FF 0%, #7DD3FC 58%, #0284C7 100%)",
                "rgba(56,189,248,0.46)"
              ),
            }}
          >
            {iceWord}
          </span>
        </div>
      );
    }
  }
};
