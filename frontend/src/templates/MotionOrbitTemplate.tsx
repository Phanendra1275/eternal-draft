"use client";

import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { getFontCssStack, hasTeluguScript, isTeluguFont, resolveTeluguAwareFont } from "@/lib/fonts";
import { StyleConfig, WordItem } from "@/lib/types";

export const MOTION_ORBIT_META = {
  id: "motion-orbit",
  name: "Motion Orbit",
  category: "Creator Motion",
  locked: false,
  fontFamily: "Anton",
  secondaryFont: "Yellowtail",
  textColor: "#FFFFFF",
  highlightColor: "#A3E635",
  textTransform: "uppercase" as const,
  wordsPerLine: 4,
  defaultSpeed: 1.0,
  defaultIntensity: 1.0,
  defaultGlow: 10,
};

export function isMotionOrbitTemplate(templateId?: string | null): boolean {
  return templateId === MOTION_ORBIT_META.id;
}

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const telSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("te", { granularity: "grapheme" })
    : null;

function splitGraphemes(text: string): string[] {
  if (!telSegmenter) return Array.from(text);
  return Array.from(telSegmenter.segment(text), (s) => s.segment);
}

// Jagged 12-point starburst polygon (24 alternating outer/inner vertices)
function buildStarburstPoints(cx: number, cy: number, outerR: number, innerR: number, points = 12): string {
  const coords: string[] = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    coords.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return coords.join(" ");
}

const STARBURST_12_POINTS = buildStarburstPoints(52, 52, 44, 24, 12);

const BASE_ROUNDED_FONT = `"Fredoka", "Poppins", "Plus Jakarta Sans", sans-serif`;
const BASE_CONDENSED_FONT = `"Anton", "Oswald", "Impact", sans-serif`;
const BASE_SCRIPT_FONT = `"Yellowtail", "Pacifico", "Caveat", cursive`;

interface MotionOrbitTemplateProps {
  line: WordItem[];
  groupIndex: number;
  styleConfig: StyleConfig;
  scaledFontSize: number;
  windowEnd?: number;
  isStaticPreview?: boolean;
}

