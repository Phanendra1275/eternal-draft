"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ArrowUp } from "lucide-react";

interface TimelineClip {
  id: number;
  roman: string;
  native: string;
  start: number; // seconds
  end: number;   // seconds
}

const TOTAL_DURATION = 10.0;

const INITIAL_CLIPS: TimelineClip[] = [
  { id: 1, roman: "Eroju", native: "ఈరోజు", start: 0.7, end: 2.0 },
  { id: 2, roman: "manam", native: "మనం", start: 2.6, end: 4.0 },
  { id: 3, roman: "super", native: "సూపర్", start: 4.4, end: 5.5 },
  { id: 4, roman: "video", native: "వీడియో", start: 6.2, end: 7.5 },
  { id: 5, roman: "cheddam", native: "చేద్దాం", start: 8.1, end: 9.3 },
];

function fmtTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export const HeroSection: React.FC = () => {
  const [clips, setClips] = useState<TimelineClip[]>(INITIAL_CLIPS);
  const [selectedId, setSelectedId] = useState<number>(3);
  const [scriptMode, setScriptMode] = useState<"roman" | "native">("roman");
  const [zoom, setZoom] = useState<number>(100);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    clipId: number;
    edge: "left" | "right";
    startX: number;
    origStart: number;
    origEnd: number;
    trackWidth: number;
  } | null>(null);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedId) || clips[0],
    [clips, selectedId]
  );

  const handleEdgePointerDown = (
    e: React.PointerEvent,
    clip: TimelineClip,
    edge: "left" | "right"
  ) => {
    e.stopPropagation();
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedId(clip.id);
    dragRef.current = {
      pointerId: e.pointerId,
      clipId: clip.id,
      edge,
      startX: e.clientX,
      origStart: clip.start,
      origEnd: clip.end,
      trackWidth: rect.width,
    };
  };

  const handleEdgePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const deltaSec = ((e.clientX - d.startX) / d.trackWidth) * TOTAL_DURATION;

    setClips((prev) =>
      prev.map((c) => {
        if (c.id !== d.clipId) return c;
        if (d.edge === "left") {
          const prevClip = prev.find((p) => p.id === c.id - 1);
          const minStart = prevClip ? prevClip.end + 0.15 : 0.1;
          const nextStart = Math.max(minStart, Math.min(d.origEnd - 0.45, d.origStart + deltaSec));
          return { ...c, start: Number(nextStart.toFixed(2)) };
        }
        const nextClip = prev.find((p) => p.id === c.id + 1);
        const maxEnd = nextClip ? nextClip.start - 0.15 : TOTAL_DURATION - 0.1;
        const nextEnd = Math.min(maxEnd, Math.max(d.origStart + 0.45, d.origEnd + deltaSec));
        return { ...c, end: Number(nextEnd.toFixed(2)) };
      })
    );
  };

  const handleEdgePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture release errors
      }
      dragRef.current = null;
    }
  };

  const ticks = useMemo(() => Array.from({ length: 41 }, (_, i) => i), []);

  return (
    <section className="relative overflow-hidden bg-[#F5F7FA] dark:bg-[#0B0D0F] pt-32 sm:pt-36 pb-16 sm:pb-24 px-4 sm:px-6 border-b border-slate-200/80 dark:border-white/[0.06]">
      {/* Subtle Architectural Hairline Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.04)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.032)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.032)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_20%,transparent_100%)]"
      />

      {/* Quiet Top-Center Ambient Tint (never loud neon) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_55%_55%_at_50%_0%,rgba(3,105,161,0.09),transparent_72%)] dark:bg-[radial-gradient(ellipse_55%_55%_at_50%_0%,rgba(73,176,234,0.12),transparent_72%)]"
      />

      <div className="relative z-10 max-w-5xl mx-auto flex flex-col items-center text-center">
        {/* Minimal Eyebrow Pill */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-slate-200/90 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.03] backdrop-blur-sm text-xs text-slate-600 dark:text-zinc-400 mb-7 shadow-2xs dark:shadow-none">
          <span>Built for</span>
          <strong className="font-semibold text-slate-900 dark:text-white">
            Indian &amp; global creators
          </strong>
          <span className="text-slate-300 dark:text-zinc-600">·</span>
          <span>18 presets</span>
        </div>

        {/* Display Headline with Hand-Drawn Loop + Real NLE Selection Bounding Box */}
        <h1 className="text-[40px] sm:text-[60px] lg:text-[74px] font-bold tracking-[-0.045em] leading-[1.06] text-slate-900 dark:text-[#F4F6F8] mb-6 select-none">
          <span className="inline-flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4">
            <span>Human-Grade</span>
            <span className="relative inline-block px-2 sm:px-3 text-[#0369A1] dark:text-[#49B0EA]">
              <span className="relative z-10">Natural</span>
              {/* Hand-drawn organic ellipse loop */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 100"
                fill="none"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -inset-x-2 -inset-y-1 sm:-inset-x-3 sm:-inset-y-2 w-[calc(100%+16px)] sm:w-[calc(100%+24px)] h-[calc(100%+8px)] sm:h-[calc(100%+16px)] text-[#0369A1]/75 dark:text-[#49B0EA]/80"
              >
                <path
                  d="M28 24C84 6 196 4 236 30C258 45 250 76 198 86C136 98 42 94 14 70C-6 52 12 22 72 16C138 9 218 14 242 42"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </span>

          <br />

          {/* Selection Bounding Box with 4 Square Anchor Handles */}
          <span className="relative inline-block mt-2 sm:mt-3 px-4 sm:px-6 py-1 sm:py-1.5 border border-slate-500/70 dark:border-white/55">
            <span
              aria-hidden="true"
              className="absolute -top-[4px] -left-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span
              aria-hidden="true"
              className="absolute -top-[4px] -right-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-[4px] -left-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-[4px] -right-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span>Caption Studio</span>
          </span>
        </h1>

        {/* Concise Subtitle */}
        <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-zinc-400 max-w-xl mb-8">
          Turn raw reels &amp; videos into word-timed captions in{" "}
          <span className="text-slate-800 dark:text-zinc-200 font-medium">
            Telugish, Hinglish &amp; native scripts
          </span>
          , with Auto-Trim silence cuts and crisp 4K MP4 or SRT exports.
        </p>

        {/* Primary Pill CTA */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-14 sm:mb-16">
          <Link
            href="/projects"
            className="h-11 px-7 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-sm font-bold tracking-[-0.01em] inline-flex items-center justify-center transition shadow-sm"
          >
            Open Studio
          </Link>
          <Link
            href="/pricing"
            className="h-11 px-6 rounded-full border border-slate-300 dark:border-white/[0.14] bg-white/80 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] text-sm font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center justify-center transition"
          >
            See plans
          </Link>
        </div>

        {/* Signature Interactive Timeline Card */}
        <div className="w-full max-w-4xl mx-auto">
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#141618] p-4 sm:p-5 text-left shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_64px_-24px_rgba(0,0,0,0.8)]">
            {/* Timeline Card Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                  Your whole video
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  <span className="font-mono tabular-nums">{fmtTime(TOTAL_DURATION)}</span>
                  <span className="mx-1.5">·</span>
                  <span>{clips.length} captions</span>
                  <span className="mx-2 hidden sm:inline">Drag the edges to make a caption longer or shorter.</span>
                </div>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-auto">
                {/* Script Mode Micro-Switch */}
                <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#0B0D0F] p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setScriptMode("roman")}
                    className={`px-2.5 py-0.5 rounded-full transition cursor-pointer ${
                      scriptMode === "roman"
                        ? "bg-white text-slate-900 shadow-2xs dark:bg-[#23272C] dark:text-white"
                        : "text-slate-500 dark:text-zinc-400"
                    }`}
                  >
                    Roman
                  </button>
                  <button
                    type="button"
                    onClick={() => setScriptMode("native")}
                    className={`px-2.5 py-0.5 rounded-full transition cursor-pointer ${
                      scriptMode === "native"
                        ? "bg-white text-slate-900 shadow-2xs dark:bg-[#23272C] dark:text-white"
                        : "text-slate-500 dark:text-zinc-400"
                    }`}
                  >
                    Native
                  </button>
                </div>

                {/* Zoom Slider */}
                <div className="hidden sm:flex items-center gap-2 text-slate-400 dark:text-zinc-500">
                  <button
                    type="button"
                    aria-label="Zoom out timeline"
                    onClick={() => setZoom((z) => Math.max(85, z - 10))}
                    className="hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={85}
                    max={140}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    aria-label="Timeline zoom"
                    className="studio-slider w-20"
                  />
                  <button
                    type="button"
                    aria-label="Zoom in timeline"
                    onClick={() => setZoom((z) => Math.min(140, z + 10))}
                    className="hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Track Canvas */}
            <div className="overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div
                ref={trackRef}
                className="relative h-[86px] min-w-[520px] select-none"
                style={{ width: `${zoom}%` }}
              >
                {/* Tick Ruler at Bottom */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-5 flex items-end justify-between pointer-events-none"
                >
                  {ticks.map((i) => (
                    <span
                      key={i}
                      className={`w-px bg-slate-300 dark:bg-white/15 ${
                        i % 8 === 0
                          ? "h-4"
                          : i % 4 === 0
                            ? "h-2.5"
                            : "h-1.5 opacity-60"
                      }`}
                    />
                  ))}
                </div>

                {/* Draggable Caption Clips */}
                {clips.map((clip) => {
                  const isSelected = clip.id === selectedId;
                  const leftPct = (clip.start / TOTAL_DURATION) * 100;
                  const widthPct = ((clip.end - clip.start) / TOTAL_DURATION) * 100;
                  const label = scriptMode === "native" ? clip.native : clip.roman;

                  return (
                    <div
                      key={clip.id}
                      onClick={() => setSelectedId(clip.id)}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className={`absolute top-5 bottom-0 rounded-t-[4px] flex flex-col items-center justify-center transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-sky-600/20 dark:bg-[#49B0EA]/24 border border-[#0369A1] dark:border-[#49B0EA] z-20"
                          : "bg-sky-600/10 dark:bg-[#49B0EA]/12 border border-[#0369A1]/40 dark:border-[#49B0EA]/35 hover:bg-sky-600/16 dark:hover:bg-[#49B0EA]/18 z-10"
                      }`}
                    >
                      {/* Index Badge Above Block */}
                      <span
                        className={`absolute -top-5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center transition ${
                          isSelected
                            ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F]"
                            : "bg-slate-200 text-slate-600 dark:bg-white/[0.08] dark:text-zinc-400"
                        }`}
                      >
                        {clip.id}
                      </span>

                      <span className="px-2 text-[11px] font-semibold text-slate-900 dark:text-zinc-100 truncate pointer-events-none">
                        {label}
                      </span>
                      {isSelected && (
                        <span className="font-mono text-[9px] text-[#0369A1] dark:text-[#87D2FA] tabular-nums pointer-events-none">
                          {(clip.end - clip.start).toFixed(1)}s
                        </span>
                      )}

                      {/* Draggable Left & Right Trim Handles */}
                      {isSelected && (
                        <>
                          <div
                            role="slider"
                            aria-label={`Trim start of caption ${clip.id}`}
                            aria-valuenow={clip.start}
                            onPointerDown={(e) => handleEdgePointerDown(e, clip, "left")}
                            onPointerMove={handleEdgePointerMove}
                            onPointerUp={handleEdgePointerUp}
                            onPointerCancel={handleEdgePointerUp}
                            style={{ touchAction: "none" }}
                            className="absolute -left-[5px] top-1/2 -translate-y-1/2 w-[9px] h-7 rounded-[3px] bg-[#0369A1] dark:bg-white shadow-md cursor-ew-resize"
                          />
                          <div
                            role="slider"
                            aria-label={`Trim end of caption ${clip.id}`}
                            aria-valuenow={clip.end}
                            onPointerDown={(e) => handleEdgePointerDown(e, clip, "right")}
                            onPointerMove={handleEdgePointerMove}
                            onPointerUp={handleEdgePointerUp}
                            onPointerCancel={handleEdgePointerUp}
                            style={{ touchAction: "none" }}
                            className="absolute -right-[5px] top-1/2 -translate-y-1/2 w-[9px] h-7 rounded-[3px] bg-[#0369A1] dark:bg-white shadow-md cursor-ew-resize"
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Floating Hint Pill Under Timeline */}
          <div className="mt-3 flex items-center justify-end sm:pr-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white/90 dark:bg-[#141618] text-[11px] font-medium text-slate-600 dark:text-zinc-300 shadow-2xs dark:shadow-none">
              <ArrowUp className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA]" />
              <span>
                Selected:{" "}
                <strong className="text-slate-900 dark:text-white">
                  &ldquo;{scriptMode === "native" ? selectedClip.native : selectedClip.roman}&rdquo;
                </strong>{" "}
                ({selectedClip.start.toFixed(1)}s → {selectedClip.end.toFixed(1)}s)
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const HeroSectionMemo = React.memo(HeroSection);
