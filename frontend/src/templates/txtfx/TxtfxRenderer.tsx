"use client";

import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { getFontCssStack, hasTeluguScript, isTeluguFont, resolveTeluguAwareFont } from "@/lib/fonts";
import { StyleConfig, WordItem } from "@/lib/types";
import { TXTFX_PRESETS, TxtfxPresetId } from "./types";

const telSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("te", { granularity: "grapheme" })
    : null;

function splitGraphemes(text: string): string[] {
  if (!telSegmenter) return Array.from(text);
  return Array.from(telSegmenter.segment(text), (s) => s.segment);
}

interface TxtfxRendererProps {
  templateId: TxtfxPresetId;
  line: WordItem[];
  styleConfig: StyleConfig;
  scaledFontSize: number;
  activeWordIndex?: number;
  windowEnd?: number;
  isStaticPreview?: boolean;
}

function resolveActiveWordIndex(line: WordItem[], currentTime: number): number {
  if (!line.length) return -1;
  for (let i = 0; i < line.length; i++) {
    const w = line[i];
    if (currentTime >= w.start && currentTime < w.end) {
      return i;
    }
    const next = line[i + 1];
    if (next && currentTime >= w.end && currentTime < next.start) {
      return i;
    }
  }
  return currentTime >= line[line.length - 1].end ? line.length - 1 : 0;
}

// Deterministic pseudo-random shuffle order matching AE Randomize Order=1.0
function randOrder(idx: number, seed = 54): number {
  return ((idx * 37 + seed) % 13) / 13;
}

// AE Easy Ease Out curve (silky Expo/Quint deceleration)
const AE_EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const AE_EASE_IN_OUT = Easing.bezier(0.45, 0, 0.2, 1);

const BASE_FONT_IMPACT = `"Impact", "Anton", sans-serif`;
const BASE_FONT_ANTON = `"Anton", "Impact", sans-serif`;
const BASE_FONT_ARIAL_BLACK = `"Arial Black", "Archivo Black", "Inter", sans-serif`;
const BASE_FONT_ARIAL_BOLD = `"Arial", "Inter", sans-serif`;
const BASE_FONT_AKIRA = `"Archivo Black", "Syne", sans-serif`;
const BASE_FONT_GILL = `"Archivo Black", "Montserrat", sans-serif`;
const BASE_FONT_LATO_ITALIC = `"Lato", "Inter", sans-serif`;
const BASE_FONT_INTER = `"Inter", sans-serif`;
const BASE_FONT_PLAYFAIR = `"Playfair Display", Georgia, serif`;
const BASE_FONT_SCRIPT = `"Pinyon Script", "Alex Brush", "Great Vibes", cursive`;

