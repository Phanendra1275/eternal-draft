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
import { AspectRatio, ExportResolution, StyleConfig, WordItem } from "@/lib/types";
import { CaptionComposition } from "@/components/remotion/CaptionComposition";
import {
  SAFE_ZONE_SPECS,
  SafeZoneOverlay,
  SafeZonePlatform,
} from "@/components/editor/SafeZoneOverlay";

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
  playbackRate: 1 | 1.5 | 2;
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
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onCyclePlaybackRate: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleSafeZone: () => void;
  onSelectPlatform: (p: SafeZonePlatform) => void;
  onReplaceVideo: () => void;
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
  onTogglePlay,
  onSeek,
  onCyclePlaybackRate,
  onToggleMute,
  onToggleFullscreen,
  onToggleSafeZone,
  onSelectPlatform,
  onReplaceVideo,
  onUpdatePosition,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{ pointerId: number; rect: DOMRect } | null>(null);
  const [platformOpen, setPlatformOpen] = useState(false);
  const [isDraggingCaption, setIsDraggingCaption] = useState(false);
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);

  const safeDur = Math.max(0.1, duration || 1);
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  return (
    <main className="flex-1 min-w-0 h-full bg-[#090B10] flex flex-col overflow-hidden relative">
      {/* Main Viewport Stage */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-2 sm:p-3 relative overflow-hidden">
        {/* Top Floating Action Bar */}
        <div className="w-full max-w-[460px] flex items-center justify-between gap-1.5 mb-2 z-20 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={onReplaceVideo}
              className="h-8 px-2.5 rounded-lg border border-white/[0.1] bg-[#12151E]/95 hover:bg-[#1B2130] text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 backdrop-blur-md transition shadow-md"
            >
              <ArrowLeftRight className="w-3 h-3 text-zinc-300" />
              <span>Replace video</span>
            </button>

            <button
              type="button"
              onClick={onToggleSafeZone}
              className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 backdrop-blur-md transition shadow-md ${
                safeZone
                  ? "border-[#2563EB] bg-[#142342] text-[#93C5FD]"
                  : "border-white/[0.1] bg-[#12151E]/95 hover:bg-[#1B2130] text-zinc-300"
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Safe zone</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPlatformOpen((o) => !o)}
                className="h-8 px-2.5 rounded-lg border border-white/[0.1] bg-[#12151E]/95 hover:bg-[#1B2130] text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 backdrop-blur-md transition shadow-md"
              >
                <span>
                  {safeZone ? SAFE_ZONE_SPECS[safeZonePlatform].shortLabel : "Choose platform"}
                </span>
                <ChevronDown className="w-3 h-3 text-zinc-400" />
              </button>
              {platformOpen && (
                <div className="absolute left-0 top-9 z-40 w-40 rounded-xl border border-white/[0.12] bg-[#12151E] shadow-2xl p-1 space-y-0.5">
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
                          ? "bg-[#2563EB]/25 text-[#93C5FD] font-semibold"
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

          <div className="hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-white/[0.1] bg-[#12151E]/95 text-[10px] font-mono text-zinc-200 shrink-0 shadow-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
            <span>{exportResolution}</span>
          </div>
        </div>

        {/* 9:16 / Active Ratio Player Frame */}
        <div
          ref={stageRef}
          className="relative flex-1 min-h-0 max-h-full rounded-2xl overflow-hidden border border-white/[0.1] shadow-[0_24px_64px_rgba(0,0,0,0.85)] bg-black flex items-center justify-center"
          style={{
            aspectRatio:
              aspectRatio === "16:9"
                ? "16 / 9"
                : aspectRatio === "1:1"
                  ? "1 / 1"
                  : aspectRatio === "4:5"
                    ? "4 / 5"
                    : "9 / 16",
            width: aspectRatio === "16:9" ? "100%" : "auto",
            height: aspectRatio === "16:9" ? "auto" : "100%",
            maxWidth: "100%",
            maxHeight: "100%",
          }}
        >
          <div
            className="w-full h-full"
            style={
              faceLock
                ? { transform: "scale(1.06)", transformOrigin: "center 32%", transition: "transform 220ms ease" }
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

          {/* Direct Drag-to-Position Caption Handle */}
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

      {/* Bottom Transport Scrubber */}
      <div className="h-12 px-3 sm:px-4 border-t border-white/[0.07] bg-[#0B0D12] flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="w-8 h-8 rounded-full bg-white/[0.1] hover:bg-[#2563EB] text-white flex items-center justify-center shrink-0 transition"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />}
        </button>

        <span className="text-[11px] font-mono text-zinc-300 tabular-nums shrink-0">
          {formatMmSs(currentTime)} <span className="text-zinc-600">/</span> {formatMmSs(safeDur)}
        </span>

        {/* Thin Scrubber Bar */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            onSeek(ratio * safeDur);
          }}
          className="flex-1 h-5 flex items-center cursor-pointer group"
        >
          <div className="w-full h-1 rounded-full bg-white/[0.14] relative overflow-hidden">
            <div
              style={{ width: `${progressPct}%` }}
              className="absolute inset-y-0 left-0 bg-[#2563EB] group-hover:bg-[#38BDF8] rounded-full transition-colors"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onCyclePlaybackRate}
          title="Cycle playback speed"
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
          {audioMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
          className="w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center shrink-0 transition"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </main>
  );
};
