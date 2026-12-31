"use client";

import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { getFontCssStack, hasTeluguScript, isTeluguFont, resolveTeluguAwareFont } from "@/lib/fonts";
import { StyleConfig, WordItem } from "@/lib/types";
import { FluxoTemplateId } from "./types";

interface FluxoRendererProps {
  templateId: FluxoTemplateId;
  line: WordItem[];
  styleConfig: StyleConfig;
  scaledFontSize: number;
  activeWordIndex?: number;
  solidExport?: boolean;
  windowEnd?: number;
  isStaticPreview?: boolean;
}

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const BASE_FONT_INTER = `"Inter", "Plus Jakarta Sans", sans-serif`;
const BASE_FONT_ANTON = `"Anton", "Impact", sans-serif`;
const BASE_FONT_BEBAS = `"Bebas Neue", "Anton", sans-serif`;
const BASE_FONT_MONTSERRAT = `"Montserrat", "Inter", sans-serif`;
const BASE_FONT_ARCHIVO = `"Archivo Black", "Syne", sans-serif`;
const BASE_FONT_PLUS_JAKARTA = `"Plus Jakarta Sans", "Inter", sans-serif`;
const BASE_FONT_CAVEAT = `"Caveat", "Brush Script MT", cursive`;
const BASE_FONT_SCRIPT = `"Pinyon Script", "Great Vibes", "Alex Brush", cursive`;

