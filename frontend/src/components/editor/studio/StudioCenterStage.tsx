"use client";

import React, { useRef, useState } from "react";
import { Player, PlayerRef } from "@remotion/player";
import {
  ArrowLeftRight,
  ChevronDown,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatMmSs } from "@/lib/captionUtils";
import { interpolateFaceXNorm } from "@/lib/faceTracking";
import {
  AspectRatio,
  ExportResolution,
  FaceTrackKeyframe,
  StyleConfig,
  WordItem,
} from "@/lib/types";
import { CaptionComposition } from "@/components/remotion/CaptionComposition";
import {
  SAFE_ZONE_SPECS,
  SafeZoneOverlay,
  SafeZonePlatform,
} from "@/components/editor/SafeZoneOverlay";

export type StudioPlaybackRate = 0.75 | 1 | 1.25 | 1.5 | 2;

interface StudioCenterStageProps {
  playerRef: React.RefObject<PlayerRef | null>;
  playerInputProps: {
    mediaType: "video" | "audio";
    mediaUrl: string;
    words: WordItem[];
    styleConfig: StyleConfig;
    canvasBg: string;
    videoHidden?: boolean;
  };
  duration: number;
  durationInFrames: number;
  fps: number;
  dims: { width: number; height: number };
  aspectRatio: AspectRatio;
  currentTime: number;
  isPlaying: boolean;
  playbackRate: StudioPlaybackRate;
  captionsOn: boolean;
  audioMuted: boolean;
  safeZone: boolean;
  safeZonePlatform: SafeZonePlatform;
  isFullscreen: boolean;
  exportResolution: ExportResolution;
  xPosition: number;
  yPosition: number;
  fontSize: number;
  faceLock?: boolean;
  faceTrackKeyframes?: FaceTrackKeyframe[];
  fitMode?: "contain" | "cover";
  onToggleFitMode?: () => void;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onCyclePlaybackRate: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleSafeZone: () => void;
  onSelectPlatform: (p: SafeZonePlatform) => void;
  onReplaceVideoFile: (file: File) => void;
  onUpdatePosition: (xPct: number, yPct: number) => void;
}

