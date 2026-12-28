"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Link2,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Redo2,
  Scissors,
  SkipBack,
  SkipForward,
  Trash2,
  Undo2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { SilenceItem, WordItem } from "@/lib/types";

interface MultiTrackTimelineProps {
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  fps?: number;
  mediaUrl?: string;
  mediaType?: "video" | "audio";
  thumbnailUrl?: string | null;
  words: WordItem[];
  silences: SilenceItem[];
  applyAutoTrim: boolean;
  captionsOn?: boolean;
  videoHidden?: boolean;
  audioMuted?: boolean;
  isFullscreen?: boolean;
  selectedWordIds: string[];
  canUndo?: boolean;
  canRedo?: boolean;
  onTogglePlay: () => void;
  onPause?: () => void;
  onSeek: (t: number) => void;
  onOpenTextTab?: () => void;
  onToggleCaptions?: () => void;
  onToggleVideoHidden?: () => void;
  onToggleAudioMuted?: () => void;
  onToggleFullscreen?: () => void;
  onSelectWords: (ids: string[]) => void;
  onFillGaps?: () => void;
  onBeginWordDrag?: () => void;
  onUpdateWords?: (words: WordItem[]) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onSplitAtPlayhead?: () => void;
  onDeleteSelected?: () => void;
}

