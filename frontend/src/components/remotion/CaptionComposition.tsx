"use client";

import React, { useMemo } from "react";
import { AbsoluteFill, Audio, OffthreadVideo, useCurrentFrame, useVideoConfig } from "remotion";
import { buildCaptionSegments, resolveTemplateForTime } from "@/lib/captionUtils";
import { hasTeluguScript } from "@/lib/fonts";
import { StyleConfig, WordItem } from "@/lib/types";
import {
  CrimsonHeroTemplate,
  isCrimsonHeroTemplate,
} from "@/templates/CrimsonHeroTemplate";
import {
  MotionOrbitTemplate,
  isMotionOrbitTemplate,
} from "@/templates/MotionOrbitTemplate";
import { FluxoRenderer } from "@/templates/fluxo/FluxoRenderer";
import { isFluxoTemplate } from "@/templates/fluxo/types";
import { PromoRenderer } from "@/templates/promo/PromoRenderer";
import { isPromoTemplate } from "@/templates/promo/types";
import { MultiLineRemotionRenderer } from "@/components/editor/MultiLineTemplateRenderer";
import { getSamsaamTemplate } from "@/lib/samsaamTemplates";
import { StudioMultiLineTemplate } from "@/templates/studio/StudioMultiLineTemplate";
import { isStudioTemplate } from "@/templates/studio/types";
import { TxtfxRenderer } from "@/templates/txtfx/TxtfxRenderer";
import { isTxtfxTemplate } from "@/templates/txtfx/types";

export interface CaptionCompositionProps {
  mediaType: "video" | "audio";
  mediaUrl: string;
  words: WordItem[];
  styleConfig: StyleConfig;
  canvasBg: string;
  exportOverlayOnly?: boolean;
  videoHidden?: boolean;
}

/**
 * Find the active word index within a phrase group using strict [start, end)
 * bounds, holding words[i] across any tiny gap until currentTime >= words[i+1].start.
 */
export function findActiveWordIndex(line: WordItem[], currentTime: number): number {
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
  if (currentTime >= line[line.length - 1].end) {
    return line.length - 1;
  }
  return 0;
}

