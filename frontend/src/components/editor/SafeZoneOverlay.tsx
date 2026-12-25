"use client";

import React from "react";
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Heart,
  MessageCircle,
  MoreHorizontal,
  MoreVertical,
  Music2,
  Repeat2,
  Search,
  Send,
  Share2,
  ThumbsDown,
  ThumbsUp,
  User,
} from "lucide-react";

export type SafeZonePlatform = "instagram" | "youtube" | "facebook";

export interface PlatformSafeSpec {
  id: SafeZonePlatform;
  label: string;
  shortLabel: string;
  topPct: number;
  bottomPct: number;
  rightPct: number;
}

// Proportional 1080×1920 geometry for each platform's native Reels/Shorts chrome
export const SAFE_ZONE_SPECS: Record<SafeZonePlatform, PlatformSafeSpec> = {
  instagram: {
    id: "instagram",
    label: "Instagram Reels",
    shortLabel: "Instagram",
    topPct: (130 / 1920) * 100, // ~6.8%
    bottomPct: (320 / 1920) * 100, // ~16.7%
    rightPct: (165 / 1080) * 100, // ~15.3%
  },
  youtube: {
    id: "youtube",
    label: "YouTube Shorts",
    shortLabel: "YouTube",
    topPct: (130 / 1920) * 100, // ~6.8%
    bottomPct: (360 / 1920) * 100, // ~18.75%
    rightPct: (165 / 1080) * 100, // ~15.3%
  },
  facebook: {
    id: "facebook",
    label: "Facebook Reels",
    shortLabel: "Facebook",
    topPct: (130 / 1920) * 100, // ~6.8%
    bottomPct: (340 / 1920) * 100, // ~17.7%
    rightPct: (165 / 1080) * 100, // ~15.3%
  },
};

export function evaluateSafeZoneOverlap(
  platform: SafeZonePlatform,
  yPosition: number,
  fontSize: number
) {
  const spec = SAFE_ZONE_SPECS[platform];
  const estHalfHeightPct = Math.max(6, Math.min(18, (fontSize / 48) * 11));
  const safeMinY = Math.ceil(spec.topPct + estHalfHeightPct + 2);
  const safeMaxY = Math.floor(100 - spec.bottomPct - estHalfHeightPct - 2);
  const recommendedY = Math.min(safeMaxY, Math.max(safeMinY, 62));
  return {
    overlapsTop: yPosition - estHalfHeightPct < spec.topPct,
    overlapsBottom: yPosition + estHalfHeightPct > 100 - spec.bottomPct,
    overlapsRight: fontSize >= 66,
    anyOverlap:
      yPosition - estHalfHeightPct < spec.topPct ||
      yPosition + estHalfHeightPct > 100 - spec.bottomPct,
    recommendedY,
    recommendedFontSize: Math.min(fontSize, 56),
  };
}

interface SafeZoneOverlayProps {
  platform: SafeZonePlatform;
  yPosition?: number;
  fontSize?: number;
}

const ActionIcon: React.FC<{ icon: React.ReactNode; label?: string }> = ({ icon, label }) => (
  <div className="flex flex-col items-center gap-0.5">
    <div className="w-7 h-7 rounded-full bg-black/25 backdrop-blur-[2px] flex items-center justify-center text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]">
      {icon}
    </div>
    {label && (
      <span className="h-1.5 w-5 rounded-full bg-white/60 block" />
    )}
  </div>
);

/**
 * Realistic translucent native social UI mockup overlay (1080×1920 proportional).
 * Rendered strictly OUTSIDE Remotion's CaptionComposition — never burned into exported MP4s.
 */
