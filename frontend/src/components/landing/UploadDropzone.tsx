"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileAudio,
  FileVideo,
  Globe2,
  Loader2,
  Type,
  UploadCloud,
} from "lucide-react";
import { ApiError, fetchJobStatus, fetchProject, saveProject, uploadProject } from "@/lib/api";
import { cacheProjectMedia } from "@/lib/mediaCache";
import { CAPTION_LANGUAGE_OPTIONS, TARGET_TRANSLATION_LANGUAGES } from "@/lib/languages";
import { AspectRatio, ScriptMode } from "@/lib/types";

const SPOKEN_LANGUAGES = [
  { value: "auto", label: "Auto-detect Spoken Language" },
  { value: "hindi", label: "Hindi (हिन्दी)" },
  { value: "telugu", label: "Telugu (తెలుగు)" },
  { value: "tamil", label: "Tamil (தமிழ்)" },
  { value: "kannada", label: "Kannada (ಕನ್ನಡ)" },
  { value: "malayalam", label: "Malayalam (മലയാളം)" },
  { value: "bengali", label: "Bengali (বাংলা)" },
  { value: "punjabi", label: "Punjabi (ਪੰਜਾਬੀ)" },
  { value: "gujarati", label: "Gujarati (ગુજરાતી)" },
  { value: "marathi", label: "Marathi (मराठी)" },
  { value: "english", label: "English" },
  { value: "spanish", label: "Spanish" },
  { value: "japanese", label: "Japanese" },
];

const PIPELINE_STEPS = [
  "Extracting Audio",
  "Transcribing Words",
  "Transliterating / Translating",
  "Analyzing Auto-Trim",
  "Ready",
];

const ASPECT_OPTIONS: Array<{
  id: AspectRatio;
  label: string;
  previewClass: string;
  iconW: number;
  iconH: number;
  dashed?: boolean;
}> = [
  { id: "9:16", label: "9:16", previewClass: "aspect-[9/16]", iconW: 12, iconH: 20 },
  { id: "original", label: "Original", previewClass: "aspect-[9/16]", iconW: 16, iconH: 14, dashed: true },
  { id: "1:1", label: "1:1", previewClass: "aspect-square", iconW: 16, iconH: 16 },
  { id: "4:5", label: "4:5", previewClass: "aspect-[4/5]", iconW: 14, iconH: 18 },
  { id: "16:9", label: "16:9", previewClass: "aspect-video", iconW: 22, iconH: 13 },
];

