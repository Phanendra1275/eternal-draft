"use client";

import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { splitSegmentIntoLines } from "@/lib/captionUtils";
import { isRegisteredCustomFont } from "@/lib/customFonts";
import { getFontCssStack, hasTeluguScript, isTeluguFont } from "@/lib/fonts";
import { LineLayerKey, StyleConfig, WordItem } from "@/lib/types";
import { getStudioTemplate, mergeLayerStyle, StudioTemplateMeta } from "./types";

function hexToRgba(hex: string | undefined, alpha: number): string {
  const clean = (hex || "#FFFFFF").replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function resolveFontStack(family: string, textIsTelugu: boolean): string {
  if (isRegisteredCustomFont(family)) {
    return `"${family}", "Noto Sans Telugu", sans-serif`;
  }
  if (textIsTelugu) {
    if (isTeluguFont(family)) return getFontCssStack(family);
    return `var(--font-telugu-ramabhadra), "Ramabhadra", "Noto Sans Telugu", sans-serif`;
  }
  return `"${family}", "Plus Jakarta Sans", "Poppins", sans-serif`;
}

export const StudioMultiLinePreviewCard: React.FC<{ tpl: StudioTemplateMeta }> = ({ tpl }) => {
  if (tpl.id === "st-afterglow") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-3 py-2 leading-none select-none bg-[#050608]">
        <div
          style={{ fontFamily: `"Archivo Black", sans-serif`, textShadow: "0 0 18px rgba(250,204,21,0.35)" }}
          className="text-[19px] tracking-tight text-[#FFE135] uppercase whitespace-nowrap"
        >
          BIG DREAMS WIN
        </div>
        <div
          style={{ fontFamily: `"Plus Jakarta Sans", sans-serif` }}
          className="text-[12px] italic font-medium text-white -mt-0.5 tracking-tight"
        >
          make it happen
        </div>
      </div>
    );
  }
  if (tpl.id === "st-pure-art") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-3 py-2 leading-none select-none bg-[#050608]">
        <div className="w-full max-w-[210px] flex justify-between text-[9px] font-semibold text-white/95 tracking-wide mb-0.5">
          <span>You&apos;ve</span>
          <span>probably</span>
          <span>seen</span>
        </div>
        <div
          style={{ fontFamily: `"Poppins", sans-serif` }}
          className="text-[31px] font-black text-white tracking-[-0.06em] leading-[0.82]"
        >
          Perfection
        </div>
        <div
          style={{ fontFamily: `"Plus Jakarta Sans", sans-serif`, textShadow: "0 2px 10px rgba(0,0,0,0.9)" }}
          className="text-[12px] font-bold text-[#D9F936] -mt-2 tracking-tight"
        >
          art of procrastination
        </div>
      </div>
    );
  }
  if (tpl.id === "st-blueberry") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-3 py-2 leading-none select-none bg-[#050608]">
        <div
          style={{ fontFamily: `"Plus Jakarta Sans", sans-serif` }}
          className="text-[16px] font-extrabold text-white tracking-tight leading-none"
        >
          save this for your
        </div>
        <div
          style={{ fontFamily: `"Archivo Black", sans-serif`, textShadow: "0 0 18px rgba(37,99,235,0.55)" }}
          className="text-[25px] text-[#4F8BFF] uppercase tracking-tight leading-[0.95] mt-0.5"
        >
          NEXT EDIT
        </div>
      </div>
    );
  }
  if (tpl.id === "st-real-estate") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-3 py-1.5 leading-[0.88] select-none bg-[#050608]">
        <div className="flex flex-col items-start">
          <span className="text-[13px] font-extrabold text-white tracking-tight ml-1">your</span>
          <span
            style={{ fontFamily: `"Archivo Black", sans-serif` }}
            className="text-[28px] text-[#3B82F6] tracking-[-0.04em] -mt-1"
          >
            dream
          </span>
          <span className="text-[13px] font-extrabold text-white tracking-tight mt-0.5 ml-1">new</span>
          <span
            style={{ fontFamily: `"Archivo Black", sans-serif` }}
            className="text-[28px] text-[#F97316] tracking-[-0.04em] -mt-1"
          >
            home
          </span>
        </div>
      </div>
    );
  }
  if (tpl.id === "st-trendy-2") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-3 py-1.5 leading-[0.88] select-none bg-[#050608]">
        <span className="text-[12px] font-bold text-white self-start ml-9">how we</span>
        <span
          style={{
            fontFamily: `"Archivo Black", sans-serif`,
            background: "linear-gradient(180deg, #FFF380 0%, #FFD60A 60%, #F59E0B 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
          className="text-[36px] tracking-tight"
        >
          BUILD
        </span>
        <span className="text-[12px] font-bold text-white self-end mr-8 -mt-0.5">
          a dream brand
        </span>
      </div>
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center px-3 py-2 select-none bg-[#050608]">
      <span
        style={{ fontFamily: `"Plus Jakarta Sans", sans-serif` }}
        className="text-[34px] font-bold text-[#F3F8D8] tracking-[-0.055em] leading-none"
      >
        business
      </span>
    </div>
  );
};

interface StudioMultiLineTemplateProps {
  templateId: string;
  line: WordItem[];
  styleConfig: StyleConfig;
  scaledFontSize: number;
  activeWordIndex: number;
  windowEnd?: number;
  isStaticPreview?: boolean;
}

export const StudioMultiLineTemplate: React.FC<StudioMultiLineTemplateProps> = ({
  templateId,
  line,
  styleConfig,
  activeWordIndex,
  windowEnd,
  isStaticPreview = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const currentTime = frame / fps;
  const tpl = getStudioTemplate(templateId) ?? getStudioTemplate("st-afterglow")!;

  const scaleFactor = width / 1080;
  const segStart = line[0]?.start ?? 0;
  const elapsed = Math.max(0, currentTime - segStart);
  const speed = Math.max(0.25, styleConfig.animationSpeed ?? 1);
  const isImpact = styleConfig.animationStyle === "impact";
  const lineAnim = styleConfig.lineAnimationId || "line-appear";
  const wordAnim = styleConfig.wordAnimationId || "appear";
  const maxChars = styleConfig.captionSettings?.maxCharsPerLine ?? 18;
  const maxLines = styleConfig.captionSettings?.maxLines ?? 2;

  const visualRows = splitSegmentIntoLines(line, {
    maxCharsPerLine: maxChars,
    maxLines: tpl.id === "st-real-estate" || tpl.id === "st-trendy-2" || tpl.id === "st-pure-art" ? Math.max(2, maxLines) : maxLines,
  }).filter((r) => r.length > 0);

  const ease = isImpact
    ? Easing.bezier(0.34, 1.56, 0.64, 1)
    : Easing.bezier(0.16, 1, 0.3, 1);

  const enterDur = (isImpact ? 0.22 : 0.34) / speed;
  const lineEnterP = isStaticPreview
    ? 1
    : interpolate(elapsed, [0, enterDur], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: ease,
      });

  const exitP =
    windowEnd && !isStaticPreview && currentTime > windowEnd - 0.14
      ? interpolate(currentTime, [windowEnd - 0.14, windowEnd], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  // Whole-line motion transform
  let lineTx = 0;
  let lineTy = 0;
  let lineScale = 1;
  let lineRotate = 0;
  let lineBlur = 0;

  if (!isStaticPreview && lineAnim !== "line-none") {
    if (lineAnim === "line-slide-up" || lineAnim === "line-elastic-rise") {
      lineTy = (1 - lineEnterP) * 28 * scaleFactor;
    } else if (lineAnim === "line-slide-down") {
      lineTy = -(1 - lineEnterP) * 28 * scaleFactor;
    } else if (lineAnim === "line-slide-left") {
      lineTx = (1 - lineEnterP) * 44 * scaleFactor;
    } else if (lineAnim === "line-slide-right") {
      lineTx = -(1 - lineEnterP) * 44 * scaleFactor;
    } else if (lineAnim === "line-zoom-pop" || lineAnim === "line-scale-bounce") {
      lineScale = 0.72 + 0.28 * lineEnterP;
    } else if (lineAnim === "line-kinetic-slam") {
      lineScale = 1.32 - 0.32 * lineEnterP;
    } else if (lineAnim === "line-blur-reveal") {
      lineBlur = (1 - lineEnterP) * 10 * scaleFactor;
    } else if (lineAnim === "line-tilt-in") {
      lineRotate = (1 - lineEnterP) * -4;
      lineTy = (1 - lineEnterP) * 18 * scaleFactor;
    } else if (lineAnim === "line-appear" || lineAnim === "line-fade-in") {
      lineTy = (1 - lineEnterP) * 12 * scaleFactor;
    }
  }

  const posX = 50 + (styleConfig.xPosition ?? tpl.defaultXPosition);
  const posY = styleConfig.yPosition ?? tpl.defaultYPosition;

  const globalFlatIdxOffset = (rowIdx: number) =>
    visualRows.slice(0, rowIdx).reduce((sum, r) => sum + r.length, 0);

  return (
    <div
      style={{
        position: "absolute",
        left: `${posX}%`,
        top: `${posY}%`,
        transform: `translate(-50%, -50%) translate(${lineTx}px, ${lineTy}px) scale(${lineScale}) rotate(${lineRotate}deg)`,
        width: "90%",
        display: "flex",
        flexDirection: "column",
        gap: `${Math.round((tpl.id === "st-pure-art" ? -6 : tpl.id === "st-real-estate" ? 0 : 2) * scaleFactor)}px`,
        opacity: lineAnim === "line-none" ? exitP : Math.min(exitP, lineEnterP > 0 ? Math.max(0.05, lineEnterP) : 0),
        filter: lineBlur > 0.2 ? `blur(${lineBlur.toFixed(1)}px)` : undefined,
        pointerEvents: "none",
      }}
    >
      {visualRows.map((rowWords, rowIdx) => {
        const layerKey: LineLayerKey = rowIdx === 0 ? "line1" : rowIdx === 1 ? "line2" : "line3";
        const lStyle = mergeLayerStyle(tpl, styleConfig, layerKey);
        const rowText = rowWords.map((w) => w.text).join(" ");
        const isTelugu = hasTeluguScript(rowText);
        const fontStack = resolveFontStack(lStyle.fontFamily, isTelugu);
        const rawPx = lStyle.fontSize * scaleFactor;
        const maxPerChar = Math.max(10, rowText.length);
        const fitFactor = maxPerChar > 14 ? Math.max(0.55, 16 / maxPerChar) : 1;
        const fontSizePx = Math.max(18 * scaleFactor, Math.round(rawPx * (isTelugu ? 0.86 : 1) * fitFactor));
        const shadowParts: string[] = [];
        if ((lStyle.shadowOpacity ?? 0.7) > 0.02) {
          shadowParts.push(
            `0 ${Math.round((lStyle.shadowLength ?? 4) * scaleFactor)}px ${Math.round((lStyle.shadowSoftness ?? 12) * scaleFactor)}px ${hexToRgba(lStyle.shadowColor, lStyle.shadowOpacity ?? 0.78)}`
          );
        }
        if ((lStyle.glowSpread ?? 0) > 1 && lStyle.glowColor) {
          shadowParts.push(
            `0 0 ${Math.round((lStyle.glowSpread ?? 14) * scaleFactor)}px ${hexToRgba(lStyle.glowColor, lStyle.glowOpacity ?? 0.35)}`
          );
        }
        const justify =
          lStyle.align === "left"
            ? "flex-start"
            : lStyle.align === "right"
              ? "flex-end"
              : "center";
        const rowOffset = globalFlatIdxOffset(rowIdx);

        return (
          <div
            key={`${layerKey}-${rowIdx}`}
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: justify,
              alignItems: "baseline",
              columnGap: `${Math.max(4, Math.round((fontSizePx * 0.24) + (lStyle.wordSpacing ?? 0) * scaleFactor))}px`,
              rowGap: `${Math.round(4 * scaleFactor)}px`,
              lineHeight: isTelugu ? Math.max(1.24, lStyle.lineHeight ?? 1.24) : lStyle.lineHeight ?? 1.04,
            }}
          >
            {rowWords.map((word, wIdx) => {
              const flatIdx = rowOffset + wIdx;
              const isActive = flatIdx === activeWordIndex;
              const isEmph = Boolean(word.emphasized);
              const wElapsed = Math.max(0, currentTime - word.start);
              const wDur = (isImpact ? 0.16 : 0.24) / speed;
              const wP = isStaticPreview
                ? 1
                : interpolate(wElapsed, [0, wDur], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: ease,
                  });

              let wTy = 0;
              let wScale = 1;
              let wAlpha = 1;
              if (!isStaticPreview && wordAnim !== "none") {
                if (wordAnim === "word-by-word" || wordAnim === "fade-cascade") {
                  wAlpha = currentTime >= word.start ? wP : 0.18;
                } else if (wordAnim === "pop" || wordAnim === "scale-punch" || wordAnim === "word-bounce") {
                  wScale = isActive ? 1 + (0.08 + (styleConfig.wordMotion ?? 40) / 500) * Math.sin(Math.min(1, wP) * Math.PI) : 1;
                } else if (wordAnim === "letters-rise-up" || wordAnim === "letters-rise-strong" || wordAnim === "letters-glide-in") {
                  wTy = (1 - wP) * 16 * scaleFactor;
                  wAlpha = currentTime >= word.start ? wP : 0.35;
                } else if (wordAnim === "letters-drop-in" || wordAnim === "elastic-drop") {
                  wTy = -(1 - wP) * 18 * scaleFactor;
                  wAlpha = currentTime >= word.start ? wP : 0.35;
                } else if (wordAnim === "spotlight") {
                  wAlpha = isActive ? 1 : 0.48;
                } else if (isActive && (styleConfig.wordMotion ?? 0) > 0) {
                  wScale = 1 + Math.min(0.14, (styleConfig.wordMotion ?? 0) / 700);
                }
              }

              const textColor = isEmph || isActive ? (isEmph ? lStyle.highlightColor : lStyle.textColor) : lStyle.textColor;
              const displayWord = lStyle.uppercase ? word.text.toUpperCase() : styleConfig.textTransform === "lowercase" ? word.text.toLowerCase() : word.text;
              const hasBgPill =
                Boolean(lStyle.bgColor && lStyle.bgColor !== "transparent" && (lStyle.bgOpacity ?? 0) > 0.04);

              return (
                <span
                  key={word.id}
                  style={{
                    display: "inline-block",
                    fontFamily: fontStack,
                    fontWeight: lStyle.fontWeight,
                    fontSize: `${fontSizePx}px`,
                    fontStyle: lStyle.italic ? "italic" : "normal",
                    textDecoration: lStyle.underline ? "underline" : "none",
                    letterSpacing: isTelugu ? "0px" : `${((lStyle.letterSpacing ?? 0) * scaleFactor).toFixed(1)}px`,
                    color: textColor,
                    textShadow: shadowParts.length ? shadowParts.join(", ") : undefined,
                    backgroundColor: hasBgPill ? hexToRgba(lStyle.bgColor, lStyle.bgOpacity ?? 0.65) : undefined,
                    padding: hasBgPill ? `${Math.round(4 * scaleFactor)}px ${Math.round(12 * scaleFactor)}px` : undefined,
                    borderRadius: hasBgPill ? `${Math.round(10 * scaleFactor)}px` : undefined,
                    transform: `translateY(${wTy.toFixed(1)}px) scale(${wScale.toFixed(3)})`,
                    opacity: wAlpha,
                    transition: "color 90ms ease",
                    WebkitTextStroke:
                      styleConfig.strokeWidth > 0 && tpl.id !== "st-transparent"
                        ? `${Math.max(0.5, styleConfig.strokeWidth * 0.45 * scaleFactor).toFixed(1)}px ${styleConfig.strokeColor || "#000000"}`
                        : undefined,
                    paintOrder: "stroke fill",
                  }}
                >
                  {displayWord}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