export const CaptionComposition: React.FC<CaptionCompositionProps> = ({
  mediaType,
  mediaUrl,
  words,
  styleConfig,
  canvasBg,
  exportOverlayOnly = false,
  videoHidden = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const currentTime = frame / fps;

  const activeWords = useMemo(() => words.filter((w) => !w.isCut), [words]);

  // Group words into caption segments respecting explicit segmentIndex, captionSettings, and hiddenLineKeys
  const lines = useMemo(() => {
    const hiddenSet = new Set(styleConfig.hiddenLineKeys ?? []);
    const segments = buildCaptionSegments(activeWords, {
      captionSettings: styleConfig.captionSettings,
      fallbackWordsPerLine: styleConfig.wordsPerLine || 3,
      includeCut: false,
    });
    return segments.filter((s) => !hiddenSet.has(s.key)).map((s) => s.words);
  }, [activeWords, styleConfig.captionSettings, styleConfig.wordsPerLine, styleConfig.hiddenLineKeys]);

  // Strict monotonic line lookup aligned with speech timestamps:
  // - Hide captions during silent intros (except static frame 0 preview in editor)
  // - When closeGap is ON (default true), bridge micro-gaps < 0.6s so captions never blink off
  const bridgeGapSec = styleConfig.closeGap !== false ? 0.6 : 0.08;
  const currentLineInfo = useMemo(() => {
    if (lines.length === 0) return null;
    if (currentTime < lines[0][0].start) {
      if (!exportOverlayOnly && frame === 0) {
        const line0 = lines[0];
        const nextLine0 = lines[1];
        const winEnd0 = nextLine0
          ? Math.min(nextLine0[0].start, line0[line0.length - 1].end + bridgeGapSec)
          : line0[line0.length - 1].end + 0.25;
        return { line: line0, index: 0, windowEnd: winEnd0, isStaticPreview: true };
      }
      return null;
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineStart = line[0].start;
      const lineEnd = line[line.length - 1].end;
      const nextLine = lines[i + 1];
      const windowEnd = Math.max(
        lineStart + 0.09,
        nextLine ? Math.min(nextLine[0].start, lineEnd + bridgeGapSec) : lineEnd + 0.25
      );

      if (currentTime >= lineStart && currentTime < windowEnd) {
        return { line, index: i, windowEnd, isStaticPreview: false };
      }
    }
    return null;
  }, [lines, currentTime, exportOverlayOnly, frame, bridgeGapSec]);

  const currentLine = currentLineInfo?.line ?? null;
  const currentGroupIndex = currentLineInfo?.index ?? 0;
  const currentWindowEnd = currentLineInfo?.windowEnd;
  const isStaticPreview = currentLineInfo?.isStaticPreview ?? false;

  const activeWordIndex = useMemo(
    () => (currentLine ? findActiveWordIndex(currentLine, currentTime) : -1),
    [currentLine, currentTime]
  );

  const resolvedTemplateId = resolveTemplateForTime(styleConfig, currentTime);
  const activeTemplateId = isTxtfxTemplate(resolvedTemplateId)
    ? resolvedTemplateId
    : "txt1";
  const scaleFactor = width / 1080;
  const scaledFontSize = Math.round((styleConfig.fontSize || 48) * scaleFactor);

  const mt = styleConfig.mediaTransform;
  const mtScale = (mt?.scale ?? 100) / 100;
  const mtW = (mt?.width ?? 100) / 100;
  const mtH = (mt?.height ?? 100) / 100;
  const mtX = (mt?.x ?? 0) * scaleFactor;
  const mtY = (mt?.y ?? 0) * scaleFactor;
  const mtRotate = mt?.rotate ?? 0;
  const mtOpacity = (mt?.opacity ?? 100) / 100;
  const cropTop = mt?.cropTop ?? 0;
  const cropRight = mt?.cropRight ?? 0;
  const cropBottom = mt?.cropBottom ?? 0;
  const cropLeft = mt?.cropLeft ?? 0;
  const hasCrop = cropTop > 0 || cropRight > 0 || cropBottom > 0 || cropLeft > 0;
  const fitMode = mt?.fitMode === "cover" ? "cover" : "contain";

  return (
    <AbsoluteFill
      style={{
        background: exportOverlayOnly ? "transparent" : canvasBg || "#0b0b0d",
        overflow: "hidden",
      }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Alex+Brush&family=Anton&family=Archivo+Black&family=Baloo+2:wght@500;600;700;800&family=Bebas+Neue&family=Caveat:wght@600;700&family=Cinzel:wght@600;700;800;900&family=DM+Serif+Display:ital@0;1&family=Fredoka:wght@600;700&family=Great+Vibes&family=Hind:wght@600;700&family=Instrument+Serif:ital@0;1&family=Inter:ital,wght@0,500;0,700;0,800;0,900;1,700;1,800;1,900&family=Kanit:wght@600;700;800;900&family=Lato:ital,wght@0,700;0,900;1,700;1,900&family=Lobster&family=Montserrat:ital,wght@0,800;0,900;1,900&family=Oswald:wght@500;600;700&family=Pacifico&family=Permanent+Marker&family=Pinyon+Script&family=Playfair+Display:ital,wght@0,700;0,900;1,700;1,900&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,500;1,600;1,700;1,800&family=Poppins:ital,wght@0,500;0,600;0,700;0,800;0,900;1,500;1,700;1,900&family=Rock+Salt&family=Space+Grotesk:wght@500;600;700&family=Syne:wght@600;700;800&family=Urbanist:wght@500;600;700;800;900&family=Yellowtail&family=Noto+Sans+Telugu:wght@400;500;600;700;800;900&family=Anek+Telugu:wght@400;600;700;800&family=Mandali&family=Ramabhadra&family=NTR&family=Tenali+Ramakrishna&family=Hind+Guntur:wght@400;600;700&family=Chathura:wght@400;700;800&family=Noto+Serif+Telugu:wght@400;600;700;900&family=Tiro+Telugu&family=Suranna&family=Peddana&family=Gidugu&family=Ramaraja&family=Timmana&family=Sree+Krushnadevaraya&family=Gurajada&family=Lakki+Reddy&family=Mallanna&family=Dhurjati&family=Ravi+Prakash&family=Suravaram&family=Ponnala&family=Akaya+Telivigala&family=Sirivennela&display=swap');`}</style>
      {!exportOverlayOnly && !videoHidden && mediaType === "video" && mediaUrl ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `translate(${mtX}px, ${mtY}px) scale(${mtScale * mtW}, ${mtScale * mtH}) rotate(${mtRotate}deg)`,
            transformOrigin: "center center",
            opacity: mtOpacity,
            clipPath: hasCrop
              ? `inset(${cropTop}% ${cropRight}% ${cropBottom}% ${cropLeft}%)`
              : undefined,
          }}
        >
          <OffthreadVideo
            src={mediaUrl}
            style={{
              width: "100%",
              height: "100%",
              objectFit: fitMode,
            }}
          />
        </div>
      ) : null}

      {!exportOverlayOnly && mediaType === "audio" && mediaUrl ? (
        <>
          <Audio src={mediaUrl} />
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <div className="flex items-end gap-2 h-24 opacity-40">
              {Array.from({ length: 18 }).map((_, i) => {
                const wave = Math.abs(Math.sin(currentTime * 5 + i * 0.65));
                const h = 18 + wave * 68;
                return (
                  <div
                    key={i}
                    style={{
                      width: 8,
                      height: h,
                      borderRadius: 999,
                      backgroundColor: styleConfig.highlightColor,
                      transition: "height 80ms linear",
                    }}
                  />
                );
              })}
            </div>
          </div>
        </>
      ) : null}

      {/* Word-timed animated caption overlay — 6 Studio Multi-Line + Crimson Hero + Motion Orbit + 10 Pro Hook + 20 Signature + 22 TXTFX templates */}
      {currentLine ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            paddingTop: hasTeluguScript(currentLine.map((w) => w.text).join(" ")) ? Math.round(10 * scaleFactor) : 0,
            paddingBottom: hasTeluguScript(currentLine.map((w) => w.text).join(" ")) ? Math.round(10 * scaleFactor) : 0,
          }}
        >
        {(() => {
          const samsaamTpl = getSamsaamTemplate(resolvedTemplateId);
          if (samsaamTpl) {
            return (
              <MultiLineRemotionRenderer
                tpl={samsaamTpl}
                line={currentLine}
                styleConfig={styleConfig}
                activeWordIndex={activeWordIndex}
                windowEnd={currentWindowEnd}
                isStaticPreview={isStaticPreview}
              />
            );
          }
          if (isStudioTemplate(resolvedTemplateId)) {
            return (
              <StudioMultiLineTemplate
                templateId={resolvedTemplateId}
                line={currentLine}
                styleConfig={styleConfig}
                scaledFontSize={scaledFontSize}
                activeWordIndex={activeWordIndex}
                windowEnd={currentWindowEnd}
                isStaticPreview={isStaticPreview}
              />
            );
          }
          return null;
        })() ?? (isCrimsonHeroTemplate(resolvedTemplateId) ? (
          <CrimsonHeroTemplate
            line={currentLine}
            styleConfig={styleConfig}
            scaledFontSize={scaledFontSize}
            windowEnd={currentWindowEnd}
            isStaticPreview={isStaticPreview}
          />
        ) : isMotionOrbitTemplate(resolvedTemplateId) ? (
          <MotionOrbitTemplate
            line={currentLine}
            groupIndex={currentGroupIndex}
            styleConfig={styleConfig}
            scaledFontSize={scaledFontSize}
            windowEnd={currentWindowEnd}
            isStaticPreview={isStaticPreview}
          />
        ) : isPromoTemplate(resolvedTemplateId) ? (
          <PromoRenderer
            templateId={resolvedTemplateId}
            line={currentLine}
            styleConfig={styleConfig}
            scaledFontSize={scaledFontSize}
            solidExport={exportOverlayOnly}
            windowEnd={currentWindowEnd}
            isStaticPreview={isStaticPreview}
          />
        ) : isFluxoTemplate(resolvedTemplateId) ? (
          <FluxoRenderer
            templateId={resolvedTemplateId}
            line={currentLine}
            styleConfig={styleConfig}
            scaledFontSize={scaledFontSize}
            activeWordIndex={activeWordIndex}
            solidExport={exportOverlayOnly}
            windowEnd={currentWindowEnd}
            isStaticPreview={isStaticPreview}
          />
        ) : (
          <TxtfxRenderer
            templateId={activeTemplateId}
            line={currentLine}
            styleConfig={styleConfig}
            scaledFontSize={scaledFontSize}
            activeWordIndex={activeWordIndex}
            windowEnd={currentWindowEnd}
            isStaticPreview={isStaticPreview}
          />
        ))}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