export const UploadDropzone: React.FC = () => {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const colorInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("auto");
  const [scriptMode, setScriptMode] = useState<ScriptMode>("original");
  const [targetLanguage, setTargetLanguage] = useState("English");

  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("9:16");
  const [backgroundColor, setBackgroundColor] = useState("#0b0b0d");
  const [hexDraft, setHexDraft] = useState("#0b0b0d");
  const [copiedHex, setCopiedHex] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [stepLabel, setStepLabel] = useState("Queued");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const isAudioFile = useMemo(
    () => Boolean(selectedFile?.name.match(/\.(mp3|wav)$/i)),
    [selectedFile]
  );

  const previewUrl = useMemo(() => {
    if (!selectedFile || typeof window === "undefined") return null;
    return URL.createObjectURL(selectedFile);
  }, [selectedFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const ext = "." + (file.name.split(".").pop()?.toLowerCase() || "");
    if (![".mp4", ".mov", ".webm", ".mp3", ".wav"].includes(ext)) {
      setError("Unsupported file. Upload .mp4, .mov, .webm, .mp3, or .wav.");
      return;
    }
    setError(null);
    setQuotaExceeded(false);
    setSelectedFile(file);
  };

  const handleHexChange = (value: string) => {
    setHexDraft(value);
    const normalized = value.trim().startsWith("#") ? value.trim() : `#${value.trim()}`;
    if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      setBackgroundColor(normalized.toLowerCase());
    }
  };

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(backgroundColor);
      setCopiedHex(true);
      setTimeout(() => setCopiedHex(false), 1400);
    } catch {
      // Ignore clipboard errors in restricted environments
    }
  };

  const handleStartProcessing = async () => {
    if (!selectedFile) return;
    setError(null);
    setQuotaExceeded(false);
    setIsProcessing(true);
    setStepLabel("Uploading media...");
    setProgress(5);

    try {
      const selectedOpt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === language);
      const effectiveLanguage = selectedOpt ? selectedOpt.baseLanguage : language;
      const job = await uploadProject({
        file: selectedFile,
        language: effectiveLanguage,
        scriptMode,
        targetLanguage: scriptMode === "translated" ? targetLanguage : undefined,
      });

      // Cache original media locally in IndexedDB so cloud exports can auto re-sync after container sleep
      cacheProjectMedia(job.projectId, selectedFile).catch(() => {});

      const poll = async () => {
        const status = await fetchJobStatus(job.projectId);
        setStepLabel(status.step);
        setProgress(status.progress);

        if (status.status === "ready") {
          try {
            const loaded = await fetchProject(job.projectId);
            await saveProject(job.projectId, {
              styleConfig: {
                ...loaded.styleConfig,
                aspectRatio,
                canvasBg: backgroundColor,
              },
            });
          } catch {
            // Proceed to editor even if optional style patch fails
          }
          router.push(`/editor/${job.projectId}`);
          return;
        }
        if (status.status === "failed") {
          setIsProcessing(false);
          setError(status.error || "Processing failed");
          return;
        }
        setTimeout(poll, 900);
      };
      setTimeout(poll, 600);
    } catch (err: unknown) {
      const isQuota =
        err instanceof ApiError && (err.code === "QUOTA_EXCEEDED" || err.status === 402);
      setIsProcessing(false);
      setQuotaExceeded(isQuota);
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const activeAspect = ASPECT_OPTIONS.find((a) => a.id === aspectRatio) || ASPECT_OPTIONS[0];

  return (
    <div className="w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-5 sm:p-6 shadow-2xl">
      {/* Header */}
      <div className="mb-5">
        <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500 mb-1">
          NEW PROJECT · STEP {step} OF 2
        </div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-white">
          {step === 1 ? "Upload media" : "Frame & background"}
        </h2>
      </div>

      {/* Processing View */}
      {isProcessing ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] p-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 animate-spin text-[#0369A1] dark:text-[#49B0EA]" />
              <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{stepLabel}</span>
            </div>
            <span className="text-xs font-mono text-[#0369A1] dark:text-[#49B0EA]">{progress}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden mb-4">
            <div
              className="h-full bg-[#0369A1] dark:bg-[#49B0EA] progress-shimmer rounded-full transition-all duration-300"
              style={{ width: `${Math.max(4, progress)}%` }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PIPELINE_STEPS.map((s) => {
              const active = stepLabel === s;
              const doneIdx = PIPELINE_STEPS.indexOf(stepLabel);
              const thisIdx = PIPELINE_STEPS.indexOf(s);
              const done = doneIdx > thisIdx || stepLabel === "Ready";
              return (
                <div
                  key={s}
                  className={`flex items-center gap-1.5 text-[11px] rounded-lg px-2 py-1 border transition ${
                    done
                      ? "border-sky-600/35 bg-sky-600/10 text-[#0369A1] dark:border-[#49B0EA]/40 dark:bg-[#49B0EA]/10 dark:text-[#49B0EA]"
                      : active
                        ? "border-[#0284C7] bg-sky-600/15 text-slate-900 dark:border-[#49B0EA]/60 dark:bg-[#49B0EA]/15 dark:text-white animate-pulse"
                        : "border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-500"
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{s}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : step === 1 ? (
        /* STEP 1 OF 2: Upload Media & Language */
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-mono-label uppercase tracking-wider text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
                <Globe2 className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />
                Spoken Language
              </label>
              <select
                value={language}
                onChange={(e) => {
                  const val = e.target.value;
                  setLanguage(val);
                  const opt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === val);
                  if (opt && scriptMode !== "translated") {
                    setScriptMode(opt.defaultScriptMode);
                  }
                }}
                className="h-10 rounded-xl bg-slate-50 dark:bg-[#08090A] border border-slate-200 dark:border-white/10 px-3 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-[#0284C7] dark:focus:border-[#49B0EA]"
              >
                {CAPTION_LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-[11px] font-mono-label uppercase tracking-wider text-slate-600 dark:text-zinc-400 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />
                Output Caption Script
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "romanized", label: "Romanized", sub: "Hinglish / Telugish" },
                    { id: "original", label: "Original Script", sub: "Native Script" },
                    { id: "translated", label: "Translated", sub: "Cross-Language" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScriptMode(opt.id)}
                    className={`rounded-xl border px-3 py-1.5 text-left transition ${
                      scriptMode === opt.id
                        ? "border-[#0284C7] bg-sky-600/10 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-[#08090A] dark:text-zinc-300 dark:hover:border-white/20"
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {scriptMode === "translated" && (
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] px-3.5 py-2">
              <span className="text-xs text-slate-600 dark:text-zinc-400">Translate captions into:</span>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="bg-transparent text-sm font-medium text-[#0369A1] dark:text-[#49B0EA] focus:outline-none"
              >
                {TARGET_TRANSLATION_LANGUAGES.map((t) => (
                  <option key={t} value={t} className="bg-white text-slate-900 dark:bg-[#111315] dark:text-zinc-100">
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-7 text-center transition ${
              dragOver
                ? "border-[#0284C7] bg-sky-600/10 dark:border-[#49B0EA] dark:bg-[#49B0EA]/10"
                : "border-slate-300 bg-slate-50/80 hover:border-[#0284C7]/60 dark:border-white/15 dark:bg-[#08090A]/70 dark:hover:border-[#49B0EA]/50"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".mp4,.mov,.webm,.mp3,.wav"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {selectedFile ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-11 h-11 rounded-full bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] flex items-center justify-center">
                  {isAudioFile ? (
                    <FileAudio className="w-5 h-5" />
                  ) : (
                    <FileVideo className="w-5 h-5" />
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{selectedFile.name}</div>
                <div className="text-xs text-slate-600 dark:text-zinc-400">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Click to swap file
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="w-11 h-11 rounded-full bg-slate-200/70 dark:bg-white/5 text-[#0369A1] dark:text-[#49B0EA] flex items-center justify-center">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                  Drop your video or audio here, or <span className="text-[#0369A1] dark:text-[#49B0EA] font-semibold">browse</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-zinc-500">
                  Supports .MP4, .MOV, .WEBM, .MP3, .WAV • Word-level sync + AI Auto-Trim
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-red-600/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/40 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
              <span>{error}</span>
              {quotaExceeded && (
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] text-[11px] font-bold shrink-0"
                >
                  Upgrade plan →
                </Link>
              )}
            </div>
          )}

          {selectedFile && (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="mt-4 w-full h-11 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] font-bold text-sm transition flex items-center justify-center gap-2"
            >
              Continue to Frame &amp; background
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </>
      ) : (
        /* STEP 2 OF 2: Frame & background */
        <div className="space-y-5">
          {/* Live Centered Preview Box */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#08090A] p-5 flex items-center justify-center min-h-[240px]">
            <div
              style={{ backgroundColor }}
              className={`relative rounded-xl overflow-hidden border border-slate-900/15 dark:border-white/15 shadow-lg flex items-center justify-center transition-all duration-200 ${activeAspect.previewClass} ${
                aspectRatio === "16:9"
                  ? "w-full max-w-[340px]"
                  : aspectRatio === "1:1"
                    ? "h-[200px]"
                    : aspectRatio === "4:5"
                      ? "h-[210px]"
                      : "h-[220px]"
              }`}
            >
              {previewUrl && !isAudioFile ? (
                <video
                  src={previewUrl}
                  muted
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 px-4 text-center">
                  <FileAudio className="w-8 h-8 text-[#49B0EA]" />
                  <span className="text-[11px] font-medium text-white/85 truncate max-w-[140px]">
                    {selectedFile?.name}
                  </span>
                </div>
              )}
              <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/65 font-mono text-[9px] text-white">
                {activeAspect.label}
              </span>
            </div>
          </div>

          {/* 5 Aspect Ratio Selector Cards */}
          <div className="grid grid-cols-5 gap-2">
            {ASPECT_OPTIONS.map((opt) => {
              const active = aspectRatio === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAspectRatio(opt.id)}
                  className={`rounded-xl border py-3 px-2 flex flex-col items-center justify-center gap-2 transition ${
                    active
                      ? "border-[#0284C7] bg-sky-600/10 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/10 dark:text-[#49B0EA]"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-[#08090A] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-zinc-200"
                  }`}
                >
                  <div
                    style={{ width: opt.iconW, height: opt.iconH }}
                    className={`rounded-[3px] border-[1.5px] ${
                      opt.dashed ? "border-dashed" : "border-solid"
                    } ${active ? "border-[#0369A1] dark:border-[#49B0EA]" : "border-current"}`}
                  />
                  <span className="text-[11px] font-semibold leading-none">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Background Color Picker Row */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => colorInputRef.current?.click()}
                style={{ backgroundColor }}
                className="w-10 h-10 rounded-lg border border-slate-300 dark:border-white/20 shrink-0 shadow-inner cursor-pointer"
                title="Pick background color"
              />
              <input
                ref={colorInputRef}
                type="color"
                value={backgroundColor}
                onChange={(e) => {
                  setBackgroundColor(e.target.value);
                  setHexDraft(e.target.value);
                }}
                className="sr-only"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">Background color</div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-500">
                  This can be edited afterwards — nothing to worry about.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] px-2.5 py-1.5 shrink-0">
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => handleHexChange(e.target.value)}
                onBlur={() => setHexDraft(backgroundColor)}
                aria-label="Background hex color"
                className="w-[68px] bg-transparent font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none uppercase"
              />
              <button
                type="button"
                onClick={handleCopyHex}
                className="text-slate-500 dark:text-zinc-400 hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition"
                title="Copy hex code"
              >
                {copiedHex ? (
                  <Check className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-600/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/40 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
              <span>{error}</span>
              {quotaExceeded && (
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] text-[11px] font-bold shrink-0"
                >
                  Upgrade plan →
                </Link>
              )}
            </div>
          )}

          {/* Bottom Action Row */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="h-11 px-5 rounded-full border border-slate-300 dark:border-white/15 bg-white dark:bg-[#08090A] hover:bg-slate-100 dark:hover:bg-[#16191C] text-slate-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleStartProcessing}
              className="flex-1 h-11 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  Create project
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
