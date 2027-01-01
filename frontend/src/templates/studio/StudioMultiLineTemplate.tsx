"use client";

import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  computeCaptionMotion,
  isPerLetterAnimation,
} from "@/lib/captionAnimationMath";
import { splitSegmentIntoLines } from "@/lib/captionUtils";
import { isRegisteredCustomFont } from "@/lib/customFonts";
import { getFontCssStack, hasTeluguScript, isTeluguFont } from "@/lib/fonts";
import { LineLayerKey, StyleConfig, WordItem } from "@/lib/types";
import { getStudioTemplate, mergeLayerStyle, StudioTemplateMeta } from "./types";

const telSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("te", { granularity: "grapheme" })
    : null;

function splitGraphemes(text: string): string[] {
  if (!telSegmenter) return Array.from(text);
  return Array.from(telSegmenter.segment(text), (s) => s.segment);
}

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
  if (tpl.id === "st-blue-card") {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center px-4 py-2 leading-none select-none"
        style={{ background: "radial-gradient(ellipse at center, rgba(37,99,235,0.28) 0%, #05070B 78%)" }}
      >
        <div
          style={{
            fontFamily: `"Playfair Display", Georgia, serif`,
            textShadow: "0 0 22px rgba(59,130,246,0.65)",
          }}
          className="text-[36px] italic font-black text-[#3B82F6] tracking-[-0.03em] leading-[0.9]"
        >
          Samsaam
        </div>
        <div className="w-full max-w-[220px] flex justify-between text-[10px] font-semibold text-white/95 mt-1 tracking-wide">
          <span>new</span>
          <span>release</span>
          <span>today</span>
        </div>
      </div>
    );
  }
  if (tpl.id === "st-fire") {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center px-3 py-2 leading-none select-none"
        style={{ background: "radial-gradient(ellipse at center, rgba(249,115,22,0.22) 0%, #080604 80%)" }}
      >
        <div
          style={{
            fontFamily: `"Archivo Black", sans-serif`,
            textShadow: "0 0 18px rgba(249,115,22,0.85), 0 2px 10px rgba(0,0,0,0.95)",
          }}
          className="text-[19px] italic tracking-tight text-[#FACC15] uppercase whitespace-nowrap"
        >
          BUT THEN SOMEBODY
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
  const mode = styleConfig.animationStyle === "impact" ? "impact" : "smooth";

  const activePreset =
    styleConfig.animationPreset ||
    styleConfig.wordAnimationId ||
    styleConfig.lineAnimationId ||
    "appear";
  const animScope = styleConfig.animationScope || (isPerLetterAnimation(activePreset) ? "word" : "line");
  const isLetterMode = isPerLetterAnimation(activePreset);

  const lineDur = Math.max(0.32, Math.min(0.68, (mode === "impact" ? 0.36 : 0.5) / speed));
  const segProgress = isStaticPreview ? 1 : Math.min(1, Math.max(0, elapsed / lineDur));
  const lineMotion = isStaticPreview || animScope === "word"
    ? { opacity: 1, translateX: 0, translateY: 0, scale: 1, rotateDeg: 0, skewX: 0, blurPx: 0, clipProgress: 1 }
    : computeCaptionMotion({
        presetId: activePreset,
        progress: segProgress,
        speed: 1,
        mode,
      });

  const exitAlpha =
    windowEnd && !isStaticPreview && currentTime > windowEnd - 0.14
      ? Math.max(0, Math.min(1, (windowEnd - currentTime) / 0.14))
      : 1;

  const maxChars = styleConfig.captionSettings?.maxCharsPerLine ?? 18;
  const maxLines = styleConfig.captionSettings?.maxLines ?? 2;
  const visualRows = splitSegmentIntoLines(line, {
    maxCharsPerLine: maxChars,
    maxLines:
      tpl.id === "st-real-estate" || tpl.id === "st-trendy-2" || tpl.id === "st-pure-art"
        ? Math.max(2, maxLines)
        : maxLines,
  }).filter((r) => r.length > 0);

  const posX = 50 + (styleConfig.xPosition ?? tpl.defaultXPosition);
  const posY = styleConfig.yPosition ?? tpl.defaultYPosition;

  const globalFlatIdxOffset = (rowIdx: number) =>
    visualRows.slice(0, rowIdx).reduce((sum, r) => sum + r.length, 0);

  const clipInset =
    lineMotion.clipProgress < 0.995
      ? `inset(0 ${((1 - lineMotion.clipProgress) * 100).toFixed(1)}% 0 0)`
      : undefined;

  return (
    <div
      style={{
        position: "absolute",
        left: `${posX}%`,
        top: `${posY}%`,
        transform: `translate(-50%, -50%) translate(${(lineMotion.translateX * scaleFactor).toFixed(1)}px, ${(lineMotion.translateY * scaleFactor).toFixed(1)}px) scale(${lineMotion.scale.toFixed(3)}) rotate(${lineMotion.rotateDeg.toFixed(2)}deg) skewX(${lineMotion.skewX.toFixed(2)}deg)`,
        width: "90%",
        display: "flex",
        flexDirection: "column",
        gap: `${Math.round((tpl.id === "st-pure-art" ? -6 : tpl.id === "st-real-estate" ? 0 : 2) * scaleFactor)}px`,
        opacity: exitAlpha * lineMotion.opacity,
        filter: lineMotion.blurPx > 0.25 ? `blur(${(lineMotion.blurPx * scaleFactor).toFixed(1)}px)` : undefined,
        clipPath: clipInset,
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
        const totalWords = Math.max(1, line.length);

        return (
          <div
            key={`${layerKey}-${rowIdx}`}
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: justify,
              alignItems: "baseline",
              columnGap: `${Math.max(4, Math.round(fontSizePx * 0.24 + (lStyle.wordSpacing ?? 0) * scaleFactor))}px`,
              rowGap: `${Math.round(4 * scaleFactor)}px`,
              lineHeight: isTelugu ? Math.max(1.24, lStyle.lineHeight ?? 1.24) : lStyle.lineHeight ?? 1.04,
            }}
          >
            {rowWords.map((word, wIdx) => {
              const flatIdx = rowOffset + wIdx;
              const isActive = flatIdx === activeWordIndex;
              const isEmph = Boolean(word.emphasized);
              const wElapsed = Math.max(0, currentTime - segStart);
              const wProg = isStaticPreview ? 1 : Math.min(1, Math.max(0, wElapsed / lineDur));

              const wordMotion =
                isStaticPreview || animScope !== "word" || isLetterMode
                  ? { opacity: 1, translateX: 0, translateY: 0, scale: isActive && (styleConfig.wordMotion ?? 0) > 0 ? 1 + Math.min(0.12, (styleConfig.wordMotion ?? 0) / 800) : 1, rotateDeg: 0, skewX: 0, blurPx: 0, clipProgress: 1 }
                  : computeCaptionMotion({
                      presetId: activePreset,
                      progress: wProg,
                      wordIndex: flatIdx,
                      wordCount: totalWords,
                      speed: 1,
                      mode,
                    });

              const textColor = isEmph ? lStyle.highlightColor : lStyle.textColor;
              const displayWord = lStyle.uppercase
                ? word.text.toUpperCase()
                : styleConfig.textTransform === "lowercase"
                  ? word.text.toLowerCase()
                  : word.text;
              const hasBgPill = Boolean(
                (lStyle.bgColor && lStyle.bgColor !== "transparent" && (lStyle.bgOpacity ?? 0) > 0.04) ||
                  (activePreset === "word-highlight-box" && isActive)
              );

              const baseStyle: React.CSSProperties = {
                display: "inline-block",
                fontFamily: fontStack,
                fontWeight: lStyle.fontWeight,
                fontSize: `${fontSizePx}px`,
                fontStyle: lStyle.italic ? "italic" : "normal",
                textDecoration: lStyle.underline ? "underline" : "none",
                letterSpacing: isTelugu ? "0px" : `${((lStyle.letterSpacing ?? 0) * scaleFactor).toFixed(1)}px`,
                color: textColor,
                textShadow: shadowParts.length ? shadowParts.join(", ") : undefined,
                backgroundColor: hasBgPill
                  ? activePreset === "word-highlight-box" && isActive
                    ? hexToRgba("#2563EB", 0.85)
                    : hexToRgba(lStyle.bgColor, lStyle.bgOpacity ?? 0.65)
                  : undefined,
                padding: hasBgPill ? `${Math.round(4 * scaleFactor)}px ${Math.round(12 * scaleFactor)}px` : undefined,
                borderRadius: hasBgPill ? `${Math.round(10 * scaleFactor)}px` : undefined,
                WebkitTextStroke:
                  styleConfig.strokeWidth > 0 && tpl.id !== "st-transparent"
                    ? `${Math.max(0.5, styleConfig.strokeWidth * 0.45 * scaleFactor).toFixed(1)}px ${styleConfig.strokeColor || "#000000"}`
                    : undefined,
                paintOrder: "stroke fill",
              };

              if (isLetterMode && !isStaticPreview) {
                const chars = splitGraphemes(displayWord);
                return (
                  <span key={word.id} style={baseStyle}>
                    {chars.map((ch, cIdx) => {
                      const cm = computeCaptionMotion({
                        presetId: activePreset,
                        progress: segProgress,
                        charIndex: flatIdx * 4 + cIdx,
                        charCount: Math.max(chars.length, totalWords * 4),
                        speed: 1,
                        mode,
                      });
                      return (
                        <span
                          key={cIdx}
                          style={{
                            display: "inline-block",
                            opacity: cm.opacity,
                            transform: `translate(${(cm.translateX * scaleFactor).toFixed(1)}px, ${(cm.translateY * scaleFactor).toFixed(1)}px) scale(${cm.scale.toFixed(3)}) rotate(${cm.rotateDeg.toFixed(2)}deg) skewX(${cm.skewX.toFixed(2)}deg)`,
                            filter: cm.blurPx > 0.25 ? `blur(${(cm.blurPx * scaleFactor).toFixed(1)}px)` : undefined,
                          }}
                        >
                          {ch === " " ? "\u00A0" : ch}
                        </span>
                      );
                    })}
                  </span>
                );
              }

              return (
                <span
                  key={word.id}
                  style={{
                    ...baseStyle,
                    opacity: wordMotion.opacity,
                    transform: `translate(${(wordMotion.translateX * scaleFactor).toFixed(1)}px, ${(wordMotion.translateY * scaleFactor).toFixed(1)}px) scale(${wordMotion.scale.toFixed(3)}) rotate(${wordMotion.rotateDeg.toFixed(2)}deg) skewX(${wordMotion.skewX.toFixed(2)}deg)`,
                    filter: wordMotion.blurPx > 0.25 ? `blur(${(wordMotion.blurPx * scaleFactor).toFixed(1)}px)` : undefined,
                    clipPath:
                      wordMotion.clipProgress < 0.995
                        ? `inset(0 ${((1 - wordMotion.clipProgress) * 100).toFixed(1)}% 0 0)`
                        : undefined,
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
