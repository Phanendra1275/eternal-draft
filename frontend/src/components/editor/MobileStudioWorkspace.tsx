"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Player, PlayerRef } from "@remotion/player";
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Film,
  LayoutTemplate,
  Link2,
  Maximize2,
  Minimize2,
  Minus,
  Move,
  Palette,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Scissors,
  SkipBack,
  SkipForward,
  Subtitles,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { CaptionComposition } from "@/components/remotion/CaptionComposition";
import {
  SAFE_ZONE_SPECS,
  SafeZoneOverlay,
  SafeZonePlatform,
} from "@/components/editor/SafeZoneOverlay";
import { StudioInspector } from "@/components/editor/StudioInspector";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CAPTION_LANGUAGE_OPTIONS, TARGET_TRANSLATION_LANGUAGES } from "@/lib/languages";
import { isNativeApp, triggerHaptic } from "@/lib/native";
import { registerBackHandler } from "@/lib/backHandler";
import {
  AspectRatio,
  ExportResolution,
  MediaTransform,
  ProjectData,
  ScriptMode,
  StyleConfig,
  WordItem,
} from "@/lib/types";

type SheetTab = "captions" | "templates" | "style" | "autotrim" | "transform" | "media";

interface MobileStudioWorkspaceProps {
  project: ProjectData;
  playerRef: React.RefObject<PlayerRef | null>;
  playerInputProps: {
    mediaType: "video" | "audio";
    mediaUrl: string;
    words: WordItem[];
    styleConfig: StyleConfig;
    canvasBg: string;
    videoHidden?: boolean;
  };
  durationInFrames: number;
  fps: number;
  dims: { width: number; height: number };
  thumbUrl: string;
  thumbFailed: boolean;
  onThumbError: () => void;
  currentTime: number;
  isPlaying: boolean;
  applyAutoTrim: boolean;
  captionsOn: boolean;
  audioMuted: boolean;
  safeZone: boolean;
  safeZonePlatform: SafeZonePlatform;
  isFullscreen: boolean;
  selectedWordIds: string[];
  canUndo: boolean;
  canRedo: boolean;
  exportResolution: ExportResolution;
  saveStatus?: "idle" | "saving" | "saved" | "offline";
  mediaTransform: MediaTransform;
  totalSavedSec: number;
  scriptDraft: ScriptMode;
  languageDraft: string;
  targetLangDraft: string;
  isReprocessing: boolean;
  reprocessError: string | null;
  onSetScriptDraft: (m: ScriptMode) => void;
  onSetLanguageDraft: (lang: string) => void;
  onSetTargetLangDraft: (lang: string) => void;
  onReprocessLanguage: () => void;
  onTogglePlay: () => void;
  onPause: () => void;
  onSeek: (sec: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSafeZone: () => void;
  onSetSafeZonePlatform: (p: SafeZonePlatform) => void;
  onToggleCaptions: () => void;
  onToggleAudioMuted: () => void;
  onToggleFullscreen: () => void;
  onOpenExport: () => void;
  onOpenUpload: () => void;
  onSave: () => void;
  onUpdateStyle: (patch: Partial<StyleConfig>) => void;
  onUpdateTransform: (patch: Partial<MediaTransform>) => void;
  onResetTransform: () => void;
  onSelectWords: (ids: string[]) => void;
  onBeginWordDrag: () => void;
  onUpdateWords: (words: WordItem[]) => void;
  onToggleWordCut: (wordId: string) => void;
  onToggleSilenceCut: (silenceId: string) => void;
  onCutAllDetected: () => void;
  onRestoreAllCuts: () => void;
  onSplitAtPlayhead: () => void;
  onFillGaps: () => void;
  onDeleteSelected: () => void;
}

function fmtTC(sec: number): string {
  const s = Math.max(0, sec || 0);
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  const tenths = Math.floor((s % 1) * 10);
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}.${tenths}`;
}

function haptic(ms = 8) {
  if (isNativeApp()) {
    void triggerHaptic(ms >= 10 ? "medium" : "light");
    return;
  }
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function" &&
      (!("userActivation" in navigator) || navigator.userActivation.hasBeenActive)
    ) {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore unsupported devices
  }
}

const CANVAS_BG_SWATCHES = ["#0b0b0d", "#000000", "#0F172A", "#1E1B4B", "#14261C", "#27272A"];

export const MobileStudioWorkspace: React.FC<MobileStudioWorkspaceProps> = ({
  project,
  playerRef,
  playerInputProps,
  durationInFrames,
  fps,
  dims,
  thumbUrl,
  thumbFailed,
  onThumbError,
  currentTime,
  isPlaying,
  applyAutoTrim,
  captionsOn,
  audioMuted,
  safeZone,
  safeZonePlatform,
  isFullscreen,
  selectedWordIds,
  canUndo,
  canRedo,
  exportResolution,
  saveStatus = "idle",
  mediaTransform,
  totalSavedSec,
  scriptDraft,
  languageDraft,
  targetLangDraft,
  isReprocessing,
  reprocessError,
  onSetScriptDraft,
  onSetLanguageDraft,
  onSetTargetLangDraft,
  onReprocessLanguage,
  onTogglePlay,
  onPause,
  onSeek,
  onUndo,
  onRedo,
  onToggleSafeZone,
  onSetSafeZonePlatform,
  onToggleCaptions,
  onToggleAudioMuted,
  onToggleFullscreen,
  onOpenExport,
  onOpenUpload,
  onSave,
  onUpdateStyle,
  onUpdateTransform,
  onResetTransform,
  onSelectWords,
  onBeginWordDrag,
  onUpdateWords,
  onToggleWordCut,
  onToggleSilenceCut,
  onCutAllDetected,
  onRestoreAllCuts,
  onSplitAtPlayhead,
  onFillGaps,
  onDeleteSelected,
}) => {
  const safeDur = Math.max(1, project.duration || 1);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const isUserScrubbingRef = useRef(false);
  const programmaticScrollRef = useRef(false);
  const scrubIdleTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ id: string; at: number } | null>(null);
  const pinchRef = useRef<{ startDist: number; startPx: number; anchorTime: number } | null>(null);
  const trimDragRef = useRef<{
    pointerId: number;
    wordId: string;
    side: "left" | "right";
    startX: number;
    origStart: number;
    origEnd: number;
    snapshot: WordItem[];
  } | null>(null);
  const captionDragRef = useRef<{ pointerId: number; rect: DOMRect } | null>(null);

  const [pxPerSecond, setPxPerSecond] = useState(110);
  const [activeSheet, setActiveSheet] = useState<SheetTab | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [selectedVideoClip, setSelectedVideoClip] = useState(false);
  const [inlineEditWord, setInlineEditWord] = useState<WordItem | null>(null);
  const [inlineDraft, setInlineDraft] = useState("");
  const [confirmNewMedia, setConfirmNewMedia] = useState(false);

  // Android back button closes inline edit -> confirmation -> bottom sheet first
  useEffect(() => {
    if (inlineEditWord) {
      return registerBackHandler(() => {
        setInlineEditWord(null);
        return true;
      });
    }
    if (confirmNewMedia) {
      return registerBackHandler(() => {
        setConfirmNewMedia(false);
        return true;
      });
    }
    if (activeSheet) {
      return registerBackHandler(() => {
        setActiveSheet(null);
        return true;
      });
    }
  }, [inlineEditWord, confirmNewMedia, activeSheet]);
  const [filmstripFrames, setFilmstripFrames] = useState<string[]>([]);
  const [filmstripLoading, setFilmstripLoading] = useState(false);
  const [audioPeaks, setAudioPeaks] = useState<number[] | null>(null);
  const [waveformLoading, setWaveformLoading] = useState(false);

  const trackWidthPx = Math.max(160, Math.round(safeDur * pxPerSecond));

  // Extract real video filmstrip frames client-side
  useEffect(() => {
    if (!project.mediaUrl || project.mediaType !== "video") {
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
    video.src = project.mediaUrl;
    const frameCount = Math.min(20, Math.max(8, Math.round(safeDur / 2.5)));
    const frames: string[] = [];

    const capture = async () => {
      await new Promise<void>((resolve) => {
        if (video.readyState >= 1) return resolve();
        video.addEventListener("loadedmetadata", () => resolve(), { once: true });
        video.addEventListener("error", () => resolve(), { once: true });
      });
      if (!video.videoWidth || !video.videoHeight || cancelled) {
        if (!cancelled) setFilmstripLoading(false);
        return;
      }
      const vidDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : safeDur;
      const canvas = document.createElement("canvas");
      canvas.height = 56;
      canvas.width = Math.max(40, Math.min(108, Math.round((video.videoWidth / video.videoHeight) * 56)));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        if (!cancelled) setFilmstripLoading(false);
        return;
      }
      for (let i = 0; i < frameCount; i++) {
        if (cancelled) return;
        const targetTime = Math.min(vidDur - 0.05, Math.max(0, (i / frameCount) * vidDur));
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 600);
          video.addEventListener(
            "seeked",
            () => {
              window.clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
          try {
            video.currentTime = targetTime;
          } catch {
            window.clearTimeout(timer);
            resolve();
          }
        });
        if (cancelled) return;
        try {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          frames.push(canvas.toDataURL("image/jpeg", 0.5));
        } catch {
          break;
        }
      }
      if (!cancelled && frames.length > 0) setFilmstripFrames(frames);
      if (!cancelled) setFilmstripLoading(false);
    };

    capture();
    return () => {
      cancelled = true;
      video.src = "";
      video.load();
    };
  }, [project.mediaUrl, project.mediaType, safeDur]);

  // Decode real audio peaks via Web Audio API
  useEffect(() => {
    if (!project.mediaUrl) {
      setAudioPeaks(null);
      setWaveformLoading(false);
      return;
    }
    let cancelled = false;
    setWaveformLoading(true);
    const decode = async () => {
      try {
        const res = await fetch(project.mediaUrl);
        if (!res.ok || cancelled) return;
        const buf = await res.arrayBuffer();
        if (cancelled) return;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const audioBuf = await ctx.decodeAudioData(buf);
        ctx.close().catch(() => {});
        if (cancelled) return;
        const ch0 = audioBuf.getChannelData(0);
        const samples = 220;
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
        if (!cancelled) {
          setAudioPeaks(raw.map((v) => Math.max(8, Math.min(96, Math.round((v / maxPeak) * 94)))));
        }
      } catch {
        // Keep deterministic fallback
      } finally {
        if (!cancelled) setWaveformLoading(false);
      }
    };
    decode();
    return () => {
      cancelled = true;
    };
  }, [project.mediaUrl]);

  // Keep center playhead synced to playback time when NOT finger-scrubbing
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || isUserScrubbingRef.current) return;
    const targetLeft = Math.max(0, Math.min(trackWidthPx, currentTime * pxPerSecond));
    if (Math.abs(el.scrollLeft - targetLeft) < 1.5) return;
    programmaticScrollRef.current = true;
    el.scrollLeft = targetLeft;
    requestAnimationFrame(() => {
      programmaticScrollRef.current = false;
    });
  }, [currentTime, pxPerSecond, trackWidthPx]);

  const handleTimelineScroll = () => {
    if (programmaticScrollRef.current) return;
    const el = scrollerRef.current;
    if (!el) return;
    isUserScrubbingRef.current = true;
    if (isPlaying) onPause();
    const t = Math.max(0, Math.min(safeDur, el.scrollLeft / pxPerSecond));
    onSeek(t);
    if (scrubIdleTimerRef.current) window.clearTimeout(scrubIdleTimerRef.current);
    scrubIdleTimerRef.current = window.setTimeout(() => {
      isUserScrubbingRef.current = false;
    }, 120);
  };

  // Two-finger pinch-to-zoom anchored at the center playhead time
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (trimDragRef.current) return;
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        startDist: Math.max(10, Math.hypot(dx, dy)),
        startPx: pxPerSecond,
        anchorTime: currentTime,
      };
      isUserScrubbingRef.current = true;
      if (isPlaying) onPause();
    } else if (e.touches.length === 1) {
      if (isPlaying) onPause();
      isUserScrubbingRef.current = true;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextPx = Math.max(
        30,
        Math.min(220, Math.round(pinchRef.current.startPx * (dist / pinchRef.current.startDist)))
      );
      setPxPerSecond(nextPx);
      const el = scrollerRef.current;
      if (el) {
        programmaticScrollRef.current = true;
        el.scrollLeft = pinchRef.current.anchorTime * nextPx;
        requestAnimationFrame(() => {
          programmaticScrollRef.current = false;
        });
      }
    }
  };

  const handleTouchEnd = () => {
    pinchRef.current = null;
    if (scrubIdleTimerRef.current) window.clearTimeout(scrubIdleTimerRef.current);
    scrubIdleTimerRef.current = window.setTimeout(() => {
      isUserScrubbingRef.current = false;
    }, 120);
  };

  const adjustZoom = (delta: number) => {
    const nextPx = Math.max(30, Math.min(220, pxPerSecond + delta));
    setPxPerSecond(nextPx);
    const el = scrollerRef.current;
    if (el) {
      programmaticScrollRef.current = true;
      el.scrollLeft = currentTime * nextPx;
      requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
      });
    }
  };

  // Drag-trim handlers for 16px left/right handles on selected CC caption pill
  const beginTrim = (e: React.PointerEvent, w: WordItem, side: "left" | "right") => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    haptic(8);
    onBeginWordDrag();
    trimDragRef.current = {
      pointerId: e.pointerId,
      wordId: w.id,
      side,
      startX: e.clientX,
      origStart: w.start,
      origEnd: w.end,
      snapshot: project.words,
    };
  };

  const moveTrim = (e: React.PointerEvent) => {
    const d = trimDragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const deltaSec = (e.clientX - d.startX) / pxPerSecond;
    const nextWords = d.snapshot.map((w) => {
      if (w.id !== d.wordId) return w;
      if (d.side === "left") {
        const ns = Math.max(0, Math.min(d.origEnd - 0.12, d.origStart + deltaSec));
        return { ...w, start: Number(ns.toFixed(3)) };
      }
      const ne = Math.min(safeDur, Math.max(d.origStart + 0.12, d.origEnd + deltaSec));
      return { ...w, end: Number(ne.toFixed(3)) };
    });
    onUpdateWords(nextWords);
  };

  const endTrim = (e: React.PointerEvent) => {
    if (trimDragRef.current?.pointerId === e.pointerId) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      trimDragRef.current = null;
      haptic(6);
    }
  };

  const handleWordTap = (e: React.MouseEvent, w: WordItem) => {
    e.stopPropagation();
    const now = Date.now();
    if (lastTapRef.current && lastTapRef.current.id === w.id && now - lastTapRef.current.at < 320) {
      lastTapRef.current = null;
      haptic(8);
      setInlineEditWord(w);
      setInlineDraft(w.text);
      return;
    }
    lastTapRef.current = { id: w.id, at: now };
    setSelectedVideoClip(false);
    onSelectWords([w.id]);
    onSeek(w.start);
    haptic(6);
  };

  const commitInlineEdit = () => {
    if (!inlineEditWord) return;
    const trimmed = inlineDraft.trim();
    if (trimmed) {
      onBeginWordDrag();
      onUpdateWords(
        project.words.map((w) => (w.id === inlineEditWord.id ? { ...w, text: trimmed } : w))
      );
      haptic(8);
    }
    setInlineEditWord(null);
  };

  const rulerStep = pxPerSecond >= 150 ? 1 : pxPerSecond >= 75 ? 2 : 5;
  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let t = 0; t <= safeDur; t += rulerStep) arr.push(t);
    return arr;
  }, [safeDur, rulerStep]);

  const waveformBars = useMemo(() => {
    const count = Math.min(480, Math.max(120, Math.round(trackWidthPx / 4)));
    return Array.from({ length: count }).map((_, i) => {
      if (audioPeaks && audioPeaks.length > 0) {
        const idx = Math.min(audioPeaks.length - 1, Math.floor((i / count) * audioPeaks.length));
        return audioPeaks[idx];
      }
      const v = Math.abs(Math.sin(i * 0.65) * 0.55 + Math.cos(i * 1.8) * 0.35 + 0.1);
      return Math.round(14 + v * 78);
    });
  }, [trackWidthPx, audioPeaks]);

  const ratioLabel = project.styleConfig.aspectRatio === "original" ? "Orig" : project.styleConfig.aspectRatio;
  const resLabel = exportResolution === "4k" ? "4K" : exportResolution === "2k" ? "2K" : "1080p";
  const selectedWord = selectedWordIds.length > 0
    ? project.words.find((w) => w.id === selectedWordIds[0]) ?? null
    : null;
  const showActionBar = selectedWordIds.length > 0 || selectedVideoClip;

  const flaggedWords = useMemo(
    () => project.words.filter((w) => w.isFiller || w.cutReason === "filler" || w.cutReason === "repeat"),
    [project.words]
  );

  const toggleSheet = (tab: SheetTab) => {
    setActiveSheet((prev) => {
      const next = prev === tab ? null : tab;
      if (next === null || prev !== tab) setSheetExpanded(false);
      return next;
    });
    haptic(6);
  };

  const stepFrame = (dir: -1 | 1) => {
    if (isPlaying) onPause();
    onSeek(Math.max(0, Math.min(safeDur, currentTime + dir * (1 / Math.max(1, fps)))));
  };

  const isWideCanvas = project.styleConfig.aspectRatio === "16:9";

  return (
    <div className="relative h-dvh w-screen overflow-hidden flex flex-col bg-[#F4F6F9] dark:bg-[#07090D] text-slate-900 dark:text-zinc-100 select-none overscroll-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* 1. Compact Native App Top Bar (48px) */}
      <header className="h-12 shrink-0 px-2 border-b border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#0A0D12]/95 backdrop-blur-xl flex items-center justify-between gap-1.5 z-30">
        <div className="flex items-center min-w-0">
          <Link
            href="/projects"
            aria-label="Back to Projects"
            className="w-9 h-9 rounded-full active:bg-slate-200 dark:active:bg-white/10 flex items-center justify-center text-slate-700 dark:text-zinc-200 shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div className="flex flex-col min-w-0">
            <span className="text-[13px] font-semibold text-slate-900 dark:text-white truncate max-w-[96px] sm:max-w-[140px] leading-tight">
              {project.title}
            </span>
            {saveStatus !== "idle" && (
              <span
                className={`text-[9px] font-mono leading-none flex items-center gap-1 mt-0.5 ${
                  saveStatus === "saving"
                    ? "text-[#0369A1] dark:text-[#87D2FA]"
                    : saveStatus === "offline"
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-emerald-700 dark:text-emerald-300"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    saveStatus === "saving"
                      ? "bg-[#0284C7] dark:bg-[#49B0EA] animate-pulse"
                      : saveStatus === "offline"
                        ? "bg-amber-500 dark:bg-amber-400"
                        : "bg-emerald-500 dark:bg-emerald-400"
                  }`}
                />
                {saveStatus === "saving"
                  ? "Saving"
                  : saveStatus === "offline"
                    ? "On device"
                    : "Saved"}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onUndo();
              haptic(6);
            }}
            disabled={!canUndo}
            aria-label="Undo"
            className="w-8 h-8 rounded-full active:bg-slate-200 dark:active:bg-white/10 disabled:opacity-30 flex items-center justify-center text-slate-700 dark:text-zinc-200 shrink-0"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onRedo();
              haptic(6);
            }}
            disabled={!canRedo}
            aria-label="Redo"
            className="w-8 h-8 rounded-full active:bg-slate-200 dark:active:bg-white/10 disabled:opacity-30 flex items-center justify-center text-slate-700 dark:text-zinc-200 shrink-0"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle size="sm" className="rounded-full" />
          <button
            type="button"
            onClick={() => setActiveSheet("media")}
            className="h-8 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#12161E] text-[10px] font-mono text-slate-800 dark:text-zinc-200 whitespace-nowrap"
          >
            {ratioLabel} · {resLabel}
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            className="h-8 px-3.5 rounded-full bg-[#0369A1] active:bg-[#075985] text-white dark:bg-[#38BDF8] dark:active:bg-[#0EA5E9] dark:text-[#05080F] text-[11px] font-bold flex items-center gap-1 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* 2. Upper Video Preview Stage (yields room cleanly when a bottom sheet is open) */}
      <div
        className={`shrink-0 studio-dot-grid relative flex items-center justify-center px-3 py-2 overflow-hidden transition-[height] duration-200 ${
          activeSheet
            ? sheetExpanded
              ? "h-[20dvh] min-h-[120px]"
              : "h-[33dvh] min-h-[175px]"
            : "h-[44dvh] min-h-[220px] max-h-[52dvh]"
        }`}
      >
        {/* Corner Floating Quick-Pills */}
        <button
          type="button"
          onClick={onToggleSafeZone}
          className={`absolute top-2.5 left-2.5 z-20 h-7 px-2.5 rounded-full backdrop-blur-md border text-[10px] font-medium flex items-center gap-1 transition ${
            safeZone
              ? "border-[#0284C7] bg-sky-600/15 text-[#0369A1] dark:border-[#38BDF8]/70 dark:bg-[#38BDF8]/20 dark:text-[#B9E6FD]"
              : "border-slate-200 bg-white/85 text-slate-700 dark:border-white/15 dark:bg-black/55 dark:text-zinc-200"
          }`}
        >
          {safeZone ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          <span>Safe zone</span>
        </button>

        {safeZone && (
          <div className="absolute top-11 left-2.5 z-20 flex items-center rounded-full border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-black/70 backdrop-blur-md p-0.5 text-[9px]">
            {(["instagram", "youtube", "facebook"] as SafeZonePlatform[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onSetSafeZonePlatform(p)}
                className={`px-2 py-0.5 rounded-full font-semibold ${
                  safeZonePlatform === p ? "bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:text-[#05080F]" : "text-slate-600 dark:text-zinc-300"
                }`}
              >
                {SAFE_ZONE_SPECS[p].shortLabel}
              </button>
            ))}
          </div>
        )}

        <div
          className="absolute top-2.5 right-2.5 z-20 flex items-center rounded-full border border-slate-200 dark:border-white/15 bg-white/85 dark:bg-black/60 backdrop-blur-md p-0.5 text-[10px]"
          role="group"
          aria-label="Caption snap position"
        >
          {(
            [
              { label: "Top", y: 18 },
              { label: "Mid", y: 50 },
              { label: "Bot", y: 74 },
            ] as const
          ).map((preset) => {
            const active = Math.abs(project.styleConfig.yPosition - preset.y) <= 4;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onUpdateStyle({ yPosition: preset.y, xPosition: 0 });
                  haptic(6);
                }}
                className={`px-2 py-0.5 rounded-full font-semibold transition ${
                  active ? "bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:text-[#05080F]" : "text-slate-600 dark:text-zinc-300"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Centered Remotion Canvas */}
        <div
          ref={stageRef}
          onClick={() => {
            onSelectWords([]);
            setSelectedVideoClip(false);
          }}
          className="relative rounded-xl overflow-hidden border border-slate-900/15 dark:border-white/[0.12] shadow-[0_14px_34px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_42px_rgba(0,0,0,0.85)] bg-black"
          style={{
            backgroundColor: project.styleConfig.canvasBg || "#0b0b0d",
            aspectRatio:
              project.styleConfig.aspectRatio === "9:16" ||
              project.styleConfig.aspectRatio === "original"
                ? "9 / 16"
                : project.styleConfig.aspectRatio === "4:5"
                  ? "4 / 5"
                  : project.styleConfig.aspectRatio === "1:1"
                    ? "1 / 1"
                    : "16 / 9",
            width: isWideCanvas && !sheetExpanded ? "100%" : "auto",
            height: isWideCanvas && !sheetExpanded ? "auto" : "100%",
            maxWidth: "100%",
            maxHeight: "100%",
          }}
        >
          <Player
            ref={playerRef}
            component={CaptionComposition}
            inputProps={playerInputProps}
            durationInFrames={durationInFrames}
            fps={fps}
            compositionWidth={dims.width}
            compositionHeight={dims.height}
            style={{ width: "100%", height: "100%" }}
            controls={false}
          />
          {safeZone && (
            <SafeZoneOverlay
              platform={safeZonePlatform}
              yPosition={project.styleConfig.yPosition}
              fontSize={project.styleConfig.fontSize}
            />
          )}
          {captionsOn && (
            <div
              onPointerDown={(e) => {
                const rect = stageRef.current?.getBoundingClientRect();
                if (!rect) return;
                e.stopPropagation();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                captionDragRef.current = { pointerId: e.pointerId, rect };
              }}
              onPointerMove={(e) => {
                const d = captionDragRef.current;
                if (!d || d.pointerId !== e.pointerId) return;
                const rawY = ((e.clientY - d.rect.top) / d.rect.height) * 100;
                const rawX = ((e.clientX - d.rect.left) / d.rect.width) * 100 - 50;
                onUpdateStyle({
                  xPosition: Math.abs(rawX) <= 3 ? 0 : Math.max(-35, Math.min(35, Math.round(rawX))),
                  yPosition: Math.abs(rawY - 50) <= 3 ? 50 : Math.max(8, Math.min(92, Math.round(rawY))),
                });
              }}
              onPointerUp={(e) => {
                if (captionDragRef.current?.pointerId === e.pointerId) {
                  try {
                    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  captionDragRef.current = null;
                }
              }}
              style={{
                position: "absolute",
                left: `${50 + (project.styleConfig.xPosition ?? 0)}%`,
                top: `${project.styleConfig.yPosition}%`,
                transform: "translate(-50%, -50%)",
                width: "80%",
                height: "20%",
                zIndex: 25,
                touchAction: "none",
              }}
            />
          )}
        </div>
      </div>

      {/* Compact Transport Strip (36px-40px) */}
      <div className="h-10 shrink-0 px-3 border-y border-slate-200 dark:border-white/[0.07] bg-[#ECEFF4] dark:bg-[#0A0D12] flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] tabular-nums min-w-[92px]">
          <span className="text-slate-900 dark:text-white font-semibold">{fmtTC(currentTime)}</span>
          <span className="text-slate-500 dark:text-zinc-500"> / {fmtTC(safeDur)}</span>
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => stepFrame(-1)}
            aria-label="Previous frame"
            className="w-8 h-8 rounded-full active:bg-slate-200 dark:active:bg-white/10 text-slate-700 dark:text-zinc-300 flex items-center justify-center"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onTogglePlay();
              haptic(6);
            }}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="w-10 h-10 -my-1 rounded-full bg-[#0369A1] active:bg-[#075985] text-white dark:bg-[#38BDF8] dark:active:bg-[#0EA5E9] dark:text-[#05080F] flex items-center justify-center shadow-[0_4px_14px_rgba(3,105,161,0.3)] dark:shadow-[0_0_16px_rgba(56,189,248,0.4)]"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => stepFrame(1)}
            aria-label="Next frame"
            className="w-8 h-8 rounded-full active:bg-slate-200 dark:active:bg-white/10 text-slate-700 dark:text-zinc-300 flex items-center justify-center"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
          className="w-8 h-8 rounded-full active:bg-slate-200 dark:active:bg-white/10 text-slate-700 dark:text-zinc-300 flex items-center justify-center ml-auto"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* 3. Native Mobile Center-Playhead Scrolling Timeline (CapCut / VN Style) */}
      <div
        className={`flex-1 relative bg-[#F4F6F9] dark:bg-[#07090D] overflow-hidden flex flex-col ${
          activeSheet ? "min-h-0" : "min-h-[210px]"
        }`}
      >
        {/* Scrollable Track Area Wrapper */}
        <div className="flex-1 relative min-h-0 overflow-hidden flex flex-col">
        {/* Left-edge sticky mute speaker button centered vertically over V1 lane */}
        <button
          type="button"
          onClick={() => {
            onToggleAudioMuted();
            haptic(6);
          }}
          aria-label={audioMuted ? "Unmute video audio" : "Mute video audio"}
          className={`absolute left-2 top-[90px] z-30 w-8 h-8 rounded-full border backdrop-blur-md flex items-center justify-center shadow-lg ${
            audioMuted
              ? "border-red-500/60 bg-red-500/20 text-red-700 dark:text-red-300"
              : "border-slate-300 bg-white/90 text-slate-800 dark:border-white/20 dark:bg-black/75 dark:text-white"
          }`}
        >
          {audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>

        {/* One-handed +/- zoom pill */}
        <div className="absolute right-2 bottom-2 z-30 flex items-center rounded-full border border-slate-300 dark:border-white/15 bg-white/90 dark:bg-black/75 backdrop-blur-md p-0.5 shadow-sm">
          <button
            type="button"
            onClick={() => adjustZoom(-25)}
            aria-label="Zoom out timeline"
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-700 dark:text-zinc-200 active:bg-slate-200 dark:active:bg-white/10"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-[9px] font-mono text-slate-500 dark:text-zinc-400 px-1 tabular-nums">
            {pxPerSecond}
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(25)}
            aria-label="Zoom in timeline"
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-700 dark:text-zinc-200 active:bg-slate-200 dark:active:bg-white/10"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Fixed Center Playhead Needle */}
        <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
          <div className="w-2.5 h-2.5 bg-[#0369A1] dark:bg-white rotate-45 mt-0.5 rounded-[2px] shadow-[0_0_8px_rgba(3,105,161,0.5)] dark:shadow-[0_0_8px_rgba(255,255,255,0.65)] shrink-0" />
          <div className="w-[2px] flex-1 bg-[#0369A1] dark:bg-white shadow-[0_0_10px_rgba(2,132,199,0.45)] dark:shadow-[0_0_10px_rgba(56,189,248,0.6)]" />
        </div>

        {/* Scrollable Track Container with 50vw leading/trailing padding */}
        <div
          ref={scrollerRef}
          onScroll={handleTimelineScroll}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={() => {
            onSelectWords([]);
            setSelectedVideoClip(false);
          }}
          className="flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden touch-pan-x"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <div
            className="relative h-full flex flex-col gap-1.5 pt-1 pb-3"
            style={{
              width: `calc(100vw + ${trackWidthPx}px)`,
              paddingLeft: "50vw",
              paddingRight: "50vw",
              boxSizing: "content-box",
            }}
          >
            {/* Time Ruler (22px) */}
            <div className="relative h-[22px] shrink-0 border-b border-slate-200 dark:border-white/[0.06]" style={{ width: `${trackWidthPx}px` }}>
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: `${t * pxPerSecond}px` }}
                  className="absolute top-0 bottom-0 flex flex-col justify-between items-start pointer-events-none"
                >
                  <span className="font-mono text-[9px] text-slate-500 dark:text-zinc-400 leading-none">
                    {String(Math.floor(t / 60)).padStart(2, "0")}:
                    {String(Math.floor(t % 60)).padStart(2, "0")}
                  </span>
                  <div className="w-1 h-1 rounded-full bg-slate-300 dark:bg-white/30" />
                </div>
              ))}
            </div>

            {/* CC Caption Track */}
            <div className="relative h-[44px] shrink-0" style={{ width: `${trackWidthPx}px` }}>
              {project.words.length === 0 || !captionsOn ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!captionsOn) onToggleCaptions();
                    setActiveSheet("captions");
                  }}
                  className="w-full h-full rounded-xl border border-dashed border-sky-600/45 bg-sky-600/[0.07] text-[#0369A1] dark:border-[#38BDF8]/45 dark:bg-[#38BDF8]/[0.06] dark:text-[#7DD3FC] px-3 flex items-center text-[11px] font-medium"
                >
                  {captionsOn ? "Tap to inspect or generate captions" : "Captions hidden — tap to show"}
                </button>
              ) : (
                project.words.map((w) => {
                  const leftPx = w.start * pxPerSecond;
                  const rawWidthPx = (w.end - w.start) * pxPerSecond - 2;
                  const isSelected = selectedWordIds.includes(w.id);
                  const widthPx = isSelected
                    ? Math.max(36, rawWidthPx)
                    : Math.max(6, rawWidthPx);
                  return (
                    <div
                      key={w.id}
                      onClick={(e) => handleWordTap(e, w)}
                      style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                      className={`absolute top-0 bottom-0 rounded-lg flex items-center justify-center overflow-visible transition-colors ${
                        w.isCut
                          ? "bg-red-100 border border-red-400/70 text-red-800 dark:bg-red-500/25 dark:border-red-400/50 dark:text-red-200 line-through"
                          : isSelected
                            ? "bg-[#0369A1] ring-2 ring-slate-900 text-white dark:bg-[#38BDF8] dark:ring-white dark:text-[#04121D] z-20 shadow-[0_0_16px_rgba(3,105,161,0.4)] dark:shadow-[0_0_18px_rgba(56,189,248,0.45)]"
                            : "bg-sky-200 border border-sky-400/70 text-sky-950 dark:bg-[#38BDF8]/88 dark:border-[#07090D]/50 dark:text-[#04121D] z-10"
                      }`}
                    >
                      {isSelected && (
                        <div
                          onPointerDown={(e) => beginTrim(e, w, "left")}
                          onPointerMove={moveTrim}
                          onPointerUp={endTrim}
                          onPointerCancel={endTrim}
                          style={{ touchAction: "none" }}
                          aria-label="Trim caption start"
                          className="absolute -left-2 top-0 bottom-0 w-4 rounded-l-lg bg-white flex items-center justify-center shadow-md cursor-ew-resize"
                        >
                          <span className="w-[2px] h-4 rounded-full bg-zinc-700" />
                        </div>
                      )}
                      {(isSelected || widthPx >= 26) && (
                        <span className="px-1.5 text-[11px] font-bold truncate pointer-events-none">
                          {w.text}
                        </span>
                      )}
                      {isSelected && (
                        <div
                          onPointerDown={(e) => beginTrim(e, w, "right")}
                          onPointerMove={moveTrim}
                          onPointerUp={endTrim}
                          onPointerCancel={endTrim}
                          style={{ touchAction: "none" }}
                          aria-label="Trim caption end"
                          className="absolute -right-2 top-0 bottom-0 w-4 rounded-r-lg bg-white flex items-center justify-center shadow-md cursor-ew-resize"
                        >
                          <span className="w-[2px] h-4 rounded-full bg-zinc-700" />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* V1 Video Filmstrip Track (48px tall) */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                onSelectWords([]);
                setSelectedVideoClip((v) => !v);
                haptic(6);
              }}
              style={{ width: `${trackWidthPx}px` }}
              className={`relative h-[48px] shrink-0 rounded-xl overflow-hidden bg-slate-200 dark:bg-[#11151C] flex border-2 transition ${
                selectedVideoClip ? "border-[#0284C7] dark:border-white shadow-[0_0_16px_rgba(2,132,199,0.28)] dark:shadow-[0_0_16px_rgba(255,255,255,0.2)]" : "border-slate-300 dark:border-white/[0.12]"
              }`}
            >
              {filmstripFrames.length > 0
                ? filmstripFrames.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt=""
                      draggable={false}
                      className="flex-1 h-full object-cover min-w-0 pointer-events-none"
                    />
                  ))
                : Array.from({ length: 12 }).map((_, i) =>
                    !thumbFailed ? (
                      <img
                        key={i}
                        src={thumbUrl}
                        alt=""
                        draggable={false}
                        onError={onThumbError}
                        className="flex-1 h-full object-cover min-w-0 opacity-80 pointer-events-none"
                      />
                    ) : (
                      <div
                        key={i}
                        className="flex-1 h-full border-r border-slate-300/60 dark:border-black/40 bg-gradient-to-b from-slate-200 to-slate-300 dark:from-zinc-700/35 dark:to-zinc-900/70"
                      />
                    )
                  )}
              {filmstripLoading && (
                <div className="absolute inset-0 skeleton-shimmer opacity-45 pointer-events-none" />
              )}
            </div>

            {/* A1 Audio Waveform Track */}
            <div
              style={{ width: `${trackWidthPx}px` }}
              className={`relative h-[34px] shrink-0 rounded-lg bg-white dark:bg-[#0D1118] border border-slate-200 dark:border-white/[0.08] px-0.5 flex items-center gap-px overflow-hidden ${
                audioMuted ? "opacity-35" : waveformLoading ? "animate-pulse" : ""
              }`}
            >
              {waveformBars.map((h, i) => (
                <div
                  key={i}
                  style={{ height: `${h}%` }}
                  className="flex-1 bg-[#0284C7]/75 dark:bg-[#38BDF8]/80 rounded-full min-w-[1px]"
                />
              ))}

              {/* Red hatched tappable silence cuts */}
              {applyAutoTrim &&
                project.silences.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSilenceCut(s.id);
                      haptic(8);
                    }}
                    style={{
                      left: `${s.start * pxPerSecond}px`,
                      width: `${Math.max(8, (s.end - s.start) * pxPerSecond)}px`,
                    }}
                    title={s.isCut ? "Tap to restore silence" : "Tap to cut silence"}
                    className={`absolute inset-y-0 z-20 ${
                      s.isCut
                        ? "cut-hatch border-x border-red-400/80"
                        : "bg-transparent hover:bg-red-500/15"
                    }`}
                  />
                ))}
            </div>
          </div>
        </div>
        </div>

        {/* 4. Contextual Selection Action Strip */}
        {showActionBar && !activeSheet && (
          <div className="shrink-0 border-t border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#0D1118]/95 backdrop-blur-xl px-2.5 py-2 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                onSplitAtPlayhead();
                haptic(8);
              }}
              className="h-9 px-3 rounded-full border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#151B26] text-[11px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 shrink-0 active:bg-slate-200 dark:active:bg-white/10"
            >
              <Scissors className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#38BDF8]" />
              <span>Split</span>
            </button>
            {selectedWord && (
              <button
                type="button"
                onClick={() => {
                  setInlineEditWord(selectedWord);
                  setInlineDraft(selectedWord.text);
                }}
                className="h-9 px-3 rounded-full border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#151B26] text-[11px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 shrink-0 active:bg-slate-200 dark:active:bg-white/10"
              >
                <Pencil className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#38BDF8]" />
                <span>Edit Text</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveSheet("style")}
              className="h-9 px-3 rounded-full border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#151B26] text-[11px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 shrink-0 active:bg-slate-200 dark:active:bg-white/10"
            >
              <Palette className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#38BDF8]" />
              <span>Style</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFillGaps();
                haptic(8);
              }}
              className="h-9 px-3 rounded-full border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#151B26] text-[11px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 shrink-0 active:bg-slate-200 dark:active:bg-white/10"
            >
              <Link2 className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#38BDF8]" />
              <span>Fill Gaps</span>
            </button>
            {selectedWordIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onDeleteSelected();
                  haptic(10);
                }}
                className="h-9 px-3 rounded-full border border-red-500/35 bg-red-500/10 text-[11px] font-semibold text-red-700 dark:text-red-300 flex items-center gap-1.5 shrink-0 active:bg-red-500/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        )}

      </div>

      {/* 5. Expandable Glass Bottom Sheet (anchored between preview stage and tab bar, never trapped in timeline) */}
      {activeSheet && (
        <div
          style={{
            top: sheetExpanded
              ? "calc(env(safe-area-inset-top) + 48px + max(20dvh, 120px))"
              : "calc(env(safe-area-inset-top) + 48px + max(33dvh, 175px))",
            bottom: "calc(58px + env(safe-area-inset-bottom))",
          }}
          className="absolute inset-x-0 z-40 rounded-t-2xl border-t border-slate-200 dark:border-white/15 bg-white/98 dark:bg-[#0C1016]/98 backdrop-blur-2xl shadow-[0_-18px_48px_rgba(15,23,42,0.18)] dark:shadow-[0_-18px_48px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden transition-[top] duration-200"
        >
          {/* Drag Handle Pill + Compact Header */}
          <div className="shrink-0 px-3.5 pt-1.5 pb-1.5 border-b border-slate-200 dark:border-white/[0.07] flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSheetExpanded((v) => !v);
                haptic(6);
              }}
              aria-label={sheetExpanded ? "Collapse panel" : "Expand panel"}
              className="w-12 h-3 flex items-center justify-center"
            >
              <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/25" />
            </button>
            <div className="w-full flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider font-mono-label text-slate-800 dark:text-zinc-200">
                {activeSheet === "captions"
                  ? "Captions"
                  : activeSheet === "templates"
                    ? "Templates"
                    : activeSheet === "style"
                      ? "Style & Fonts"
                      : activeSheet === "autotrim"
                        ? "Auto Trim"
                        : activeSheet === "transform"
                          ? "Transform & Crop"
                          : "Media & Frame"}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSheetExpanded((v) => !v);
                    haptic(6);
                  }}
                  aria-label={sheetExpanded ? "Shrink sheet" : "Expand sheet"}
                  className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-zinc-300 flex items-center justify-center"
                >
                  {sheetExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet(null);
                    setSheetExpanded(false);
                  }}
                  aria-label="Close panel"
                  className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-zinc-300 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div
            className={
              activeSheet === "templates" || activeSheet === "style" || activeSheet === "transform"
                ? "flex-1 min-h-0 flex flex-col overflow-hidden"
                : "flex-1 min-h-0 overflow-y-auto overscroll-contain"
            }
          >
              {activeSheet === "templates" && (
                <StudioInspector
                  railTab="text"
                  forcedSubTab="templates"
                  hideSubTabs
                  styleConfig={project.styleConfig}
                  mediaTransform={mediaTransform}
                  safeZone={safeZone}
                  safeZonePlatform={safeZonePlatform}
                  onUpdateTransform={onUpdateTransform}
                  onResetTransform={onResetTransform}
                  onApplyTemplate={onUpdateStyle}
                  onUpdateStyle={onUpdateStyle}
                />
              )}

              {activeSheet === "style" && (
                <StudioInspector
                  railTab="text"
                  forcedSubTab="text"
                  hideSubTabs
                  styleConfig={project.styleConfig}
                  mediaTransform={mediaTransform}
                  safeZone={safeZone}
                  safeZonePlatform={safeZonePlatform}
                  onUpdateTransform={onUpdateTransform}
                  onResetTransform={onResetTransform}
                  onApplyTemplate={onUpdateStyle}
                  onUpdateStyle={onUpdateStyle}
                />
              )}

              {activeSheet === "transform" && (
                <StudioInspector
                  railTab="media"
                  styleConfig={project.styleConfig}
                  mediaTransform={mediaTransform}
                  safeZone={safeZone}
                  safeZonePlatform={safeZonePlatform}
                  onUpdateTransform={onUpdateTransform}
                  onResetTransform={onResetTransform}
                  onApplyTemplate={onUpdateStyle}
                  onUpdateStyle={onUpdateStyle}
                />
              )}

              {activeSheet === "captions" && (
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onToggleCaptions}
                        className={`w-9 h-5 rounded-full transition relative ${
                          captionsOn ? "bg-[#0369A1] dark:bg-[#38BDF8]" : "bg-slate-300 dark:bg-zinc-700"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition ${
                            captionsOn ? "left-4" : "left-0.5"
                          }`}
                        />
                      </button>
                      <span className="text-xs font-medium text-slate-800 dark:text-zinc-200">
                        {project.words.length} words · {project.language}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onSave}
                      className="h-8 px-3 rounded-full border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#151B26] text-[11px] font-semibold text-slate-900 dark:text-white flex items-center gap-1"
                    >
                      <Save className="w-3 h-3 text-[#0369A1] dark:text-[#38BDF8]" />
                      Save
                    </button>
                  </div>

                  {/* Language & Script mode quick re-generate */}
                  <select
                    value={languageDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      onSetLanguageDraft(val);
                      const opt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === val);
                      if (opt && scriptDraft !== "translated") {
                        onSetScriptDraft(opt.defaultScriptMode);
                      }
                    }}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#12161E] px-2.5 text-xs text-slate-900 dark:text-zinc-100"
                  >
                    {CAPTION_LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5">
                    {(["romanized", "original", "translated"] as ScriptMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onSetScriptDraft(m)}
                        className={`flex-1 py-1.5 rounded-lg border text-[10px] font-semibold capitalize ${
                          scriptDraft === m
                            ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#38BDF8] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]"
                            : "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-[#12161E] dark:text-zinc-400"
                        }`}
                      >
                        {m === "romanized" ? "Roman" : m === "original" ? "Native" : "Translate"}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={isReprocessing}
                      onClick={onReprocessLanguage}
                      className="h-8 px-2.5 rounded-lg bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:text-[#05080F] text-[10px] font-bold flex items-center gap-1 disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3 h-3 ${isReprocessing ? "animate-spin" : ""}`} />
                      Go
                    </button>
                  </div>
                  {scriptDraft === "translated" && (
                    <select
                      value={targetLangDraft}
                      onChange={(e) => onSetTargetLangDraft(e.target.value)}
                      className="w-full h-8 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#12161E] px-2 text-xs text-slate-900 dark:text-zinc-100"
                    >
                      {TARGET_TRANSLATION_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  )}
                  {reprocessError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{reprocessError}</p>
                  )}

                  {/* Word-chip transcript */}
                  <div className="flex flex-wrap gap-1.5">
                    {project.words.map((w) => {
                      const active = currentTime >= w.start && currentTime < w.end;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            if (selectedWordIds.includes(w.id)) {
                              setInlineEditWord(w);
                              setInlineDraft(w.text);
                              haptic(6);
                            } else {
                              onSeek(w.start);
                              onSelectWords([w.id]);
                            }
                          }}
                          className={`px-2 py-1 rounded-lg text-xs ${
                            w.isCut
                              ? "bg-red-500/12 text-slate-400 dark:text-zinc-500 line-through"
                              : active
                                ? "bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:text-[#04121D] font-bold"
                                : "bg-slate-100 text-slate-800 border border-slate-200 dark:bg-[#151B26] dark:text-zinc-200 dark:border-white/[0.08]"
                          }`}
                        >
                          {w.text}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeSheet === "autotrim" && (
                <div className="p-3.5 space-y-3">
                  <div className="rounded-xl border border-sky-600/30 bg-sky-600/10 dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/10 p-3 flex items-center justify-between">
                    <div>
                      <div className="font-mono-label text-[9px] text-[#0369A1] dark:text-[#7DD3FC]">TIME SAVED</div>
                      <div className="text-lg font-mono font-bold text-[#0369A1] dark:text-[#38BDF8]">
                        {totalSavedSec.toFixed(1)}s
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={onCutAllDetected}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:text-[#05080F] text-[10px] font-bold"
                      >
                        Cut all
                      </button>
                      <button
                        type="button"
                        onClick={onRestoreAllCuts}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#12161E] text-[10px] font-medium text-slate-700 dark:text-zinc-200 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </button>
                    </div>
                  </div>

                  {flaggedWords.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-mono-label text-[9px] text-slate-500 dark:text-zinc-500 uppercase">
                        Fillers &amp; Repeats ({flaggedWords.length})
                      </div>
                      {flaggedWords.map((w) => (
                        <div
                          key={w.id}
                          className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#12161E] px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <button type="button" onClick={() => onSeek(w.start)} className="text-left">
                            <span className={w.isCut ? "line-through text-slate-400 dark:text-zinc-500" : "text-slate-900 dark:text-white"}>
                              {w.text}
                            </span>
                            <span className="ml-2 font-mono text-[10px] text-slate-500 dark:text-zinc-500">
                              {w.start.toFixed(1)}s
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleWordCut(w.id)}
                            className="px-2.5 py-1 rounded-md bg-slate-200/80 text-slate-800 dark:bg-white/10 dark:text-zinc-100 text-[10px] font-semibold"
                          >
                            {w.isCut ? "Restore" : "Cut"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="font-mono-label text-[9px] text-slate-500 dark:text-zinc-500 uppercase">
                      Silences ({project.silences.length})
                    </div>
                    {project.silences.map((s) => (
                      <div
                        key={s.id}
                        className={`rounded-xl border px-3 py-2 flex items-center justify-between text-xs ${
                          s.isCut ? "border-red-500/35 bg-red-500/10" : "border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#12161E]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSeek(s.start)}
                          className="font-mono text-[11px] text-slate-800 dark:text-zinc-200"
                        >
                          {s.start.toFixed(1)}s → {s.end.toFixed(1)}s ({(s.end - s.start).toFixed(1)}s)
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleSilenceCut(s.id)}
                          className="px-2.5 py-1 rounded-md bg-slate-200/80 text-slate-800 dark:bg-white/10 dark:text-zinc-100 text-[10px] font-semibold"
                        >
                          {s.isCut ? "Restore" : "Cut"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeSheet === "media" && (
                <div className="p-3.5 space-y-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-[#0284C7] dark:border-[#38BDF8] bg-slate-50 dark:bg-[#12161E] p-1 space-y-1">
                      <div className="aspect-[16/10] rounded-lg overflow-hidden bg-slate-800 dark:bg-zinc-900 relative flex items-center justify-center">
                        {!thumbFailed ? (
                          <img src={thumbUrl} alt={project.title} onError={onThumbError} className="w-full h-full object-cover" />
                        ) : (
                          <Film className="w-5 h-5 text-zinc-300 dark:text-zinc-500" />
                        )}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-900 dark:text-white truncate px-1 pb-0.5">
                        {project.title}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmNewMedia(true)}
                      className="rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-[#10141B] flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-zinc-400"
                    >
                      <Plus className="w-4 h-4" />
                      <span className="text-[10px] font-medium">New media</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-mono-label text-[10px] text-slate-600 dark:text-zinc-400 uppercase">
                      Aspect Ratio
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {(["9:16", "original", "4:5", "1:1", "16:9"] as AspectRatio[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onUpdateStyle({ aspectRatio: r })}
                          className={`py-2 rounded-lg border text-[10px] font-mono font-semibold ${
                            project.styleConfig.aspectRatio === r
                              ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#38BDF8] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]"
                              : "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-[#12161E] dark:text-zinc-300"
                          }`}
                        >
                          {r === "original" ? "Orig" : r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-mono-label text-[10px] text-slate-600 dark:text-zinc-400 uppercase">
                      Canvas Background
                    </div>
                    <div className="flex items-center gap-2">
                      {CANVAS_BG_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onUpdateStyle({ canvasBg: hex })}
                          style={{ backgroundColor: hex }}
                          aria-label={`Background ${hex}`}
                          className={`w-8 h-8 rounded-full border-2 ${
                            project.styleConfig.canvasBg === hex ? "border-[#0284C7] dark:border-[#38BDF8]" : "border-slate-300 dark:border-white/20"
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={project.styleConfig.canvasBg || "#0b0b0d"}
                        onChange={(e) => onUpdateStyle({ canvasBg: e.target.value })}
                        className="w-8 h-8 rounded-full bg-transparent border border-slate-300 dark:border-white/20 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
      )}

      {/* 6. Native Bottom App Tab Bar (58px, frosted glass) */}
      <nav
        aria-label="Mobile studio tools"
        className="h-[58px] shrink-0 border-t border-slate-200 dark:border-white/[0.1] bg-white/95 dark:bg-[#0A0D12]/95 backdrop-blur-2xl grid grid-cols-6 z-40"
      >
        {(
          [
            { id: "captions", label: "Captions", icon: Subtitles },
            { id: "templates", label: "Templates", icon: LayoutTemplate },
            { id: "style", label: "Style", icon: Palette },
            { id: "autotrim", label: "Auto Trim", icon: Scissors },
            { id: "transform", label: "Transform", icon: Move },
            { id: "media", label: "Media", icon: Film },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSheet === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => toggleSheet(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
                active ? "text-[#0369A1] dark:text-[#38BDF8]" : "text-slate-500 active:text-slate-900 dark:text-zinc-400 dark:active:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="leading-none truncate max-w-full px-0.5">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Inline Caption Typo Editor Sheet */}
      {confirmNewMedia && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmNewMedia(false)}
        >
          <div
            className="w-full max-w-sm rounded-[26px] border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11151C] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Start a new project?</h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                Your current edits are saved on this device. Continue to pick a new video or audio?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmNewMedia(false)}
                className="h-10 rounded-full border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmNewMedia(false);
                  onOpenUpload();
                }}
                className="h-10 rounded-full bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] text-xs font-bold"
              >
                New Project
              </button>
            </div>
          </div>
        </div>
      )}

      {inlineEditWord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/75 backdrop-blur-sm flex items-end p-3 pb-[calc(12px+env(safe-area-inset-bottom))]"
          onClick={() => setInlineEditWord(null)}
        >
          <div
            className="w-full rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#11151C] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">Edit caption word</span>
              <span className="font-mono text-[10px] text-slate-500 dark:text-zinc-400">
                {inlineEditWord.start.toFixed(2)}s → {inlineEditWord.end.toFixed(2)}s
              </span>
            </div>
            <input
              autoFocus
              value={inlineDraft}
              onChange={(e) => setInlineDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitInlineEdit();
                if (e.key === "Escape") setInlineEditWord(null);
              }}
              className="w-full h-11 rounded-xl border border-[#0284C7] dark:border-[#38BDF8] bg-slate-50 dark:bg-[#07090D] px-3 text-sm text-slate-900 dark:text-white focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setInlineEditWord(null)}
                className="h-10 rounded-full border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={commitInlineEdit}
                className="h-10 rounded-full bg-[#0369A1] text-white dark:bg-[#38BDF8] dark:text-[#05080F] text-xs font-bold"
              >
                Save word
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
