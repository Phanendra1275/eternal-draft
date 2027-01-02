"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Film,
  Layers,
  Link2,
  Magnet,
  Maximize2,
  Plus,
  Scissors,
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

const CaptionsTrackIcon: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="3" width="12" height="10" rx="2" />
    <path d="M5 7h2.5M6.25 7v3.2" />
    <path d="M9.7 9.9c0-1.1 1.6-1.1 1.6 0M9.7 7.6h.01" />
  </svg>
);

const SplitLinesSwapIcon: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.2" y="2.5" width="3.8" height="4.8" rx="0.9" />
    <rect x="8.2" y="2.5" width="3.8" height="4.8" rx="0.9" />
    <path d="M12.2 10.5H8.5v2.3" />
    <path d="M10.8 8.8l1.7 1.7-1.7 1.7" />
    <path d="M3.8 10.5h2.2" />
    <rect x="2.2" y="9.8" width="3.2" height="3.2" rx="0.8" />
  </svg>
);

const ContinuousWaveformSvg: React.FC<{ bars: number[] }> = ({ bars }) => {
  const count = Math.min(260, Math.max(120, bars.length));
  const step = 1000 / count;
  const barW = Math.max(1.4, step * 0.56);
  return (
    <svg
      viewBox="0 0 1000 100"
      preserveAspectRatio="none"
      className="w-full h-full block pointer-events-none"
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => {
        const srcIdx = Math.min(bars.length - 1, Math.floor((i / count) * bars.length));
        const raw = bars[srcIdx] ?? 24;
        // Authentic sharp vocal-burst peak envelope variation
        const spike = 0.45 + 0.55 * Math.abs(Math.sin(i * 1.37 + srcIdx * 0.41));
        const h = Math.max(8, Math.min(92, raw * spike));
        const core = Math.max(4, h * 0.52);
        const x = i * step;
        return (
          <g key={i}>
            <rect
              x={x}
              y={(100 - h) / 2}
              width={barW}
              height={h}
              rx={barW / 2}
              fill="#4ADE80"
              fillOpacity="0.9"
            />
            <rect
              x={x}
              y={(100 - core) / 2}
              width={barW}
              height={core}
              rx={barW / 2}
              fill="#FFFFFF"
              fillOpacity="0.95"
            />
          </g>
        );
      })}
    </svg>
  );
};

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
    const step = pxPerSec >= 110 ? 1 : pxPerSec >= 34 ? 2 : 5;
    const out: number[] = [];
    for (let t = 0; t <= safeDur; t += step) out.push(t);
    return out;
  }, [safeDur, pxPerSec]);

  const waveformBars = useMemo(() => {
    const count = Math.min(520, Math.max(220, Math.round(trackWidthPx / 2.2)));
    return Array.from({ length: count }).map((_, i) => {
      const t = (i / count) * safeDur;
      if (silences.some((s) => s.isCut && t >= s.start && t <= s.end)) return 8;
      if (audioPeaks && audioPeaks.length) {
        const rawIdx = (i / count) * (audioPeaks.length - 1);
        const lo = Math.floor(rawIdx);
        const hi = Math.min(audioPeaks.length - 1, lo + 1);
        const frac = rawIdx - lo;
        const base = audioPeaks[lo] * (1 - frac) + audioPeaks[hi] * frac;
        const micro = 0.72 + Math.abs(Math.sin(i * 1.9 + lo * 0.7)) * 0.34;
        return Math.max(10, Math.min(98, Math.round(base * micro)));
      }
      const env = 0.55 + 0.4 * Math.sin(i * 0.14);
      const v = Math.abs(Math.sin(i * 0.85) * 0.5 + Math.cos(i * 2.15) * 0.35 + Math.sin(i * 3.7) * 0.15);
      return Math.round(14 + v * env * 82);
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
  const zoomFillPct = Math.round(((pxPerSec - 14) / (180 - 14)) * 100);

  return (
    <section className="h-full w-full bg-[#11131A] flex flex-col select-none overflow-hidden">
      {/* Row 1 — Edit Toolbar (Matches Reference Grouped Capsules 1:1) */}
      <div className="h-10 px-2.5 border-b border-white/[0.06] bg-[#11131A] flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto ed-no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          {/* Capsule 1: WORD | LINE */}
          <div className="flex items-center h-8 rounded-full border border-white/[0.08] bg-[#151822] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setGranularity("word")}
              className={`h-full px-2.5 rounded-full font-bold transition ${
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
              className={`h-full px-2.5 rounded-full font-bold transition ${
                granularity === "line"
                  ? "bg-[#2563EB] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              LINE
            </button>
          </div>

          {/* Capsule 2: + Line */}
          <button
            type="button"
            onClick={onAddLine}
            className="h-8 px-3 rounded-full border border-white/[0.08] bg-[#151822] hover:bg-[#1E2230] text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5 text-zinc-300" strokeWidth={1.75} />
            <span>Line</span>
          </button>

          {/* Capsule 3: Split, Nudge, Delete | Reflow | Magnet, Link */}
          <div className="flex items-center h-8 rounded-full border border-white/[0.08] bg-[#151822] px-1.5 gap-0.5">
            <button
              type="button"
              onClick={onSplitAtPlayhead}
              title="Split at playhead (S)"
              className="w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center transition"
            >
              <Scissors className="w-[14px] h-[14px]" strokeWidth={1.65} />
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.max(0, currentTime - 1 / fps))}
              title="-1 frame"
              className="w-6 h-7 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition"
            >
              <ChevronLeft className="w-[14px] h-[14px]" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.min(safeDur, currentTime + 1 / fps))}
              title="+1 frame"
              className="w-6 h-7 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition"
            >
              <ChevronRight className="w-[14px] h-[14px]" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              disabled={selectedWordIds.length === 0 && !selectedSfxClipId}
              title="Delete selected"
              className="w-7 h-7 rounded-md hover:bg-white/[0.08] disabled:opacity-35 text-zinc-300 hover:text-red-400 flex items-center justify-center transition"
            >
              <Trash2 className="w-[14px] h-[14px]" strokeWidth={1.65} />
            </button>

            <span className="w-px h-4 bg-white/[0.1] mx-1 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={onDuplicateSelected}
              disabled={selectedWordIds.length === 0}
              title="Duplicate / split selected caption"
              className="w-7 h-7 rounded-md hover:bg-white/[0.08] disabled:opacity-45 text-zinc-300 hover:text-white flex items-center justify-center transition"
            >
              <SplitLinesSwapIcon className="w-[15px] h-[15px]" />
            </button>

            <div className="flex items-center gap-1 pl-1 pr-0.5">
              <button
                type="button"
                onClick={() => setSnapEnabled((s) => !s)}
                title="Magnetic snap"
                className={`w-[26px] h-[26px] rounded-[7px] flex items-center justify-center transition ${
                  snapEnabled
                    ? "bg-[#2563EB] text-white"
                    : "bg-white/[0.04] text-zinc-400 hover:text-white"
                }`}
              >
                <Magnet className="w-[14px] h-[14px] rotate-45" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={() => setLinked((l) => !l)}
                title="Ripple / link tracks"
                className={`w-[26px] h-[26px] rounded-[7px] flex items-center justify-center transition ${
                  linked
                    ? "bg-[#2563EB] text-white"
                    : "bg-white/[0.04] text-zinc-400 hover:text-white"
                }`}
              >
                <Link2 className="w-[14px] h-[14px]" strokeWidth={1.85} />
              </button>
            </div>
          </div>
        </div>

        {/* Right Capsule: ZoomOut + blue-filled slider + ZoomIn + fit timeline */}
        <div className="flex items-center h-8 rounded-full border border-white/[0.08] bg-[#151822] px-2.5 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.max(14, z - 15))}
            className="text-zinc-400 hover:text-white transition"
            title="Zoom out"
          >
            <ZoomOut className="w-[13px] h-[13px]" strokeWidth={1.75} />
          </button>
          <input
            type="range"
            min={14}
            max={180}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            style={{
              background: `linear-gradient(to right, #2563EB 0%, #2563EB ${zoomFillPct}%, rgba(255,255,255,0.16) ${zoomFillPct}%, rgba(255,255,255,0.16) 100%)`,
            }}
            className="w-20 h-[3px] appearance-none rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-0"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.min(180, z + 15))}
            className="text-zinc-400 hover:text-white transition"
            title="Zoom in"
          >
            <ZoomIn className="w-[13px] h-[13px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={fitTimelineToView}
            title="Fit entire timeline in view"
            className="text-zinc-400 hover:text-white ml-0.5 transition"
          >
            <Maximize2 className="w-[12.5px] h-[12.5px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Row 2 — Template Range Bar & Sounds New Trigger (h-9) */}
      <div className="h-9 px-2.5 border-b border-white/[0.06] bg-[#11131A] flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200 shrink-0">
            <Layers className="w-3.5 h-3.5 text-[#3B82F6]" strokeWidth={1.75} />
            Templates
          </span>
          <button
            type="button"
            onClick={onCreateTemplateRange}
            className="h-6 px-2.5 rounded-full border border-white/[0.1] bg-[#151822] hover:bg-[#1E2230] text-[10.5px] font-medium text-zinc-200 flex items-center gap-1 shrink-0 transition"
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
            <span className="w-2 h-2 rounded-full bg-[#FDBA74] shrink-0" />
            <span className="font-semibold text-white">
              {activeRange
                ? `${getTemplateDisplayName(activeRange.templateId)} (${formatMmSs(activeRange.start)}–${formatMmSs(activeRange.end)})`
                : `${getTemplateDisplayName(activeTemplateId)}`}
            </span>
            <span className="text-zinc-500">·</span>
            <span>{activeRange ? "selected" : "whole video"}</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-[10.5px] font-mono text-zinc-400 tabular-nums hidden sm:inline">
            {formatMmSs(currentTime)} / {formatMmSs(safeDur)}
          </span>
          <button
            type="button"
            onClick={onToggleSoundsDrawer}
            className={`bg-[#2563EB] hover:bg-[#1D4ED8] text-white h-7 px-3 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition shrink-0 ${
              soundsOpen ? "ring-2 ring-[#60A5FA]/70" : ""
            }`}
          >
            <AudioLines className="w-3.5 h-3.5" strokeWidth={1.85} />
            <span>Sounds</span>
            <span className="px-1.5 py-[1px] rounded-full bg-white text-[#2563EB] text-[8.5px] font-extrabold leading-tight">
              New
            </span>
          </button>
        </div>
      </div>

      {/* Row 3 — 6-Track Scrollable Timeline */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sticky Track Headers Column (Neutral Crisp Grey Icons Matching Reference 1:1) */}
        <div className="w-[98px] shrink-0 border-r border-white/[0.07] bg-[#11131A] px-2.5 py-1 flex flex-col justify-between text-[11px] text-zinc-400 z-10">
          <div className="h-[22px] flex items-center font-mono text-[11.5px] font-bold text-white tabular-nums tracking-tight">
            {formatSmpte(currentTime, fps)}
          </div>
          <div className="h-[22px] flex items-center gap-2 text-zinc-400">
            <Layers className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.6} />
            <span>Templates</span>
          </div>
          <div className="h-[24px] flex items-center gap-2 text-zinc-400">
            <CaptionsTrackIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>Captions</span>
          </div>
          <div className="h-[24px] flex items-center gap-2 text-zinc-400">
            <Film className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.6} />
            <span>Video 1</span>
          </div>
          <div className="h-[30px] flex items-center gap-2 text-zinc-400">
            <AudioLines className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.6} />
            <span>Audio 1</span>
          </div>
          <div className="h-[22px] flex items-center justify-between text-zinc-400">
            <span className="inline-flex items-center gap-2">
              <AudioLines className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.6} />
              <span>SFX 1</span>
            </span>
            <button
              type="button"
              onClick={() => onToggleSfxMute(1)}
              className="hover:text-white transition"
              title={sfxMuted1 ? "Unmute SFX 1" : "Mute SFX 1"}
            >
              {sfxMuted1 ? (
                <VolumeX className="w-3.5 h-3.5 text-red-400" strokeWidth={1.65} />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.65} />
              )}
            </button>
          </div>
          <div className="h-[22px] flex items-center justify-between text-zinc-400">
            <span className="inline-flex items-center gap-2">
              <AudioLines className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.6} />
              <span>SFX 2</span>
            </span>
            <button
              type="button"
              onClick={() => onToggleSfxMute(2)}
              className="hover:text-white transition"
              title={sfxMuted2 ? "Unmute SFX 2" : "Mute SFX 2"}
            >
              {sfxMuted2 ? (
                <VolumeX className="w-3.5 h-3.5 text-red-400" strokeWidth={1.65} />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.65} />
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
            {/* Ruler with crisp full-height major ticks + minor sub-ticks */}
            <div onPointerDown={startScrub} className="h-[22px] relative border-b border-white/[0.06] cursor-ew-resize overflow-hidden">
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${(t / safeDur) * 100}%` }}
                  className="absolute inset-y-0 border-l border-white/[0.14] flex flex-col justify-start pointer-events-none"
                >
                  <span className="pl-1 pt-0.5 font-mono text-[8.5px] text-zinc-400 tabular-nums whitespace-nowrap">
                    00:{String(Math.floor(t / 60)).padStart(2, "0")}:{String(Math.floor(t % 60)).padStart(2, "0")}:00
                  </span>
                </div>
              ))}
              {/* Subtle minor ticks across full ruler */}
              <div
                className="absolute inset-x-0 bottom-0 h-1.5 pointer-events-none opacity-30"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, rgba(255,255,255,0.5) 0, rgba(255,255,255,0.5) 1px, transparent 1px, transparent 12px)",
                }}
              />
            </div>

            {/* Track 1: Ranged Templates Track (clean/empty when default whole-video) */}
            <div
              onClick={() => onSelectTemplateRange(null)}
              className="h-[22px] relative"
            >
              {templateRanges.map((r) => {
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
                })}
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
                        className={`absolute top-0.5 bottom-0.5 rounded-[3px] px-1.5 flex items-center text-[10.5px] font-medium text-white cursor-pointer truncate transition border ${
                          isSel
                            ? "bg-[#D97706] border-white ring-1 ring-white z-10"
                            : "bg-[#C26510] border-[#F59E0B]/30 hover:bg-[#D97706]"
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
                        className={`group absolute top-0.5 bottom-0.5 rounded-[3px] px-1 flex items-center text-[10px] font-medium cursor-grab active:cursor-grabbing truncate border ${
                          w.isCut
                            ? "bg-red-500/45 border-red-400/50 text-red-100 line-through"
                            : isSel
                              ? "bg-[#D97706] border-white ring-1 ring-white text-white z-10"
                              : "bg-[#C26510] border-[#F59E0B]/30 hover:bg-[#D97706] text-white"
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

            {/* Track 3: Video 1 (Steel-Blue Bar with Link2 Badge matching reference 1:1) */}
            <div onPointerDown={startScrub} className="h-[24px] relative cursor-pointer">
              <div className="absolute inset-x-0 top-0.5 bottom-0.5 rounded-[4px] bg-[#5283B8] border border-[#7BA7D4]/45 px-2 flex items-center text-[10.5px] font-semibold text-white gap-1.5 overflow-hidden">
                <Link2 className="w-3 h-3 shrink-0 opacity-85" strokeWidth={1.8} />
                <span>Video</span>
              </div>
            </div>

            {/* Track 4: Audio 1 (Deep Forest Emerald + Dual-Layer Mint & Crisp White Mirrored Waveform) */}
            <div onPointerDown={startScrub} className="h-[30px] relative rounded-[4px] bg-[#0B3527] border border-[#22C55E]/35 cursor-pointer overflow-hidden">
              <ContinuousWaveformSvg bars={waveformBars} />
              <span className="absolute left-1.5 top-1/2 -translate-y-1/2 z-20 px-1.5 py-[2px] rounded bg-black/55 text-[9.5px] font-semibold text-white pointer-events-none inline-flex items-center gap-1">
                <Link2 className="w-2.5 h-2.5 opacity-85" strokeWidth={1.8} />
                Audio
              </span>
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

            {/* Red Vertical Playhead Needle with Diamond/Pill Pin Cap */}
            <div
              style={{ left: `${playheadPct}%` }}
              className="absolute top-0 bottom-0 w-[1.5px] bg-[#EF4444] pointer-events-none z-30"
            >
              <div className="w-2.5 h-2.5 rounded-t-[3px] rounded-b-[1px] bg-[#EF4444] -translate-x-[4px] -translate-y-[1px] shadow-[0_0_8px_rgba(239,68,68,0.65)]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
