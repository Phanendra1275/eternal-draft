"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  Link2,
  Magnet,
  Maximize,
  Music2,
  Plus,
  Scissors,
  Sparkles,
  Subtitles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  buildCaptionSegments,
  formatMmSs,
  formatSmpte,
} from "@/lib/captionUtils";
import { getClipWaveformBars } from "@/lib/sfxEngine";
import {
  CaptionSettingsConfig,
  SfxClipItem,
  SilenceItem,
  TemplateRangeItem,
  WordItem,
} from "@/lib/types";
import { getTemplateDisplayName } from "@/templates/studio/types";

interface StudioSixTrackTimelineProps {
  duration: number;
  currentTime: number;
  fps?: number;
  mediaUrl?: string;
  words: WordItem[];
  silences: SilenceItem[];
  captionSettings: CaptionSettingsConfig;
  wordsPerLine: number;
  activeTemplateId: string;
  templateRanges: TemplateRangeItem[];
  selectedTemplateRangeId: string | null;
  sfxClips: SfxClipItem[];
  selectedSfxClipId: string | null;
  sfxMuted1: boolean;
  sfxMuted2: boolean;
  soundsOpen: boolean;
  selectedWordIds: string[];
  onSeek: (sec: number) => void;
  onAddLine: () => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onSelectWords: (ids: string[]) => void;
  onBeginWordDrag: () => void;
  onUpdateWords: (nextWords: WordItem[]) => void;
  onCreateTemplateRange: () => void;
  onSelectTemplateRange: (id: string | null) => void;
  onUpdateTemplateRange: (range: TemplateRangeItem) => void;
  onRemoveTemplateRange: (id: string) => void;
  onSelectSfxClip: (id: string | null) => void;
  onUpdateSfxClip: (clip: SfxClipItem) => void;
  onRemoveSfxClip: (id: string) => void;
  onToggleSfxMute: (track: 1 | 2) => void;
  onToggleSoundsDrawer: () => void;
}

const MiniWaveform: React.FC<{ seed: number }> = ({ seed }) => {
  const bars = useMemo(() => getClipWaveformBars(seed, 16), [seed]);
  return (
    <svg className="w-8 h-3 shrink-0 opacity-75" viewBox="0 0 32 12" preserveAspectRatio="none" aria-hidden="true">
      {bars.map((h, i) => {
        const bh = Math.max(2, (h / 100) * 11);
        return (
          <rect
            key={i}
            x={i * 2}
            y={(12 - bh) / 2}
            width={1.2}
            height={bh}
            rx={0.6}
            fill="currentColor"
          />
        );
      })}
    </svg>
  );
};