export const TxtfxRenderer: React.FC<TxtfxRendererProps> = ({
  templateId,
  line,
  styleConfig,
  scaledFontSize,
  activeWordIndex,
  windowEnd,
  isStaticPreview,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const rawTime = frame / fps;

  const lineStart = line[0].start;
  const lineEnd = line[line.length - 1].end;
  const effectiveWindowEnd = Math.max(lineStart + 0.09, windowEnd ?? lineEnd + 0.25);
  // Never snap back to opacity 1 after lineEnd during playback — only use peak preview before lineStart / on frame 0
  const isPausedOutsideWindow = isStaticPreview ?? rawTime < lineStart;

  // Keep active word index locked with strict [start, end) + intra-line gap hold semantics.
  const currentActiveIdx =
    typeof activeWordIndex === "number" && activeWordIndex >= 0
      ? activeWordIndex
      : resolveActiveWordIndex(line, rawTime);
  void currentActiveIdx;

  // When paused outside the line's time window, show the crisp peak revealed state (opacity 1).
  // During active playback, animate smoothly from lineStart!
  const currentTime = isPausedOutsideWindow ? Math.max(lineEnd, lineStart + 1.2) : rawTime;

  const meta = TXTFX_PRESETS.find((p) => p.id === templateId) || TXTFX_PRESETS[0];
  const scaleFactor = width / 1080;
  const speed = styleConfig.animationSpeed ?? meta.defaultSpeed;
  const intensity = styleConfig.intensity ?? meta.defaultIntensity;
  const glow = Math.round((styleConfig.glowIntensity ?? meta.defaultGlow) * scaleFactor);

  const w0 = line[0]?.text ?? "";
  const w1 = line[1]?.text ?? "";
  const w2 = line[2]?.text ?? "";

  const isTelugu = hasTeluguScript(`${w0} ${w1} ${w2}`);
  const userChoseTeluguFont = isTeluguFont(styleConfig.fontFamily);
  const customTeluguStack = userChoseTeluguFont ? getFontCssStack(styleConfig.fontFamily) : null;

  const FONT_IMPACT = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_IMPACT;
  const FONT_ANTON = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_ANTON;
  const FONT_ARIAL_BLACK = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_ARIAL_BLACK;
  const FONT_ARIAL_BOLD = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_ARIAL_BOLD;
  const FONT_AKIRA = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_AKIRA;
  const FONT_GILL = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_GILL;
  const FONT_LATO_ITALIC = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_LATO_ITALIC;
  const FONT_INTER = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_INTER;
  const FONT_PLAYFAIR = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "serif", isTelugu) || BASE_FONT_PLAYFAIR;
  const FONT_SCRIPT = customTeluguStack || resolveTeluguAwareFont(styleConfig.fontFamily, "script", isTelugu) || BASE_FONT_SCRIPT;

  const lh = (val: number) => (isTelugu ? Math.max(1.2, val + 0.35) : val);

  const baseHeroSize = Math.round(scaledFontSize * 2.25);
  const maxAllowedWidth = width * 0.8;

  const fit = (text: string, mult = 1, charFactor = 0.62, maxOverride?: number) => {
    const len = Math.max(1, text.length);
    const cap = maxOverride ?? maxAllowedWidth;
    return Math.min(
      Math.round(baseHeroSize * mult),
      Math.floor(cap / Math.max(len * charFactor, 3.5))
    );
  };

  // Frame clock starting from lineStart (scaled by animationSpeed)
  const lineFrame = Math.max(0, (currentTime - lineStart) * fps * speed);

  // Smooth AE progress helper [delayFrames .. delayFrames + durationFrames] -> [0..1]
  const prog = (delay = 0, dur = 16, ease = AE_EASE_OUT) =>
    interpolate(lineFrame - delay, [0, dur], [0, 1], {
      easing: ease,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  // Smooth damped AE spring
  const smoothSpring = (delay = 0) =>
    spring({
      frame: Math.max(0, lineFrame - delay),
      fps,
      config: { damping: 18, stiffness: 120, mass: 0.9 },
    });

  // 1. AE Randomized Per-Letter Opacity Fade (TXT 1, 5, 6, 8, 9, 10, 13, 15)
  const aeRandomChars = (
    text: string,
    color: string,
    { delay = 0, dur = 10, spread = 9, blur = 0, seed = 54 } = {}
  ) =>
    splitGraphemes(text).map((ch, i) => {
      const p = prog(delay + randOrder(i, seed) * spread, dur, AE_EASE_OUT);
      const blurPx = blur > 0 ? (1 - p) * blur * intensity : 0;
      return (
        <span
          key={i}
          style={{
            display: "inline-block",
            opacity: p,
            filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
            color,
            willChange: "opacity, filter",
          }}
        >
          {ch === " " ? "\u00A0" : ch}
        </span>
      );
    });

  // 2. AE Smooth Ramp-Up Script Cascade (Scale 0.72->1, Blur 7->0, Tracking, Opacity)
  // Extracted from TXT 5, 7, 8, 9, 15, 20
  const aeRampChars = (
    text: string,
    color: string,
    { delay = 4, step = 1.6, dur = 14, startScale = 0.72, blur = 7 } = {}
  ) =>
    splitGraphemes(text).map((ch, i) => {
      const p = prog(delay + i * step, dur, AE_EASE_OUT);
      const sc = interpolate(p, [0, 1], [startScale, 1]);
      const blurPx = (1 - p) * blur * intensity;
      const ty = (1 - p) * 8 * intensity;
      return (
        <span
          key={i}
          style={{
            display: "inline-block",
            opacity: p,
            transform: `translateY(${ty.toFixed(2)}px) scale(${sc.toFixed(3)})`,
            filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
            color,
            willChange: "transform, opacity, filter",
          }}
        >
          {ch === " " ? "\u00A0" : ch}
        </span>
      );
    });

  // 3. AE Per-Character Rotation Pop (T.Rotation=26° or 46° -> 0°)
  // Extracted from TXT 3, 4, 16
  const aeRotateChars = (
    text: string,
    color: string,
    { delay = 0, step = 1.4, dur = 14, fromDeg = 26, fromY = 18 } = {}
  ) =>
    splitGraphemes(text).map((ch, i) => {
      const p = prog(delay + i * step, dur, AE_EASE_OUT);
      const deg = (1 - p) * fromDeg * intensity;
      const ty = (1 - p) * fromY * intensity;
      return (
        <span
          key={i}
          style={{
            display: "inline-block",
            opacity: p,
            transform: `translateY(${ty.toFixed(2)}px) rotate(${deg.toFixed(2)}deg)`,
            color,
            willChange: "transform, opacity",
          }}
        >
          {ch === " " ? "\u00A0" : ch}
        </span>
      );
    });

  // 4. AE Gaussian Blur + Slide helper (TXT 3, 8, 11, 14, 16, 22)
  const aeBlurSlide = (delay = 0, dur = 16, fromX = 0, fromY = 0, maxBlur = 12) => {
    const p = prog(delay, dur, AE_EASE_OUT);
    return {
      opacity: p,
      transform: `translate(${((1 - p) * fromX * intensity).toFixed(2)}px, ${((1 - p) * fromY * intensity).toFixed(2)}px)`,
      filter: (1 - p) * maxBlur > 0.15 ? `blur(${((1 - p) * maxBlur * intensity).toFixed(2)}px)` : undefined,
    };
  };

  // 5. AE CC Light Sweep — silky smooth RIGHT-TO-LEFT diagonal specular shine!
  // Verified across 16 TXT comps in TXTFX.aep.
  // In CSS, moving backgroundPositionX from 0% -> 100% on a 280%-wide gradient
  // moves the bright center band smoothly from RIGHT edge -> CENTER -> LEFT edge.
  const shineSweep = (
    baseColor: string,
    sheenColor = "rgba(255,255,255,0.92)",
    { delay = 4, dur = 56, angle = 115, loop = true } = {}
  ): React.CSSProperties => {
    const tFrames = Math.max(0, lineFrame - delay);
    const cycle = loop ? tFrames % (dur + 24) : Math.min(tFrames, dur);
    const p = isPausedOutsideWindow
      ? 0.42 // Show crisp mid-shine sheen when paused at start/end
      : interpolate(cycle, [0, dur], [0, 1], {
          easing: AE_EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
    // Verified visually via renderStill (txt3_proof.png):
    // 0% -> 100% backgroundPositionX moves the diagonal shine RIGHT (CS) -> CENTER -> LEFT (LY)!
    const bgX = (p * 100).toFixed(2);
    return {
      backgroundImage: `linear-gradient(${angle}deg, ${baseColor} 0%, ${baseColor} 36%, ${sheenColor} 50%, ${baseColor} 64%, ${baseColor} 100%)`,
      backgroundSize: "300% 100%",
      backgroundPosition: `${bgX}% 0%`,
      backgroundRepeat: "no-repeat",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      color: "transparent",
    };
  };

  // Smooth exit fade strictly over the final 0.14s before windowEnd (never flashes back to 1!)
  const exitFadeStart = Math.max(lineStart, effectiveWindowEnd - 0.14);
  const exitOpacity = isPausedOutsideWindow
    ? 1
    : interpolate(rawTime, [exitFadeStart, effectiveWindowEnd], [1, 0], {
        easing: AE_EASE_IN_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const ds = `0 ${Math.round(6 * scaleFactor)}px ${Math.round(18 * scaleFactor)}px rgba(0,0,0,0.88)`;

  const wrap = (children: React.ReactNode) => (
    <div
      style={{
        position: "absolute",
        left: `${50 + (styleConfig.xPosition ?? 0)}%`,
        top: `${styleConfig.yPosition}%`,
        transform: "translate(-50%, -50%)",
        width: "84%",
        maxWidth: "84%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: exitOpacity,
        pointerEvents: "none",
        paddingTop: isTelugu ? Math.round(12 * scaleFactor) : 0,
        paddingBottom: isTelugu ? Math.round(12 * scaleFactor) : 0,
        lineHeight: isTelugu ? 1.22 : undefined,
      }}
    >
      {children}
    </div>
  );

  // Exact per-preset rendering & AE-extracted animations (TXTFX.aep + all22_peak.png)
  switch (templateId) {
    case "txt1": {
      // w0/w2: Randomize Order opacity fade | w1: smooth scale spring
      const pMid = smoothSpring(2);
      const midScale = interpolate(pMid, [0, 1], [0.82, 1]);
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.9) }}>
          {w0 && (
            <div style={{ fontFamily: FONT_ARIAL_BOLD, fontWeight: 800, fontSize: fit(w0, 0.95, 0.66), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRandomChars(w0.toUpperCase(), "#FFFFFF", { delay: 0, spread: 8, dur: 9 })}
            </div>
          )}
          {w1 && (
            <div style={{ fontFamily: FONT_ARIAL_BLACK, fontWeight: 900, fontSize: fit(w1, 1.02, 0.72), opacity: prog(1, 10), transform: `scale(${midScale.toFixed(3)})`, filter: `drop-shadow(0 0 ${Math.round(glow * 0.75)}px rgba(0,189,255,0.65)) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", ...shineSweep("#00BDFF", "#E0F7FF", { delay: 4 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ fontFamily: FONT_ARIAL_BOLD, fontWeight: 800, fontSize: fit(w2, 0.95, 0.66), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRandomChars(w2.toUpperCase(), "#FFFFFF", { delay: 3, spread: 8, dur: 9, seed: 29 })}
            </div>
          )}
        </div>
      );
    }

    case "txt2": {
      // w0/w2: Pos+Scale+Opacity ease | w1: vertical drop-in (-156px) + scale settle
      const p0 = aeBlurSlide(4, 14, 0, -24, 0);
      const p1 = smoothSpring(0);
      const p2 = aeBlurSlide(4, 14, 0, 24, 0);
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.86) }}>
          {w0 && (
            <div style={{ ...p0, fontFamily: FONT_ANTON, fontSize: fit(w0, 0.48, 0.5), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.24, 0.54), opacity: prog(0, 8), transform: `translateY(${((1 - p1) * -42 * intensity).toFixed(2)}px) scale(${interpolate(p1, [0, 1], [1.18, 1]).toFixed(3)})`, filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", zIndex: 5, ...shineSweep("#FF0000", "#FFD6D6", { delay: 4 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ ...p2, fontFamily: FONT_ANTON, fontSize: fit(w2, 0.48, 0.5), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt3": {
      // EXACT lyrics3.gif choreography:
      // w0 (PUT): Lato Black Italic #FFFFFF sliding gently from left + unblurring
      // w2 (HERE): Lato Black Italic #FFFFFF sliding gently from right + unblurring
      // w1 (LYRICS): Impact #FF0000 per-letter wave rotate/scale/rise -> lands STRAIGHT horizontal,
      //              followed by smooth RIGHT-TO-LEFT CC Light Sweep shine!
      const p0 = aeBlurSlide(2, 18, -30, 0, 8);
      const p2 = aeBlurSlide(4, 18, 30, 0, 8);
      const isEntering = !isPausedOutsideWindow && lineFrame < 19;
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.88) }}>
          {w0 && (
            <div style={{ ...p0, fontFamily: FONT_LATO_ITALIC, fontWeight: 900, fontStyle: "italic", fontSize: fit(w0, 0.82, 0.6), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 &&
            (isEntering ? (
              <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.22, 0.52), color: "#FF0000", margin: "-6px 0", zIndex: 10, textShadow: ds, whiteSpace: "nowrap" }}>
                {w1
                  .toUpperCase()
                  .split("")
                  .map((ch, i) => {
                    const p = prog(2 + i * 1.6, 13, AE_EASE_OUT);
                    const deg = (1 - p) * 32 * intensity;
                    const sc = interpolate(p, [0, 1], [0.25, 1]);
                    const ty = (1 - p) * 26 * intensity;
                    const tx = (1 - p) * 18 * intensity;
                    return (
                      <span
                        key={i}
                        style={{
                          display: "inline-block",
                          opacity: p,
                          transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${deg.toFixed(1)}deg)`,
                          transformOrigin: "center bottom",
                          color: "#FF0000",
                        }}
                      >
                        {ch === " " ? "\u00A0" : ch}
                      </span>
                    );
                  })}
              </div>
            ) : (
              <div
                style={{
                  fontFamily: FONT_IMPACT,
                  fontWeight: 900,
                  fontSize: fit(w1, 1.22, 0.52),
                  margin: "-6px 0",
                  padding: "0 12px",
                  zIndex: 10,
                  filter: `drop-shadow(0 0 ${Math.round(glow * 0.6)}px rgba(255,0,0,0.45)) drop-shadow(0 6px 14px rgba(0,0,0,0.88))`,
                  whiteSpace: "nowrap",
                  ...shineSweep("#FF0000", "#FFE4E6", { delay: 19 }),
                }}
              >
                {w1.toUpperCase()}
              </div>
            ))}
          {w2 && (
            <div style={{ ...p2, fontFamily: FONT_LATO_ITALIC, fontWeight: 900, fontStyle: "italic", fontSize: fit(w2, 0.82, 0.6), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt4": {
      // w0/w2: slide+fade | w1: char rotate 26° -> 0° + Akira glow | echo: smooth zoom
      const echo = (w1 || w0).toUpperCase();
      const echoScale = interpolate(prog(0, 42, AE_EASE_OUT), [0, 1], [0.92, 1.12]);
      const p0 = aeBlurSlide(3, 14, 0, -28, 4);
      const p2 = aeBlurSlide(3, 14, 0, 28, 4);
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.88) }}>
          <div style={{ position: "absolute", fontFamily: FONT_IMPACT, fontSize: fit(echo, 2.35, 0.45, width * 0.94), color: "rgba(255,255,255,0.16)", transform: `scale(${echoScale.toFixed(3)})`, opacity: prog(0, 18), whiteSpace: "nowrap", zIndex: 0 }}>
            {echo}
          </div>
          {w0 && (
            <div style={{ ...p0, fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w0, 0.82, 0.52), color: "#FFFFFF", zIndex: 2, textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            isPausedOutsideWindow || lineFrame >= 18 ? (
              <div style={{ fontFamily: FONT_AKIRA, fontWeight: 900, fontSize: fit(w1, 0.88, 0.88), transform: "scaleX(1.25)", zIndex: 3, filter: `drop-shadow(0 0 ${Math.round(glow * 0.8)}px rgba(255,255,255,0.85)) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", ...shineSweep("#FFFFFF", "#E0F2FE", { delay: 18 }) }}>
                {w1.toUpperCase()}
              </div>
            ) : (
              <div style={{ fontFamily: FONT_AKIRA, fontWeight: 900, fontSize: fit(w1, 0.88, 0.88), color: "#FFFFFF", transform: "scaleX(1.25)", zIndex: 3, textShadow: `0 0 ${glow}px rgba(255,255,255,0.85), ${ds}`, whiteSpace: "nowrap" }}>
                {aeRotateChars(w1.toUpperCase(), "#FFFFFF", { delay: 0, step: 1.4, dur: 14, fromDeg: 26, fromY: 10 })}
              </div>
            )
          )}
          {w2 && (
            <div style={{ ...p2, fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w2, 0.82, 0.52), color: "#FFFFFF", zIndex: 2, textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt5": {
      // w0: Randomize Order + smooth scale | script: AE Ramp-Up (scale 0.72->1, blur 7->0, tracking)
      const main = line.length >= 3 ? `${w0} ${w1}` : w0;
      const sub = line.length >= 3 ? w2 : w1;
      const sc = interpolate(prog(0, 26, AE_EASE_OUT), [0, 1], [0.92, 1]);
      return wrap(
        <div style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "center" }}>
          {isPausedOutsideWindow || lineFrame >= 17 ? (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(main, 1.32, 0.52), lineHeight: lh(0.9), transform: `scale(${sc.toFixed(3)})`, filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", ...shineSweep("#FF0000", "#FFE4E6", { delay: 17 }) }}>
              {main.toUpperCase()}
            </div>
          ) : (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(main, 1.32, 0.52), color: "#FF0000", lineHeight: lh(0.9), transform: `scale(${sc.toFixed(3)})`, textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRandomChars(main.toUpperCase(), "#FF0000", { delay: 0, spread: 7, dur: 9 })}
            </div>
          )}
          {sub && (
            <div style={{ position: "absolute", top: "64%", left: "50%", transform: "translateX(-50%)", fontFamily: FONT_SCRIPT, fontSize: fit(sub, 1.15, 0.44), color: "#FFFFFF", textShadow: `0 0 ${glow}px rgba(255,255,255,0.85), 0 4px 14px rgba(0,0,0,0.9)`, whiteSpace: "nowrap", zIndex: 10 }}>
              {aeRampChars(sub, "#FFFFFF", { delay: 5, step: 1.5, dur: 14, startScale: 0.72, blur: 7 })}
            </div>
          )}
        </div>
      );
    }

    case "txt6": {
      // w0/w2: Randomize Order (seed 54) + w0 subtle slide | w1: smooth horizontal sweep from right
      const pSweep = smoothSpring(0);
      const slideX = (1 - pSweep) * 90 * intensity;
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.88) }}>
          {w0 && (
            <div style={{ fontFamily: FONT_AKIRA, fontWeight: 900, fontSize: fit(w0, 0.68, 0.88), color: "#FFFFFF", transform: `translateX(${((1 - prog(2, 16)) * -30 * intensity).toFixed(2)}px) scaleX(1.24)`, textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRandomChars(w0.toUpperCase(), "#FFFFFF", { delay: 2, seed: 54, spread: 8, dur: 9 })}
            </div>
          )}
          {w1 && (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.18, 0.52), opacity: prog(0, 8), transform: `translateX(${slideX.toFixed(2)}px)`, filter: `drop-shadow(0 0 ${Math.round(glow * 0.9)}px #2E00FF) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", zIndex: 5, ...shineSweep("#2E00FF", "#C4B5FD", { delay: 4 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ fontFamily: FONT_AKIRA, fontWeight: 900, fontSize: fit(w2, 0.68, 0.88), color: "#FFFFFF", transform: "scaleX(1.24)", textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRandomChars(w2.toUpperCase(), "#FFFFFF", { delay: 4, seed: 54, spread: 8, dur: 9 })}
            </div>
          )}
        </div>
      );
    }

    case "txt7": {
      // Main: Randomize Order scale burst | Sub: smooth AE Ramp-Up script
      const main = line.length >= 3 ? `${w0} ${w1}` : w0;
      const sub = line.length >= 3 ? w2 : w1;
      const pMain = prog(0, 14, AE_EASE_OUT);
      return wrap(
        <div style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "center" }}>
          {isPausedOutsideWindow || lineFrame >= 15 ? (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(main, 1.36, 0.52), lineHeight: lh(0.9), transform: `scale(${interpolate(pMain, [0, 1], [1.14, 1]).toFixed(3)})`, filter: `drop-shadow(0 0 ${Math.round(glow * 0.85)}px rgba(255,0,0,0.85)) drop-shadow(0 6px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", ...shineSweep("#FF0000", "#FFE4E6", { delay: 15 }) }}>
              {main.toUpperCase()}
            </div>
          ) : (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(main, 1.36, 0.52), color: "#FF0000", lineHeight: lh(0.9), transform: `scale(${interpolate(pMain, [0, 1], [1.14, 1]).toFixed(3)})`, textShadow: `0 0 ${glow}px rgba(255,0,0,0.85), 0 0 ${glow * 2}px rgba(255,0,0,0.5), ${ds}`, whiteSpace: "nowrap" }}>
              {aeRandomChars(main.toUpperCase(), "#FF0000", { delay: 0, spread: 6, dur: 8, blur: 4 })}
            </div>
          )}
          {sub && (
            <div style={{ position: "absolute", top: "76%", left: "50%", transform: "translateX(-50%)", fontFamily: FONT_SCRIPT, fontSize: fit(sub, 0.78, 0.42), color: "#FFFFFF", textShadow: `0 0 12px rgba(255,255,255,0.65), 0 4px 12px rgba(0,0,0,0.9)`, whiteSpace: "nowrap", zIndex: 10 }}>
              {aeRampChars(sub, "#FFFFFF", { delay: 5, step: 1.5, dur: 14, startScale: 0.72, blur: 7 })}
            </div>
          )}
        </div>
      );
    }

    case "txt8": {
      // Main: Randomize + Gaussian blur-in | Script: AE Ramp-Up with Blur=19px -> 0
      const main = line.length >= 3 ? `${w0} ${w1}` : w0;
      const sub = line.length >= 3 ? w2 : w1;
      const pBg = aeBlurSlide(0, 16, 0, 12, 8);
      return wrap(
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ ...pBg, fontFamily: FONT_PLAYFAIR, fontWeight: 900, fontSize: fit(main, 1.15, 0.64), color: "#FF0000", textShadow: ds, whiteSpace: "nowrap" }}>
            {aeRandomChars(main.toUpperCase(), "#FF0000", { delay: 0, spread: 8, dur: 10, blur: 6 })}
          </div>
          {sub && (
            isPausedOutsideWindow || lineFrame >= 20 ? (
              <div style={{ position: "absolute", top: "52%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_SCRIPT, fontSize: fit(sub, 1.15, 0.42), padding: "0 16px", filter: `drop-shadow(0 0 ${Math.round(glow * 0.85)}px #A200FF) drop-shadow(0 4px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", zIndex: 10, ...shineSweep("#FFFFFF", "#E9D5FF", { delay: 20 }) }}>
                {sub}
              </div>
            ) : (
              <div style={{ position: "absolute", top: "52%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_SCRIPT, fontSize: fit(sub, 1.15, 0.42), color: "#FFFFFF", textShadow: `0 0 12px #A200FF, 0 0 ${glow}px #A200FF, 0 0 ${glow * 1.8}px rgba(162,0,255,0.8)`, whiteSpace: "nowrap", zIndex: 10 }}>
                {aeRampChars(sub, "#FFFFFF", { delay: 4, step: 1.6, dur: 15, startScale: 0.85, blur: 14 })}
              </div>
            )
          )}
        </div>
      );
    }

    case "txt9": {
      // w0/w2: AE Ramp-Up | w1: Randomize Order blue glow center
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.84) }}>
          {w0 && (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w0, 0.9, 0.52), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRampChars(w0.toUpperCase(), "#FFFFFF", { delay: 2, step: 1.4, dur: 13, startScale: 0.72, blur: 7 })}
            </div>
          )}
          {w1 && (
            isPausedOutsideWindow || lineFrame >= 18 ? (
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.18, 0.52), padding: "0 12px", zIndex: 10, filter: `drop-shadow(0 0 ${Math.round(glow * 0.85)}px rgba(56,126,255,0.9)) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", ...shineSweep("#387EFF", "#E0F2FE", { delay: 18 }) }}>
                {w1.toUpperCase()}
              </div>
            ) : (
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.18, 0.52), color: "#387EFF", textShadow: `0 0 ${glow}px rgba(56,126,255,0.9), ${ds}`, zIndex: 10, whiteSpace: "nowrap" }}>
                {aeRandomChars(w1.toUpperCase(), "#387EFF", { delay: 0, spread: 8, dur: 10 })}
              </div>
            )
          )}
          {w2 && (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w2, 0.9, 0.52), color: "#FFFFFF", marginTop: 14, textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRampChars(w2.toUpperCase(), "#FFFFFF", { delay: 4, step: 1.4, dur: 13, startScale: 0.72, blur: 7 })}
            </div>
          )}
        </div>
      );
    }

    case "txt10": {
      // Anton inline Randomize Order + smooth Scale settle + ghost echo
      const combined = line.map((w) => w.text.toUpperCase()).join(" ");
      const sc = interpolate(prog(0, 28, AE_EASE_OUT), [0, 1], [0.92, 1.0]);
      return wrap(
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "absolute", fontFamily: FONT_ANTON, fontSize: fit(combined, 2.0, 0.45, width * 0.94), color: "rgba(192,0,255,0.12)", opacity: prog(0, 20), whiteSpace: "nowrap" }}>
            {combined}
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", zIndex: 2, transform: `scale(${sc.toFixed(3)})`, whiteSpace: "nowrap" }}>
            {line.map((w, i) =>
              isPausedOutsideWindow || lineFrame >= 16 ? (
                <span
                  key={w.id}
                  style={{
                    fontFamily: FONT_ANTON,
                    fontSize: fit(combined, 1.12, 0.52),
                    padding: "0 4px",
                    filter:
                      i === 0
                        ? `drop-shadow(0 0 ${Math.round(glow * 0.9)}px #C000FF) drop-shadow(0 6px 14px rgba(0,0,0,0.88))`
                        : `drop-shadow(0 0 12px rgba(255,255,255,0.65)) drop-shadow(0 6px 14px rgba(0,0,0,0.88))`,
                    ...shineSweep(i === 0 ? "#E879F9" : "#FFFFFF", i === 0 ? "#FAE8FF" : "#E0F2FE", { delay: 16 + i * 4 }),
                  }}
                >
                  {w.text.toUpperCase()}
                </span>
              ) : (
                <span
                  key={w.id}
                  style={{
                    fontFamily: FONT_ANTON,
                    fontSize: fit(combined, 1.12, 0.52),
                    textShadow:
                      i === 0
                        ? `0 0 ${glow}px #C000FF, 0 0 ${glow * 1.8}px rgba(192,0,255,0.85), ${ds}`
                        : `0 0 14px rgba(255,255,255,0.7), ${ds}`,
                  }}
                >
                  {aeRandomChars(w.text.toUpperCase(), i === 0 ? "#E879F9" : "#FFFFFF", { delay: i * 3, spread: 8, dur: 9 })}
                </span>
              )
            )}
          </div>
        </div>
      );
    }

    case "txt11": {
      // w0/w2: Gaussian Blur + Position + Opacity | w1: crisp static hero serif
      const p0 = aeBlurSlide(2, 16, -26, -10, 9);
      const p2 = aeBlurSlide(4, 16, 26, 10, 9);
      return wrap(
        <div style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "stretch" }}>
          {w0 && (
            <div style={{ ...p0, alignSelf: "flex-start", marginBottom: -18, paddingLeft: 4, fontFamily: FONT_PLAYFAIR, fontWeight: 900, fontSize: fit(w0, 0.48, 0.55), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toLowerCase()}
            </div>
          )}
          {w1 && (
            <div style={{ fontFamily: FONT_PLAYFAIR, fontWeight: 900, fontSize: fit(w1, 1.28, 0.65), lineHeight: lh(0.9), opacity: prog(0, 12), filter: `drop-shadow(0 0 ${Math.round(glow * 0.8)}px rgba(255,0,6,0.55)) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", zIndex: 4, ...shineSweep("#FF0006", "#FFE4E6", { delay: 4 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ ...p2, alignSelf: "flex-end", marginTop: -14, paddingRight: 4, fontFamily: FONT_PLAYFAIR, fontWeight: 900, fontSize: fit(w2, 0.48, 0.55), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toLowerCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt12": {
      // w0: gold stagger reveal | w1/w2: red staggered rise
      const bottom = [w1, w2].filter(Boolean).join(" ");
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.88) }}>
          {w0 && (
            isPausedOutsideWindow || lineFrame >= 16 ? (
              <div style={{ fontFamily: FONT_ANTON, fontSize: fit(w0, 1.08, 0.52), padding: "0 10px", filter: `drop-shadow(0 0 ${Math.round(glow * 0.8)}px rgba(255,210,0,0.7)) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", ...shineSweep("#FFD200", "#FEF9C3", { delay: 16 }) }}>
                {w0.toUpperCase()}
              </div>
            ) : (
              <div style={{ fontFamily: FONT_ANTON, fontSize: fit(w0, 1.08, 0.52), color: "#FFD200", textShadow: `0 0 ${glow}px rgba(255,210,0,0.7), ${ds}`, whiteSpace: "nowrap" }}>
                {aeRampChars(w0.toUpperCase(), "#FFD200", { delay: 0, step: 1.5, dur: 11, startScale: 0.86, blur: 4 })}
              </div>
            )
          )}
          {bottom && (
            isPausedOutsideWindow || lineFrame >= 18 ? (
              <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(bottom, 1.18, 0.52), padding: "0 10px", filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", ...shineSweep("#FF0000", "#FFE4E6", { delay: 18 }) }}>
                {bottom.toUpperCase()}
              </div>
            ) : (
              <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(bottom, 1.18, 0.52), color: "#FF0000", textShadow: ds, whiteSpace: "nowrap" }}>
                {aeRampChars(bottom.toUpperCase(), "#FF0000", { delay: 4, step: 1.3, dur: 12, startScale: 0.88, blur: 3 })}
              </div>
            )
          )}
        </div>
      );
    }

    case "txt13": {
      // w0/w2: smooth opposite horizontal slides | w1: Randomize Order neon green center
      const p0 = aeBlurSlide(2, 16, 60, 0, 2);
      const p2 = aeBlurSlide(2, 16, -60, 0, 2);
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.82) }}>
          {w0 && (
            <div style={{ ...p0, fontFamily: FONT_ANTON, fontSize: fit(w0, 1.0, 0.52), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            isPausedOutsideWindow || lineFrame >= 17 ? (
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.18, 0.52), padding: "0 12px", zIndex: 10, filter: `drop-shadow(0 0 12px rgba(1,255,0,0.55)) drop-shadow(0 6px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", ...shineSweep("#01FF00", "#DCFCE7", { delay: 17 }) }}>
                {w1.toUpperCase()}
              </div>
            ) : (
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.18, 0.52), color: "#01FF00", zIndex: 10, textShadow: `0 0 10px rgba(1,255,0,0.45), ${ds}`, whiteSpace: "nowrap" }}>
                {aeRandomChars(w1.toUpperCase(), "#01FF00", { delay: 0, spread: 8, dur: 9 })}
              </div>
            )
          )}
          {w2 && (
            <div style={{ ...p2, fontFamily: FONT_ANTON, fontSize: fit(w2, 1.0, 0.52), color: "#FFFFFF", marginTop: 14, textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt14": {
      // All 3 layers: smooth Gaussian Blur 2 -> crisp (0, 3, 6 frame stagger) + tilted 16° green
      const b0 = aeBlurSlide(0, 14, 0, 0, 16);
      const b1 = aeBlurSlide(3, 14, 0, 0, 16);
      const b2 = aeBlurSlide(6, 14, 0, 0, 16);
      const pStamp = smoothSpring(6);
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.88) }}>
          {w0 && (
            <div style={{ ...b0, fontFamily: FONT_GILL, fontWeight: 900, fontSize: fit(w0, 1.08, 0.72), color: "#FFFFFF", textShadow: `0 0 ${glow}px rgba(255,255,255,0.85), ${ds}`, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            <div style={{ ...b1, fontFamily: FONT_GILL, fontWeight: 900, fontSize: fit(w1, 1.02, 0.72), color: "#FFFFFF", textShadow: `0 0 ${glow}px rgba(255,255,255,0.85), ${ds}`, whiteSpace: "nowrap" }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ opacity: b2.opacity, filter: `${b2.filter ? b2.filter + " " : ""}drop-shadow(0 0 16px rgba(0,255,54,0.65)) drop-shadow(0 6px 14px rgba(0,0,0,0.88))`, position: "absolute", top: "50%", left: "50%", transform: `translate(-50%, -50%) rotate(16deg) scale(${interpolate(pStamp, [0, 1], [1.22, 1]).toFixed(3)})`, fontFamily: FONT_GILL, fontWeight: 900, fontSize: fit(w2, 1.12, 0.72), padding: "0 12px", zIndex: 12, whiteSpace: "nowrap", ...shineSweep("#00FF36", "#DCFCE7", { delay: 14 }) }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt15": {
      // w0: Randomize Order | w1: smooth ramp | w2: AE Ramp-Up red script
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.94) }}>
          {w0 && (
            <div style={{ fontFamily: FONT_PLAYFAIR, fontWeight: 900, fontSize: fit(w0, 0.82, 0.65), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRandomChars(w0.toUpperCase(), "#FFFFFF", { delay: 0, spread: 8, dur: 9 })}
            </div>
          )}
          {w1 && (
            <div style={{ fontFamily: FONT_PLAYFAIR, fontWeight: 900, fontSize: fit(w1, 0.94, 0.65), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRampChars(w1.toUpperCase(), "#FFFFFF", { delay: 3, step: 1.4, dur: 11, startScale: 0.92, blur: 3 })}
            </div>
          )}
          {w2 && (
            isPausedOutsideWindow || lineFrame >= 20 ? (
              <div style={{ position: "absolute", top: "68%", left: "12%", fontFamily: FONT_SCRIPT, fontSize: fit(w2, 1.18, 0.42), padding: "0 12px", zIndex: 12, filter: `drop-shadow(0 4px 12px rgba(0,0,0,0.9))`, whiteSpace: "nowrap", ...shineSweep("#FF0000", "#FFE4E6", { delay: 20 }) }}>
                {w2}
              </div>
            ) : (
              <div style={{ position: "absolute", top: "68%", left: "12%", fontFamily: FONT_SCRIPT, fontSize: fit(w2, 1.18, 0.42), color: "#FF0000", zIndex: 12, textShadow: `0 4px 12px rgba(0,0,0,0.9)`, whiteSpace: "nowrap" }}>
                {aeRampChars(w2, "#FF0000", { delay: 6, step: 1.5, dur: 14, startScale: 0.72, blur: 7 })}
              </div>
            )
          )}
        </div>
      );
    }

    case "txt16": {
      // w0/w2: Gaussian Blur + Pos + Opacity | w1: per-char rotate 26° -> 0°
      const p0 = aeBlurSlide(4, 15, -18, -14, 9);
      const p2 = aeBlurSlide(6, 15, 18, 14, 9);
      return wrap(
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {w0 && (
            <div style={{ ...p0, position: "absolute", top: "-22%", left: "0%", fontFamily: FONT_SCRIPT, fontSize: fit(w0, 0.72, 0.42), color: "#FFA000", textShadow: `0 0 10px rgba(255,160,0,0.5), ${ds}`, whiteSpace: "nowrap", zIndex: 10 }}>
              {w0}
            </div>
          )}
          {w1 && (
            isPausedOutsideWindow || lineFrame >= 18 ? (
              <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.32, 0.52), padding: "0 12px", filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", ...shineSweep("#FFA000", "#FEF3C7", { delay: 18 }) }}>
                {w1.toUpperCase()}
              </div>
            ) : (
              <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.32, 0.52), color: "#FFA000", textShadow: ds, whiteSpace: "nowrap" }}>
                {aeRotateChars(w1.toUpperCase(), "#FFA000", { delay: 0, step: 1.5, dur: 14, fromDeg: 26, fromY: 16 })}
              </div>
            )
          )}
          {w2 && (
            <div style={{ ...p2, position: "absolute", bottom: "-28%", right: "0%", fontFamily: FONT_SCRIPT, fontSize: fit(w2, 0.72, 0.42), color: "#FFA000", textShadow: `0 0 10px rgba(255,160,0,0.5), ${ds}`, whiteSpace: "nowrap", zIndex: 10 }}>
              {w2}
            </div>
          )}
        </div>
      );
    }

    case "txt17": {
      // Smooth gentle editorial lift settle (static clean in AE + subtle entrance polish)
      const p0 = aeBlurSlide(0, 14, -24, 0, 3);
      const p1 = prog(2, 16, AE_EASE_OUT);
      const p2 = aeBlurSlide(3, 14, 24, 0, 3);
      return wrap(
        <div style={{ position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "stretch", minWidth: Math.round(baseHeroSize * 4.2), lineHeight: lh(0.88) }}>
          {w0 && (
            <div style={{ ...p0, alignSelf: "flex-start", fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w0, 0.96, 0.52), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            <div style={{ position: "absolute", top: "50%", left: "50%", transform: `translate(-50%, -50%) rotate(-5deg) scale(${interpolate(p1, [0, 1], [0.9, 1]).toFixed(3)})`, fontFamily: FONT_SCRIPT, fontSize: fit(w1, 1.38, 0.42), zIndex: 12, filter: `drop-shadow(0 0 ${Math.round(glow * 0.8)}px rgba(0,103,255,0.85)) drop-shadow(0 4px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", padding: "0 16px", ...shineSweep("#0067FF", "#E0F7FF", { delay: 3 }) }}>
              {w1}
            </div>
          )}
          {w2 && (
            <div style={{ ...p2, alignSelf: "flex-end", marginTop: 6, fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w2, 0.96, 0.52), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt18": {
      // Tracking expansion settle on all 3 words (T.Track Type=3.0)
      const pTrack = prog(0, 18, AE_EASE_OUT);
      const trackEm = (1 - pTrack) * 0.22 * intensity;
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.84), opacity: prog(0, 10) }}>
          {w0 && (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w0, 0.82, 0.52), letterSpacing: `${trackEm.toFixed(3)}em`, color: "#EB9AFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.24, 0.52), letterSpacing: `${(trackEm * 0.8).toFixed(3)}em`, filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", zIndex: 5, ...shineSweep("#EA00FF", "#FAE8FF", { delay: 4 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w2, 0.82, 0.52), letterSpacing: `${trackEm.toFixed(3)}em`, color: "#EB9AFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt19": {
      // Smooth opposing vertical slide on w0/w2 + scale settle on red w1
      const p0 = aeBlurSlide(0, 15, 0, -28, 3);
      const p1 = smoothSpring(2);
      const p2 = aeBlurSlide(0, 15, 0, 28, 3);
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.84) }}>
          {w0 && (
            <div style={{ ...p0, fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w0, 0.98, 0.52), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            <div style={{ position: "absolute", top: "50%", left: "50%", transform: `translate(-50%, -50%) scale(${interpolate(p1, [0, 1], [1.2, 1]).toFixed(3)})`, opacity: prog(2, 8), fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w1, 1.18, 0.52), zIndex: 10, filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", ...shineSweep("#FF0000", "#FFE4E6", { delay: 4 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ ...p2, fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(w2, 0.98, 0.52), color: "#FFFFFF", marginTop: 12, textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }

    case "txt20": {
      // w0/w1: Opacity fade | script: AE Ramp-Up (scale 0.72->1, blur 7->0)
      const main = line.length >= 3 ? `${w0} ${w1}` : w0;
      const sub = line.length >= 3 ? w2 : w1;
      return wrap(
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ opacity: prog(0, 14), fontFamily: FONT_IMPACT, fontWeight: 900, fontSize: fit(main, 1.1, 0.52), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
            {main.toUpperCase()}
          </div>
          {sub && (
            isPausedOutsideWindow || lineFrame >= 20 ? (
              <div style={{ position: "absolute", top: "52%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_SCRIPT, fontSize: fit(sub, 1.16, 0.42), padding: "0 14px", zIndex: 10, filter: `drop-shadow(0 0 ${Math.round(glow * 0.85)}px rgba(255,0,0,0.8)) drop-shadow(0 4px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", ...shineSweep("#FF0000", "#FFE4E6", { delay: 20 }) }}>
                {sub}
              </div>
            ) : (
              <div style={{ position: "absolute", top: "52%", left: "50%", transform: "translate(-50%, -50%)", fontFamily: FONT_SCRIPT, fontSize: fit(sub, 1.16, 0.42), color: "#FF0000", zIndex: 10, textShadow: `0 0 12px #FF0000, 0 0 ${glow}px rgba(255,0,0,0.75), ${ds}`, whiteSpace: "nowrap" }}>
                {aeRampChars(sub, "#FF0000", { delay: 4, step: 1.5, dur: 14, startScale: 0.72, blur: 7 })}
              </div>
            )
          )}
        </div>
      );
    }

    case "txt21": {
      // w0/w2: drop-in per-char (-15px -> 0) | w1: smooth horizontal slide sweep
      const pSweep = smoothSpring(0);
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.88) }}>
          {w0 && (
            <div style={{ fontFamily: FONT_INTER, fontWeight: 800, fontStyle: "italic", fontSize: fit(w0, 0.8, 0.66), color: "#FFFFFF", textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRampChars(w0.toUpperCase(), "#FFFFFF", { delay: 2, step: 1.4, dur: 11, startScale: 0.94, blur: 2 })}
            </div>
          )}
          {w1 && (
            <div style={{ position: "absolute", top: "50%", left: "50%", opacity: prog(0, 8), transform: `translate(calc(-50% + ${((1 - pSweep) * -70 * intensity).toFixed(2)}px), -50%)`, fontFamily: FONT_INTER, fontWeight: 900, fontStyle: "italic", fontSize: fit(w1, 1.24, 0.66), zIndex: 10, filter: `drop-shadow(0 0 ${Math.round(glow * 0.7)}px rgba(74,53,255,0.65)) drop-shadow(0 6px 14px rgba(0,0,0,0.85))`, whiteSpace: "nowrap", padding: "0 12px", ...shineSweep("#4A35FF", "#E0E7FF", { delay: 4 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ fontFamily: FONT_INTER, fontWeight: 800, fontStyle: "italic", fontSize: fit(w2, 0.8, 0.66), color: "#FFFFFF", marginTop: Math.round(baseHeroSize * 0.58), textShadow: ds, whiteSpace: "nowrap" }}>
              {aeRampChars(w2.toUpperCase(), "#FFFFFF", { delay: 4, step: 1.4, dur: 11, startScale: 0.94, blur: 2 })}
            </div>
          )}
        </div>
      );
    }

    case "txt22":
    default: {
      // w0/w2: Gaussian Blur 2 + Pos + Opacity | w1: smooth left-to-right clip-path wipe (Text Percent End!)
      const echo = (w1 || w0).toUpperCase();
      const echoSc = interpolate(prog(0, 36, AE_EASE_OUT), [0, 1], [0.95, 1.15]);
      const p0 = aeBlurSlide(0, 16, 0, -24, 10);
      const wipePct = prog(3, 18, AE_EASE_OUT) * 100;
      const p2 = aeBlurSlide(2, 16, 0, 24, 10);
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", lineHeight: lh(0.9) }}>
          <div style={{ position: "absolute", fontFamily: FONT_INTER, fontWeight: 900, fontSize: fit(echo, 2.2, 0.55, width * 0.94), color: "rgba(255,255,255,0.12)", transform: `scale(${echoSc.toFixed(3)})`, opacity: prog(0, 16), whiteSpace: "nowrap", zIndex: 0 }}>
            {echo}
          </div>
          {w0 && (
            <div style={{ ...p0, fontFamily: FONT_INTER, fontWeight: 800, fontStyle: "italic", fontSize: fit(w0, 0.88, 0.66), color: "#FFFFFF", transform: `${p0.transform} scaleX(1.12)`, zIndex: 2, textShadow: ds, whiteSpace: "nowrap" }}>
              {w0.toUpperCase()}
            </div>
          )}
          {w1 && (
            <div style={{ fontFamily: FONT_INTER, fontWeight: 800, fontStyle: "italic", fontSize: fit(w1, 0.68, 0.66), clipPath: `inset(0 ${(100 - wipePct).toFixed(1)}% 0 0)`, zIndex: 2, filter: `drop-shadow(0 6px 14px rgba(0,0,0,0.88))`, whiteSpace: "nowrap", ...shineSweep("#FFFFFF", "#E0F2FE", { delay: 14 }) }}>
              {w1.toUpperCase()}
            </div>
          )}
          {w2 && (
            <div style={{ ...p2, fontFamily: FONT_INTER, fontWeight: 800, fontStyle: "italic", fontSize: fit(w2, 0.88, 0.66), color: "#FFFFFF", transform: `${p2.transform} scaleX(1.18)`, zIndex: 2, textShadow: ds, whiteSpace: "nowrap" }}>
              {w2.toUpperCase()}
            </div>
          )}
        </div>
      );
    }
  }
};