export const FluxoRenderer: React.FC<FluxoRendererProps> = ({
  templateId,
  line,
  styleConfig,
  scaledFontSize,
  activeWordIndex,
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
  const lineFrame = isOutside ? 24 : Math.max(0, (rawTime - lineStart) * fps);
  const exitFadeStart = Math.max(lineStart, effectiveWindowEnd - 0.14);
  const exitOpacity = isOutside
    ? 1
    : interpolate(rawTime, [exitFadeStart, effectiveWindowEnd], [1, 0], {
        easing: EASE_OUT,
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  // Restrained breathing glow + silky AE right-to-left shine sweep
  const scaleFactor = width / 1080;
  const glowBreath = 1 + 0.18 * Math.sin((frame / fps) * 2.4);
  const glow = Math.min(18, Math.round((styleConfig.glowIntensity ?? 12) * 0.78 * glowBreath)) * scaleFactor;
  const sweepCycle = (frame * (styleConfig.animationSpeed ?? 1)) % 80;
  const sweepP = interpolate(sweepCycle, [0, 56], [0, 1], {
    easing: EASE_OUT,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shineText = (baseColor: string, sheen = "rgba(255,255,255,0.88)"): React.CSSProperties =>
    solidExport
      ? {
          color: baseColor,
          WebkitTextFillColor: baseColor,
          textShadow: `0 0 ${Math.round(glow * 1.1)}px rgba(255,255,255,0.32), 0 4px 14px rgba(0,0,0,0.78)`,
        }
      : {
          backgroundImage: `linear-gradient(108deg, ${baseColor} 0%, ${baseColor} 36%, ${sheen} 50%, ${baseColor} 64%, ${baseColor} 100%)`,
          backgroundSize: "300% 100%",
          backgroundPosition: `${(sweepP * 100).toFixed(2)}% 0%`,
          backgroundRepeat: "no-repeat",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          WebkitTextFillColor: "transparent",
          color: "transparent",
        };
  const baseSize = Math.round(scaledFontSize * 1.45);
  const maxWidthPx = width * 0.84;

  const fit = (text: string, mult = 1, charFactor = 0.56) => {
    const len = Math.max(1, text.length);
    return Math.min(
      Math.round(baseSize * mult),
      Math.floor(maxWidthPx / Math.max(len * charFactor, 3.6))
    );
  };

  const reveal = (delay = 0, dur = 12) =>
    isOutside
      ? 1
      : interpolate(lineFrame - delay, [0, dur], [0, 1], {
          easing: EASE_OUT,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  const pop = (delay = 0) =>
    isOutside
      ? 1
      : spring({
          frame: Math.max(0, lineFrame - delay),
          fps,
          config: { damping: 14, stiffness: 180, mass: 0.7 },
        });

  const resolvedActive =
    typeof activeWordIndex === "number" && activeWordIndex >= 0
      ? Math.min(line.length - 1, activeWordIndex)
      : Math.max(0, Math.floor(line.length / 2));

  const words = line.map((w) => w.text);
  const w0 = words[0] ?? "";
  const w1 = words[1] ?? "";
  const w2 = words[2] ?? "";
  const w3 = words[3] ?? "";
  const full = words.join(" ");
  const isTelugu = hasTeluguScript(full);
  const customTelugu = isTeluguFont(styleConfig.fontFamily) ? getFontCssStack(styleConfig.fontFamily) : null;
  const FONT_INTER = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_INTER;
  const FONT_ANTON = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_ANTON;
  const FONT_BEBAS = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_BEBAS;
  const FONT_MONTSERRAT = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_MONTSERRAT;
  const FONT_ARCHIVO = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_ARCHIVO;
  const FONT_PLUS_JAKARTA = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "display", isTelugu) || BASE_FONT_PLUS_JAKARTA;
  const FONT_CAVEAT = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "script", isTelugu) || BASE_FONT_CAVEAT;
  const FONT_SCRIPT = customTelugu || resolveTeluguAwareFont(styleConfig.fontFamily, "script", isTelugu) || BASE_FONT_SCRIPT;
  const lo = (s: string) => (isTelugu ? s : s.toLowerCase());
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

  const shadow = "0 6px 20px rgba(0,0,0,0.85)";

  switch (templateId) {
    case "fc-lyrical-pop": {
      const l1 = lo(w0);
      const l2 = lo([w1, w2].filter(Boolean).join("   "));
      const l3 = lo(w3);
      const fs = fit([l1, l2, l3].sort((a, b) => b.length - a.length)[0] || full, 1.05, 0.56);
      return wrap(
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            fontFamily: FONT_INTER,
            fontWeight: 500,
            fontSize: fs,
            lineHeight: 1.08,
            color: styleConfig.textColor || "#FFFFFF",
            textShadow: `0 0 ${Math.round(glow * 0.6)}px rgba(255,255,255,0.4), ${shadow}`,
          }}
        >
          <span style={{ opacity: reveal(0, 10) }}>{l1}</span>
          {l2 && <span style={{ opacity: reveal(3, 10), whiteSpace: "pre" }}>{l2}</span>}
          {l3 && <span style={{ opacity: reveal(6, 10) }}>{l3}</span>}
        </div>
      );
    }

    case "fc-center-script": {
      const pre = words.length >= 2 ? lo(w0) : "";
      const hero = lo(words.length >= 2 ? w1 : w0);
      const post = lo(words.slice(2).join(" "));
      const smallFs = fit(full, 0.72, 0.52);
      const heroFs = fit(hero, 1.55, 0.45);
      return wrap(
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: "12px",
            opacity: reveal(0, 12),
          }}
        >
          {pre && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 700,
                fontSize: smallFs,
                color: "#FFFFFF",
                textShadow: shadow,
                transform: "translateY(-14px)",
              }}
            >
              {pre}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_CAVEAT,
              fontWeight: 700,
              fontSize: heroFs,
              lineHeight: 0.9,
              ...shineText("#EF233C"),
              transform: `scale(${interpolate(pop(2), [0, 1], [0.85, 1])}) rotate(-3deg)`,
              filter: `drop-shadow(0 0 ${glow}px rgba(239,35,60,0.48)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`,
            }}
          >
            {hero}
          </span>
          {post && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 700,
                fontSize: smallFs,
                color: "#FFFFFF",
                textShadow: shadow,
                transform: "translateY(18px)",
              }}
            >
              {post}
            </span>
          )}
        </div>
      );
    }

    case "fc-script-lessons": {
      const top = w0;
      const bot = words.length >= 2 ? up(words.slice(1).join(" ")) : "";
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <span
            style={{
              fontFamily: FONT_SCRIPT,
              fontSize: fit(top, 1.55, 0.42),
              lineHeight: 0.78,
              color: "#FFFFFF",
              marginBottom: bot ? "-14px" : "0px",
              zIndex: 2,
              opacity: reveal(0, 12),
              textShadow: `0 0 ${glow}px rgba(255,255,255,0.6), ${shadow}`,
            }}
          >
            {top}
          </span>
          {bot && (
          <span
            style={{
              fontFamily: FONT_BEBAS,
              fontWeight: 400,
              fontSize: fit(bot, 1.35, 0.46),
              lineHeight: 0.92,
              letterSpacing: "0.02em",
              color: "#EF233C",
              paddingLeft: "18px",
              opacity: reveal(3, 12),
              textShadow: `0 0 ${Math.round(glow * 0.7)}px rgba(239,35,60,0.55), ${shadow}`,
            }}
          >
            {bot}
          </span>
          )}
        </div>
      );
    }

    case "fc-hand-wiggle":
    case "fc-hand-underline": {
      const fs = fit(full, 1.15, 0.44);
      const isUnderline = templateId === "fc-hand-underline";
      const wigStep = isOutside ? 0 : Math.floor(frame / 4);
      const wigAngle = ((wigStep * 17) % 5 - 2) * 0.65;
      const wigY = ((wigStep * 29) % 5 - 2) * 1.1;
      return wrap(
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            gap: "16px",
            transform: `rotate(${wigAngle}deg) translateY(${wigY}px)`,
            fontFamily: FONT_CAVEAT,
            fontWeight: 700,
            fontSize: fs,
            lineHeight: 1.05,
            color: "#FFFFFF",
            textShadow: `0 0 10px rgba(255,255,255,0.35), ${shadow}`,
          }}
        >
          {words.map((word, idx) => {
            const isAct = idx === resolvedActive;
            const drawPct = isOutside ? 1 : reveal(idx * 2, 10);
            return (
              <span key={idx} style={{ position: "relative", display: "inline-block" }}>
                {word.toLowerCase()}
                {isUnderline && isAct && (
                  <svg
                    viewBox="0 0 120 14"
                    preserveAspectRatio="none"
                    style={{
                      position: "absolute",
                      left: -4,
                      right: -4,
                      bottom: -8,
                      width: "calc(100% + 8px)",
                      height: 12,
                      overflow: "visible",
                    }}
                  >
                    <path
                      d="M2 10 Q 40 3, 72 8 T 118 5"
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray="140"
                      strokeDashoffset={140 * (1 - drawPct)}
                    />
                  </svg>
                )}
              </span>
            );
          })}
        </div>
      );
    }

    case "fc-red-signature": {
      const topLine = up(words.length > 1 ? words.slice(0, words.length - 1).join(" ") : w0);
      const scriptOverlay = words.length > 1 ? words[words.length - 1] : "";
      return wrap(
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span
            style={{
              fontFamily: FONT_ANTON,
              fontSize: fit(topLine, 1.38, 0.48),
              lineHeight: 0.9,
              letterSpacing: "-0.01em",
              color: "#DC2626",
              opacity: reveal(0, 10),
              textShadow: `0 0 ${Math.round(glow * 0.8)}px rgba(220,38,38,0.6), ${shadow}`,
            }}
          >
            {topLine}
          </span>
          {scriptOverlay && (
          <span
            style={{
              position: "absolute",
              fontFamily: FONT_SCRIPT,
              fontSize: fit(scriptOverlay, 1.35, 0.4),
              ...shineText("#FFFFFF", "rgba(220,252,231,0.92)"),
              filter: `drop-shadow(0 0 ${glow}px rgba(255,255,255,0.42)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`,
              transform: `rotate(-4deg) translateY(16px) scale(${interpolate(pop(3), [0, 1], [0.85, 1])})`,
              whiteSpace: "nowrap",
              zIndex: 4,
            }}
          >
            {scriptOverlay}
          </span>
          )}
        </div>
      );
    }

    case "fc-glow-caps": {
      const l1 = words.slice(0, Math.ceil(words.length / 2)).join(" ").toUpperCase();
      const l2 = words.slice(Math.ceil(words.length / 2)).join(" ").toUpperCase();
      const fs = fit(l1.length >= l2.length ? l1 : l2, 1.18, 0.62);
      return wrap(
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontFamily: FONT_MONTSERRAT,
            fontWeight: 800,
            fontSize: fs,
            lineHeight: 1.02,
            letterSpacing: "0.06em",
            ...shineText("#FFFFFF"),
            filter: `drop-shadow(0 0 ${glow}px rgba(255,255,255,0.4)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`,
          }}
        >
          <span>{l1}</span>
          {l2 && <span>{l2}</span>}
        </div>
      );
    }

    case "fc-italic-glow": {
      const fs = fit(full, 1.25, 0.54);
      return wrap(
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "16px",
            fontFamily: FONT_INTER,
            fontWeight: 800,
            fontStyle: "italic",
            fontSize: fs,
            lineHeight: 1.05,
            color: "#FFFFFF",
            opacity: reveal(0, 12),
            textShadow: `0 0 ${glow}px rgba(255,255,255,0.4), ${shadow}`,
          }}
        >
          {words.map((word, idx) => (
            <span
              key={idx}
              style={{
                opacity: idx <= resolvedActive || isOutside ? 1 : 0.72,
              }}
            >
              {word.toLowerCase()}
            </span>
          ))}
        </div>
      );
    }

    case "fc-mint-pop": {
      const lead = words.length >= 2 ? w0 : "";
      const hero = words.length >= 2 ? w1 : w0;
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: "56%" }}>
          {lead && (
            <span
              style={{
                alignSelf: "flex-start",
                fontFamily: FONT_INTER,
                fontWeight: 800,
                fontSize: fit(lead, 0.78, 0.5),
                color: "#FFFFFF",
                lineHeight: 0.9,
                marginBottom: "-6px",
                opacity: reveal(0, 10),
                textShadow: shadow,
              }}
            >
              {lo(lead)}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_ANTON,
              fontSize: fit(hero, 2.05, 0.46),
              lineHeight: 0.88,
              ...shineText("#22C55E", "rgba(220,252,231,0.92)"),
              transform: `scale(${interpolate(pop(2), [0, 1], [0.85, 1])})`,
              filter: `drop-shadow(0 0 ${glow}px rgba(34,197,94,0.46)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`,
            }}
          >
            {lo(hero)}
          </span>
          {w2 && (
            <span
              style={{
                alignSelf: "flex-end",
                fontFamily: FONT_INTER,
                fontWeight: 800,
                fontSize: fit(w2, 0.78, 0.5),
                color: "#FFFFFF",
                lineHeight: 0.9,
                marginTop: "-4px",
                opacity: reveal(4, 10),
                textShadow: shadow,
              }}
            >
              {lo(w2)}
            </span>
          )}
        </div>
      );
    }

    case "fc-paper-tags": {
      const palette = ["#A05A38", "#7C4426", "#9A5B37", "#8B4E2F"];
      const tilts = [-3.5, 2.2, -2.1, 3.0];
      const fs = fit(full, 1.0, 0.6);
      return wrap(
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            gap: "8px",
          }}
        >
          {words.map((word, idx) => (
            <span
              key={idx}
              style={{
                display: "inline-block",
                padding: "8px 18px",
                backgroundColor: palette[idx % palette.length],
                color: "#FFFFFF",
                fontFamily: FONT_PLUS_JAKARTA,
                fontWeight: 800,
                fontSize: fs,
                lineHeight: 1.05,
                borderRadius: "4px",
                transform: `rotate(${tilts[idx % tilts.length]}deg) scale(${interpolate(
                  pop(idx * 2),
                  [0, 1],
                  [0.82, idx === resolvedActive ? 1.06 : 1]
                )})`,
                boxShadow: "0 8px 20px rgba(0,0,0,0.55)",
              }}
            >
              {word}
            </span>
          ))}
        </div>
      );
    }

    case "fc-ekdam": {
      const lead = words.length >= 2 ? w0 : "";
      const hero = words.length >= 2 ? w1 : w0;
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
          {lead && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 600,
                fontStyle: "italic",
                fontSize: fit(lead, 0.62, 0.52),
                color: "#FFFFFF",
                opacity: reveal(0, 10),
                textShadow: shadow,
              }}
            >
              {lead}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_PLUS_JAKARTA,
              fontWeight: 800,
              fontStyle: "italic",
              fontSize: fit(hero, 1.4, 0.56),
              lineHeight: 0.96,
              color: "#F97316",
              transform: `scale(${interpolate(pop(2), [0, 1], [0.88, 1])})`,
              textShadow: `0 0 ${Math.round(glow * 0.7)}px rgba(249,115,22,0.45), ${shadow}`,
            }}
          >
            {hero}
          </span>
          {w2 && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 600,
                fontStyle: "italic",
                fontSize: fit(w2, 0.62, 0.52),
                color: "#FFFFFF",
                opacity: reveal(4, 10),
                textShadow: shadow,
              }}
            >
              {w2}
            </span>
          )}
        </div>
      );
    }

    case "fc-kinetic-stack": {
      const maxLen = words.reduce((a, b) => (a.length >= b.length ? a : b), w0);
      const fs = fit(maxLen, 1.55, 0.5);
      return wrap(
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            fontFamily: FONT_ANTON,
            fontSize: fs,
            lineHeight: 0.9,
            textTransform: "uppercase",
          }}
        >
          {words.slice(0, 3).map((word, idx) => {
            const isMid = idx === Math.min(1, words.length - 1);
            const p = pop(idx * 2);
            return (
              <span
                key={idx}
                style={{
                  ...shineText(isMid ? "#D9F936" : "#FFFFFF"),
                  transform: `translateY(${interpolate(p, [0, 1], [24, 0])}px)`,
                  opacity: isOutside ? 1 : p,
                  filter: isMid
                    ? `drop-shadow(0 0 ${glow}px rgba(217,249,54,0.45)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`
                    : `drop-shadow(0 4px 12px rgba(0,0,0,0.78))`,
                }}
              >
                {word.toUpperCase()}
              </span>
            );
          })}
        </div>
      );
    }

    case "fc-trio-lockup": {
      const lead = words.length >= 2 ? w0 : "";
      const hero = words.length >= 2 ? w1 : w0;
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
          {lead && (
            <span
              style={{
                fontFamily: FONT_CAVEAT,
                fontWeight: 600,
                fontSize: fit(lead, 0.85, 0.45),
                color: "#FFFFFF",
                lineHeight: 0.8,
                opacity: reveal(0, 10),
                textShadow: shadow,
              }}
            >
              {lead}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_INTER,
              fontWeight: 900,
              fontSize: fit(hero, 1.32, 0.56),
              lineHeight: 0.95,
              color: "#FFFFFF",
              letterSpacing: "-0.02em",
              opacity: reveal(2, 10),
              textShadow: `0 0 ${Math.round(glow * 0.6)}px rgba(255,255,255,0.4), ${shadow}`,
            }}
          >
            {hero}
          </span>
          {w2 && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 500,
                fontSize: fit(w2, 0.46, 0.72),
                letterSpacing: "0.36em",
                color: "#E4E4E7",
                textTransform: "uppercase",
                opacity: reveal(5, 10),
                textShadow: shadow,
              }}
            >
              {w2.toUpperCase()}
            </span>
          )}
        </div>
      );
    }

    case "fc-neon-script": {
      const main = w0.toLowerCase();
      const sub = words.slice(1).join(" ").toLowerCase();
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: fit(main, 1.48, 0.6),
              lineHeight: 0.9,
              ...shineText("#39FF14", "rgba(236,253,245,0.95)"),
              transform: `scale(${interpolate(pop(0), [0, 1], [0.85, 1])})`,
              filter: `drop-shadow(0 0 ${glow}px rgba(57,255,20,0.44)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`,
            }}
          >
            {main}
          </span>
          {sub && (
            <span
              style={{
                position: "absolute",
                bottom: "-18px",
                fontFamily: FONT_SCRIPT,
                fontSize: fit(sub, 1.05, 0.42),
                color: "#FFFFFF",
                opacity: reveal(3, 12),
                textShadow: `0 0 ${glow}px rgba(255,255,255,0.36), ${shadow}`,
                whiteSpace: "nowrap",
              }}
            >
              {sub}
            </span>
          )}
        </div>
      );
    }

    case "fc-zyada": {
      const top = words.length >= 2 ? up(w0) : "";
      const bot = up(words.length >= 2 ? words.slice(1).join(" ") : w0);
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
          {top && (
          <span
            style={{
              fontFamily: FONT_INTER,
              fontWeight: 800,
              fontSize: fit(top, 0.68, 0.62),
              letterSpacing: "0.08em",
              color: "#FFFFFF",
              opacity: reveal(0, 10),
              textShadow: shadow,
            }}
          >
            {top}
          </span>
          )}
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: fit(bot, 1.2, 0.66),
              lineHeight: 0.94,
              color: "#22C55E",
              opacity: reveal(2, 10),
              textShadow: `0 0 ${glow}px rgba(34,197,94,0.55), ${shadow}`,
            }}
          >
            {bot}
          </span>
        </div>
      );
    }

    case "fc-magazine": {
      const lead = words.length >= 2 ? w0 : "";
      const hero = up(words.length >= 2 ? w1 : w0);
      return wrap(
        <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
          {lead && (
            <span
              style={{
                alignSelf: "flex-end",
                fontFamily: FONT_SCRIPT,
                fontSize: fit(lead, 0.85, 0.44),
                color: "#FFFFFF",
                lineHeight: 0.8,
                marginBottom: "-6px",
                opacity: reveal(0, 10),
                textShadow: shadow,
              }}
            >
              {lead}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_MONTSERRAT,
              fontWeight: 900,
              fontStyle: "italic",
              fontSize: fit(hero, 1.28, 0.62),
              lineHeight: 0.94,
              color: "#FFFFFF",
              letterSpacing: "0.01em",
              opacity: reveal(2, 10),
              textShadow: shadow,
            }}
          >
            {hero}
          </span>
          {w2 && (
            <span
              style={{
                alignSelf: "flex-end",
                fontFamily: FONT_SCRIPT,
                fontSize: fit(w2, 0.72, 0.44),
                color: "#FFFFFF",
                marginTop: "-4px",
                opacity: reveal(4, 10),
                textShadow: shadow,
              }}
            >
              {w2}
            </span>
          )}
        </div>
      );
    }

    case "fc-felt-forever": {
      const lead = words.length >= 2 ? w0 : "";
      const hero = words.length >= 2 ? w1 : w0;
      const tail = words.slice(2).join(" ");
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {lead && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 800,
                fontStyle: "italic",
                fontSize: fit(lead, 0.66, 0.52),
                color: "#FFFFFF",
                opacity: reveal(0, 10),
                textShadow: shadow,
              }}
            >
              {lo(lead)}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_SCRIPT,
              fontSize: fit(hero, 1.85, 0.42),
              lineHeight: 0.82,
              color: "#FFFFFF",
              opacity: reveal(2, 12),
              textShadow: `0 0 ${glow}px rgba(255,255,255,0.65), ${shadow}`,
            }}
          >
            {hero}
          </span>
          {tail && (
            <span
              style={{
                fontFamily: FONT_INTER,
                fontWeight: 800,
                fontSize: fit(tail, 0.62, 0.58),
                color: "#FFFFFF",
                marginTop: "2px",
                opacity: reveal(5, 10),
                textShadow: shadow,
              }}
            >
              {tail.toLowerCase()}
            </span>
          )}
        </div>
      );
    }

    case "fc-editorial-justify": {
      const top = words.slice(0, Math.max(1, words.length - 1));
      const bot = (words[words.length - 1] || w0).toUpperCase();
      return wrap(
        <div style={{ width: "86%", display: "flex", flexDirection: "column", gap: "6px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              width: "100%",
              fontFamily: FONT_INTER,
              fontWeight: 500,
              fontSize: fit(full, 0.68, 0.5),
              color: "#FFFFFF",
              textShadow: shadow,
            }}
          >
            {top.map((t, i) => (
              <span key={i} style={{ opacity: reveal(i * 2, 10) }}>
                {t}
              </span>
            ))}
          </div>
          <div
            style={{
              fontFamily: FONT_INTER,
              fontWeight: 700,
              fontSize: fit(bot, 0.82, 0.62),
              letterSpacing: "0.08em",
              color: "#FFFFFF",
              textShadow: shadow,
              opacity: reveal(4, 10),
            }}
          >
            {bot}
          </div>
        </div>
      );
    }

    case "fc-back-green": {
      const lead = words.length >= 2 ? w0 : "";
      const hero = up(words.length >= 2 ? w1 : w0);
      return wrap(
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: "56%" }}>
          {lead && (
            <span
              style={{
                alignSelf: "flex-start",
                fontFamily: FONT_INTER,
                fontWeight: 600,
                fontSize: fit(lead, 0.62, 0.5),
                color: "#FFFFFF",
                lineHeight: 0.9,
                opacity: reveal(0, 10),
                textShadow: shadow,
              }}
            >
              {lo(lead)}
            </span>
          )}
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: fit(hero, 1.52, 0.64),
              lineHeight: 0.92,
              ...shineText("#22C55E", "rgba(220,252,231,0.92)"),
              transform: `scale(${interpolate(pop(2), [0, 1], [0.85, 1])})`,
              filter: `drop-shadow(0 0 ${glow}px rgba(34,197,94,0.46)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`,
            }}
          >
            {hero}
          </span>
          {w2 && (
            <span
              style={{
                alignSelf: "flex-end",
                fontFamily: FONT_INTER,
                fontWeight: 600,
                fontSize: fit(w2, 0.62, 0.5),
                color: "#FFFFFF",
                lineHeight: 0.9,
                opacity: reveal(4, 10),
                textShadow: shadow,
              }}
            >
              {lo(w2)}
            </span>
          )}
        </div>
      );
    }

    case "fc-yellow-signature": {
      const top = up(words.length > 1 ? words.slice(0, words.length - 1).join(" ") : w0);
      const overlay = words.length > 1 ? words[words.length - 1] : "";
      return wrap(
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span
            style={{
              fontFamily: FONT_ANTON,
              fontSize: fit(top, 1.6, 0.48),
              lineHeight: 0.88,
              ...shineText("#FDE047"),
              filter: `drop-shadow(0 0 ${Math.round(glow * 0.7)}px rgba(253,224,71,0.38)) drop-shadow(0 4px 12px rgba(0,0,0,0.75))`,
            }}
          >
            {top}
          </span>
          {overlay && (
          <span
            style={{
              position: "absolute",
              fontFamily: FONT_CAVEAT,
              fontWeight: 700,
              fontSize: fit(overlay, 1.5, 0.42),
              color: "#EF233C",
              transform: `rotate(-7deg) translateY(22px) scale(${interpolate(pop(3), [0, 1], [0.85, 1])})`,
              textShadow: `0 0 ${glow}px rgba(239,35,60,0.4), ${shadow}`,
              whiteSpace: "nowrap",
              zIndex: 4,
            }}
          >
            {overlay}
          </span>
          )}
        </div>
      );
    }
  }
};