export const SafeZoneOverlay: React.FC<SafeZoneOverlayProps> = ({ platform }) => {
  const spec = SAFE_ZONE_SPECS[platform];

  return (
    <div
      className="absolute inset-0 pointer-events-none select-none z-20 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle 1px inner safe-boundary hairline */}
      <div
        style={{
          position: "absolute",
          top: `${spec.topPct}%`,
          bottom: `${spec.bottomPct}%`,
          left: "3%",
          right: `${spec.rightPct}%`,
          border: "1px dashed rgba(255, 255, 255, 0.25)",
        }}
        className="rounded-md"
      />

      {/* Frosted/translucent native chrome layer (opacity ~0.42) */}
      <div className="absolute inset-0 flex flex-col justify-between" style={{ opacity: 0.44 }}>
        {/* TOP HEADER (~7% / 130px) */}
        <div
          style={{
            height: `${spec.topPct}%`,
            background: "linear-gradient(to bottom, rgba(0,0,0,0.52), transparent)",
          }}
          className="px-3.5 flex items-center justify-between text-white"
        >
          {platform === "instagram" && (
            <>
              <span className="text-[13px] font-bold tracking-tight drop-shadow">Reels</span>
              <Camera className="w-4 h-4 drop-shadow" />
            </>
          )}
          {platform === "youtube" && (
            <>
              <div />
              <div className="flex items-center gap-3">
                <Search className="w-4 h-4 drop-shadow" />
                <MoreVertical className="w-4 h-4 drop-shadow" />
              </div>
            </>
          )}
          {platform === "facebook" && (
            <>
              <div className="flex items-center gap-2">
                <ArrowLeft className="w-4 h-4 drop-shadow" />
                <span className="text-[13px] font-bold tracking-tight drop-shadow">Reels</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Search className="w-4 h-4 drop-shadow" />
                <div className="w-5 h-5 rounded-full border border-white/80 flex items-center justify-center">
                  <User className="w-3 h-3" />
                </div>
              </div>
            </>
          )}
        </div>

        {/* MIDDLE / RIGHT ACTION COLUMN (~15% / 165px) */}
        <div className="relative flex-1">
          <div
            style={{ width: `${spec.rightPct}%` }}
            className="absolute right-0 bottom-2 flex flex-col items-center justify-end gap-2.5 pb-1"
          >
            {platform === "instagram" && (
              <>
                <ActionIcon icon={<Heart className="w-4 h-4" />} label="1" />
                <ActionIcon icon={<MessageCircle className="w-4 h-4" />} label="1" />
                <ActionIcon icon={<Send className="w-3.5 h-3.5" />} label="1" />
                <MoreHorizontal className="w-4 h-4 text-white/90" />
                <div className="w-6 h-6 rounded-md border border-white/80 bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <Music2 className="w-3 h-3 text-white" />
                </div>
              </>
            )}
            {platform === "youtube" && (
              <>
                <ActionIcon icon={<ThumbsUp className="w-3.5 h-3.5" />} label="1" />
                <ActionIcon icon={<ThumbsDown className="w-3.5 h-3.5" />} label="1" />
                <ActionIcon icon={<MessageCircle className="w-3.5 h-3.5" />} label="1" />
                <ActionIcon icon={<Share2 className="w-3.5 h-3.5" />} label="1" />
                <ActionIcon icon={<Repeat2 className="w-3.5 h-3.5" />} label="1" />
                <div className="w-6 h-6 rounded-md border border-white/80 bg-white/25 backdrop-blur-sm flex items-center justify-center">
                  <Music2 className="w-3 h-3 text-white" />
                </div>
              </>
            )}
            {platform === "facebook" && (
              <>
                <ActionIcon icon={<ThumbsUp className="w-3.5 h-3.5" />} label="1" />
                <ActionIcon icon={<MessageCircle className="w-3.5 h-3.5" />} label="1" />
                <ActionIcon icon={<Share2 className="w-3.5 h-3.5" />} label="1" />
                <ActionIcon icon={<Bookmark className="w-3.5 h-3.5" />} label="1" />
                <MoreHorizontal className="w-4 h-4 text-white/90" />
              </>
            )}
          </div>
        </div>

        {/* BOTTOM BAR (IG 16.7% | FB 17.7% | YT 18.75%) */}
        <div
          style={{
            height: `${spec.bottomPct}%`,
            paddingRight: `${spec.rightPct + 2}%`,
            background: "linear-gradient(to top, rgba(0,0,0,0.62), transparent)",
          }}
          className="px-3 pb-3 flex flex-col justify-end gap-1.5 text-white"
        >
          {/* Creator row */}
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-white/40 border border-white/75 backdrop-blur-sm shrink-0" />
            <span className="text-[10px] font-semibold tracking-tight truncate">
              {platform === "youtube"
                ? "@channel"
                : platform === "facebook"
                  ? "Creator Name"
                  : "@username"}
            </span>
            {platform === "instagram" && (
              <span className="px-2 py-0.5 rounded-md border border-white/75 text-[8px] font-semibold leading-none">
                Follow
              </span>
            )}
            {platform === "youtube" && (
              <span className="px-2 py-0.5 rounded-full bg-white/90 text-black text-[8px] font-bold leading-none">
                Subscribe
              </span>
            )}
            {platform === "facebook" && (
              <span className="text-[9px] font-semibold text-white/95">· Follow</span>
            )}
          </div>

          {/* Translucent caption / title placeholder bars */}
          <div className="space-y-1">
            <div className="h-2 w-4/5 rounded-full bg-white/45" />
            <div className="h-2 w-3/5 rounded-full bg-white/30" />
          </div>

          {/* Audio ticker / marquee pill */}
          <div className="flex items-center gap-1.5 pt-0.5">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/30 backdrop-blur-sm border border-white/20 max-w-[85%]">
              <Music2 className="w-2.5 h-2.5 shrink-0" />
              <div className="h-1.5 w-20 rounded-full bg-white/55" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
