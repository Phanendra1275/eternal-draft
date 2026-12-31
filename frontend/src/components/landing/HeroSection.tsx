"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  FileAudio,
  Film,
  Loader2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  ApiError,
  fetchJobStatus,
  fetchProject,
  fetchUsage,
  saveProject,
  uploadProject,
} from "@/lib/api";
import {
  CAPTION_LANGUAGE_OPTIONS,
  TARGET_TRANSLATION_LANGUAGES,
} from "@/lib/languages";
import { cacheProjectMedia } from "@/lib/mediaCache";
import { useUser } from "@/lib/supabase/useUser";
import { AspectRatio, ScriptMode } from "@/lib/types";

const ALLOWED_EXTS = [".mp4", ".mov", ".webm", ".mp3", ".wav"];
const RATIO_OPTIONS: Array<{ id: AspectRatio; label: string }> = [
  { id: "9:16", label: "9:16" },
  { id: "4:5", label: "4:5" },
  { id: "1:1", label: "1:1" },
  { id: "16:9", label: "16:9" },
  { id: "original", label: "Orig" },
];

interface MediaMeta {
  duration: number;
  width: number;
  height: number;
  isAudio: boolean;
}

function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function fmtFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function detectAspectRatio(w: number, h: number): AspectRatio {
  if (!w || !h) return "9:16";
  const ratio = w / h;
  if (ratio < 0.68) return "9:16";
  if (ratio < 0.9) return "4:5";
  if (ratio < 1.15) return "1:1";
  if (ratio > 1.45) return "16:9";
  return "original";
}

