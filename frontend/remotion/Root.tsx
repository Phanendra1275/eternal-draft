import React from "react";
import { Composition } from "remotion";
import { CaptionComposition, CaptionCompositionProps } from "../src/components/remotion/CaptionComposition";

const FPS = 30;

export type RenderRootProps = CaptionCompositionProps & {
  duration: number;
  fps?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  resolution?: "1080p" | "2k" | "4k";
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="FluxoCutCaption"
      component={CaptionComposition as unknown as React.ComponentType<Record<string, unknown>>}
      durationInFrames={300}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{
        mediaType: "video",
        mediaUrl: "",
        words: [],
        duration: 10,
        canvasBg: "#09090B",
        styleConfig: {
          templateId: "lyrical-pop",
          fontFamily: "Poppins",
          fontSize: 48,
          textColor: "#FFFFFF",
          highlightColor: "#FACC15",
          bgColor: "transparent",
          bgOpacity: 0,
          strokeWidth: 2,
          strokeColor: "#000000",
          shadowBlur: 10,
          wordsPerLine: 3,
          yPosition: 75,
          textTransform: "uppercase",
          aspectRatio: "9:16",
          canvasBg: "#09090B",
          animationSpeed: 1,
          intensity: 1,
          glowIntensity: 16,
        },
      }}
      calculateMetadata={({ props }) => {
        const p = props as unknown as RenderRootProps;
        const ratio = p.styleConfig?.aspectRatio || "9:16";
        const fps =
          p.fps && p.fps >= 20 && p.fps <= 60 ? Math.round(p.fps) : 30;
        const resScale = p.resolution === "4k" ? 2 : p.resolution === "2k" ? 4 / 3 : 1;

        let baseW = 1080;
        let baseH = 1920;
        if (ratio === "16:9") {
          baseW = 1920;
          baseH = 1080;
        } else if (ratio === "1:1") {
          baseW = 1080;
          baseH = 1080;
        } else if (ratio === "4:5") {
          baseW = 1080;
          baseH = 1350;
        } else if (ratio === "original" && p.sourceWidth && p.sourceHeight) {
          baseW = p.sourceWidth;
          baseH = p.sourceHeight;
        }

        const width = Math.max(2, Math.round((baseW * resScale) / 2) * 2);
        const height = Math.max(2, Math.round((baseH * resScale) / 2) * 2);
        const durationInFrames = Math.max(fps, Math.ceil((p.duration || 5) * fps));
        return {
          width,
          height,
          fps,
          durationInFrames,
        };
      }}
    />
  );
};