export const StudioCenterStage: React.FC<StudioCenterStageProps> = ({
  playerRef,
  playerInputProps,
  duration,
  durationInFrames,
  fps,
  dims,
  aspectRatio,
  currentTime,
  isPlaying,
  playbackRate,
  captionsOn,
  audioMuted,
  safeZone,
  safeZonePlatform,
  isFullscreen,
  exportResolution,
  xPosition,
  yPosition,
  fontSize,
  faceLock = false,
  faceTrackKeyframes,
  fitMode = "contain",
  onToggleFitMode,
  onTogglePlay,
  onSeek,
  onCyclePlaybackRate,
  onToggleMute,
  onToggleFullscreen,
  onToggleSafeZone,
  onSelectPlatform,
  onReplaceVideoFile,
  onUpdatePosition,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const dragOriginRef = useRef<{ pointerId: number; rect: DOMRect } | null>(null);
  const [platformOpen, setPlatformOpen] = useState(false);
  const [isDraggingCaption, setIsDraggingCaption] = useState(false);
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);

  const safeDur = Math.max(0.1, duration || 1);
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  const faceXNorm = faceLock ? interpolateFaceXNorm(faceTrackKeyframes, currentTime) : 0.5;
  const facePanPct = faceLock ? Math.max(-8, Math.min(8, (0.5 - faceXNorm) * 28)) : 0;

  return (
    <main className="w-full h-full bg-[#11131A] flex flex-col overflow-hidden relative">
      <input
        ref={replaceInputRef}
        type="file"
        accept="video/*,audio/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onReplaceVideoFile(f);
        }}
        className="hidden"
      />

      {/* Top Stage Bar (h-10 docked header — clean left controls, resolution overlaid inside video like reference) */}
      <div className="h-10 px-3 border-b border-white/[0.07] bg-[#11131A] flex items-center justify-between gap-1.5 text-xs shrink-0 z-20 overflow-x-auto ed-no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => replaceInputRef.current?.click()}
            className="h-7 px-2.5 rounded-md bg-[#171A24] hover:bg-[#1E2230] border border-white/[0.06] text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 transition shrink-0"
            title="Swap footage while preserving captions"
          >
            <ArrowLeftRight className="w-[13px] h-[13px] text-zinc-400" strokeWidth={1.75} />
            <span>Replace video</span>
          </button>

          <button
            type="button"
            onClick={onToggleSafeZone}
            className={`h-7 px-2.5 rounded-md border text-[11px] font-medium flex items-center gap-1.5 transition shrink-0 ${
              safeZone
                ? "border-[#3B82F6] bg-[#2563EB]/20 text-[#93C5FD]"
                : "border-white/[0.06] bg-[#171A24] hover:bg-[#1E2230] text-zinc-300"
            }`}
          >
            <LayoutGrid className="w-[13px] h-[13px]" strokeWidth={1.75} />
            <span>Safe zone</span>
          </button>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setPlatformOpen((o) => !o)}
              className="h-7 px-2.5 rounded-md border border-white/[0.06] bg-[#171A24] hover:bg-[#1E2230] text-[11px] font-medium text-zinc-200 flex items-center gap-1 transition"
            >
              <span>
                {safeZone ? SAFE_ZONE_SPECS[safeZonePlatform].shortLabel : "Choose platform"}
              </span>
              <ChevronDown className="w-3 h-3 text-zinc-400" strokeWidth={1.75} />
            </button>
            {platformOpen && (
              <div className="absolute left-0 top-8 z-40 w-40 rounded-xl border border-white/[0.12] bg-[#171A24] shadow-2xl p-1 space-y-0.5">
                {(["instagram", "youtube", "facebook"] as SafeZonePlatform[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      onSelectPlatform(p);
                      if (!safeZone) onToggleSafeZone();
                      setPlatformOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] transition ${
                      safeZonePlatform === p
                        ? "bg-[#2563EB]/30 text-[#93C5FD] font-semibold"
                        : "text-zinc-300 hover:bg-white/[0.06]"
                    }`}
                  >
                    {SAFE_ZONE_SPECS[p].label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {onToggleFitMode && (
          <button
            type="button"
            onClick={onToggleFitMode}
            title="Toggle video framing between Fill (crop to 9:16 edge-to-edge) and Fit (full frame)"
            className={`h-7 px-2.5 rounded-md border text-[11px] font-medium transition shrink-0 ${
              fitMode === "cover"
                ? "border-[#3B82F6]/60 bg-[#2563EB]/20 text-[#93C5FD]"
                : "border-white/[0.06] bg-[#171A24] hover:bg-[#1E2230] text-zinc-300"
            }`}
          >
            {fitMode === "cover" ? "Fill" : "Fit"}
          </button>
        )}
      </div>

      {/* Center Canvas Viewport */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-2 bg-[#0B0D13] relative overflow-hidden">
        <div
          ref={stageRef}
          className="relative min-h-0 rounded-2xl overflow-hidden border border-white/[0.1] shadow-[0_24px_64px_rgba(0,0,0,0.85)] bg-black flex items-center justify-center"
          style={{
            aspectRatio:
              aspectRatio === "16:9"
                ? "16 / 9"
                : aspectRatio === "1:1"
                  ? "1 / 1"
                  : aspectRatio === "4:5"
                    ? "4 / 5"
                    : "9 / 16",
            height: aspectRatio === "16:9" ? "auto" : "100%",
            width: aspectRatio === "16:9" ? "100%" : "auto",
            maxWidth: "100%",
            maxHeight: "100%",
          }}
        >
          <div
            className="w-full h-full"
            style={
              faceLock
                ? {
                    transform: `translateX(${facePanPct.toFixed(2)}%) scale(1.12)`,
                    transformOrigin: "center 32%",
                    transition: "transform 160ms linear",
                  }
                : undefined
            }
          >
            <Player
              ref={playerRef}
              component={CaptionComposition}
              inputProps={playerInputProps}
              durationInFrames={durationInFrames}
              fps={fps}
              compositionWidth={dims.width}
              compositionHeight={dims.height}
              playbackRate={playbackRate}
              style={{ width: "100%", height: "100%" }}
              controls={false}
            />
          </div>

          {/* Translucent Resolution Status Pill Overlaid Top-Right Inside Video (Matches Reference 1:1) */}
          <div className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1.5 bg-black/55 backdrop-blur-md text-white text-[10.5px] font-mono font-semibold px-2.5 py-1 rounded-full border border-white/10 pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] shadow-[0_0_8px_#22C55E]" />
            <span className="uppercase">{exportResolution}</span>
          </div>

          {safeZone && (
            <SafeZoneOverlay
              platform={safeZonePlatform}
              yPosition={yPosition}
              fontSize={fontSize}
            />
          )}

          {isDraggingCaption && snapX && (
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px border-l border-dashed border-[#38BDF8] pointer-events-none z-30" />
          )}
          {isDraggingCaption && snapY && (
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px border-t border-dashed border-[#38BDF8] pointer-events-none z-30" />
          )}

          {captionsOn && (
            <div
              role="button"
              tabIndex={0}
              aria-label="Drag to reposition captions"
              onPointerDown={(e) => {
                const rect = stageRef.current?.getBoundingClientRect();
                if (!rect) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragOriginRef.current = { pointerId: e.pointerId, rect };
                setIsDraggingCaption(true);
              }}
              onPointerMove={(e) => {
                const drag = dragOriginRef.current;
                if (!drag || drag.pointerId !== e.pointerId) return;
                const rawXPct = ((e.clientX - drag.rect.left) / drag.rect.width) * 100 - 50;
                const rawYPct = ((e.clientY - drag.rect.top) / drag.rect.height) * 100;
                let nx = Math.max(-35, Math.min(35, rawXPct));
                let ny = Math.max(8, Math.min(92, rawYPct));
                const sx = Math.abs(nx) <= 2;
                const sy = Math.abs(ny - 50) <= 2;
                if (sx) nx = 0;
                if (sy) ny = 50;
                setSnapX(sx);
                setSnapY(sy);
                onUpdatePosition(Math.round(nx * 2) / 2, Math.round(ny));
              }}
              onPointerUp={(e) => {
                if (dragOriginRef.current?.pointerId === e.pointerId) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                  dragOriginRef.current = null;
                  setIsDraggingCaption(false);
                  setSnapX(false);
                  setSnapY(false);
                }
              }}
              onPointerCancel={() => {
                dragOriginRef.current = null;
                setIsDraggingCaption(false);
                setSnapX(false);
                setSnapY(false);
              }}
              style={{
                position: "absolute",
                left: `${50 + xPosition}%`,
                top: `${yPosition}%`,
                transform: "translate(-50%, -50%)",
                width: "80%",
                height: "20%",
                zIndex: 25,
                cursor: isDraggingCaption ? "grabbing" : "grab",
                touchAction: "none",
              }}
              className={`rounded-xl transition-colors ${
                isDraggingCaption
                  ? "border border-dashed border-[#38BDF8] bg-[#38BDF8]/[0.06]"
                  : "border border-transparent hover:border-dashed hover:border-[#38BDF8]/50"
              }`}
            />
          )}
        </div>
      </div>

      {/* Bottom Transport Bar (h-10) */}
      <div className="h-10 px-3 border-t border-white/[0.07] bg-[#11131A] flex items-center gap-3 text-xs shrink-0">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="w-8 h-8 rounded-full bg-[#242936] hover:bg-[#2563EB] text-white flex items-center justify-center shrink-0 transition"
        >
          {isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5 fill-current" strokeWidth={1.75} />
          )}
        </button>

        <span className="text-[11px] font-mono text-zinc-300 tabular-nums shrink-0">
          {formatMmSs(currentTime)} <span className="text-zinc-600">/</span> {formatMmSs(safeDur)}
        </span>

        {/* Custom 3px Slim Progress Track with Hover White Scrubber Dot */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            onSeek(ratio * safeDur);
          }}
          className="flex-1 h-5 flex items-center cursor-pointer group"
        >
          <div className="w-full h-[3px] rounded-full bg-white/[0.16] relative">
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full bg-[#2563EB] group-hover:bg-[#3B82F6] rounded-full relative transition-colors"
            >
              <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white opacity-0 group-hover:opacity-100 shadow transition-opacity" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCyclePlaybackRate}
          title="Cycle playback speed (0.75x / 1x / 1.25x / 1.5x / 2x)"
          className="h-6 px-2 rounded-md hover:bg-white/[0.08] text-[11px] font-mono font-semibold text-zinc-300 hover:text-white shrink-0 transition"
        >
          {playbackRate}x
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          title={audioMuted ? "Unmute" : "Mute"}
          className="w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center shrink-0 transition"
        >
          {audioMuted ? (
            <VolumeX className="w-3.5 h-3.5 text-red-400" strokeWidth={1.75} />
          ) : (
            <Volume2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
          className="w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center shrink-0 transition"
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          )}
        </button>
      </div>
    </main>
  );
};
