"use client";

import React, { useEffect, useRef, useState } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  computeHeroPopMotion,
  computeSecondarySlideMotion,
} from "@/lib/captionAnimationMath";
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

// Fast overshoot spring bounce ("pop") for hero/emphasized words
function easePopOvershoot(p: number): number {
  const t = Math.max(0, Math.min(1, p));
  if (t >= 1) return 1;
  const c1 = 2.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// Smooth damped ease-out for word-by-word reveal & slide
function easeGlideOut(p: number): number {
  const t = Math.max(0, Math.min(1, p));
  return 1 - Math.pow(1 - t, 3.8);
}

function buildSamsonTextShadow(
  ls: MultiLineSlotStyle,
  scale: number,
  isPremium: boolean,
  isHero: boolean,
  specialFx?: MultiLineTemplateDef["specialFx"]
): string | undefined {
  const parts: string[] = [];
  if (specialFx === "chromatic-focus") {
    const off = Math.max(0.8, 2.2 * scale).toFixed(1);
    parts.push(`-${off}px 0 0 rgba(56,189,248,0.85)`);
    parts.push(`${off}px 0 0 rgba(244,63,94,0.75)`);
    return parts.join(", ");
  }
  if (specialFx === "extrude-cyan") {
    const steps = isPremium ? 6 : 3;
    for (let i = 1; i <= steps; i++) {
      parts.push(`${(i * 1.15 * scale).toFixed(1)}px ${(i * 1.25 * scale).toFixed(1)}px 0px #0A5C66`);
    }
    if (isPremium) {
      parts.push(`0 0 ${Math.round(24 * scale)}px rgba(0,240,255,0.6)`);
    }
    return parts.join(", ");
  }
  // Exact soft black drop shadow hierarchy:
  // - Hero words: deep soft black shadow 0 10px 28px rgba(0,0,0,0.78)
  // - Secondary words: crisp soft black shadow 0 4px 14px rgba(0,0,0,0.85)
  const shadowOp = ls.shadowOpacity ?? (isHero ? 0.78 : 0.85);
  if (shadowOp > 0.02) {
    const y = Math.round((ls.shadowLength ?? (isHero ? 10 : 4)) * scale);
    const b = Math.round((ls.shadowSoftness ?? (isHero ? 28 : 14)) * scale);
    parts.push(`0 ${y}px ${b}px ${hexToRgba(ls.shadowColor || "#000000", shadowOp)}`);
  }
  if (isPremium && (ls.glowSpread ?? 0) > 1 && ls.glowColor) {
    parts.push(`0 0 ${Math.round((ls.glowSpread ?? 18) * scale)}px ${hexToRgba(ls.glowColor, ls.glowOpacity ?? 0.48)}`);
    parts.push(`0 0 ${Math.round((ls.glowSpread ?? 18) * 1.75 * scale)}px ${hexToRgba(ls.glowColor, (ls.glowOpacity ?? 0.48) * 0.42)}`);
  }
  return parts.length ? parts.join(", ") : undefined;
}

const PortugalFlourishSvg: React.FC<{ widthPx: number }> = ({ widthPx }) => (
  <svg
    width={widthPx}
    height={Math.max(10, Math.round(widthPx * 0.1))}
    viewBox="0 0 180 18"
    fill="none"
    className="mx-auto mt-0.5 pointer-events-none opacity-85"
    aria-hidden="true"
  >
    <path
      d="M28 5L142 3L46 10L154 12L94 16"
      stroke="#FFFFFF"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const FramePopBox: React.FC<{ children: React.ReactNode; scale: number; isPremium: boolean }> = ({
  children,
  scale,
  isPremium,
}) => {
  const sq = Math.max(4, Math.round(7 * scale));
  const half = -Math.round(sq / 2);
  const col = isPremium ? "#C6F836" : "#CA8A04";
  const bw = Math.max(1, 1.5 * scale);
  return (
    <div className="relative flex items-center justify-center w-full h-full">
      {/* Full-width/full-height extended crosshair guide lines */}
      <span
        style={{ position: "absolute", left: 0, right: 0, top: "24%", height: 1, backgroundColor: col, opacity: 0.25 }}
      />
      <span
        style={{ position: "absolute", left: 0, right: 0, bottom: "24%", height: 1, backgroundColor: col, opacity: 0.25 }}
      />
      <span
        style={{ position: "absolute", top: 0, bottom: 0, left: "10%", width: 1, backgroundColor: col, opacity: 0.25 }}
      />
      <span
        style={{ position: "absolute", top: 0, bottom: 0, right: "10%", width: 1, backgroundColor: col, opacity: 0.25 }}
      />
      {/* Bounding Box */}
      <div
        style={{
          position: "relative",
          border: `${bw}px solid ${col}`,
          padding: `${Math.round(12 * scale)}px ${Math.round(26 * scale)}px`,
          boxShadow: isPremium ? `0 0 ${Math.round(16 * scale)}px rgba(198,248,54,0.2)` : undefined,
        }}
      >
        {[
          { top: half, left: half },
          { top: half, right: half },
          { bottom: half, left: half },
          { bottom: half, right: half },
          { top: half, left: "50%", marginLeft: half },
          { bottom: half, left: "50%", marginLeft: half },
        ].map((pos, i) => (
          <span
            key={i}
            style={{
              position: "absolute",
              width: sq,
              height: sq,
              backgroundColor: col,
              border: "1px solid #08090D",
              ...pos,
            }}
          />
        ))}
        {children}
      </div>
    </div>
  );
};

export function speedPctToDurationMult(speedPct: number): number {
  const clamped = Math.max(0, Math.min(100, speedPct));
  return 1.8 - (clamped / 100) * 1.35;
}

/**
 * Pixel-exact preview box (`h-[116px]`) for all 47 templates matched to the 9 strip screenshots.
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
    const cycleMs = Math.max(950, Math.round(1650 * speedPctToDurationMult(speedPct)));
    const tick = (now: number) => {
      const elapsed = (now - start) % cycleMs;
      setPhase(Math.min(1, elapsed / (cycleMs * 0.45)));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [selected, hovered, speedPct]);

  const eased = animationStyle === "impact" ? easePopOvershoot(phase) : easeGlideOut(phase);
  const heroPop = computeHeroPopMotion(phase * 0.23, 1, animationStyle);
  const secSlide = computeSecondarySlideMotion(phase * 0.14, 1);
  const heroScale = animationStyle === "impact" ? heroPop.scale : 0.96 + 0.04 * eased;
  const subTy = secSlide.translateY;
  const subTx = secSlide.translateX;
  const opacity = Math.min(1, phase * 2.2);
  // Crisp bold edge-to-edge preview scale across all 47 template cards
  const s = 0.34;

  // Bespoke 1:1 miniature renders for templates with iconic asymmetric lockups
  const renderBespoke = (): React.ReactNode | null => {
    if (tpl.id === "sm-blueberry") {
      return (
        <div className="flex flex-col items-center justify-center leading-none w-full" style={{ opacity }}>
          <span
            style={{
              fontFamily: `"Poppins", sans-serif`,
              textShadow: "0 4px 12px rgba(0,0,0,0.95)",
              transform: `translate3d(${subTx.toFixed(1)}px, ${subTy.toFixed(1)}px, 0)`,
            }}
            className="text-[19px] font-extrabold text-white tracking-[-0.03em] z-10 -mb-2.5"
          >
            save this for your
          </span>
          <span
            style={{
              fontFamily: `"Oswald", sans-serif`,
              background: "linear-gradient(180deg, #86BAFF 0%, #4D8DF8 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: isPremium ? "drop-shadow(0 0 12px rgba(59,130,246,0.55)) drop-shadow(0 4px 10px rgba(0,0,0,0.92))" : "drop-shadow(0 4px 10px rgba(0,0,0,0.92))",
              transform: `scale3d(${heroScale.toFixed(3)}, ${heroScale.toFixed(3)}, 1)`,
            }}
            className="text-[44px] font-bold uppercase tracking-[-0.02em] leading-[0.88]"
          >
            NEXT EDIT
          </span>
        </div>
      );
    }

    if (tpl.id === "sm-real-estate") {
      return (
        <div className="flex flex-col items-start leading-none" style={{ transform: `scale3d(${heroScale.toFixed(3)}, ${heroScale.toFixed(3)}, 1)`, opacity }}>
          <span
            style={{ fontFamily: `"Poppins", sans-serif`, textShadow: "0 2px 8px rgba(0,0,0,0.9)" }}
            className="text-[14px] font-extrabold text-white ml-0.5 -mb-2 z-10"
          >
            your
          </span>
          <span
            style={{
              fontFamily: `"Poppins", sans-serif`,
              background: "linear-gradient(125deg, #1D4ED8 0%, #0284C7 55%, #38BDF8 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.85))",
            }}
            className="text-[36px] font-black tracking-[-0.045em] leading-[0.95]"
          >
            dream
          </span>
          <span
            style={{ fontFamily: `"Poppins", sans-serif`, textShadow: "0 2px 8px rgba(0,0,0,0.9)" }}
            className="text-[14px] font-extrabold text-white ml-3 mt-0.5 -mb-2.5 z-10"
          >
            new
          </span>
          <span
            style={{
              fontFamily: `"Poppins", sans-serif`,
              background: "linear-gradient(180deg, #FB923C 0%, #EA580C 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.85))",
            }}
            className="text-[36px] font-black tracking-[-0.045em] leading-[0.95] ml-1"
          >
            home
          </span>
        </div>
      );
    }

    if (tpl.id === "sm-crazy") {
      return (
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-xl" style={{ background: "radial-gradient(circle at 48% 45%, #3A342B 0%, #171512 68%, #0A0B0E 100%)" }}>
          <span
            style={{ fontFamily: `"Poppins", sans-serif`, transform: `rotate(-16deg) scale(${heroScale.toFixed(3)})`, textShadow: "0 4px 14px rgba(0,0,0,0.85)" }}
            className="absolute top-3 left-10 text-[18px] font-extrabold text-white"
          >
            There
          </span>
          <span
            style={{ fontFamily: `"Poppins", sans-serif`, transform: `translateY(${subTy.toFixed(1)}px)`, textShadow: "0 4px 14px rgba(0,0,0,0.85)" }}
            className="absolute bottom-5 right-10 text-[18px] font-extrabold text-white"
          >
            are
          </span>
        </div>
      );
    }

    if (tpl.id === "sm-skyline") {
      return (
        <div className="flex flex-col items-center leading-[0.86] text-white" style={{ fontFamily: `"Poppins", sans-serif`, opacity, transform: `translateY(${subTy.toFixed(1)}px)` }}>
          <div className="flex items-end gap-1">
            <span className="text-[8px] font-semibold opacity-90 mb-3">how many</span>
          </div>
          <span className="text-[19px] font-bold tracking-[-0.04em] -mt-3">Digital</span>
          <span className="text-[19px] font-bold tracking-[-0.04em] ml-6">Industries</span>
          <div className="flex items-start gap-1.5 -mt-0.5">
            <div className="text-left leading-[0.86]">
              <div className="text-[7px] font-semibold opacity-85">did you already</div>
              <div className="text-[16px] font-extrabold tracking-[-0.03em]">touch</div>
              <div className="text-[16px] font-extrabold tracking-[-0.03em] ml-3">with</div>
            </div>
            <span className="text-[7px] font-semibold opacity-85 mt-1">come in</span>
          </div>
        </div>
      );
    }

    if (tpl.id === "sm-blue-card") {
      return (
        <div className="w-full flex flex-col items-center justify-center px-2" style={{ opacity, transform: `scale3d(${heroScale.toFixed(3)}, ${heroScale.toFixed(3)}, 1)` }}>
          <div
            style={{
              fontFamily: `"Playfair Display", Georgia, serif`,
              textShadow: isPremium ? "0 0 22px rgba(37,99,235,0.65), 0 4px 14px rgba(0,0,0,0.9)" : "0 4px 12px rgba(0,0,0,0.9)",
            }}
            className="text-[48px] italic font-black text-[#2563EB] tracking-[-0.04em] leading-[0.86]"
          >
            Samsaam
          </div>
          <div className="w-[88%] flex justify-between text-[11px] font-extrabold text-white -mt-2 tracking-tight z-10">
            <span>new</span>
            <span>release</span>
            <span>today</span>
          </div>
        </div>
      );
    }

    if (tpl.id === "sm-tech-bro") {
      return (
        <div className="flex flex-col items-center justify-center leading-[0.86] text-center w-full" style={{ opacity }}>
          <span
            style={{ fontFamily: `"Archivo Black", sans-serif`, textShadow: "0 3px 10px rgba(0,0,0,0.9)" }}
            className="text-[12px] font-black uppercase tracking-[0.06em] text-white"
          >
            THIS IS HOW YOU
          </span>
          <span
            style={{
              fontFamily: `"Anton", sans-serif`,
              transform: `scale3d(${heroScale.toFixed(3)}, ${heroScale.toFixed(3)}, 1)`,
              textShadow:
                "1px 1px 0 rgba(0,0,0,0.55), 3px 3px 0 rgba(0,0,0,0.45), 6px 6px 0 rgba(0,0,0,0.34), 10px 10px 0 rgba(0,0,0,0.22), 14px 14px 18px rgba(0,0,0,0.65)",
            }}
            className="text-[36px] uppercase tracking-[-0.01em] text-[#EEFF00] whitespace-nowrap mt-0.5"
          >
            CAN EARN MONEY
          </span>
        </div>
      );
    }

    if (tpl.id === "sm-shadow-text") {
      return (
        <div className="relative flex flex-col items-center justify-center w-full px-1" style={{ opacity }}>
          <span
            style={{
              fontFamily: `"Poppins", sans-serif`,
              textShadow: "0 10px 24px rgba(0,0,0,0.95), 0 4px 0 rgba(0,0,0,0.42)",
              transform: `scale3d(${heroScale.toFixed(3)}, ${heroScale.toFixed(3)}, 1)`,
            }}
            className="text-[52px] font-bold text-[#F4FF22] tracking-[-0.045em] leading-[0.84]"
          >
            Shadow
          </span>
          <span
            style={{
              fontFamily: `"Caveat", cursive`,
              textShadow: "0 4px 12px rgba(0,0,0,0.98)",
              transform: `translate3d(${subTx.toFixed(1)}px, ${subTy.toFixed(1)}px, 0)`,
            }}
            className="text-[24px] font-bold text-white self-end -mt-5 mr-4 z-10"
          >
            text effect
          </span>
        </div>
      );
    }

    if (tpl.id === "sm-attention") {
      return (
        <div className="flex flex-col items-center justify-center leading-[0.9] relative" style={{ opacity }}>
          <span style={{ fontFamily: `"Montserrat", sans-serif`, textShadow: "0 4px 12px rgba(0,0,0,0.9)", transform: `translateY(${subTy.toFixed(1)}px)` }} className="text-[17px] font-extrabold text-white z-10">
            Now pay
          </span>
          <span
            style={{
              fontFamily: `"Montserrat", sans-serif`,
              transform: `scale(${heroScale.toFixed(3)})`,
              background: "linear-gradient(90deg, #FF3B00 0%, #FF6B00 38%, #FFF7D6 50%, #FF6B00 62%, #FF3B00 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: isPremium ? "drop-shadow(0 0 14px rgba(255,90,0,0.85))" : undefined,
            }}
            className="text-[28px] font-black italic uppercase tracking-tight"
          >
            ATTENTION.
          </span>
        </div>
      );
    }

    if (tpl.id === "sm-fire") {
      return (
        <div className="flex flex-col items-center justify-center leading-[0.94] text-center w-full" style={{ opacity, transform: `scale3d(${heroScale.toFixed(3)}, ${heroScale.toFixed(3)}, 1)` }}>
          <span
            style={{
              fontFamily: `"Montserrat", sans-serif`,
              textShadow: isPremium ? "0 0 18px rgba(249,115,22,0.9), 0 2px 8px rgba(0,0,0,0.95)" : "0 2px 8px rgba(0,0,0,0.95)",
            }}
            className="text-[14px] font-black italic uppercase tracking-wider text-[#FACC15]"
          >
            BUT THEN SOMEBODY
          </span>
          <span
            style={{
              fontFamily: `"Anton", sans-serif`,
              background: "linear-gradient(180deg, #FEF08A 0%, #F59E0B 55%, #EA580C 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: isPremium ? "drop-shadow(0 0 14px rgba(249,115,22,0.9))" : undefined,
            }}
            className="text-[32px] uppercase tracking-tight mt-0.5 whitespace-nowrap"
          >
            AT YOUR POSITION
          </span>
        </div>
      );
    }

    return null;
  };

  const bespoke = renderBespoke();

  const renderSlotText = (text: string, ls: MultiLineSlotStyle, slotIdx: number) => {
    if (!text) return null;
    const isHero = slotIdx === tpl.heroSlot;
    const fs = Math.max(8, Math.round((ls.fontSize ?? 64) * s));
    const display = ls.uppercase ? text.toUpperCase() : text;
    const hasGrad = isPremium && Boolean(ls.gradient);
    const words = display.split(/\s+/);

    const wrapStyle: React.CSSProperties = {
      fontFamily: resolveFontStack(ls.fontFamily || "Plus Jakarta Sans", false),
      fontWeight: ls.fontWeight ?? 700,
      fontSize: `${fs}px`,
      fontStyle: ls.italic ? "italic" : "normal",
      letterSpacing: `${((ls.letterSpacing ?? 0) * s).toFixed(1)}px`,
      lineHeight: Math.max(0.78, ls.lineHeight ?? 0.94),
      position: "relative",
      zIndex: isHero ? 1 : 10,
      marginTop: slotIdx > 0 && isHero ? -3 : undefined,
      marginBottom: isHero && slotIdx < 2 ? -3 : undefined,
      transform: [
        ls.overlapOffsetY ? `translateY(${Math.round(ls.overlapOffsetY * s)}px)` : "",
        ls.rotateDeg ? `rotate(${ls.rotateDeg}deg)` : "",
        isHero
          ? `scale3d(${heroScale.toFixed(3)}, ${heroScale.toFixed(3)}, 1)`
          : `translate3d(${subTx.toFixed(1)}px, ${subTy.toFixed(1)}px, 0)`,
      ]
        .filter(Boolean)
        .join(" ") || undefined,
      WebkitTextStroke: ls.strokeWidth
        ? `${Math.max(0.6, ls.strokeWidth * s).toFixed(1)}px ${ls.strokeColor || "#000000"}`
        : undefined,
      paintOrder: "stroke fill",
      textAlign: ls.align ?? "center",
      width: ls.align === "left" || ls.align === "right" ? "100%" : undefined,
    };

    if (tpl.specialFx === "spread-top" && slotIdx === 0) {
      return (
        <div key={slotIdx} style={{ ...wrapStyle, width: "86%", display: "flex", justifyContent: "space-between", color: ls.textColor }}>
          {words.map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
      );
    }

    if (tpl.boxStyle === "marker-stroke") {
      return (
        <div key={slotIdx} style={{ ...wrapStyle, marginTop: slotIdx > 0 ? 4 : 0 }}>
          <span
            style={{
              display: "inline-block",
              backgroundColor: "#2563EB",
              padding: "1px 7px",
              borderRadius: 2,
              color: "#FFFFFF",
              transform: `rotate(${slotIdx % 2 === 0 ? -1.4 : 1.0}deg)`,
            }}
          >
            {display}
          </span>
        </div>
      );
    }

    if (
      tpl.wordMode === "dim-unspoken" ||
      tpl.wordMode === "ink-fill" ||
      tpl.wordMode === "active-pill" ||
      tpl.wordMode === "hollow-emphasis" ||
      tpl.wordMode === "highlight-active"
    ) {
      const targetWord = tpl.previewHighlightWord?.toLowerCase().replace(/[.,!?;:]/g, "");
      return (
        <div key={slotIdx} style={{ ...wrapStyle, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.22em" }}>
          {words.map((w, i) => {
            const clean = w.replace(/[.,!?;:]/g, "").toLowerCase();
            const isTarget = targetWord ? clean === targetWord : i === Math.min(1, words.length - 1);
            if (tpl.wordMode === "hollow-emphasis" && isTarget) {
              return (
                <span
                  key={i}
                  style={{
                    color: "transparent",
                    WebkitTextStroke: `1.2px ${ls.highlightColor || "#FACC15"}`,
                    textShadow: isPremium ? "0 0 10px rgba(250,204,21,0.35)" : undefined,
                  }}
                >
                  {w}
                </span>
              );
            }
            if (tpl.wordMode === "active-pill" && isTarget) {
              return (
                <span
                  key={i}
                  style={{
                    backgroundColor: "#EF0000",
                    color: "#FFFFFF",
                    padding: "0px 6px",
                    borderRadius: 4,
                    boxShadow: isPremium ? "0 0 10px rgba(239,0,0,0.6)" : undefined,
                  }}
                >
                  {w}
                </span>
              );
            }
            if (tpl.wordMode === "ink-fill") {
              return (
                <span key={i} style={{ color: i <= 2 ? "#111827" : "#B0B7C3" }}>
                  {w}
                </span>
              );
            }
            if (tpl.wordMode === "dim-unspoken") {
              return (
                <span key={i} style={{ color: "#FFFFFF", opacity: i <= 1 ? 1 : 0.38 }}>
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
                      ? `0 0 14px ${hexToRgba(ls.glowColor, ls.glowOpacity ?? 0.72)}`
                      : buildSamsonTextShadow(ls, s, tpl.id === "sm-real-shamani" && isPremium, isTarget),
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
            hasGrad && isPremium
              ? `drop-shadow(0 4px 10px rgba(0,0,0,0.92))${ls.glowColor ? ` drop-shadow(0 0 ${Math.round((ls.glowSpread ?? 18) * s)}px ${hexToRgba(ls.glowColor, (ls.glowOpacity ?? 0.45) * 0.9)})` : ""}`
              : undefined,
          textShadow: hasGrad
            ? undefined
            : buildSamsonTextShadow(ls, s, isPremium, isHero, tpl.specialFx),
        }}
      >
        {display}
        {tpl.specialFx === "swoosh-white" && slotIdx === 2 && <PortugalFlourishSvg widthPx={84} />}
      </div>
    );
  };

  const innerContent = bespoke ?? (
    <div className="w-full flex flex-col items-center justify-center px-2" style={{ opacity }}>
      {tpl.previewLines[0] && renderSlotText(tpl.previewLines[0], tpl.layers.line1, 0)}
      {tpl.previewLines[1] && renderSlotText(tpl.previewLines[1], tpl.layers.line2, 1)}
      {tpl.previewLines[2] && renderSlotText(tpl.previewLines[2], tpl.layers.line3, 2)}
    </div>
  );

  // Clean crisp charcoal stage matching the reference strips (only Fire, Glass, and Real Shamani carry ambient haze)
  let stageBg = "#111317";
  if (tpl.id === "sm-fire" && isPremium) {
    stageBg = "radial-gradient(ellipse at center, rgba(245,158,11,0.42) 0%, rgba(180,83,9,0.22) 48%, #111317 84%)";
  } else if (tpl.boxStyle === "glass" && isPremium) {
    stageBg = "radial-gradient(ellipse at 22% 45%, rgba(59,130,246,0.52), transparent 56%), radial-gradient(ellipse at 78% 60%, rgba(245,158,11,0.34), transparent 54%), radial-gradient(ellipse at 52% 85%, rgba(16,185,129,0.42), transparent 55%), #111317";
  } else if (tpl.id === "sm-real-shamani" && isPremium) {
    stageBg = "radial-gradient(ellipse at 32% 50%, rgba(255,255,255,0.14), transparent 55%), radial-gradient(ellipse at 72% 50%, rgba(0,255,68,0.22), transparent 55%), #111317";
  }

  return (
    <div
      style={{ background: stageBg === "#111317" ? "#090A0E" : stageBg }}
      className="h-[112px] rounded-[12px] flex flex-col items-center justify-center px-2 overflow-hidden relative select-none"
    >
      {tpl.boxStyle === "ink-card" ? (
        <div className="bg-white rounded-md px-4 py-2 shadow-xl max-w-[94%]">{innerContent}</div>
      ) : tpl.boxStyle === "focus-blue" ? (
        <div
          className="bg-[#1D63ED] px-6 py-2.5"
          style={{ boxShadow: isPremium ? "0 10px 28px rgba(29,99,237,0.48)" : undefined }}
        >
          {innerContent}
        </div>
      ) : tpl.boxStyle === "glass" ? (
        <div
          className="rounded-full px-6 py-2.5 border border-white/25"
          style={{
            backgroundColor: "rgba(20,24,34,0.58)",
            backdropFilter: isPremium ? "blur(18px)" : undefined,
            boxShadow: isPremium ? "0 12px 32px rgba(0,0,0,0.45)" : undefined,
          }}
        >
          {innerContent}
        </div>
      ) : tpl.boxStyle === "creative-green" ? (
        <div className="bg-[#1E3F2C] border-[1.5px] border-[#D1FAE5]/85 rounded-xl px-4 py-2 shadow-lg">
          {innerContent}
        </div>
      ) : tpl.boxStyle === "frame-tags" ? (
        <FramePopBox scale={0.5} isPremium={isPremium}>
          {innerContent}
        </FramePopBox>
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
 * Live Remotion / DOM renderer implementing the user's DEFAULT Two-Tier Hero-Emphasis Physics:
 * - Hero / Emphasized words (`isHeroLine` or `word.emphasized`): fast scale-up POP with overshoot bounce!
 *   Layered slightly behind/around smaller crisp white lines (`zIndex: 1`) for visual depth.
 * - Smaller white filler words: word-by-word reveal & slide synced to each word's cadence (`word.start`)!
 * - Samson Shadow & Samson Glow applied across every word for readability over dark shirts.
 * Users can override Smooth/Impact, Speed, FX Mode, and per-line LAYERS at any time!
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
  // Default to "impact" overshoot pop on hero words + word-by-word slide on filler words!
  const animStyle = styleConfig.animationStyle ?? tpl.defaultAnimationStyle ?? "impact";
  const speedVal = Math.max(0.25, styleConfig.animationSpeed ?? tpl.defaultAnimationSpeed ?? 1);
  const wordEnterDur = Math.max(0.14, Math.min(0.45, (animStyle === "impact" ? 0.24 : 0.34) / speedVal));

  const segStart = line[0]?.start ?? 0;
  const elapsed = Math.max(0, currentTime - segStart);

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

  const rowOffsets = rows.map((_, rIdx) =>
    rows.slice(0, rIdx).reduce((acc, r) => acc + r.words.length, 0)
  );
  const heroLayerStyle = getMergedSamsaamSlot(
    tpl,
    styleConfig,
    tpl.heroSlot === 0 ? "line1" : tpl.heroSlot === 2 ? "line3" : "line2"
  );

  const renderRow = (
    rowSlot: { words: WordItem[]; layerKey: LineLayerKey; isHeroRow: boolean },
    rIdx: number
  ) => {
    const rowWords = rowSlot.words;
    const layerKey = rowSlot.layerKey;
    const ls = getMergedSamsaamSlot(tpl, styleConfig, layerKey);
    const isHeroRow = rowSlot.isHeroRow;
    const rawStr = rowWords.map((w) => w.text).join(" ");
    const isTelugu = hasTeluguScript(rawStr);
    const fam = resolveFontStack(ls.fontFamily, isTelugu);
    // Dynamic auto-scaling against maxWidth: "82%" so long words never clip
    const lenScale = rawStr.length > 12 ? Math.max(0.52, 13.5 / rawStr.length) : 1;
    const fontSizePx = Math.max(
      20 * scaleFactor,
      Math.round(ls.fontSize * scaleFactor * (isTelugu ? 0.84 : 1) * lenScale)
    );
    // Telugu Unicode safety: guarantee lineHeight >= 1.24 (>= 1.15) and zero negative overlap margin!
    const lineHeight = isTelugu ? Math.max(1.24, ls.lineHeight ?? 1.24) : Math.max(0.8, ls.lineHeight ?? 0.94);
    const hasGrad = isPremium && Boolean(ls.gradient);
    const justify =
      ls.align === "left" ? "flex-start" : ls.align === "right" ? "flex-end" : "center";

    // Z-Index Overlap Hierarchy: Hero line zIndex: 1 with negative vertical margins for Latin;
    // smaller lead-in/follow-up secondary lines zIndex: 10 cleanly in front!
    const heroOverlapNeg = !isTelugu && rows.length > 1 ? Math.round(-11 * scaleFactor) : 0;

    const rowP = isStaticPreview ? 1 : Math.max(0, Math.min(1, elapsed / wordEnterDur));
    const markerWipePct =
      tpl.boxStyle === "marker-stroke" ? (isStaticPreview ? 100 : Math.min(100, Math.round(rowP * 115))) : 100;
    const showShine = isPremium && Boolean(ls.shineEnabled) && !hasGrad && !isTelugu;
    const shineOffset = -30 + ((elapsed * 120) % 160);

    const rowInner = (
      <div
        key={`${layerKey}-${rIdx}`}
        style={{
          position: "relative",
          zIndex: isHeroRow ? 1 : 10,
          marginTop: isHeroRow && rIdx > 0 ? heroOverlapNeg : undefined,
          marginBottom: isHeroRow && rIdx < rows.length - 1 ? heroOverlapNeg : undefined,
          maxWidth: isHeroRow ? "82%" : "94%",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: tpl.specialFx === "spread-bottom" && rIdx === 1
            ? "space-between"
            : tpl.specialFx === "spread-top" && rIdx === 0
              ? "space-between"
              : justify,
          alignItems: "baseline",
          columnGap: `${Math.max(5, Math.round(fontSizePx * 0.24 + (ls.wordSpacing ?? 0) * scaleFactor))}px`,
          rowGap: `${Math.round(4 * scaleFactor)}px`,
          lineHeight,
          transform: [
            !isTelugu && ls.overlapOffsetY ? `translateY(${Math.round(ls.overlapOffsetY * scaleFactor)}px)` : "",
            ls.rotateDeg ? `rotate(${ls.rotateDeg}deg)` : "",
          ]
            .filter(Boolean)
            .join(" ") || undefined,
          width:
            (tpl.specialFx === "spread-bottom" && rIdx === 1) ||
            (tpl.specialFx === "spread-top" && rIdx === 0)
              ? "82%"
              : "100%",
        }}
      >
        {rowWords.map((word, wIdx) => {
          const flatIdx = rowOffsets[rIdx] + wIdx;
          const isAct = flatIdx === activeWordIndex;
          const isSpoken = flatIdx <= activeWordIndex || isStaticPreview;
          const isEmph = Boolean(word.emphasized);
          const isHeroWord = isHeroRow || isEmph;

          // Universal two-tier font contrast: toggling Emphasis on ANY word promotes/demotes it live!
          const wStyle = isEmph && !isHeroRow ? heroLayerStyle : ls;
          const wFam = resolveFontStack(wStyle.fontFamily, isTelugu);
          const wFontSize =
            isEmph && !isHeroRow
              ? Math.max(fontSizePx, Math.round(wStyle.fontSize * scaleFactor * (isTelugu ? 0.84 : 1) * lenScale))
              : fontSizePx;
          const wHasGrad = isPremium && Boolean(wStyle.gradient);

          // Exact GPU-only shared motion from captionAnimationMath.ts:
          // - Hero / Emphasized words: 0->65% scale(0.72->1.07), 65->100% scale(1.07->1.00)
          // - Secondary filler words: 140ms cubic-bezier(0.16,1,0.3,1) translate3d(-6px,10px,0)->(0,0,0)
          const wStart = word.start ?? segStart + flatIdx * 0.08;
          const wElapsed = Math.max(0, currentTime - wStart);

          let wTransform = "";
          let wOpacity = 1;
          let wBlur = 0;

          if (!isStaticPreview) {
            if (isHeroWord) {
              const hp = computeHeroPopMotion(wElapsed, speedVal, animStyle);
              wOpacity = currentTime < wStart ? 0 : hp.opacity;
              wTransform = `scale3d(${hp.scale.toFixed(3)}, ${hp.scale.toFixed(3)}, 1)`;
            } else {
              const ss = computeSecondarySlideMotion(wElapsed, speedVal);
              wOpacity = currentTime < wStart ? 0 : ss.opacity;
              wTransform = `translate3d(${(ss.translateX * scaleFactor).toFixed(1)}px, ${(ss.translateY * scaleFactor).toFixed(1)}px, 0)`;
              if (isPremium && animStyle === "smooth" && ss.progress < 0.75) {
                wBlur = (1 - ss.progress / 0.75) * 4 * scaleFactor;
              }
            }
          }

          if (tpl.wordMode === "dim-unspoken") {
            wOpacity = isSpoken ? 1 : 0.35;
          }

          const display = wStyle.uppercase
            ? word.text.toUpperCase()
            : styleConfig.textTransform === "lowercase"
              ? word.text.toLowerCase()
              : word.text;

          const baseTextStyle: React.CSSProperties = {
            fontFamily: wFam,
            fontWeight: wStyle.fontWeight,
            fontSize: `${wFontSize}px`,
            fontStyle: wStyle.italic ? "italic" : "normal",
            textDecoration: wStyle.underline ? "underline" : "none",
            letterSpacing: isTelugu ? "0px" : `${((wStyle.letterSpacing ?? 0) * scaleFactor).toFixed(1)}px`,
            WebkitTextStroke: wStyle.strokeWidth
              ? `${Math.max(0.8, wStyle.strokeWidth * scaleFactor).toFixed(1)}px ${wStyle.strokeColor || "#000000"}`
              : undefined,
            paintOrder: "stroke fill",
            display: "inline-block",
            opacity: wOpacity,
            transform: wTransform || undefined,
            willChange: "transform, opacity",
            filter: wBlur > 0.3 ? `blur(${wBlur.toFixed(1)}px)` : undefined,
          };

          if (tpl.wordMode === "hollow-emphasis" && (isAct || isEmph)) {
            return (
              <span
                key={word.id}
                style={{
                  ...baseTextStyle,
                  color: "transparent",
                  WebkitTextStroke: `${Math.max(1.5, 3.2 * scaleFactor).toFixed(1)}px ${wStyle.highlightColor || "#FACC15"}`,
                  textShadow: isPremium
                    ? `0 0 ${Math.round(18 * scaleFactor)}px ${hexToRgba(wStyle.highlightColor || "#FACC15", 0.45)}`
                    : undefined,
                }}
              >
                {display}
              </span>
            );
          }

          if (tpl.wordMode === "active-pill" && isAct) {
            return (
              <span
                key={word.id}
                style={{
                  ...baseTextStyle,
                  backgroundColor: wStyle.highlightColor || "#EF0000",
                  color: "#FFFFFF",
                  padding: `${Math.round(4 * scaleFactor)}px ${Math.round(14 * scaleFactor)}px`,
                  borderRadius: `${Math.round(8 * scaleFactor)}px`,
                  boxShadow: isPremium
                    ? `0 0 ${Math.round(22 * scaleFactor)}px ${hexToRgba(wStyle.highlightColor || "#EF0000", 0.6)}`
                    : undefined,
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
                  opacity: 1,
                  color: isSpoken ? "#111827" : "#B0B7C3",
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
                  color: highlightNow ? wStyle.highlightColor : wStyle.textColor,
                  textShadow: highlightNow
                    ? buildSamsonTextShadow(
                        { ...wStyle, glowColor: wStyle.highlightColor, glowSpread: wStyle.glowSpread ?? 24 },
                        scaleFactor,
                        isPremium,
                        true
                      )
                    : buildSamsonTextShadow(wStyle, scaleFactor, false, false),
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
                color: wHasGrad || showShine ? "transparent" : isEmph ? wStyle.highlightColor : wStyle.textColor,
                backgroundImage:
                  wHasGrad && wStyle.gradient
                    ? gradientToCss(wStyle.gradient)
                    : showShine
                      ? `linear-gradient(110deg, ${isEmph ? wStyle.highlightColor : wStyle.textColor} ${shineOffset - 18}%, #FFFFFF ${shineOffset}%, ${isEmph ? wStyle.highlightColor : wStyle.textColor} ${shineOffset + 18}%)`
                      : undefined,
                WebkitBackgroundClip: wHasGrad || showShine ? "text" : undefined,
                backgroundClip: wHasGrad || showShine ? "text" : undefined,
                filter:
                  wHasGrad && isPremium && wStyle.glowColor
                    ? `drop-shadow(0 0 ${Math.round((wStyle.glowSpread ?? 20) * scaleFactor)}px ${hexToRgba(wStyle.glowColor, wStyle.glowOpacity ?? 0.5)}) drop-shadow(0 ${Math.round(10 * scaleFactor)}px ${Math.round(28 * scaleFactor)}px rgba(0,0,0,0.78))`
                    : baseTextStyle.filter,
                textShadow:
                  wHasGrad || showShine
                    ? undefined
                    : buildSamsonTextShadow(wStyle, scaleFactor, isPremium, isHeroWord, tpl.specialFx),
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
            zIndex: isHeroRow ? 1 : 10,
            display: "inline-block",
            padding: `${Math.round(5 * scaleFactor)}px ${Math.round(20 * scaleFactor)}px`,
            marginBottom: `${Math.round(8 * scaleFactor)}px`,
            transform: `rotate(${rIdx % 2 === 0 ? -1.4 : 1.0}deg)`,
          }}
        >
          <span
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: "#2563EB",
              width: `${markerWipePct}%`,
              borderRadius: `${Math.round(5 * scaleFactor)}px`,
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
        {tpl.specialFx === "swoosh-white" && rIdx === rows.length - 1 && (
          <PortugalFlourishSvg widthPx={Math.round(240 * scaleFactor)} />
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
          backgroundColor: "#FFFFFF",
          borderRadius: `${Math.round(14 * scaleFactor)}px`,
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
          backgroundColor: "#1D63ED",
          padding: `${Math.round(22 * scaleFactor)}px ${Math.round(52 * scaleFactor)}px`,
          boxShadow: isPremium
            ? `0 ${Math.round(18 * scaleFactor)}px ${Math.round(48 * scaleFactor)}px rgba(29,99,237,0.48)`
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
          backgroundColor: "rgba(20,24,34,0.58)",
          backdropFilter: isPremium ? `blur(${Math.round(22 * scaleFactor)}px)` : undefined,
          WebkitBackdropFilter: isPremium ? `blur(${Math.round(22 * scaleFactor)}px)` : undefined,
          border: `${Math.max(1, 2 * scaleFactor)}px solid rgba(255,255,255,0.28)`,
          borderRadius: `${Math.round(999)}px`,
          padding: `${Math.round(24 * scaleFactor)}px ${Math.round(52 * scaleFactor)}px`,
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
          backgroundColor: "#1E3F2C",
          border: `${Math.max(1.5, 3 * scaleFactor)}px solid rgba(209,250,229,0.85)`,
          borderRadius: `${Math.round(22 * scaleFactor)}px`,
          padding: `${Math.round(20 * scaleFactor)}px ${Math.round(42 * scaleFactor)}px`,
          boxShadow: `0 ${Math.round(14 * scaleFactor)}px ${Math.round(36 * scaleFactor)}px rgba(0,0,0,0.45)`,
        }}
      >
        {body}
      </div>
    );
  } else if (tpl.boxStyle === "frame-tags") {
    wrappedBody = (
      <FramePopBox scale={scaleFactor} isPremium={isPremium}>
        {body}
      </FramePopBox>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        left: `${posX}%`,
        top: `${posY}%`,
        transform: "translate(-50%, -50%)",
        width: "90%",
        display: "flex",
        justifyContent: "center",
        opacity: exitAlpha,
        pointerEvents: "none",
      }}
    >
      {wrappedBody}
    </div>
  );
};
