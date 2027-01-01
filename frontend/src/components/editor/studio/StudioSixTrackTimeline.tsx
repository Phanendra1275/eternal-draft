"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  Magnet,
  Maximize2,
  Minimize2,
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
import {
  CaptionSettingsConfig,
  SfxClipItem,
  SilenceItem,
  TemplateRangeItem,
  WordItem,
} from "@/lib/types";
import { getTemplateDisplayName, STUDIO_TEMPLATES } from "@/templates/studio/types";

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
  sfxClips: SfxClipItem[];
  sfxMuted1: boolean;
  sfxMuted2: boolean;
  soundsOpen: boolean;
  isFullscreen: boolean;
  selectedWordIds: string[];
  onSeek: (sec: number) => void;
  onAddLine: () => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onSelectWords: (ids: string[]) => void;
  onBeginWordDrag: () => void;
  onUpdateWords: (nextWords: WordItem[]) => void;
  onAddTemplateRange: (range: TemplateRangeItem) => void;
  onRemoveTemplateRange: (id: string) => void;
  onUpdateSfxClip: (clip: SfxClipItem) => void;
  onRemoveSfxClip: (id: string) => void;
  onToggleSfxMute: (track: 1 | 2) => void;
  onToggleSoundsDrawer: () => void;
  onToggleFullscreen: () => void;
}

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
  sfxClips,
  sfxMuted1,
  sfxMuted2,
  soundsOpen,
  isFullscreen,
  selectedWordIds,
  onSeek,
  onAddLine,
  onSplitAtPlayhead,
  onDeleteSelected,
  onDuplicateSelected,
  onSelectWords,
  onBeginWordDrag,
  onUpdateWords,
  onAddTemplateRange,
  onRemoveTemplateRange,
  onUpdateSfxClip,
  onRemoveSfxClip,
  onToggleSfxMute,
  onToggleSoundsDrawer,
  onToggleFullscreen,
}) => {
  const safeDur = Math.max(1, duration || 1);
  const tracksRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [granularity, setGranularity] = useState<"word" | "line">("line");
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [linked, setLinked] = useState(true);
  const [pxPerSec, setPxPerSec] = useState(() => Math.max(36, Math.min(90, Math.round(920 / safeDur))));
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const [rangeTplId, setRangeTplId] = useState("st-blueberry");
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

  const trackWidthPx = Math.max(760, Math.round(safeDur * pxPerSec));
  const playheadPct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  const ticks = useMemo(() => {
    const step = pxPerSec >= 110 ? 1 : pxPerSec >= 55 ? 2 : 5;
    const out: number[] = [];
    for (let t = 0; t <= safeDur; t += step) out.push(t);
    return out;
  }, [safeDur, pxPerSec]);

  const waveformBars = useMemo(() => {
    const count = Math.min(360, Math.max(140, Math.round(trackWidthPx / 4)));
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

  const dragRef = useRef<{
    kind: "scrub" | "word-move" | "word-left" | "word-right" | "sfx-move";
    wordId?: string;
    sfxClip?: SfxClipItem;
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
      if (d.kind === "sfx-move" && d.sfxClip) {
        const nextStart = Math.max(0, Math.min(safeDur - d.sfxClip.duration, d.origStart + dt));
        onUpdateSfxClip({ ...d.sfxClip, start: Number(nextStart.toFixed(2)) });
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

  return (
    <section className="h-full w-full bg-[#11131A] flex flex-col select-none overflow-hidden">
      {/* Row 1 — Edit Toolbar (h-9) */}
      <div className="h-9 px-2.5 border-b border-white/[0.06] bg-[#11131A] flex items-center justify-between gap-2 text-xs shrink-0 overflow-x-auto ed-no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          {/* WORD | LINE Switch */}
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
            <Plus className="w-3 h-3" />
            Line
          </button>

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split at playhead (S)"
            className="w-6 h-6 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 1 / fps))}
            title="Previous frame"
            className="w-6 h-6 rounded hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(safeDur, currentTime + 1 / fps))}
            title="Next frame"
            className="w-6 h-6 rounded hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={selectedWordIds.length === 0}
            title="Delete selected"
            className="w-6 h-6 rounded hover:bg-white/[0.08] disabled:opacity-35 text-zinc-300 hover:text-red-400 flex items-center justify-center transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicateSelected}
            disabled={selectedWordIds.length === 0}
            title="Duplicate selected"
            className="w-6 h-6 rounded hover:bg-white/[0.08] disabled:opacity-35 text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((s) => !s)}
            title="Magnetic snap"
            className={`w-6 h-6 rounded-full flex items-center justify-center transition ${
              snapEnabled
                ? "bg-[#2563EB] text-white"
                : "text-zinc-400 hover:bg-white/[0.08]"
            }`}
          >
            <Magnet className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setLinked((l) => !l)}
            title="Link audio & video"
            className={`w-6 h-6 rounded-full flex items-center justify-center transition ${
              linked
                ? "bg-[#2563EB] text-white"
                : "text-zinc-400 hover:bg-white/[0.08]"
            }`}
          >
            <Link2 className="w-3 h-3" />
          </button>
        </div>

        {/* Right: Zoom slider + expand */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.max(20, z - 15))}
            className="text-zinc-400 hover:text-white"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={20}
            max={180}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="w-20 accent-[#2563EB]"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.min(180, z + 15))}
            className="text-zinc-400 hover:text-white"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Expand preview"
            className="text-zinc-400 hover:text-white ml-0.5"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Row 2 — Template Range Bar & Sounds Trigger (h-8) */}
      <div className="h-8 px-2.5 border-b border-white/[0.06] bg-[#11131A] flex items-center justify-between gap-2 text-xs shrink-0 relative">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-medium text-zinc-300 shrink-0">Templates</span>
          <button
            type="button"
            onClick={() => setRangeMenuOpen((o) => !o)}
            className="h-5 px-2 rounded border border-white/[0.1] bg-[#171A24] hover:bg-[#1E2230] text-[10px] font-medium text-zinc-200 flex items-center gap-1 shrink-0"
          >
            <Plus className="w-2.5 h-2.5" />
            Range
          </button>
          <span className="inline-flex items-center gap-1.5 text-[10.5px] text-zinc-400 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
            <span className="font-semibold text-white">{getTemplateDisplayName(activeTemplateId)}</span>
            <span>whole video</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10.5px] font-mono text-zinc-400 tabular-nums hidden sm:inline">
            {formatMmSs(currentTime)} / {formatMmSs(safeDur)}
          </span>
          <button
            type="button"
            onClick={onToggleSoundsDrawer}
            className={`bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition shrink-0 ${
              soundsOpen ? "ring-2 ring-[#3B82F6]/60 shadow-[0_0_14px_rgba(37,99,235,0.55)]" : ""
            }`}
          >
            <Volume2 className="w-3 h-3" />
            <span>Sounds</span>
            <span className="px-1 rounded bg-white text-[#2563EB] text-[8.5px] font-extrabold leading-tight">
              New
            </span>
          </button>
        </div>

        {rangeMenuOpen && (
          <div className="absolute left-20 top-8 z-40 rounded-xl border border-white/[0.12] bg-[#171A24] shadow-2xl p-2 flex items-center gap-2">
            <select
              value={rangeTplId}
              onChange={(e) => setRangeTplId(e.target.value)}
              className="h-7 rounded-md border border-white/[0.12] bg-[#11131A] px-2 text-[11px] text-white"
            >
              {STUDIO_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const s = Number(currentTime.toFixed(2));
                const e = Number(Math.min(safeDur, s + Math.max(2, Math.min(5, safeDur * 0.2))).toFixed(2));
                onAddTemplateRange({
                  id: `tr-${Date.now().toString(36)}`,
                  templateId: rangeTplId,
                  start: s,
                  end: Math.max(s + 0.5, e),
                });
                setRangeMenuOpen(false);
              }}
              className="h-7 px-2.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-[10.5px] font-semibold text-white"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => setRangeMenuOpen(false)}
              className="text-zinc-400 hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Row 3 — 6-Track Scrollable Timeline */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sticky Track Headers Column (w-[92px]) */}
        <div className="w-[92px] shrink-0 border-r border-white/[0.07] bg-[#11131A] px-2 py-1 flex flex-col justify-between text-[11px] text-zinc-400 z-10">
          {/* SMPTE Timecode */}
          <div className="h-[22px] flex items-center font-mono text-[11.5px] font-bold text-white tabular-nums tracking-tight">
            {formatSmpte(currentTime, fps)}
          </div>
          <div className="h-[20px] flex items-center text-[10.5px] text-zinc-400">
            Templates
          </div>
          <div className="h-[24px] flex items-center text-[10.5px] text-amber-300 font-medium">
            Captions
          </div>
          <div className="h-[24px] flex items-center text-[10.5px] text-blue-300 font-medium">
            Video 1
          </div>
          <div className="h-[28px] flex items-center text-[10.5px] text-emerald-300 font-medium">
            Audio 1
          </div>
          <div className="h-[20px] flex items-center justify-between text-[10.5px] text-zinc-400">
            <span>SFX 1</span>
            <button
              type="button"
              onClick={() => onToggleSfxMute(1)}
              className="hover:text-white"
              title={sfxMuted1 ? "Unmute SFX 1" : "Mute SFX 1"}
            >
              {sfxMuted1 ? <VolumeX className="w-3 h-3 text-red-400" /> : <Volume2 className="w-3 h-3" />}
            </button>
          </div>
          <div className="h-[20px] flex items-center justify-between text-[10.5px] text-zinc-400">
            <span>SFX 2</span>
            <button
              type="button"
              onClick={() => onToggleSfxMute(2)}
              className="hover:text-white"
              title={sfxMuted2 ? "Unmute SFX 2" : "Mute SFX 2"}
            >
              {sfxMuted2 ? <VolumeX className="w-3 h-3 text-red-400" /> : <Volume2 className="w-3 h-3" />}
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
            {/* Ruler */}
            <div
              onPointerDown={startScrub}
              className="h-[22px] relative border-b border-white/[0.06] cursor-ew-resize"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${(t / safeDur) * 100}%` }}
                  className="absolute inset-y-0 flex flex-col justify-between pointer-events-none"
                >
                  <span className="pl-1 font-mono text-[9px] text-zinc-500">
                    00:{String(Math.floor(t / 60)).padStart(2, "0")}:{String(Math.floor(t % 60)).padStart(2, "0")}
                  </span>
                  <span className="w-px h-1.5 bg-white/20" />
                </div>
              ))}
            </div>

            {/* Track 1: Templates Range Track */}
            <div className="h-[20px] relative border-b border-white/[0.04]">
              {templateRanges.map((r) => {
                const leftPct = (r.start / safeDur) * 100;
                const widthPct = Math.max(1.8, ((r.end - r.start) / safeDur) * 100);
                return (
                  <div
                    key={r.id}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className="group absolute top-0.5 bottom-0.5 rounded bg-orange-500/30 border border-orange-400/70 px-1.5 flex items-center justify-between text-[9px] font-semibold text-orange-200 overflow-hidden"
                  >
                    <span className="truncate">{getTemplateDisplayName(r.templateId)}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveTemplateRange(r.id)}
                      className="opacity-0 group-hover:opacity-100 hover:text-white ml-1 shrink-0"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Track 2: Captions (Warm Amber-Orange #D97706) */}
            <div className="h-[24px] relative border-b border-white/[0.04]">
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
                          onSelectWords(seg.words.map((w) => w.id));
                          onSeek(seg.start);
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-0.5 bottom-0.5 rounded-[4px] px-1.5 flex items-center text-[11px] font-medium text-white cursor-pointer truncate transition border ${
                          isSel
                            ? "bg-[#C26A1B] border-white ring-1 ring-white z-10"
                            : "bg-[#C26A1B] border-[#F59E0B]/40 hover:bg-[#D97706]"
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
                            ? "bg-red-500/40 border-red-400/50 text-red-100 line-through"
                            : isSel
                              ? "bg-[#C26A1B] border-white ring-1 ring-white text-white z-10"
                              : "bg-[#C26A1B] border-[#F59E0B]/40 hover:bg-[#D97706] text-white"
                        }`}
                        title={`${w.text} (${w.start.toFixed(2)}s)`}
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

            {/* Track 3: Video 1 (Steel Royal Blue) */}
            <div onPointerDown={startScrub} className="h-[24px] relative cursor-pointer">
              <div className="absolute inset-x-0 top-0.5 bottom-0.5 rounded bg-[#2563EB]/75 border border-[#60A5FA]/40 px-2 flex items-center text-[11px] font-medium text-white gap-1 overflow-hidden">
                <span>⇄ Video</span>
              </div>
            </div>

            {/* Track 4: Audio 1 (Deep Teal-Green with bright mint/white peaks) */}
            <div onPointerDown={startScrub} className="h-[28px] relative rounded bg-[#064E3B] border border-[#10B981]/40 cursor-pointer flex items-center gap-[1.5px] px-0.5 overflow-hidden">
              <span className="absolute left-1.5 z-10 px-1 py-0.2 rounded bg-black/50 text-[9px] font-semibold text-emerald-100 pointer-events-none">
                Audio
              </span>
              {waveformBars.map((h, i) => (
                <div
                  key={i}
                  style={{ height: `${h}%` }}
                  className={`flex-1 min-w-[1px] rounded-full ${i % 3 === 0 ? "bg-white/80" : "bg-[#4ADE80]/85"}`}
                />
              ))}
            </div>

            {/* Track 5: SFX 1 */}
            <div className={`h-[20px] relative border-b border-white/[0.04] ${sfxMuted1 ? "opacity-35" : ""}`}>
              {sfxClips
                .filter((c) => c.track === 1)
                .map((clip) => (
                  <div
                    key={clip.id}
                    onPointerDown={(e) => {
                      if (!tracksRef.current) return;
                      e.stopPropagation();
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
                      width: `${Math.max(2.2, (clip.duration / safeDur) * 100)}%`,
                      backgroundColor: clip.color,
                    }}
                    className="group absolute top-0.5 bottom-0.5 rounded px-1.5 flex items-center justify-between text-[8.5px] font-bold text-white cursor-grab overflow-hidden"
                  >
                    <span className="truncate">{clip.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSfxClip(clip.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 ml-1 shrink-0"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
            </div>

            {/* Track 6: SFX 2 */}
            <div className={`h-[20px] relative ${sfxMuted2 ? "opacity-35" : ""}`}>
              {sfxClips
                .filter((c) => c.track === 2)
                .map((clip) => (
                  <div
                    key={clip.id}
                    onPointerDown={(e) => {
                      if (!tracksRef.current) return;
                      e.stopPropagation();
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
                      width: `${Math.max(2.2, (clip.duration / safeDur) * 100)}%`,
                      backgroundColor: clip.color,
                    }}
                    className="group absolute top-0.5 bottom-0.5 rounded px-1.5 flex items-center justify-between text-[8.5px] font-bold text-white cursor-grab overflow-hidden"
                  >
                    <span className="truncate">{clip.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSfxClip(clip.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 ml-1 shrink-0"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
            </div>

            {/* Red Vertical Playhead Line */}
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