function fmtTC(sec: number): string {
  const s = Math.max(0, sec || 0);
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  const tenths = Math.floor((s % 1) * 10);
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}.${tenths}`;
}

const MultiTrackTimelineInner: React.FC<MultiTrackTimelineProps> = ({
  duration,
  currentTime,
  isPlaying,
  fps = 30,
  mediaUrl,
  mediaType = "video",
  thumbnailUrl = null,
  words,
  silences,
  applyAutoTrim,
  captionsOn = true,
  videoHidden = false,
  audioMuted = false,
  isFullscreen = false,
  selectedWordIds,
  canUndo = false,
  canRedo = false,
  onTogglePlay,
  onPause,
  onSeek,
  onOpenTextTab,
  onToggleCaptions,
  onToggleVideoHidden,
  onToggleAudioMuted,
  onToggleFullscreen,
  onSelectWords,
  onFillGaps,
  onBeginWordDrag,
  onUpdateWords,
  onUndo,
  onRedo,
  onSplitAtPlayhead,
  onDeleteSelected,
}) => {
  const safeDur = Math.max(1, duration || 1);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tracksRef = useRef<HTMLDivElement | null>(null);

  const [pxPerSecond, setPxPerSecond] = useState(() =>
    Math.max(24, Math.min(120, Math.round(840 / safeDur)))
  );
  const [marquee, setMarquee] = useState<{ startX: number; endX: number } | null>(null);
  const [filmstripFrames, setFilmstripFrames] = useState<string[]>([]);
  const [filmstripLoading, setFilmstripLoading] = useState(false);
  const [audioPeaks, setAudioPeaks] = useState<number[] | null>(null);
  const [waveformLoading, setWaveformLoading] = useState(false);

  // Extract real video thumbnail strip frames client-side (gracefully falls back to cover thumb)
  useEffect(() => {
    if (!mediaUrl || mediaType !== "video") {
      setFilmstripFrames([]);
      setFilmstripLoading(false);
      return;
    }
    let cancelled = false;
    setFilmstripLoading(true);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = "anonymous";
    video.preload = "auto";
    video.src = mediaUrl;

    const frameCount = 14;
    const frames: string[] = [];

    const capture = async () => {
      await new Promise<void>((resolve) => {
        if (video.readyState >= 1) return resolve();
        const onLoaded = () => resolve();
        const onErr = () => resolve();
        video.addEventListener("loadedmetadata", onLoaded, { once: true });
        video.addEventListener("error", onErr, { once: true });
      });
      const vidDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : safeDur;
      if (!video.videoWidth || !video.videoHeight || cancelled) return;

      const canvas = document.createElement("canvas");
      const thumbH = 56;
      const thumbW = Math.max(48, Math.min(120, Math.round((video.videoWidth / video.videoHeight) * thumbH)));
      canvas.width = thumbW;
      canvas.height = thumbH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      for (let i = 0; i < frameCount; i++) {
        if (cancelled) return;
        const targetTime = Math.min(vidDur - 0.05, Math.max(0, (i / frameCount) * vidDur));
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 600);
          const onSeeked = () => {
            window.clearTimeout(timer);
            resolve();
          };
          video.addEventListener("seeked", onSeeked, { once: true });
          try {
            video.currentTime = targetTime;
          } catch {
            window.clearTimeout(timer);
            resolve();
          }
        });
        if (cancelled) return;
        try {
          ctx.drawImage(video, 0, 0, thumbW, thumbH);
          frames.push(canvas.toDataURL("image/jpeg", 0.55));
        } catch {
          break;
        }
      }
      if (!cancelled && frames.length > 0) {
        setFilmstripFrames(frames);
      }
      if (!cancelled) setFilmstripLoading(false);
    };

    capture();
    return () => {
      cancelled = true;
      video.src = "";
      video.load();
    };
  }, [mediaUrl, mediaType, safeDur]);

  // Decode real audio peaks via Web Audio API for authentic waveform bars
  useEffect(() => {
    if (!mediaUrl) {
      setAudioPeaks(null);
      setWaveformLoading(false);
      return;
    }
    let cancelled = false;
    setWaveformLoading(true);
    const decode = async () => {
      try {
        const res = await fetch(mediaUrl);
        if (!res.ok || cancelled) return;
        const buf = await res.arrayBuffer();
        if (cancelled) return;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const audioBuf = await ctx.decodeAudioData(buf);
        ctx.close().catch(() => {});
        if (cancelled) return;

        const ch0 = audioBuf.getChannelData(0);
        const samples = 240;
        const block = Math.max(1, Math.floor(ch0.length / samples));
        const raw: number[] = [];
        let maxPeak = 0.01;
        for (let i = 0; i < samples; i++) {
          const start = i * block;
          let sumSq = 0;
          const step = Math.max(1, Math.floor(block / 64));
          let count = 0;
          for (let j = 0; j < block && start + j < ch0.length; j += step) {
            const v = ch0[start + j];
            sumSq += v * v;
            count++;
          }
          const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
          raw.push(rms);
          if (rms > maxPeak) maxPeak = rms;
        }
        const normalized = raw.map((v) => Math.max(8, Math.min(96, Math.round((v / maxPeak) * 94))));
        if (!cancelled) setAudioPeaks(normalized);
      } catch {
        // Keep deterministic fallback bars
      } finally {
        if (!cancelled) setWaveformLoading(false);
      }
    };
    decode();
    return () => {
      cancelled = true;
    };
  }, [mediaUrl]);

  const dragStateRef = useRef<{
    kind: "scrub" | "marquee" | "trim-left" | "trim-right" | "move";
    wordId?: string;
    startClientX: number;
    origStart: number;
    origEnd: number;
    snapshotWords: WordItem[];
    trackRect: DOMRect;
  } | null>(null);

  // Center horizontal scroll around the playhead when zoom changes
  const applyZoom = (nextPx: number) => {
    const clamped = Math.max(20, Math.min(240, Math.round(nextPx)));
    const container = scrollRef.current;
    setPxPerSecond(clamped);
    if (container) {
      requestAnimationFrame(() => {
        const targetX = currentTime * clamped - container.clientWidth / 2;
        container.scrollLeft = Math.max(0, targetX);
      });
    }
  };

  const trackWidthPx = Math.max(640, Math.round(safeDur * pxPerSecond));

  // Real audio waveform bars (with deterministic fallback while decoding)
  const waveformBars = useMemo(() => {
    const count = Math.min(460, Math.max(180, Math.round(trackWidthPx / 4)));
    return Array.from({ length: count }).map((_, i) => {
      const t = (i / count) * safeDur;
      const inSilence = silences.some((s) => s.isCut && t >= s.start && t <= s.end);
      if (inSilence) return 8;
      if (audioPeaks && audioPeaks.length > 0) {
        const idx = Math.min(
          audioPeaks.length - 1,
          Math.floor((i / count) * audioPeaks.length)
        );
        return audioPeaks[idx];
      }
      const v = Math.abs(Math.sin(i * 0.62) * 0.55 + Math.cos(i * 1.7) * 0.3 + Math.sin(i * 3.1) * 0.15);
      return Math.round(14 + v * 78);
    });
  }, [safeDur, silences, trackWidthPx, audioPeaks]);

  // Dynamic ruler tick marks based on zoom level
  const ticks = useMemo(() => {
    const step = pxPerSecond >= 140 ? 1 : pxPerSecond >= 70 ? 2 : pxPerSecond >= 35 ? 5 : 10;
    const arr: number[] = [];
    for (let t = 0; t <= safeDur; t += step) arr.push(t);
    return arr;
  }, [safeDur, pxPerSecond]);

  const snapTime = (t: number, excludeId?: string): number => {
    const threshold = 8 / pxPerSecond; // ~8px magnetic snap
    const candidates = [currentTime, 0, safeDur];
    for (const w of words) {
      if (w.id === excludeId) continue;
      candidates.push(w.start, w.end);
    }
    for (const c of candidates) {
      if (Math.abs(t - c) <= threshold) return c;
    }
    return t;
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st) return;
      const width = Math.max(1, st.trackRect.width);
      if (st.kind === "scrub") {
        const ratio = Math.max(0, Math.min(1, (e.clientX - st.trackRect.left) / width));
        onSeek(ratio * safeDur);
        return;
      }
      if (st.kind === "marquee") {
        const x = Math.max(0, Math.min(width, e.clientX - st.trackRect.left));
        setMarquee((prev) => (prev ? { ...prev, endX: x } : null));
        return;
      }
      if (!st.wordId || !onUpdateWords) return;

      const deltaSec = ((e.clientX - st.startClientX) / width) * safeDur;
      const nextWords = st.snapshotWords.map((w) => {
        if (w.id !== st.wordId) return w;
        if (st.kind === "trim-left") {
          const rawStart = Math.max(0, Math.min(st.origEnd - 0.08, st.origStart + deltaSec));
          const snapped = snapTime(rawStart, w.id);
          return {
            ...w,
            start: Math.max(0, Math.min(st.origEnd - 0.08, Number(snapped.toFixed(3)))),
          };
        }
        if (st.kind === "trim-right") {
          const rawEnd = Math.min(safeDur, Math.max(st.origStart + 0.08, st.origEnd + deltaSec));
          const snapped = snapTime(rawEnd, w.id);
          return {
            ...w,
            end: Math.min(safeDur, Math.max(st.origStart + 0.08, Number(snapped.toFixed(3)))),
          };
        }
        // Move block
        const dur = st.origEnd - st.origStart;
        const rawStart = Math.max(0, Math.min(safeDur - dur, st.origStart + deltaSec));
        const snappedStart = Math.max(0, Math.min(safeDur - dur, snapTime(rawStart, w.id)));
        return {
          ...w,
          start: Number(snappedStart.toFixed(3)),
          end: Number((snappedStart + dur).toFixed(3)),
        };
      });
      onUpdateWords(nextWords);
    };

    const onPointerUp = () => {
      const st = dragStateRef.current;
      if (!st) return;
      if (st.kind === "marquee" && marquee && tracksRef.current) {
        const width = Math.max(1, st.trackRect.width);
        const minX = Math.min(marquee.startX, marquee.endX);
        const maxX = Math.max(marquee.startX, marquee.endX);
        if (maxX - minX > 4) {
          const t0 = (minX / width) * safeDur;
          const t1 = (maxX / width) * safeDur;
          const hits = words
            .filter((w) => w.end >= t0 && w.start <= t1)
            .map((w) => w.id);
          onSelectWords(hits);
        }
        setMarquee(null);
      }
      dragStateRef.current = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  });

  const handleStepFrame = (dir: -1 | 1) => {
    if (isPlaying) onPause?.();
    const step = 1 / Math.max(1, fps);
    onSeek(Math.max(0, Math.min(safeDur, currentTime + dir * step)));
  };

  const startScrub = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tracksRef.current) return;
    const rect = tracksRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(ratio * safeDur);
    dragStateRef.current = {
      kind: "scrub",
      startClientX: e.clientX,
      origStart: 0,
      origEnd: 0,
      snapshotWords: words,
      trackRect: rect,
    };
  };

  const startMarquee = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tracksRef.current) return;
    e.stopPropagation();
    const rect = tracksRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    setMarquee({ startX: x, endX: x });
    dragStateRef.current = {
      kind: "marquee",
      startClientX: e.clientX,
      origStart: 0,
      origEnd: 0,
      snapshotWords: words,
      trackRect: rect,
    };
  };

  const startWordDrag = (
    e: React.PointerEvent,
    w: WordItem,
    kind: "trim-left" | "trim-right" | "move"
  ) => {
    e.stopPropagation();
    if (!tracksRef.current) return;
    onBeginWordDrag?.();
    if (!selectedWordIds.includes(w.id)) {
      onSelectWords([w.id]);
    }
    dragStateRef.current = {
      kind,
      wordId: w.id,
      startClientX: e.clientX,
      origStart: w.start,
      origEnd: w.end,
      snapshotWords: words,
      trackRect: tracksRef.current.getBoundingClientRect(),
    };
  };

  const playheadPct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  return (
    <div className="border-t border-slate-200 dark:border-white/[0.08] bg-[#F4F6F9] dark:bg-[#08090A] flex flex-col shrink-0 select-none">
      {/* Transport Controls Bar */}
      <div className="h-12 px-4 border-b border-slate-200 dark:border-white/[0.06] flex items-center justify-between gap-4 bg-[#ECEFF4] dark:bg-[#0A0C0E]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] font-mono text-[11px] tabular-nums">
            <span className="text-slate-900 dark:text-white font-semibold">{fmtTC(currentTime)}</span>
            <span className="text-slate-500 dark:text-zinc-500"> / {fmtTC(safeDur)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleStepFrame(-1)}
            className="w-7 h-7 rounded-lg hover:bg-slate-200/80 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition"
            title="Previous frame"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="w-9 h-9 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] flex items-center justify-center transition shadow-[0_6px_18px_rgba(3,105,161,0.3)] dark:shadow-[0_0_20px_rgba(73,176,234,0.4)]"
            title={isPlaying ? "Pause (Space)" : "Play (Space)"}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => handleStepFrame(1)}
            className="w-7 h-7 rounded-lg hover:bg-slate-200/80 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition"
            title="Next frame"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onFillGaps}
            disabled={words.length < 2}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] disabled:opacity-40 text-[10px] font-medium text-slate-700 dark:text-zinc-300 transition"
            title="Close small silent gaps (<0.6s) between captions"
          >
            <Link2 className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA]" />
            Fill gaps
          </button>
          <button
            type="button"
            onClick={() => applyZoom(pxPerSecond - 20)}
            className="text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200 transition"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={20}
            max={240}
            value={pxPerSecond}
            onChange={(e) => applyZoom(Number(e.target.value))}
            style={{
              background: `linear-gradient(to right, var(--accent-emerald) 0%, var(--accent-emerald) ${((pxPerSecond - 20) / 220) * 100}%, var(--slider-track) ${((pxPerSecond - 20) / 220) * 100}%, var(--slider-track) 100%)`,
            }}
            className="studio-slider !w-20"
            title={`Timeline zoom (${pxPerSecond}px/s)`}
          />
          <button
            type="button"
            onClick={() => applyZoom(pxPerSecond + 20)}
            className="text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200 transition"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200 p-1 transition"
            title={isFullscreen ? "Exit fullscreen (Esc)" : "Fullscreen preview"}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Multi-Track Canvas */}
      <div className="flex bg-[#F4F6F9] dark:bg-[#08090A] overflow-hidden">
        {/* Left Track Header Column */}
        <div className="w-12 shrink-0 border-r border-slate-200 dark:border-white/[0.06] bg-[#ECEFF4] dark:bg-[#0A0C0E] px-1.5 flex flex-col pt-7 pb-2 gap-1.5 items-center z-10">
          <button
            type="button"
            onClick={onToggleVideoHidden}
            className={`h-10 w-full rounded-lg border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] flex flex-col items-center justify-center text-[9px] font-mono gap-0.5 transition ${
              videoHidden ? "text-slate-400 dark:text-zinc-600 opacity-60" : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            }`}
            title={videoHidden ? "Show video track" : "Hide video track"}
          >
            {videoHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>V1</span>
          </button>
          <button
            type="button"
            onClick={onToggleCaptions}
            className={`h-7 w-full rounded-lg border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] flex items-center justify-center text-[9px] font-mono transition ${
              captionsOn ? "text-[#0369A1] dark:text-[#49B0EA] font-bold" : "text-slate-400 dark:text-zinc-600 line-through"
            }`}
            title={captionsOn ? "Mute/hide captions" : "Show captions"}
          >
            CC
          </button>
          <button
            type="button"
            onClick={onToggleAudioMuted}
            className={`h-11 w-full rounded-lg border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] flex flex-col items-center justify-center text-[9px] font-mono gap-0.5 transition ${
              audioMuted ? "text-red-600 dark:text-red-400" : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            }`}
            title={audioMuted ? "Unmute audio" : "Mute audio"}
          >
            {audioMuted ? (
              <VolumeX className="w-3 h-3 text-red-600 dark:text-red-400" />
            ) : (
              <Music className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA]" />
            )}
            <span>A1</span>
          </button>
        </div>

        {/* Right Scrollable Tracks */}
        <div ref={scrollRef} className="flex-1 overflow-x-auto bg-[#F4F6F9] dark:bg-[#08090A]">
          <div
            ref={tracksRef}
            className="relative px-2 pt-1 pb-2"
            style={{ width: `${trackWidthPx}px`, minWidth: "100%" }}
          >
            {/* Time Ruler (Click & Drag Scrubbing) */}
            <div
              onPointerDown={startScrub}
              className="relative h-6 mb-1 cursor-ew-resize"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${(t / safeDur) * 100}%` }}
                  className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                >
                  <span className="font-mono text-[9px] text-slate-500 dark:text-zinc-500">
                    {String(Math.floor(t / 60)).padStart(2, "0")}:
                    {String(Math.floor(t % 60)).padStart(2, "0")}
                  </span>
                  <div className="w-px h-1.5 bg-slate-300 dark:bg-white/15" />
                </div>
              ))}
            </div>

            {/* V1 Filmstrip Track (Real video thumbnail strip) */}
            <div
              onPointerDown={startScrub}
              className={`relative h-10 rounded-md border border-slate-300 dark:border-white/[0.1] bg-slate-200 dark:bg-[#111315] overflow-hidden mb-1.5 flex cursor-pointer transition ${
                videoHidden ? "opacity-35" : ""
              }`}
            >
              {filmstripFrames.length > 0
                ? filmstripFrames.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt=""
                      draggable={false}
                      className="flex-1 h-full object-cover min-w-0 border-r border-black/25 last:border-r-0 pointer-events-none select-none"
                    />
                  ))
                : Array.from({ length: 14 }).map((_, i) =>
                    thumbnailUrl ? (
                      <img
                        key={i}
                        src={thumbnailUrl}
                        alt=""
                        draggable={false}
                        className="flex-1 h-full object-cover min-w-0 border-r border-black/25 last:border-r-0 pointer-events-none select-none opacity-80"
                      />
                    ) : (
                      <div
                        key={i}
                        className="flex-1 h-full border-r border-slate-300/60 dark:border-black/40 bg-gradient-to-b from-slate-200 via-slate-300/80 to-slate-200 dark:from-zinc-700/30 dark:via-zinc-800/40 dark:to-zinc-900/60"
                      />
                    )
                  )}
              {applyAutoTrim &&
                silences
                  .filter((s) => s.isCut)
                  .map((s) => (
                    <div
                      key={s.id}
                      style={{
                        left: `${(s.start / safeDur) * 100}%`,
                        width: `${Math.max(0.5, ((s.end - s.start) / safeDur) * 100)}%`,
                      }}
                      className="absolute inset-y-0 cut-hatch border-x border-red-500/60"
                    />
                  ))}
              {filmstripLoading && (
                <div
                  className="absolute inset-0 skeleton-shimmer opacity-45 pointer-events-none"
                  aria-hidden="true"
                />
              )}
            </div>

            {/* Caption Segment Track (Accent Pills + Marquee + Trim/Move) */}
            <div
              onPointerDown={words.length > 0 && captionsOn ? startMarquee : undefined}
              className="relative h-7 rounded-md bg-transparent overflow-hidden mb-1.5"
            >
              {words.length === 0 || !captionsOn ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenTextTab?.();
                  }}
                  className="w-full h-full rounded-md border border-dashed border-sky-600/40 bg-sky-600/[0.05] hover:bg-sky-600/[0.09] dark:border-[#49B0EA]/40 dark:bg-[#49B0EA]/[0.04] dark:hover:bg-[#49B0EA]/[0.08] px-2 flex items-center gap-2 text-left transition"
                >
                  <span className="px-1.5 py-0.5 rounded bg-sky-600/15 text-[#0369A1] dark:bg-[#49B0EA]/20 dark:text-[#49B0EA] font-mono-label text-[9px] font-semibold uppercase tracking-wider shrink-0">
                    captions
                  </span>
                  <span className="text-[10px] text-slate-600 dark:text-zinc-400 italic truncate">
                    select a layer, then generate in the Text tab
                  </span>
                </button>
              ) : (
                words.map((w) => {
                  const leftPct = (w.start / safeDur) * 100;
                  const widthPct = Math.max(0.8, ((w.end - w.start) / safeDur) * 100);
                  const isSelected = selectedWordIds.includes(w.id);
                  return (
                    <div
                      key={w.id}
                      onPointerDown={(e) => {
                        if (e.shiftKey) {
                          e.stopPropagation();
                          const next = isSelected
                            ? selectedWordIds.filter((id) => id !== w.id)
                            : [...selectedWordIds, w.id];
                          onSelectWords(next);
                          return;
                        }
                        onSeek(w.start);
                        startWordDrag(e, w, "move");
                      }}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className={`group absolute top-0.5 bottom-0.5 rounded-[4px] ${
                        widthPct >= 2 ? "px-1.5" : "px-0"
                      } text-[10px] font-medium flex items-center cursor-grab active:cursor-grabbing transition ${
                        w.isCut
                          ? "bg-red-100 border border-red-400/70 text-red-800 dark:bg-red-500/25 dark:border-red-500/40 dark:text-red-200 line-through"
                          : isSelected
                            ? "bg-[#0369A1] border border-slate-900 text-white ring-1 ring-[#0284C7] dark:bg-[#49B0EA]/45 dark:border-white dark:text-white dark:ring-[#49B0EA] z-10"
                            : widthPct >= 1.5
                              ? "bg-sky-100 border border-sky-400/70 text-sky-950 hover:bg-sky-200 dark:bg-[#0F2A3A]/90 dark:border-[#49B0EA]/55 dark:text-[#B9E6FD] dark:hover:bg-[#49B0EA]/30"
                              : "bg-sky-400/55 hover:bg-sky-500/75 dark:bg-[#49B0EA]/35 dark:hover:bg-[#49B0EA]/60"
                      }`}
                      title={`${w.text} (${w.start.toFixed(2)}s - ${w.end.toFixed(2)}s)`}
                    >
                      {/* Left Trim Handle */}
                      <div
                        onPointerDown={(e) => startWordDrag(e, w, "trim-left")}
                        className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-slate-900/25 dark:hover:bg-white/60 rounded-l"
                      />
                      {widthPct >= 2.2 && (
                        <span className="truncate pointer-events-none">{w.text}</span>
                      )}
                      {/* Right Trim Handle */}
                      <div
                        onPointerDown={(e) => startWordDrag(e, w, "trim-right")}
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-slate-900/25 dark:hover:bg-white/60 rounded-r"
                      />
                    </div>
                  );
                })
              )}

              {/* Drag-Marquee Selection Box */}
              {marquee && (
                <div
                  style={{
                    left: `${Math.min(marquee.startX, marquee.endX)}px`,
                    width: `${Math.abs(marquee.endX - marquee.startX)}px`,
                  }}
                  className="absolute top-0 bottom-0 bg-[#0284C7]/20 border border-[#0284C7] dark:bg-[#49B0EA]/20 dark:border-[#49B0EA] pointer-events-none z-20"
                />
              )}
            </div>

            {/* A1 Audio Waveform Track (Centered Mirrored Bars) */}
            <div
              onPointerDown={startScrub}
              className={`relative h-11 rounded-md bg-white dark:bg-[#0B0D0F] border border-slate-200 dark:border-white/[0.06] px-1 flex items-center gap-[1.5px] overflow-hidden cursor-pointer transition ${
                audioMuted ? "opacity-35" : waveformLoading ? "animate-pulse" : ""
              }`}
            >
              {waveformBars.map((h, i) => (
                <div
                  key={i}
                  style={{ height: `${h}%` }}
                  className="flex-1 bg-[#0284C7]/75 dark:bg-[#49B0EA]/80 rounded-full min-w-[1px]"
                />
              ))}
            </div>

            {/* Playhead */}
            <div
              style={{ left: `${playheadPct}%` }}
              className="absolute top-1 bottom-0 w-[1.5px] bg-[#0284C7] dark:bg-[#49B0EA] pointer-events-none z-30 shadow-[0_0_8px_rgba(2,132,199,0.45)] dark:shadow-[0_0_8px_rgba(73,176,234,0.5)]"
            >
              <div className="w-2.5 h-2.5 bg-[#0284C7] dark:bg-[#49B0EA] rotate-45 -translate-x-[4.5px] -translate-y-0.5 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Utility Bar */}
      <div className="h-8 px-4 border-t border-slate-200 dark:border-white/[0.06] bg-[#ECEFF4] dark:bg-[#0B0D0F] flex items-center justify-between text-slate-500 dark:text-zinc-500">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="hover:text-slate-900 dark:hover:text-white disabled:opacity-30 p-1 transition"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="hover:text-slate-900 dark:hover:text-white disabled:opacity-30 p-1 transition"
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            className="hover:text-slate-900 dark:hover:text-white p-1 transition"
            title="Razor Split at playhead (S)"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={selectedWordIds.length === 0}
            className="hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30 p-1 transition"
            title="Delete selected captions (Del)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden md:block font-mono-label text-[9px] tracking-[0.1em] text-slate-500 dark:text-zinc-500">
          SHIFT+CLICK / DRAG · MULTI-SELECT · S SPLIT · DEL · CTRL+Z/Y · HOME/END
        </div>
      </div>
    </div>
  );
};

export const MultiTrackTimeline = React.memo(MultiTrackTimelineInner);