export const MotionOrbitTemplate: React.FC<MotionOrbitTemplateProps> = ({
  line,
  groupIndex,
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
  const speed = styleConfig.animationSpeed ?? MOTION_ORBIT_META.defaultSpeed;
  const lineStart = line[0].start;
  const lineEnd = line[line.length - 1].end;
  const effectiveWindowEnd = Math.max(lineStart + 0.09, windowEnd ?? lineEnd + 0.25);
  const isOutside = isStaticPreview ?? rawTime < lineStart;

  // When paused at 0:00 or outside a phrase window, display the crisp revealed peak frame
  const effectiveTime = isOutside ? Math.max(lineEnd, lineStart + 1.0) : rawTime;
  const lineFrame = Math.max(0, (effectiveTime - lineStart) * fps * speed);

  const allText = line.map((w) => w.text).join(" ");
  const isTelugu = hasTeluguScript(allText);
  const customTelugu = isTeluguFont(styleConfig.fontFamily) ? getFontCssStack(styleConfig.fontFamily) : null;

  const roundedFont =
    customTelugu ||
    resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) ||
    BASE_ROUNDED_FONT;
  const condensedFont =
    customTelugu ||
    resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) ||
    BASE_CONDENSED_FONT;
  const scriptFont =
    customTelugu ||
    resolveTeluguAwareFont(styleConfig.fontFamily, "script", isTelugu) ||
    BASE_SCRIPT_FONT;

  const safeLH = (val: number) => (isTelugu ? Math.max(1.18, val + 0.3) : val);
  const maxWidthPx = width * 0.82;
  const baseHero = Math.round(scaledFontSize * 1.9);

  const fitSize = (text: string, mult = 1, charFactor = 0.58) => {
    const len = Math.max(1, splitGraphemes(text).length);
    return Math.min(
      Math.round(baseHero * mult),
      Math.max(Math.round(24 * scaleFactor), Math.floor(maxWidthPx / Math.max(len * charFactor, 3.2)))
    );
  };

  // Exit fade cleanly over the final 0.14s before windowEnd (never flashes back to 1!)
  const exitFadeStart = Math.max(lineStart, effectiveWindowEnd - 0.14);
  const exitOpacity = isOutside
    ? 1
    : interpolate(rawTime, [exitFadeStart, effectiveWindowEnd], [1, 0], {
        easing: EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const beat = Math.abs(groupIndex) % 3;

  const strokePx = (px: number) => Math.max(1, Math.round(px * scaleFactor));
  const darkShadow = `0 ${Math.round(5 * scaleFactor)}px ${Math.round(14 * scaleFactor)}px rgba(0,0,0,0.82)`;

  const containerStyle: React.CSSProperties = {
    position: "absolute",
    left: `${50 + (styleConfig.xPosition ?? 0)}%`,
    top: `${styleConfig.yPosition}%`,
    transform: "translate(-50%, -50%)",
    width: "82%",
    maxWidth: "82%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    opacity: exitOpacity,
    pointerEvents: "none",
    paddingTop: isTelugu ? Math.round(12 * scaleFactor) : Math.round(8 * scaleFactor),
    paddingBottom: isTelugu ? Math.round(12 * scaleFactor) : Math.round(8 * scaleFactor),
  };

  // =========================================================================
  // BEAT A: Lime / White / Violet Pop + Yellow Tilted Elliptical Orbit Ring
  // =========================================================================
  if (beat === 0) {
    let l1 = "";
    let l2 = "";
    let heroWord: WordItem = line[line.length - 1];
    if (line.length === 1) {
      heroWord = line[0];
    } else if (line.length === 2) {
      l1 = line[0].text;
      heroWord = line[1];
    } else if (line.length === 3) {
      l1 = line[0].text;
      l2 = line[1].text;
      heroWord = line[2];
    } else if (line.length === 4) {
      l1 = `${line[0].text} ${line[1].text}`;
      l2 = line[2].text;
      heroWord = line[3];
    } else {
      l1 = `${line[0].text} ${line[1].text}`;
      l2 = `${line[2].text} ${line[3].text}`;
      heroWord = line[4];
    }

    const l1Text = isTelugu ? l1 : l1.toUpperCase();
    const l2Text = isTelugu ? l2 : l2.toUpperCase();
    const heroText = isTelugu ? heroWord.text : heroWord.text.toUpperCase();

    const p1Spring = isOutside
      ? 1
      : spring({
          frame: lineFrame,
          fps,
          config: { damping: 11, stiffness: 190, mass: 0.7 },
        });
    const p2Prog = isOutside
      ? 1
      : interpolate(lineFrame - 3, [0, 10], [0, 1], {
          easing: EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

    const heroGraphemes = splitGraphemes(heroText);
    const heroStartFrame = Math.max(0, (heroWord.start - lineStart) * fps);
    const heroDurFrames = Math.max(8, (heroWord.end - heroWord.start) * fps);
    const orbitProg = isOutside
      ? 1
      : interpolate(lineFrame, [0, 22], [0, 1], {
          easing: EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

    const orbitW = Math.round(620 * scaleFactor);
    const orbitH = Math.round(280 * scaleFactor);
    const orbitStroke = Math.max(2, 3.5 * scaleFactor);

    return (
      <div style={containerStyle}>
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            lineHeight: safeLH(0.92),
          }}
        >
          {/* Yellow Tilted Elliptical Orbital Ring (Behind Text) */}
          <svg
            width={orbitW}
            height={orbitH}
            viewBox="0 0 620 280"
            fill="none"
            style={{
              position: "absolute",
              left: "50%",
              top: "52%",
              transform: "translate(-50%, -50%)",
              zIndex: 0,
              overflow: "visible",
              pointerEvents: "none",
              filter: `drop-shadow(0 0 ${Math.round(6 * scaleFactor)}px rgba(250,204,21,0.45))`,
            }}
          >
            <ellipse
              cx="310"
              cy="140"
              rx="282"
              ry="94"
              transform="rotate(-11 310 140)"
              stroke="#FACC15"
              strokeWidth={orbitStroke / scaleFactor}
              fill="none"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - orbitProg}
              strokeLinecap="round"
            />
          </svg>

          {/* Line 1: Lime-Green Bold Rounded Uppercase */}
          {l1Text && (
            <div
              style={{
                position: "relative",
                zIndex: 2,
                fontFamily: roundedFont,
                fontWeight: 700,
                fontSize: fitSize(l1Text, 0.72, 0.6),
                color: "#A3E635",
                letterSpacing: isTelugu ? "0em" : "0.02em",
                WebkitTextStroke: `${strokePx(2)}px #111827`,
                paintOrder: "stroke fill",
                textShadow: darkShadow,
                transform: `scale(${interpolate(p1Spring, [0, 1], [0.58, 1]).toFixed(3)}) translateY(${interpolate(p1Spring, [0, 1], [-14 * scaleFactor, 0]).toFixed(1)}px)`,
                opacity: Math.min(1, p1Spring * 1.4),
                whiteSpace: "nowrap",
              }}
            >
              {l1Text}
            </div>
          )}

          {/* Line 2: Clean White Condensed Uppercase */}
          {l2Text && (
            <div
              style={{
                position: "relative",
                zIndex: 2,
                fontFamily: condensedFont,
                fontWeight: 700,
                fontSize: fitSize(l2Text, 0.88, 0.54),
                color: "#FFFFFF",
                letterSpacing: isTelugu ? "0em" : "0.015em",
                textShadow: `0 ${Math.round(4 * scaleFactor)}px ${Math.round(12 * scaleFactor)}px rgba(0,0,0,0.85)`,
                opacity: p2Prog,
                transform: `translateY(${((1 - p2Prog) * 14 * scaleFactor).toFixed(1)}px)`,
                whiteSpace: "nowrap",
                marginTop: isTelugu ? 2 : -2 * scaleFactor,
              }}
            >
              {l2Text}
            </div>
          )}

          {/* Line 3 (Hero Word): Oversized Violet-Purple Uppercase Letter-by-Letter Reveal */}
          <div
            style={{
              position: "relative",
              zIndex: 3,
              fontFamily: condensedFont,
              fontWeight: 900,
              fontSize: fitSize(heroText, 1.24, 0.54),
              letterSpacing: isTelugu ? "0em" : "0.01em",
              lineHeight: safeLH(0.95),
              whiteSpace: "nowrap",
              marginTop: isTelugu ? 2 : -2 * scaleFactor,
              filter: `drop-shadow(0 ${Math.round(6 * scaleFactor)}px ${Math.round(16 * scaleFactor)}px rgba(0,0,0,0.85)) drop-shadow(0 0 ${Math.round(14 * scaleFactor)}px rgba(139,92,246,0.35))`,
            }}
          >
            {heroGraphemes.map((ch, i) => {
              const charStart = heroStartFrame + (i / Math.max(1, heroGraphemes.length)) * heroDurFrames * 0.72;
              const pChar = isOutside
                ? 1
                : interpolate(lineFrame - charStart, [0, 7], [0, 1], {
                    easing: EASE_OUT,
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
              const sc = interpolate(pChar, [0, 1], [0.65, 1]);
              const ty = (1 - pChar) * 16 * scaleFactor;
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    color: "#8B5CF6",
                    WebkitTextStroke: `${strokePx(3)}px #1E1B4B`,
                    paintOrder: "stroke fill",
                    opacity: pChar,
                    transform: `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(3)})`,
                  }}
                >
                  {ch === " " ? "\u00A0" : ch}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // BEAT B: Lime Lead + Script Write-On + Blue 12-pt Starburst & Purple Zigzag
  // =========================================================================
  if (beat === 1) {
    let leadWords: WordItem[];
    let scriptWords: WordItem[];
    if (line.length === 1) {
      leadWords = [];
      scriptWords = line;
    } else if (line.length === 2) {
      leadWords = [line[0]];
      scriptWords = [line[1]];
    } else if (line.length === 3) {
      leadWords = line.slice(0, 2);
      scriptWords = line.slice(2);
    } else {
      const splitIdx = Math.ceil(line.length / 2);
      leadWords = line.slice(0, splitIdx);
      scriptWords = line.slice(splitIdx);
    }

    const l1Text = leadWords.map((w) => w.text).join(" ");
    const scriptText = scriptWords.map((w) => w.text).join(" ");
    const scriptStart = scriptWords[0]?.start ?? lineStart;
    const scriptEnd = scriptWords[scriptWords.length - 1]?.end ?? lineEnd;

    const l1Prog = isOutside
      ? 1
      : interpolate(lineFrame, [0, 12], [0, 1], {
          easing: EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

    const starSpring = isOutside
      ? 1
      : spring({
          frame: lineFrame,
          fps,
          config: { damping: 10, stiffness: 200, mass: 0.75 },
        });

    const scriptReveal = isOutside
      ? 1
      : interpolate(effectiveTime, [scriptStart - 0.04, Math.max(scriptStart + 0.18, scriptEnd)], [0, 1], {
          easing: EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

    const zigzagProg = isOutside
      ? 1
      : interpolate(scriptReveal, [0.15, 1], [0, 1], {
          easing: EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

    const dashPulse = isOutside ? 1 : 0.78 + 0.22 * Math.sin((frame / fps) * 6.5);

    const starSize = Math.round(92 * scaleFactor);
    const zigzagW = Math.round(360 * scaleFactor);

    return (
      <div style={containerStyle}>
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            lineHeight: safeLH(0.96),
          }}
        >
          {/* Jagged 12-point Electric-Blue Starburst Badge (Top-Left Behind Stack) */}
          <svg
            width={starSize}
            height={starSize}
            viewBox="0 0 104 104"
            style={{
              position: "absolute",
              top: Math.round(-26 * scaleFactor),
              left: Math.round(-44 * scaleFactor),
              zIndex: 0,
              overflow: "visible",
              transform: `scale(${Math.max(0, starSpring).toFixed(3)}) rotate(${interpolate(starSpring, [0, 1], [-28, -8]).toFixed(1)}deg)`,
              filter: `drop-shadow(0 ${Math.round(6 * scaleFactor)}px ${Math.round(14 * scaleFactor)}px rgba(0,0,0,0.6))`,
              pointerEvents: "none",
            }}
          >
            <polygon
              points={STARBURST_12_POINTS}
              fill="#2563EB"
              stroke="#FFFFFF"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </svg>

          {/* Line 1: Bold Lime-Green Sans (Tight Tracking) */}
          {l1Text && (
            <div
              style={{
                position: "relative",
                zIndex: 2,
                fontFamily: roundedFont,
                fontWeight: 800,
                fontSize: fitSize(l1Text, 0.76, 0.56),
                color: "#A3E635",
                letterSpacing: isTelugu ? "0em" : "-0.02em",
                textShadow: darkShadow,
                opacity: l1Prog,
                transform: `translateY(${((1 - l1Prog) * 20 * scaleFactor).toFixed(1)}px)`,
                whiteSpace: "nowrap",
              }}
            >
              {isTelugu ? l1Text : l1Text.toUpperCase()}
            </div>
          )}

          {/* Line 2: Bright Yellow Brush Script Write-On (clipPath) + Right Dash Accent */}
          <div style={{ position: "relative", zIndex: 3, display: "inline-flex", alignItems: "center" }}>
            <div
              style={{
                fontFamily: scriptFont,
                fontWeight: isTelugu ? 600 : 400,
                fontSize: fitSize(scriptText, isTelugu ? 0.96 : 1.18, isTelugu ? 0.56 : 0.44),
                color: "#FDE047",
                lineHeight: safeLH(1.12),
                paddingLeft: Math.round(10 * scaleFactor),
                paddingRight: Math.round(14 * scaleFactor),
                paddingTop: isTelugu ? Math.round(8 * scaleFactor) : Math.round(2 * scaleFactor),
                paddingBottom: isTelugu ? Math.round(8 * scaleFactor) : Math.round(2 * scaleFactor),
                clipPath: `inset(0 ${((1 - scriptReveal) * 100).toFixed(1)}% 0 0)`,
                filter: `drop-shadow(0 ${Math.round(5 * scaleFactor)}px ${Math.round(14 * scaleFactor)}px rgba(0,0,0,0.88)) drop-shadow(0 0 ${Math.round(10 * scaleFactor)}px rgba(253,224,71,0.35))`,
                whiteSpace: "nowrap",
              }}
            >
              {scriptText}
            </div>

            {/* Pulsing Horizontal Yellow Dash Accent on Right Edge */}
            <div
              aria-hidden="true"
              style={{
                width: Math.round(28 * scaleFactor),
                height: Math.round(6 * scaleFactor),
                borderRadius: 9999,
                backgroundColor: "#FACC15",
                marginLeft: Math.round(4 * scaleFactor),
                transform: `scaleX(${dashPulse.toFixed(3)})`,
                opacity: scriptReveal > 0.25 ? 1 : 0,
                boxShadow: `0 0 ${Math.round(10 * scaleFactor)}px rgba(250,204,21,0.6)`,
                flexShrink: 0,
              }}
            />
          </div>

          {/* Hand-Drawn Purple Zigzag Scribble Underline */}
          <svg
            width={zigzagW}
            height={Math.round(26 * scaleFactor)}
            viewBox="0 0 360 26"
            fill="none"
            style={{
              position: "relative",
              zIndex: 2,
              marginTop: isTelugu ? Math.round(2 * scaleFactor) : Math.round(-6 * scaleFactor),
              maxWidth: "92%",
              overflow: "visible",
              filter: `drop-shadow(0 ${Math.round(3 * scaleFactor)}px ${Math.round(8 * scaleFactor)}px rgba(0,0,0,0.65))`,
              pointerEvents: "none",
            }}
          >
            <path
              d="M 8 18 L 62 7 L 106 19 L 172 6 L 222 18 L 284 7 L 352 16"
              stroke="#9333EA"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - zigzagProg}
            />
          </svg>
        </div>
      </div>
    );
  }

  // =========================================================================
  // BEAT C: White Lead Word-by-Word + Magenta Pill Badge + Purple Orbital Arc
  // =========================================================================
  let leadWords: WordItem[];
  let pillWords: WordItem[];
  if (line.length === 1) {
    leadWords = [];
    pillWords = line;
  } else if (line.length === 2) {
    leadWords = [line[0]];
    pillWords = [line[1]];
  } else if (line.length === 3) {
    leadWords = line.slice(0, 2);
    pillWords = line.slice(2);
  } else {
    const splitIdx = Math.ceil(line.length / 2);
    leadWords = line.slice(0, splitIdx);
    pillWords = line.slice(splitIdx);
  }

  const pillTextRaw = pillWords.map((w) => w.text).join(" ");
  const pillText = isTelugu ? pillTextRaw : pillTextRaw.toUpperCase();
  const pillStartFrame = Math.max(0, ((pillWords[0]?.start ?? lineStart) - lineStart) * fps);
  const pillSpring = isOutside
    ? 1
    : spring({
        frame: Math.max(0, lineFrame - pillStartFrame),
        fps,
        config: { damping: 12, stiffness: 185, mass: 0.72 },
      });

  const arcProg = isOutside
    ? 1
    : interpolate(lineFrame, [0, 20], [0, 1], {
        easing: EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const arcW = Math.round(700 * scaleFactor);
  const arcH = Math.round(240 * scaleFactor);

  return (
    <div style={containerStyle}>
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: Math.round(10 * scaleFactor),
        }}
      >
        {/* Wide Thin Purple Curved Orbital Arc Behind Lockup */}
        <svg
          width={arcW}
          height={arcH}
          viewBox="0 0 700 240"
          fill="none"
          style={{
            position: "absolute",
            left: "50%",
            top: "54%",
            transform: "translate(-50%, -50%)",
            zIndex: 0,
            overflow: "visible",
            pointerEvents: "none",
            filter: `drop-shadow(0 0 ${Math.round(8 * scaleFactor)}px rgba(168,85,247,0.55))`,
          }}
        >
          <path
            d="M 24 176 C 145 -8, 555 -12, 676 168"
            stroke="#A855F7"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - arcProg}
          />
        </svg>

        {/* Line 1: Crisp White Bold Uppercase (Word-by-Word Reveal) */}
        {leadWords.length > 0 && (
          <div
            style={{
              position: "relative",
              zIndex: 2,
              display: "flex",
              flexWrap: "nowrap",
              alignItems: "center",
              justifyContent: "center",
              gap: Math.round(12 * scaleFactor),
              lineHeight: safeLH(1.0),
            }}
          >
            {leadWords.map((w) => {
              const wordText = isTelugu ? w.text : w.text.toUpperCase();
              const wStartFrame = Math.max(0, (w.start - lineStart) * fps);
              const wp = isOutside
                ? 1
                : interpolate(lineFrame - wStartFrame, [0, 8], [0, 1], {
                    easing: EASE_OUT,
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
              return (
                <span
                  key={w.id}
                  style={{
                    fontFamily: condensedFont,
                    fontWeight: 800,
                    fontSize: fitSize(leadWords.map((x) => x.text).join(" "), 0.88, 0.56),
                    color: "#FFFFFF",
                    textShadow: darkShadow,
                    opacity: wp,
                    transform: `translateY(${((1 - wp) * 14 * scaleFactor).toFixed(1)}px)`,
                    whiteSpace: "nowrap",
                  }}
                >
                  {wordText}
                </span>
              );
            })}
          </div>
        )}

        {/* Line 2: Rounded Magenta-Pink Pill Badge */}
        <div
          style={{
            position: "relative",
            zIndex: 3,
            backgroundColor: "#D946EF",
            borderRadius: "9999px",
            padding: `${Math.round(8 * scaleFactor)}px ${Math.round(26 * scaleFactor)}px`,
            boxShadow: `0 ${Math.round(10 * scaleFactor)}px ${Math.round(26 * scaleFactor)}px rgba(0,0,0,0.55), 0 0 ${Math.round(18 * scaleFactor)}px rgba(217,70,239,0.4)`,
            transform: `scale(${interpolate(pillSpring, [0, 1], [0.68, 1]).toFixed(3)})`,
            opacity: Math.min(1, pillSpring * 1.4),
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span
            style={{
              fontFamily: roundedFont,
              fontWeight: 800,
              fontSize: fitSize(pillText, 0.78, 0.6),
              color: "#FFFFFF",
              letterSpacing: isTelugu ? "0em" : "0.02em",
              lineHeight: safeLH(1.05),
              whiteSpace: "nowrap",
            }}
          >
            {pillText}
          </span>
        </div>
      </div>
    </div>
  );
};

/**
 * Compact live mini preview card glyph used in StudioInspector & Home Page showcase.
 */
export const MotionOrbitPreviewGlyph: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none ${
        compact ? "px-2 py-1" : "px-3 py-2"
      }`}
    >
      {/* Yellow diagonal orbital ring */}
      <svg
        viewBox="0 0 180 84"
        fill="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <ellipse
          cx="90"
          cy="42"
          rx="74"
          ry="24"
          transform="rotate(-11 90 42)"
          stroke="#FACC15"
          strokeWidth="2.2"
          fill="none"
        />
      </svg>

      {/* Top electric-blue mini starburst */}
      <svg
        viewBox="0 0 104 104"
        className={`absolute left-1.5 top-1 pointer-events-none ${compact ? "w-5 h-5" : "w-6 h-6"}`}
        aria-hidden="true"
      >
        <polygon
          points={STARBURST_12_POINTS}
          fill="#2563EB"
          stroke="#FFFFFF"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center leading-[0.95]">
        <span
          style={{ fontFamily: `"Fredoka", "Poppins", sans-serif`, color: "#A3E635" }}
          className={`${compact ? "text-[10px]" : "text-[13px]"} font-bold uppercase tracking-wide drop-shadow`}
        >
          WATCH
        </span>
        <span
          style={{ fontFamily: `"Anton", sans-serif`, color: "#8B5CF6", WebkitTextStroke: "1px #1E1B4B", paintOrder: "stroke fill" }}
          className={`${compact ? "text-[15px]" : "text-[20px]"} font-black uppercase tracking-tight leading-none`}
        >
          ORBIT
        </span>
        <span
          style={{ backgroundColor: "#D946EF", fontFamily: `"Fredoka", "Poppins", sans-serif` }}
          className={`mt-1 rounded-full text-white font-bold uppercase leading-none ${
            compact ? "px-2 py-0.5 text-[7px]" : "px-2.5 py-1 text-[9px]"
          }`}
        >
          MOTION
        </span>
      </div>
    </div>
  );
};
