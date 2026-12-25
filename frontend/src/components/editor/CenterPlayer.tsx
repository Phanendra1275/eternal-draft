"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Player, PlayerRef } from "@remotion/player";
import { Pause, Play, RectangleHorizontal, RectangleVertical, Square } from "lucide-react";
import { CaptionComposition } from "@/components/remotion/CaptionComposition";
import { AspectRatio, SilenceItem, StyleConfig, WordItem } from "@/lib/types";

interface CenterPlayerProps {
  playerRef: React.RefObject<PlayerRef | null>;
  mediaType: "video" | "audio";
  mediaUrl: string;
  duration: number;
  words: WordItem[];
  silences: SilenceItem[];
  styleConfig: StyleConfig;
  currentTime: number;
  applyAutoTrim: boolean;
  onTimeUpdate: (t: number) => void;
  onAspectChange: (ratio: AspectRatio) => void;
  onCanvasBgChange: (bg: string) => void;
  onSeek: (t: number) => void;
}

const FPS = 30;

const AUDIO_CANVAS_PRESETS = [
  { label: "Obsidian", value: "#09090B" },
  { label: "Chroma Green", value: "#00FF00" },
  { label: "Midnight", value: "#0F172A" },
  { label: "Crimson", value: "#450A0A" },
  { label: "Sunset", value: "linear-gradient(135deg, #09090B 0%, #7C2D12 100%)" },
  { label: "Neon", value: "linear-gradient(135deg, #09090B 0%, #3B0764 100%)" },
];

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export const CenterPlayer: React.FC<CenterPlayerProps> = ({
  playerRef,
  mediaType,
  mediaUrl,
  duration,
  words,
  silences,
  styleConfig,
  currentTime,
  applyAutoTrim,
  onTimeUpdate,
  onAspectChange,
  onCanvasBgChange,
  onSeek,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);

  const dims = useMemo(() => {
    if (styleConfig.aspectRatio === "16:9") return { width: 1920, height: 1080 };
    if (styleConfig.aspectRatio === "1:1") return { width: 1080, height: 1080 };
    return { width: 1080, height: 1920 };
  }, [styleConfig.aspectRatio]);

  const durationInFrames = Math.max(FPS, Math.ceil((duration || 8) * FPS));

  // Active cut intervals for real-time playback skipping and timeline markers
  const cutIntervals = useMemo(() => {
    const cuts: Array<{ start: number; end: number; kind: string }> = [];
    for (const s of silences) {
      if (s.isCut && s.end > s.start) {
        cuts.push({ start: s.start, end: s.end, kind: "silence" });
      }
    }
    for (const w of words) {
      if (w.isCut && w.end > w.start) {
        cuts.push({ start: w.start, end: w.end, kind: "word" });
      }
    }
    return cuts.sort((a, b) => a.start - b.start);
  }, [silences, words]);

  // Listen to Remotion Player frame updates and skip active cuts in real time
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      const t = e.detail.frame / FPS;
      onTimeUpdate(t);

      if (applyAutoTrim && isPlaying) {
        for (const cut of cutIntervals) {
          if (t >= cut.start && t < cut.end - 0.04) {
            const targetFrame = Math.min(durationInFrames - 1, Math.ceil(cut.end * FPS));
            player.seekTo(targetFrame);
            break;
          }
        }
      }
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    player.addEventListener("frameupdate", onFrameUpdate);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    return () => {
      player.removeEventListener("frameupdate", onFrameUpdate);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
    };
  }, [playerRef, applyAutoTrim, isPlaying, cutIntervals, durationInFrames, onTimeUpdate]);

  const togglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
  };

  return (
    <main className="flex-1 flex flex-col bg-[#08090A] overflow-hidden">
      {/* Canvas Toolbar */}
      <div className="h-12 border-b border-white/[0.08] px-4 flex items-center justify-between gap-4 bg-[#111315]/60">
        <div className="flex items-center gap-1.5">
          {(
            [
              { ratio: "9:16", label: "9:16 Reels", icon: RectangleVertical },
              { ratio: "1:1", label: "1:1 Square", icon: Square },
              { ratio: "16:9", label: "16:9 Wide", icon: RectangleHorizontal },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = styleConfig.aspectRatio === item.ratio;
            return (
              <button
                key={item.ratio}
                type="button"
                onClick={() => onAspectChange(item.ratio)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                  active
                    ? "bg-[#49B0EA]/15 text-[#49B0EA] border border-[#49B0EA]/40"
                    : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Audio-Only Canvas Background Picker */}
        {mediaType === "audio" && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-400 mr-1 hidden md:inline">Canvas:</span>
            {AUDIO_CANVAS_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                title={preset.label}
                onClick={() => onCanvasBgChange(preset.value)}
                style={{ background: preset.value }}
                className={`w-5 h-5 rounded-full border transition ${
                  styleConfig.canvasBg === preset.value
                    ? "border-amber-400 scale-110"
                    : "border-zinc-700"
                }`}
              />
            ))}
          </div>
        )}

        {/* Playback Speed */}
        <div className="flex items-center gap-1">
          {([1, 1.5, 2] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setPlaybackRate(spd)}
              className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition ${
                playbackRate === spd
                  ? "bg-zinc-800 text-amber-300"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      {/* Remotion Player Stage */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-hidden">
        <div
          className="relative rounded-2xl overflow-hidden border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.8)] bg-black flex items-center justify-center"
          style={{
            aspectRatio:
              styleConfig.aspectRatio === "9:16"
                ? "9 / 16"
                : styleConfig.aspectRatio === "1:1"
                  ? "1 / 1"
                  : "16 / 9",
            height: styleConfig.aspectRatio === "16:9" ? "auto" : "100%",
            width: styleConfig.aspectRatio === "16:9" ? "100%" : "auto",
            maxHeight: "100%",
            maxWidth: "100%",
          }}
        >
          <Player
            ref={playerRef}
            component={CaptionComposition}
            inputProps={{
              mediaType,
              mediaUrl,
              words,
              styleConfig,
              canvasBg: styleConfig.canvasBg,
            }}
            durationInFrames={durationInFrames}
            fps={FPS}
            compositionWidth={dims.width}
            compositionHeight={dims.height}
            playbackRate={playbackRate}
            style={{ width: "100%", height: "100%" }}
            controls={false}
          />
        </div>
      </div>

      {/* Timeline & Scrubbing Bar with Visual Cut Markers */}
      <div className="border-t border-zinc-800/90 bg-[#111114] px-4 py-3 space-y-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className="w-9 h-9 rounded-full bg-[#49B0EA] hover:bg-[#0EA5E9] text-[#05080F] flex items-center justify-center transition shrink-0"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <span className="text-xs font-mono text-zinc-300 w-24 shrink-0">
            {formatClock(currentTime)} / {formatClock(duration)}
          </span>

          {/* Interactive Scrubber with Cut Markers */}
          <div
            className="relative flex-1 h-8 rounded-lg bg-zinc-900 border border-zinc-800 cursor-pointer overflow-hidden"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              onSeek(ratio * duration);
            }}
          >
            {/* Cut markers */}
            {applyAutoTrim &&
              duration > 0 &&
              cutIntervals.map((cut, i) => {
                const leftPct = (cut.start / duration) * 100;
                const widthPct = Math.max(0.5, ((cut.end - cut.start) / duration) * 100);
                return (
                  <div
                    key={i}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className="absolute top-0 bottom-0 bg-red-500/35 border-x border-red-400/50"
                    title={`Cut (${cut.kind}): ${cut.start.toFixed(2)}s - ${cut.end.toFixed(2)}s`}
                  />
                );
              })}

            {/* Playhead */}
            {duration > 0 && (
              <div
                style={{ left: `${Math.min(100, (currentTime / duration) * 100)}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400 shadow-[0_0_8px_#FACC15]"
              />
            )}
          </div>
        </div>
      </div>
    </main>
  );
};