export const HeroSection: React.FC = () => {
  const router = useRouter();
  const user = useUser();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);

  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<MediaMeta | null>(null);
  const [presetValue, setPresetValue] = useState<string>("telugish");
  const [scriptMode, setScriptMode] = useState<ScriptMode>("romanized");
  const [targetLanguage, setTargetLanguage] = useState<string>("English");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("9:16");

  const [usage, setUsage] = useState<{ minutesUsed: number; minutesLimit: number }>({
    minutesUsed: 0,
    minutesLimit: 2,
  });

  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stepLabel, setStepLabel] = useState("Queued");
  const [error, setError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setUsage({ minutesUsed: 0, minutesLimit: 2 });
      return;
    }
    let cancelled = false;
    fetchUsage()
      .then((u) => {
        if (!cancelled) {
          setUsage({
            minutesUsed: u.minutesUsed ?? 0,
            minutesLimit: u.minutesLimit ?? 2,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      setMeta(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    const isAudio = /\.(mp3|wav)$/i.test(selectedFile.name);
    let cancelled = false;

    if (isAudio) {
      const audio = document.createElement("audio");
      audio.preload = "metadata";
      audio.src = url;
      audio.onloadedmetadata = () => {
        if (cancelled) return;
        setMeta({
          duration: Number.isFinite(audio.duration) ? audio.duration : 0,
          width: 0,
          height: 0,
          isAudio: true,
        });
        setAspectRatio("1:1");
      };
      audio.onerror = () => {
        if (!cancelled) setMeta({ duration: 0, width: 0, height: 0, isAudio: true });
      };
    } else {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.muted = true;
      video.src = url;
      video.onloadedmetadata = () => {
        if (cancelled) return;
        const w = video.videoWidth || 0;
        const h = video.videoHeight || 0;
        setMeta({
          duration: Number.isFinite(video.duration) ? video.duration : 0,
          width: w,
          height: h,
          isAudio: false,
        });
        if (w > 0 && h > 0) setAspectRatio(detectAspectRatio(w, h));
      };
      video.onerror = () => {
        if (!cancelled) setMeta({ duration: 0, width: 0, height: 0, isAudio: false });
      };
    }

    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  const selectedPreset = useMemo(
    () => CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === presetValue) ?? CAPTION_LANGUAGE_OPTIONS[0],
    [presetValue]
  );

  const remainingMin = Math.max(0, usage.minutesLimit - usage.minutesUsed);
  const clipMinutes = meta && meta.duration > 0 ? meta.duration / 60 : 0;
  const fitsAllowance = clipMinutes <= 0 || clipMinutes <= remainingMin + 0.08;

  const handleSelectFile = (file: File | undefined) => {
    if (!file) return;
    const ext = "." + (file.name.split(".").pop()?.toLowerCase() || "");
    if (!ALLOWED_EXTS.includes(ext)) {
      setError("Unsupported format. Drop .mp4, .mov, .webm, .mp3, or .wav.");
      return;
    }
    setError(null);
    setQuotaExceeded(false);
    setSelectedFile(file);
  };

  const handlePresetChange = (value: string) => {
    setPresetValue(value);
    const opt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === value);
    if (opt && scriptMode !== "translated") {
      setScriptMode(opt.defaultScriptMode);
    }
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setError(null);
    setQuotaExceeded(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleLaunchCaption = async () => {
    if (!selectedFile || isUploading) return;

    if (!user) {
      try {
        window.localStorage.setItem(
          "eternaldraft:quickStart",
          JSON.stringify({
            presetValue,
            scriptMode,
            targetLanguage,
            aspectRatio,
          })
        );
      } catch {
        // Ignore storage errors
      }
      router.push("/login?next=/projects");
      return;
    }

    setError(null);
    setQuotaExceeded(false);
    setIsUploading(true);
    setStepLabel("Uploading media…");
    setProgress(8);

    try {
      const job = await uploadProject({
        file: selectedFile,
        language: selectedPreset.baseLanguage,
        scriptMode,
        targetLanguage: scriptMode === "translated" ? targetLanguage : undefined,
      });

      cacheProjectMedia(job.projectId, selectedFile).catch(() => {});

      const poll = async () => {
        if (!mountedRef.current) return;
        try {
          const status = await fetchJobStatus(job.projectId);
          if (!mountedRef.current) return;
          setProgress(Math.max(10, status.progress || 10));
          setStepLabel(status.step || "Processing…");

          if (status.status === "ready") {
            try {
              const proj = await fetchProject(job.projectId);
              if (proj.styleConfig && proj.styleConfig.aspectRatio !== aspectRatio) {
                await saveProject(job.projectId, {
                  styleConfig: { ...proj.styleConfig, aspectRatio },
                });
              }
            } catch {
              // Proceed to editor even if optional aspectRatio sync fails
            }
            if (!mountedRef.current) return;
            router.push(`/editor/${job.projectId}`);
            return;
          }
          if (status.status === "failed") {
            setIsUploading(false);
            setError(status.error || "Transcription failed. Please try again.");
            return;
          }
          pollTimerRef.current = window.setTimeout(poll, 1400);
        } catch (err) {
          if (!mountedRef.current) return;
          setIsUploading(false);
          setError(err instanceof Error ? err.message : "Lost connection while processing.");
        }
      };

      pollTimerRef.current = window.setTimeout(poll, 900);
    } catch (err) {
      if (!mountedRef.current) return;
      setIsUploading(false);
      if (err instanceof ApiError && err.code === "QUOTA_EXCEEDED") {
        setQuotaExceeded(true);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
      }
    }
  };

  return (
    <section className="relative overflow-hidden bg-[#F5F7FA] dark:bg-[#0B0D0F] pt-24 sm:pt-36 pb-12 sm:pb-24 px-4 sm:px-6 border-b border-slate-200/80 dark:border-white/[0.06]">
      {/* Subtle Architectural Hairline Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.04)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.032)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.032)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_20%,transparent_100%)]"
      />

      {/* Quiet Top-Center Ambient Tint */}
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

        {/* Display Headline with Hand-Drawn Loop + NLE Selection Bounding Box */}
        <h1 className="text-[32px] min-[400px]:text-[38px] sm:text-[60px] lg:text-[74px] font-bold tracking-[-0.045em] leading-[1.08] sm:leading-[1.06] text-slate-900 dark:text-[#F4F6F8] mb-5 sm:mb-6 select-none">
          <span className="inline-flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4">
            <span>Human-Grade</span>
            <span className="relative inline-block px-2 sm:px-3 text-[#0369A1] dark:text-[#49B0EA]">
              <span className="relative z-10">Natural</span>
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

          <span className="relative inline-block mt-2 sm:mt-3 px-3 sm:px-6 py-1 sm:py-1.5 border border-slate-500/70 dark:border-white/55">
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
        <div className="flex flex-wrap items-center justify-center gap-3 mb-12 sm:mb-14">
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

        {/* Studio Quick-Start Dropzone & Instant Clip Inspector */}
        <div className="w-full max-w-4xl mx-auto">
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#141618] overflow-hidden text-left shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_64px_-24px_rgba(0,0,0,0.8)]">
            <div className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr]">
              {/* Left Pane: Real Drag-and-Drop Media Inspector */}
              <div className="p-4 sm:p-5 border-b md:border-b-0 md:border-r border-slate-200/90 dark:border-white/[0.08] flex flex-col min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp4,.mov,.webm,.mp3,.wav,video/*,audio/*"
                  className="hidden"
                  onChange={(e) => handleSelectFile(e.target.files?.[0])}
                />

                {!selectedFile ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      handleSelectFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`flex-1 min-h-[210px] w-full rounded-xl border border-dashed p-6 flex flex-col items-center justify-center text-center transition cursor-pointer ${
                      dragOver
                        ? "border-[#0369A1] bg-sky-600/8 dark:border-[#49B0EA] dark:bg-[#49B0EA]/10"
                        : "border-slate-300 dark:border-white/[0.14] bg-slate-50/70 dark:bg-[#0B0D0F]/70 hover:border-[#0369A1]/60 dark:hover:border-[#49B0EA]/55 hover:bg-slate-100/70 dark:hover:bg-[#0B0D0F]"
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl bg-sky-600/12 dark:bg-[#49B0EA]/15 text-[#0369A1] dark:text-[#49B0EA] flex items-center justify-center mb-3.5">
                      <UploadCloud className="w-5 h-5" />
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white tracking-[-0.01em]">
                      Drop a video or audio clip here
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-xs">
                      Instant local duration &amp; aspect-ratio check — nothing
                      uploads until you start captioning.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-zinc-400">
                      {[".MP4", ".MOV", ".WEBM", ".MP3", ".WAV"].map((ext) => (
                        <span
                          key={ext}
                          className="px-2 py-0.5 rounded bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08]"
                        >
                          {ext}
                        </span>
                      ))}
                    </div>
                  </button>
                ) : (
                  <div className="flex-1 flex flex-col justify-between gap-4 min-h-[210px]">
                    {/* Local Media Preview */}
                    <div className="relative rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-950 overflow-hidden flex items-center justify-center h-[142px]">
                      {meta?.isAudio ? (
                        <div className="flex flex-col items-center gap-2 text-zinc-300">
                          <FileAudio className="w-8 h-8 text-[#49B0EA]" />
                          <span className="text-[11px] font-mono">Audio track ready</span>
                        </div>
                      ) : previewUrl ? (
                        <video
                          src={previewUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain bg-black"
                        />
                      ) : (
                        <Film className="w-7 h-7 text-zinc-500" />
                      )}

                      {!isUploading && (
                        <button
                          type="button"
                          onClick={handleClearFile}
                          aria-label="Remove selected clip"
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Filename & Instant Probe Specs */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {selectedFile.name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 shrink-0 tabular-nums">
                          {fmtFileSize(selectedFile.size)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-zinc-200 tabular-nums">
                          {meta && meta.duration > 0 ? fmtDuration(meta.duration) : "Checking…"}
                        </span>
                        {meta && meta.width > 0 && meta.height > 0 && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-zinc-200 tabular-nums">
                            {meta.width}×{meta.height}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded font-semibold tabular-nums ${
                            fitsAllowance
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          }`}
                        >
                          {clipMinutes > 0
                            ? fitsAllowance
                              ? `Uses ${clipMinutes.toFixed(1)}m · Fits ${remainingMin.toFixed(1)}m left`
                              : `Uses ${clipMinutes.toFixed(1)}m · ${remainingMin.toFixed(1)}m left`
                            : "Local preview"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Pane: Output Config & Launch */}
              <div className="p-5 bg-slate-50/70 dark:bg-white/[0.015] flex flex-col justify-between gap-4 min-w-0">
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-400">
                      Quick Start
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                      {user
                        ? `${remainingMin.toFixed(1)}m left`
                        : "2.0m free"}
                    </span>
                  </div>

                  {/* Language Preset */}
                  <div className="space-y-1">
                    <label
                      htmlFor="hero-lang-select"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-300"
                    >
                      Language
                    </label>
                    <select
                      id="hero-lang-select"
                      value={presetValue}
                      disabled={isUploading}
                      onChange={(e) => handlePresetChange(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0B0D0F] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0369A1]/30 focus:border-[#0369A1] dark:focus:ring-[#49B0EA]/30 dark:focus:border-[#49B0EA]"
                    >
                      {CAPTION_LANGUAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Script Mode */}
                  <div className="space-y-1">
                    <span className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-300">
                      Script
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-100 dark:bg-[#0B0D0F] p-0.5 text-[11px] font-semibold">
                      {(
                        [
                          { id: "original", label: "Native" },
                          { id: "romanized", label: "Roman" },
                          { id: "translated", label: "Translate" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isUploading}
                          onClick={() => setScriptMode(opt.id)}
                          className={`py-1 rounded-[6px] transition cursor-pointer ${
                            scriptMode === opt.id
                              ? "bg-white text-slate-900 shadow-2xs dark:bg-[#23272C] dark:text-white"
                              : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {scriptMode === "translated" && (
                    <select
                      aria-label="Target translation language"
                      value={targetLanguage}
                      disabled={isUploading}
                      onChange={(e) => setTargetLanguage(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0B0D0F] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0369A1]/30 dark:focus:ring-[#49B0EA]/30"
                    >
                      {TARGET_TRANSLATION_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          Translate to {lang}
                        </option>
                      ))}
                    </select>
                  )}

                  {/* Aspect Ratio */}
                  <div className="space-y-1">
                    <span className="block text-[11px] font-semibold text-slate-700 dark:text-zinc-300">
                      Canvas ratio
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {RATIO_OPTIONS.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          disabled={isUploading}
                          onClick={() => setAspectRatio(r.id)}
                          className={`h-8 sm:h-7 rounded-md border text-[10px] font-mono font-semibold transition cursor-pointer ${
                            aspectRatio === r.id
                              ? "border-[#0369A1] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/18 dark:text-[#87D2FA]"
                              : "border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B0D0F] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Upload Progress / Error / Primary Action */}
                <div className="space-y-2.5 pt-1">
                  {isUploading && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-slate-600 dark:text-zinc-300 truncate pr-2">
                          {stepLabel}
                        </span>
                        <span className="font-bold text-[#0369A1] dark:text-[#49B0EA] tabular-nums">
                          {progress}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.1] overflow-hidden">
                        <div
                          className="h-full bg-[#0369A1] dark:bg-[#49B0EA] transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="flex items-start gap-1.5 text-[11px] text-rose-600 dark:text-rose-400 leading-snug">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        {error}{" "}
                        {quotaExceeded && (
                          <Link
                            href="/pricing"
                            className="font-bold text-[#0369A1] dark:text-[#49B0EA] underline"
                          >
                            Upgrade plan →
                          </Link>
                        )}
                      </span>
                    </div>
                  )}

                  {!selectedFile ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-10 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Select video or audio</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={handleLaunchCaption}
                      className="w-full h-10 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-65 cursor-pointer"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Processing…</span>
                        </>
                      ) : user ? (
                        <>
                          <span>Caption this clip</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Sign in to caption</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Minimal Status Pill Under Quick-Start */}
          <div className="mt-3 flex items-center justify-end sm:pr-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white/90 dark:bg-[#141618] text-[11px] font-medium text-slate-600 dark:text-zinc-300 shadow-2xs dark:shadow-none">
              <Check className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA]" />
              <span>
                {selectedFile && meta && meta.duration > 0
                  ? `Ready · ${fmtDuration(meta.duration)} ${selectedPreset.label.split(" ")[0]} (${aspectRatio})`
                  : "Instant local check · Free 2 min · Auto-Trim ready"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const HeroSectionMemo = React.memo(HeroSection);