export const StudioSixTrackTimeline: React.FC<StudioSixTrackTimelineProps> = ({
  duration,
  currentTime,
  fps = 30,
  mediaUrl,
  words,
  silences,
  captionSettings,
  wordsPerLine,
  activeTemplateId,
  templateRanges,
  selectedTemplateRangeId,
  sfxClips,
  selectedSfxClipId,
  sfxMuted1,
  sfxMuted2,
  soundsOpen,
  selectedWordIds,
  onSeek,
  onAddLine,
  onSplitAtPlayhead,
  onDeleteSelected,
  onDuplicateSelected,
  onSelectWords,
  onBeginWordDrag,
  onUpdateWords,
  onCreateTemplateRange,
  onSelectTemplateRange,
  onUpdateTemplateRange,
  onRemoveTemplateRange,
  onSelectSfxClip,
  onUpdateSfxClip,
  onRemoveSfxClip,
  onToggleSfxMute,
  onToggleSoundsDrawer,
}) => {
  const safeDur = Math.max(1, duration || 1);
  const tracksRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [granularity, setGranularity] = useState<"word" | "line">("line");
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [linked, setLinked] = useState(true);
  const [pxPerSec, setPxPerSec] = useState(() => Math.max(32, Math.min(84, Math.round(720 / safeDur))));
  const [audioPeaks, setAudioPeaks] = useState<number[] | null>(null);

  useEffect(() => {
    if (!mediaUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(mediaUrl);
        if (!res.ok || cancelled) return;
        const buf = await res.arrayBuffer();
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const audioBuf = await ctx.decodeAudioData(buf);
        ctx.close().catch(() => {});
        if (cancelled) return;
        const ch = audioBuf.getChannelData(0);
        const samples = 220;
        const block = Math.max(1, Math.floor(ch.length / samples));
        const peaks: number[] = [];
        let maxP = 0.01;
        for (let i = 0; i < samples; i++) {
          let sum = 0;
          const start = i * block;
          const step = Math.max(1, Math.floor(block / 48));
          let count = 0;
          for (let j = 0; j < block && start + j < ch.length; j += step) {
            sum += ch[start + j] * ch[start + j];
            count++;
          }
          const rms = count ? Math.sqrt(sum / count) : 0;
          peaks.push(rms);
          if (rms > maxP) maxP = rms;
        }
        if (!cancelled) {
          setAudioPeaks(peaks.map((v) => Math.max(12, Math.min(96, Math.round((v / maxP) * 94)))));
        }
      } catch {
        // Fallback waveform
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mediaUrl]);

  const segments = useMemo(
    () =>
      buildCaptionSegments(words, {
        captionSettings,
        fallbackWordsPerLine: wordsPerLine,
        includeCut: true,
      }),
    [words, captionSettings, wordsPerLine]
  );

  const trackWidthPx = Math.max(620, Math.round(safeDur * pxPerSec));
  const playheadPct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  const ticks = useMemo(() => {
    const step = pxPerSec >= 110 ? 1 : pxPerSec >= 55 ? 2 : 5;
    const out: number[] = [];
    for (let t = 0; t <= safeDur; t += step) out.push(t);
    return out;
  }, [safeDur, pxPerSec]);

  const waveformBars = useMemo(() => {
    const count = Math.min(340, Math.max(120, Math.round(trackWidthPx / 4)));
    return Array.from({ length: count }).map((_, i) => {
      const t = (i / count) * safeDur;
      if (silences.some((s) => s.isCut && t >= s.start && t <= s.end)) return 10;
      if (audioPeaks && audioPeaks.length) {
        return audioPeaks[Math.min(audioPeaks.length - 1, Math.floor((i / count) * audioPeaks.length))];
      }
      const v = Math.abs(Math.sin(i * 0.65) * 0.52 + Math.cos(i * 1.45) * 0.34);
      return Math.round(18 + v * 74);
    });
  }, [trackWidthPx, safeDur, silences, audioPeaks]);

  const fitTimelineToView = () => {
    const w = scrollRef.current?.clientWidth ?? 640;
    setPxPerSec(Math.max(14, Math.min(180, Math.floor((w - 16) / safeDur))));
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
  };

  const dragRef = useRef<{
    kind:
      | "scrub"
      | "word-move"
      | "word-left"
      | "word-right"
      | "sfx-move"
      | "sfx-right"
      | "tpl-move"
      | "tpl-left"
      | "tpl-right";
    wordId?: string;
    sfxClip?: SfxClipItem;
    tplRange?: TemplateRangeItem;
    startClientX: number;
    origStart: number;
    origEnd: number;
    snapshot: WordItem[];
    rect: DOMRect;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const w = Math.max(1, d.rect.width);
      if (d.kind === "scrub") {
        const r = Math.max(0, Math.min(1, (e.clientX - d.rect.left) / w));
        onSeek(r * safeDur);
        return;
      }
      const dt = ((e.clientX - d.startClientX) / w) * safeDur;

      if (d.kind === "tpl-move" && d.tplRange) {
        const dur = d.origEnd - d.origStart;
        const ns = Math.max(0, Math.min(safeDur - dur, d.origStart + dt));
        onUpdateTemplateRange({ ...d.tplRange, start: Number(ns.toFixed(2)), end: Number((ns + dur).toFixed(2)) });
        return;
      }
      if (d.kind === "tpl-left" && d.tplRange) {
        const ns = Math.max(0, Math.min(d.origEnd - 0.5, d.origStart + dt));
        onUpdateTemplateRange({ ...d.tplRange, start: Number(ns.toFixed(2)) });
        return;
      }
      if (d.kind === "tpl-right" && d.tplRange) {
        const ne = Math.min(safeDur, Math.max(d.origStart + 0.5, d.origEnd + dt));
        onUpdateTemplateRange({ ...d.tplRange, end: Number(ne.toFixed(2)) });
        return;
      }

      if (d.kind === "sfx-move" && d.sfxClip) {
        const nextStart = Math.max(0, Math.min(safeDur - d.sfxClip.duration, d.origStart + dt));
        onUpdateSfxClip({ ...d.sfxClip, start: Number(nextStart.toFixed(2)) });
        return;
      }
      if (d.kind === "sfx-right" && d.sfxClip) {
        const nextDur = Math.max(0.1, Math.min(safeDur - d.origStart, d.origEnd - d.origStart + dt));
        onUpdateSfxClip({ ...d.sfxClip, duration: Number(nextDur.toFixed(2)) });
        return;
      }

      if (!d.wordId) return;
      const snap = (t: number) => {
        if (!snapEnabled) return t;
        const thresh = 7 / pxPerSec;
        return Math.abs(t - currentTime) < thresh ? currentTime : t;
      };
      onUpdateWords(
        d.snapshot.map((word) => {
          if (word.id !== d.wordId) return word;
          if (d.kind === "word-left") {
            const ns = Math.max(0, Math.min(d.origEnd - 0.08, snap(d.origStart + dt)));
            return { ...word, start: Number(ns.toFixed(3)) };
          }
          if (d.kind === "word-right") {
            const ne = Math.min(safeDur, Math.max(d.origStart + 0.08, snap(d.origEnd + dt)));
            return { ...word, end: Number(ne.toFixed(3)) };
          }
          const dur = d.origEnd - d.origStart;
          const ns = Math.max(0, Math.min(safeDur - dur, snap(d.origStart + dt)));
          return { ...word, start: Number(ns.toFixed(3)), end: Number((ns + dur).toFixed(3)) };
        })
      );
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  });

  const startScrub = (e: React.PointerEvent) => {
    if (!tracksRef.current) return;
    const rect = tracksRef.current.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))) * safeDur);
    dragRef.current = {
      kind: "scrub",
      startClientX: e.clientX,
      origStart: 0,
      origEnd: 0,
      snapshot: words,
      rect,
    };
  };

  const activeRange = templateRanges.find((r) => r.id === selectedTemplateRangeId) ?? null;

  return (
    <section className="h-full w-full bg-[#11131A] flex flex-col select-none overflow-hidden">
      {/* Row 1 — Edit Toolbar (h-9) */}
      <div className="h-9 px-2.5 border-b border-white/[0.06] bg-[#11131A] flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto ed-no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex rounded-full border border-white/[0.08] bg-[#171A24] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setGranularity("word")}
              className={`px-2.5 py-0.5 rounded-full font-bold transition ${
                granularity === "word"
                  ? "bg-[#2563EB] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              WORD
            </button>
            <button
              type="button"
              onClick={() => setGranularity("line")}
              className={`px-2.5 py-0.5 rounded-full font-bold transition ${
                granularity === "line"
                  ? "bg-[#2563EB] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              LINE
            </button>
          </div>

          <button
            type="button"
            onClick={onAddLine}
            className="h-6 px-2.5 rounded-full border border-white/[0.08] bg-[#171A24] hover:bg-[#1E2230] text-[10.5px] font-medium text-zinc-200 flex items-center gap-1 transition"
          >
            <Plus className="w-3 h-3" strokeWidth={1.75} />
            <span>Line</span>
          </button>

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split at playhead (S)"
            className="w-6 h-6 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Scissors className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 1 / fps))}
            title="-1 frame"
            className="w-6 h-6 rounded hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <ChevronLeft className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(safeDur, currentTime + 1 / fps))}
            title="+1 frame"
            className="w-6 h-6 rounded hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <ChevronRight className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={selectedWordIds.length === 0 && !selectedSfxClipId}
            title="Delete selected"
            className="w-6 h-6 rounded hover:bg-white/[0.08] disabled:opacity-35 text-zinc-300 hover:text-red-400 flex items-center justify-center transition"
          >
            <Trash2 className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            disabled={selectedWordIds.length === 0}
            title="Duplicate selected"
            className="w-6 h-6 rounded hover:bg-white/[0.08] disabled:opacity-35 text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Copy className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((s) => !s)}
            title="Magnetic snap"
            className={`w-[26px] h-[26px] rounded-full flex items-center justify-center transition ${
              snapEnabled
                ? "bg-[#2563EB] text-white shadow-[0_0_10px_rgba(37,99,235,0.5)]"
                : "bg-[#171A24] text-zinc-400 hover:text-white"
            }`}
          >
            <Magnet className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setLinked((l) => !l)}
            title="Ripple / link tracks"
            className={`w-[26px] h-[26px] rounded-full flex items-center justify-center transition ${
              linked
                ? "bg-[#2563EB] text-white shadow-[0_0_10px_rgba(37,99,235,0.5)]"
                : "bg-[#171A24] text-zinc-400 hover:text-white"
            }`}
          >
            <Link2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Right: ZoomOut + slider + ZoomIn + fit timeline */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.max(14, z - 15))}
            className="text-zinc-400 hover:text-white"
            title="Zoom out"
          >
            <ZoomOut className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
          <input
            type="range"
            min={14}
            max={180}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="w-20 h-1 appearance-none rounded-full bg-white/[0.16] accent-[#2563EB] cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-0"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.min(180, z + 15))}
            className="text-zinc-400 hover:text-white"
            title="Zoom in"
          >
            <ZoomIn className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={fitTimelineToView}
            title="Fit entire timeline in view"
            className="text-zinc-400 hover:text-white ml-0.5"
          >
            <Maximize className="w-[13px] h-[13px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Row 2 — Template Range Bar & Sounds New Trigger (h-8) */}
      <div className="h-8 px-2.5 border-b border-white/[0.06] bg-[#11131A] flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-300 shrink-0">
            <Sparkles className="w-3 h-3 text-[#60A5FA]" strokeWidth={1.75} />
            Templates
          </span>
          <button
            type="button"
            onClick={onCreateTemplateRange}
            className="h-5 px-2 rounded border border-white/[0.1] bg-[#171A24] hover:bg-[#1E2230] text-[10px] font-medium text-zinc-200 flex items-center gap-1 shrink-0 transition"
            title="Split / create a draggable template range at playhead"
          >
            <Plus className="w-2.5 h-2.5" strokeWidth={2} />
            <span>Range</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTemplateRange(null)}
            className="inline-flex items-center gap-1.5 text-[10.5px] text-zinc-400 hover:text-zinc-200 truncate"
            title="Click to switch back to whole-video template editing"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
            <span className="font-semibold text-white">
              {activeRange
                ? `${getTemplateDisplayName(activeRange.templateId)} (${formatMmSs(activeRange.start)}–${formatMmSs(activeRange.end)})`
                : `${getTemplateDisplayName(activeTemplateId)}`}
            </span>
            <span>{activeRange ? "selected" : "whole video"}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10.5px] font-mono text-zinc-400 tabular-nums hidden sm:inline">
            {formatMmSs(currentTime)} / {formatMmSs(safeDur)}
          </span>
          <button
            type="button"
            onClick={onToggleSoundsDrawer}
            className={`bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition shrink-0 shadow-[0_0_16px_rgba(37,99,235,0.48)] ${
              soundsOpen ? "ring-2 ring-[#3B82F6]/70 shadow-[0_0_20px_rgba(59,130,246,0.7)]" : ""
            }`}
          >
            <Volume2 className="w-3 h-3" strokeWidth={1.75} />
            <span>Sounds</span>
            <span className="px-1 rounded bg-white text-[#2563EB] text-[8.5px] font-extrabold leading-tight">
              New
            </span>
          </button>
        </div>
      </div>

      {/* Row 3 — 6-Track Scrollable Timeline */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sticky Track Headers Column (w-[96px]) */}
        <div className="w-[96px] shrink-0 border-r border-white/[0.07] bg-[#11131A] px-2 py-1 flex flex-col justify-between text-[10.5px] text-zinc-400 z-10">
          <div className="h-[20px] flex items-center font-mono text-[11.5px] font-bold text-white tabular-nums tracking-tight">
            {formatSmpte(currentTime, fps)}
          </div>
          <div className="h-[20px] flex items-center gap-1.5 text-zinc-300">
            <Sparkles className="w-3 h-3 text-orange-400 shrink-0" strokeWidth={1.75} />
            <span>Templates</span>
          </div>
          <div className="h-[24px] flex items-center gap-1.5 text-amber-300 font-medium">
            <Subtitles className="w-3 h-3 shrink-0" strokeWidth={1.75} />
            <span>Captions</span>
          </div>
          <div className="h-[24px] flex items-center gap-1.5 text-blue-300 font-medium">
            <Film className="w-3 h-3 shrink-0" strokeWidth={1.75} />
            <span>Video 1</span>
          </div>
          <div className="h-[28px] flex items-center gap-1.5 text-emerald-300 font-medium">
            <Volume2 className="w-3 h-3 shrink-0" strokeWidth={1.75} />
            <span>Audio 1</span>
          </div>
          <div className="h-[22px] flex items-center justify-between text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Music2 className="w-3 h-3 shrink-0" strokeWidth={1.75} />
              <span>SFX 1</span>
            </span>
            <button
              type="button"
              onClick={() => onToggleSfxMute(1)}
              className="hover:text-white"
              title={sfxMuted1 ? "Unmute SFX 1" : "Mute SFX 1"}
            >
              {sfxMuted1 ? (
                <VolumeX className="w-3 h-3 text-red-400" strokeWidth={1.75} />
              ) : (
                <Volume2 className="w-3 h-3" strokeWidth={1.75} />
              )}
            </button>
          </div>
          <div className="h-[22px] flex items-center justify-between text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Music2 className="w-3 h-3 shrink-0" strokeWidth={1.75} />
              <span>SFX 2</span>
            </span>
            <button
              type="button"
              onClick={() => onToggleSfxMute(2)}
              className="hover:text-white"
              title={sfxMuted2 ? "Unmute SFX 2" : "Mute SFX 2"}
            >
              {sfxMuted2 ? (
                <VolumeX className="w-3 h-3 text-red-400" strokeWidth={1.75} />
              ) : (
                <Volume2 className="w-3 h-3" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        {/* Right Scrollable Tracks Area */}
        <div ref={scrollRef} className="flex-1 overflow-x-auto overflow-y-hidden bg-[#0D0F15]">
          <div
            ref={tracksRef}
            style={{ width: `${trackWidthPx}px`, minWidth: "100%" }}
            className="relative flex flex-col justify-between h-full py-1"
          >
            {/* Ruler with crisp multi-level sub-tick marks */}
            <div onPointerDown={startScrub} className="h-[22px] relative border-b border-white/[0.06] cursor-ew-resize overflow-hidden">
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${(t / safeDur) * 100}%` }}
                  className="absolute inset-y-0 flex flex-col justify-between pointer-events-none"
                >
                  <span className="pl-1 font-mono text-[8.5px] text-zinc-400 tabular-nums whitespace-nowrap">
                    00:{String(Math.floor(t / 60)).padStart(2, "0")}:{String(Math.floor(t % 60)).padStart(2, "0")}{pxPerSec >= 55 ? ":00" : ""}
                  </span>
                  <span className="w-px h-2 bg-white/35" />
                </div>
              ))}
              {/* Subtle minor ticks across full ruler */}
              <div
                className="absolute inset-x-0 bottom-0 h-1 pointer-events-none opacity-35"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, rgba(255,255,255,0.45) 0, rgba(255,255,255,0.45) 1px, transparent 1px, transparent 8px)",
                }}
              />
            </div>

            {/* Track 1: Ranged Templates Track */}
            <div
              onClick={() => onSelectTemplateRange(null)}
              className="h-[20px] relative"
            >
              {templateRanges.length === 0 ? (
                <div className="absolute inset-x-0 top-0.5 bottom-0.5 rounded bg-white/[0.04] border border-white/[0.08] px-2 flex items-center text-[9.5px] text-zinc-400">
                  <span className="truncate">{getTemplateDisplayName(activeTemplateId)} · whole video</span>
                </div>
              ) : (
                templateRanges.map((r) => {
                  const isSel = selectedTemplateRangeId === r.id;
                  const leftPct = (r.start / safeDur) * 100;
                  const widthPct = Math.max(2.5, ((r.end - r.start) / safeDur) * 100);
                  return (
                    <div
                      key={r.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTemplateRange(r.id);
                      }}
                      onPointerDown={(e) => {
                        if (!tracksRef.current) return;
                        e.stopPropagation();
                        onSelectTemplateRange(r.id);
                        dragRef.current = {
                          kind: "tpl-move",
                          tplRange: r,
                          startClientX: e.clientX,
                          origStart: r.start,
                          origEnd: r.end,
                          snapshot: words,
                          rect: tracksRef.current.getBoundingClientRect(),
                        };
                      }}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className={`group absolute top-0.5 bottom-0.5 rounded px-1.5 flex items-center justify-between text-[9.5px] font-semibold cursor-grab overflow-hidden border transition ${
                        isSel
                          ? "bg-orange-500/45 border-white text-white ring-1 ring-white z-10"
                          : "bg-orange-500/25 border-orange-400/60 text-orange-200 hover:bg-orange-500/35"
                      }`}
                    >
                      <div
                        onPointerDown={(e) => {
                          if (!tracksRef.current) return;
                          e.stopPropagation();
                          dragRef.current = {
                            kind: "tpl-left",
                            tplRange: r,
                            startClientX: e.clientX,
                            origStart: r.start,
                            origEnd: r.end,
                            snapshot: words,
                            rect: tracksRef.current.getBoundingClientRect(),
                          };
                        }}
                        className="absolute left-0 inset-y-0 w-1.5 cursor-ew-resize"
                      />
                      <span className="truncate pointer-events-none">
                        {getTemplateDisplayName(r.templateId)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveTemplateRange(r.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 hover:text-white ml-1 shrink-0"
                        title="Remove template range"
                      >
                        <X className="w-2.5 h-2.5" strokeWidth={2} />
                      </button>
                      <div
                        onPointerDown={(e) => {
                          if (!tracksRef.current) return;
                          e.stopPropagation();
                          dragRef.current = {
                            kind: "tpl-right",
                            tplRange: r,
                            startClientX: e.clientX,
                            origStart: r.start,
                            origEnd: r.end,
                            snapshot: words,
                            rect: tracksRef.current.getBoundingClientRect(),
                          };
                        }}
                        className="absolute right-0 inset-y-0 w-1.5 cursor-ew-resize"
                      />
                    </div>
                  );
                })
              )}
            </div>

            {/* Track 2: Captions (Warm Amber-Orange #C26A1B) */}
            <div className="h-[24px] relative">
              {granularity === "line"
                ? segments.map((seg) => {
                    const leftPct = (seg.start / safeDur) * 100;
                    const widthPct = Math.max(1.2, ((seg.end - seg.start) / safeDur) * 100);
                    const label = seg.words.map((w) => w.text).join(" ");
                    const isSel = seg.words.some((w) => selectedWordIds.includes(w.id));
                    return (
                      <div
                        key={seg.key}
                        onClick={() => {
                          onSelectSfxClip(null);
                          onSelectWords(seg.words.map((w) => w.id));
                          onSeek(seg.start);
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-0.5 bottom-0.5 rounded-[4px] px-1.5 flex items-center text-[10.5px] font-semibold text-white cursor-pointer truncate transition border bg-gradient-to-b ${
                          isSel
                            ? "from-[#F59E0B] to-[#D97706] border-white ring-2 ring-white/90 shadow-[0_0_12px_rgba(245,158,11,0.5)] z-10"
                            : "from-[#EA8A24] to-[#C86414] border-[#FBBF24]/45 hover:from-[#F59E0B] hover:to-[#D97706] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                        }`}
                        title={label}
                      >
                        <span className="truncate">{label}</span>
                      </div>
                    );
                  })
                : words.map((w) => {
                    const leftPct = (w.start / safeDur) * 100;
                    const widthPct = Math.max(0.9, ((w.end - w.start) / safeDur) * 100);
                    const isSel = selectedWordIds.includes(w.id);
                    return (
                      <div
                        key={w.id}
                        onPointerDown={(e) => {
                          if (!tracksRef.current) return;
                          e.stopPropagation();
                          onBeginWordDrag();
                          onSelectSfxClip(null);
                          onSelectWords([w.id]);
                          onSeek(w.start);
                          dragRef.current = {
                            kind: "word-move",
                            wordId: w.id,
                            startClientX: e.clientX,
                            origStart: w.start,
                            origEnd: w.end,
                            snapshot: words,
                            rect: tracksRef.current.getBoundingClientRect(),
                          };
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`group absolute top-0.5 bottom-0.5 rounded-[3px] px-1 flex items-center text-[10px] font-semibold cursor-grab active:cursor-grabbing truncate border bg-gradient-to-b ${
                          w.isCut
                            ? "from-red-500/50 to-red-600/40 border-red-400/50 text-red-100 line-through"
                            : isSel
                              ? "from-[#F59E0B] to-[#D97706] border-white ring-2 ring-white/90 shadow-[0_0_12px_rgba(245,158,11,0.5)] text-white z-10"
                              : "from-[#EA8A24] to-[#C86414] border-[#FBBF24]/45 hover:from-[#F59E0B] hover:to-[#D97706] text-white"
                        }`}
                      >
                        <div
                          onPointerDown={(e) => {
                            if (!tracksRef.current) return;
                            e.stopPropagation();
                            onBeginWordDrag();
                            dragRef.current = {
                              kind: "word-left",
                              wordId: w.id,
                              startClientX: e.clientX,
                              origStart: w.start,
                              origEnd: w.end,
                              snapshot: words,
                              rect: tracksRef.current.getBoundingClientRect(),
                            };
                          }}
                          className="absolute left-0 inset-y-0 w-1 cursor-ew-resize"
                        />
                        <span className="truncate pointer-events-none">{w.text}</span>
                        <div
                          onPointerDown={(e) => {
                            if (!tracksRef.current) return;
                            e.stopPropagation();
                            onBeginWordDrag();
                            dragRef.current = {
                              kind: "word-right",
                              wordId: w.id,
                              startClientX: e.clientX,
                              origStart: w.start,
                              origEnd: w.end,
                              snapshot: words,
                              rect: tracksRef.current.getBoundingClientRect(),
                            };
                          }}
                          className="absolute right-0 inset-y-0 w-1 cursor-ew-resize"
                        />
                      </div>
                    );
                  })}
            </div>

            {/* Track 3: Video 1 (Smooth Steel-Blue Glossy Bar) */}
            <div onPointerDown={startScrub} className="h-[24px] relative cursor-pointer">
              <div className="absolute inset-x-0 top-0.5 bottom-0.5 rounded bg-gradient-to-b from-[#6CA3DA]/85 to-[#4478B0]/90 border border-[#93C5FD]/40 px-2 flex items-center text-[10.5px] font-semibold text-white gap-1.5 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
                <Film className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span>Video</span>
              </div>
            </div>

            {/* Track 4: Audio 1 (Authentic Dual-Color Mirrored Green + White Core Waveform) */}
            <div onPointerDown={startScrub} className="h-[30px] relative rounded bg-[#0B3B2B] border border-[#34D399]/35 cursor-pointer flex items-center gap-[1.5px] px-0.5 overflow-hidden">
              <span className="absolute left-1.5 z-20 px-1.5 py-[1px] rounded bg-black/55 text-[9px] font-semibold text-emerald-100 pointer-events-none inline-flex items-center gap-1">
                <Volume2 className="w-2.5 h-2.5" strokeWidth={1.75} />
                Audio
              </span>
              {waveformBars.map((h, i) => (
                <div
                  key={i}
                  className="flex-1 min-w-[1px] h-full flex items-center justify-center relative"
                >
                  {/* Soft emerald outer peak */}
                  <div
                    style={{ height: `${Math.min(96, h)}%` }}
                    className="w-full rounded-full bg-[#4ADE80]/80"
                  />
                  {/* Crisp pure-white inner peak core */}
                  <div
                    style={{ height: `${Math.max(10, Math.round(h * 0.56))}%` }}
                    className="absolute w-full rounded-full bg-white/90"
                  />
                </div>
              ))}
            </div>

            {/* Tracks 5 & 6: SFX 1 & SFX 2 with Mini Waveform + Trim/Drag/Delete */}
            {([1, 2] as const).map((trackNum) => {
              const muted = trackNum === 1 ? sfxMuted1 : sfxMuted2;
              return (
                <div
                  key={trackNum}
                  onClick={() => onSelectSfxClip(null)}
                  className={`h-[22px] relative bg-white/[0.015] rounded ${muted ? "opacity-35" : ""}`}
                >
                  {sfxClips
                    .filter((c) => c.track === trackNum)
                    .map((clip) => {
                      const isSel = selectedSfxClipId === clip.id;
                      const seed = clip.name.length + clip.soundId.charCodeAt(0);
                      return (
                        <div
                          key={clip.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectSfxClip(clip.id);
                          }}
                          onPointerDown={(e) => {
                            if (!tracksRef.current) return;
                            e.stopPropagation();
                            onSelectSfxClip(clip.id);
                            dragRef.current = {
                              kind: "sfx-move",
                              sfxClip: clip,
                              startClientX: e.clientX,
                              origStart: clip.start,
                              origEnd: clip.start + clip.duration,
                              snapshot: words,
                              rect: tracksRef.current.getBoundingClientRect(),
                            };
                          }}
                          style={{
                            left: `${(clip.start / safeDur) * 100}%`,
                            width: `${Math.max(3.5, (clip.duration / safeDur) * 100)}%`,
                            backgroundColor: clip.color,
                          }}
                          className={`group absolute top-0.5 bottom-0.5 rounded px-1.5 flex items-center gap-1 text-[9px] font-bold text-white cursor-grab overflow-hidden border transition ${
                            isSel ? "border-white ring-1 ring-white z-10" : "border-white/25"
                          }`}
                        >
                          <MiniWaveform seed={seed} />
                          <span className="truncate flex-1 pointer-events-none">{clip.name}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveSfxClip(clip.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 hover:text-black/80 shrink-0"
                            title="Delete SFX clip"
                          >
                            <X className="w-2.5 h-2.5" strokeWidth={2.5} />
                          </button>
                          <div
                            onPointerDown={(e) => {
                              if (!tracksRef.current) return;
                              e.stopPropagation();
                              dragRef.current = {
                                kind: "sfx-right",
                                sfxClip: clip,
                                startClientX: e.clientX,
                                origStart: clip.start,
                                origEnd: clip.start + clip.duration,
                                snapshot: words,
                                rect: tracksRef.current.getBoundingClientRect(),
                              };
                            }}
                            className="absolute right-0 inset-y-0 w-1.5 cursor-ew-resize"
                          />
                        </div>
                      );
                    })}
                </div>
              );
            })}

            {/* Red Vertical Playhead Needle */}
            <div
              style={{ left: `${playheadPct}%` }}
              className="absolute top-0 bottom-0 w-[1.5px] bg-[#EF4444] pointer-events-none z-30 shadow-[0_0_8px_rgba(239,68,68,0.6)]"
            >
              <div className="w-2.5 h-2.5 rounded-full bg-[#EF4444] -translate-x-[4px] -translate-y-0.5" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
