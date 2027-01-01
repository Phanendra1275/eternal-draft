"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  Server,
  Type,
  UploadCloud,
  X,
} from "lucide-react";
import { fetchJobStatus, fetchProject, saveProject, uploadProject } from "@/lib/api";
import { CAPTION_LANGUAGE_OPTIONS, TARGET_TRANSLATION_LANGUAGES } from "@/lib/languages";
import { editorHref } from "@/lib/navigation";
import { openServerSettingsModal, triggerHaptic } from "@/lib/native";
import { registerBackHandler } from "@/lib/backHandler";
import {
  extractAndSaveThumbnail,
  saveLocalProjectData,
  saveLocalProjectMedia,
  upsertLocalProjectMeta,
} from "@/lib/mobileStorage";
import type { AspectRatio, ScriptMode } from "@/lib/types";

interface MobileNewProjectSheetProps {
  open: boolean;
  initialMediaFilter?: "video" | "audio" | "all";
  onClose: () => void;
  onCreated?: (projectId: string) => void;
}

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
  { id: "original", label: "Orig", previewClass: "aspect-[9/16]", iconW: 16, iconH: 14, dashed: true },
  { id: "4:5", label: "4:5", previewClass: "aspect-[4/5]", iconW: 14, iconH: 18 },
  { id: "1:1", label: "1:1", previewClass: "aspect-square", iconW: 16, iconH: 16 },
  { id: "16:9", label: "16:9", previewClass: "aspect-video", iconW: 22, iconH: 13 },
];

const BG_SWATCHES = ["#0b0b0d", "#000000", "#0F172A", "#1E1B4B", "#0C2230", "#1C1917"];

export const MobileNewProjectSheet: React.FC<MobileNewProjectSheetProps> = ({
  open,
  initialMediaFilter = "all",
  onClose,
  onCreated,
}) => {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const colorInputRef = useRef<HTMLInputElement | null>(null);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const cancelledRef = useRef(false);
  const pollTimerRef = useRef<number | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("auto");
  const [scriptMode, setScriptMode] = useState<ScriptMode>("original");
  const [targetLanguage, setTargetLanguage] = useState("English");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(
    initialMediaFilter === "audio" ? "1:1" : "9:16"
  );
  const [backgroundColor, setBackgroundColor] = useState("#0b0b0d");
  const [hexDraft, setHexDraft] = useState("#0b0b0d");
  const [copiedHex, setCopiedHex] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [stepLabel, setStepLabel] = useState("Queued");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current !== null) window.clearTimeout(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    cancelledRef.current = false;
    setStep(1);
    setSelectedFile(null);
    setAspectRatio(initialMediaFilter === "audio" ? "1:1" : "9:16");
    setError(null);
    setIsProcessing(false);
    setProgress(0);
    setStepLabel("Queued");
  }, [open, initialMediaFilter]);

  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      if (isProcessing) {
        cancelledRef.current = true;
        if (pollTimerRef.current !== null) window.clearTimeout(pollTimerRef.current);
        setIsProcessing(false);
        submittingRef.current = false;
        return true;
      }
      if (step === 2) {
        setStep(1);
        return true;
      }
      onClose();
      return true;
    });
  }, [open, step, isProcessing, onClose]);

  const isAudioFile = useMemo(
    () => Boolean(selectedFile?.type.startsWith("audio/") || selectedFile?.name.match(/\.(mp3|wav)$/i)),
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

  if (!open) return null;

  const acceptAttr =
    initialMediaFilter === "audio"
      ? "audio/*,.mp3,.wav"
      : initialMediaFilter === "video"
        ? "video/*,.mp4,.mov,.webm"
        : "video/*,audio/*,.mp4,.mov,.webm,.mp3,.wav";

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const ext = "." + (file.name.split(".").pop()?.toLowerCase() || "");
    const allowed = [".mp4", ".mov", ".webm", ".mp3", ".wav", ".m4a", ".ogg"];
    const validMime = file.type.startsWith("video/") || file.type.startsWith("audio/");
    if (!validMime && !allowed.includes(ext)) {
      setError("Unsupported file. Choose a video (.mp4, .mov, .webm) or audio (.mp3, .wav) file.");
      return;
    }
    void triggerHaptic("light");
    setError(null);
    setSelectedFile(file);
    if (file.type.startsWith("audio/") || ext === ".mp3" || ext === ".wav") {
      setAspectRatio("1:1");
    } else if (aspectRatio === "1:1" && initialMediaFilter !== "audio") {
      setAspectRatio("9:16");
    }
  };

  const handleHexChange = (val: string) => {
    setHexDraft(val);
    const normalized = val.trim().startsWith("#") ? val.trim() : `#${val.trim()}`;
    if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      setBackgroundColor(normalized.toLowerCase());
    }
  };

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(backgroundColor);
      setCopiedHex(true);
      window.setTimeout(() => setCopiedHex(false), 1400);
    } catch {
      // Ignore
    }
  };

  const handleStartProcessing = async () => {
    if (!selectedFile || submittingRef.current || isProcessing) return;
    submittingRef.current = true;
    cancelledRef.current = false;
    setError(null);
    setIsProcessing(true);
    setStepLabel("Saving media to phone...");
    setProgress(4);

    const stopWithError = (message: string) => {
      submittingRef.current = false;
      if (!mountedRef.current) return;
      setIsProcessing(false);
      setError(message);
    };

    try {
      const selectedOpt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === language);
      const effectiveLanguage = selectedOpt ? selectedOpt.baseLanguage : language;

      setStepLabel("Uploading for AI captions...");
      setProgress(10);
      const job = await uploadProject({
        file: selectedFile,
        language: effectiveLanguage,
        scriptMode,
        targetLanguage: scriptMode === "translated" ? targetLanguage : undefined,
        aspectRatio,
        canvasBg: backgroundColor,
      });

      if (cancelledRef.current) return;

      // Save media + thumbnail + initial metadata immediately to mobile storage
      await Promise.all([
        saveLocalProjectMedia(job.projectId, selectedFile).catch(() => null),
        extractAndSaveThumbnail(job.projectId, selectedFile).catch(() => null),
        upsertLocalProjectMeta({
          projectId: job.projectId,
          title: selectedFile.name.replace(/\.[^.]+$/, "") || "New Project",
          mediaType: isAudioFile ? "audio" : "video",
          language: effectiveLanguage,
          scriptMode,
          aspectRatio,
          status: "processing",
          step: "Extracting Audio",
          progress: 14,
          mediaSizeBytes: selectedFile.size,
          hasLocalMedia: true,
        }),
      ]);

      const poll = async () => {
        if (!mountedRef.current || cancelledRef.current) return;
        try {
          const status = await fetchJobStatus(job.projectId);
          if (!mountedRef.current || cancelledRef.current) return;
          setStepLabel(status.step);
          setProgress(Math.max(12, status.progress));

          void upsertLocalProjectMeta({
            projectId: job.projectId,
            status: status.status,
            step: status.step,
            progress: status.progress,
          });

          if (status.status === "ready") {
            const loaded = await fetchProject(job.projectId);
            const patched =
              loaded.styleConfig?.aspectRatio !== aspectRatio ||
              loaded.styleConfig?.canvasBg?.toLowerCase() !== backgroundColor.toLowerCase()
                ? {
                    ...loaded,
                    styleConfig: {
                      ...loaded.styleConfig,
                      aspectRatio,
                      canvasBg: backgroundColor,
                    },
                  }
                : loaded;

            if (patched !== loaded) {
              await saveProject(job.projectId, { styleConfig: patched.styleConfig }).catch(() => {});
            }

            await saveLocalProjectData(patched, {
              hasLocalMedia: true,
              mediaSizeBytes: selectedFile.size,
              syncedWithBackend: true,
            });

            if (!mountedRef.current || cancelledRef.current) return;
            setStepLabel("Ready");
            setProgress(100);
            submittingRef.current = false;
            void triggerHaptic("medium");
            onCreated?.(job.projectId);
            onClose();
            router.push(editorHref(job.projectId));
            return;
          }

          if (status.status === "failed") {
            stopWithError(status.error || "Caption processing failed.");
            return;
          }
          pollTimerRef.current = window.setTimeout(poll, 900);
        } catch (err) {
          stopWithError(
            err instanceof Error ? err.message : "Connection lost while generating captions."
          );
        }
      };
      pollTimerRef.current = window.setTimeout(poll, 700);
    } catch (err) {
      stopWithError(
        err instanceof Error
          ? err.message
          : "Could not reach backend server. Check your Server URL."
      );
    }
  };

  const activeAspect = ASPECT_OPTIONS.find((a) => a.id === aspectRatio) || ASPECT_OPTIONS[0];
  const isNetworkError =
    error &&
    /fetch|network|reach|timeout|server|backend|url|failed/i.test(error);

  return (
    <div className="fixed inset-0 z-[80] ed-ambient-canvas text-zinc-100 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ed-sheet-enter">
      {/* Top Native Header */}
      <header className="h-14 shrink-0 px-4 border-b border-white/[0.08] bg-[#08090A]/85 backdrop-blur-xl flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (isProcessing) {
              cancelledRef.current = true;
              if (pollTimerRef.current !== null) window.clearTimeout(pollTimerRef.current);
              setIsProcessing(false);
              submittingRef.current = false;
              return;
            }
            if (step === 2) {
              setStep(1);
            } else {
              onClose();
            }
          }}
          aria-label="Back"
          className="w-10 h-10 rounded-full bg-[#131822] border border-white/10 text-zinc-200 flex items-center justify-center shrink-0 active:scale-95 transition"
        >
          {step === 2 && !isProcessing ? (
            <ArrowLeft className="w-4 h-4" />
          ) : (
            <X className="w-4 h-4" />
          )}
        </button>

        <div className="text-center min-w-0">
          <div className="font-mono-label text-[9px] uppercase tracking-[0.14em] text-[#49B0EA]">
            {isProcessing ? "PROCESSING" : `STEP ${step} OF 2`}
          </div>
          <h2 className="text-sm font-bold text-white truncate">
            {isProcessing
              ? "Generating captions"
              : step === 1
                ? "New project"
                : "Frame & background"}
          </h2>
        </div>

        <button
          type="button"
          onClick={openServerSettingsModal}
          aria-label="Server settings"
          className="w-10 h-10 rounded-full bg-[#131822] border border-white/10 text-[#49B0EA] flex items-center justify-center shrink-0 active:scale-95 transition"
        >
          <Server className="w-4 h-4" />
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 space-y-5">
        {isProcessing ? (
          <div className="my-auto pt-8 space-y-6">
            <div className="rounded-[28px] border border-[#49B0EA]/30 bg-[#10151E]/90 backdrop-blur-xl p-6 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-[#49B0EA]/15 border border-[#49B0EA]/35 text-[#49B0EA] flex items-center justify-center shrink-0">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{stepLabel}</div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      Saved locally on your phone
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-[#49B0EA]">{progress}%</span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#49B0EA] progress-shimmer rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(5, progress)}%` }}
                />
              </div>

              <div className="space-y-2">
                {PIPELINE_STEPS.map((s) => {
                  const doneIdx = PIPELINE_STEPS.indexOf(stepLabel);
                  const thisIdx = PIPELINE_STEPS.indexOf(s);
                  const active = stepLabel === s;
                  const done = doneIdx > thisIdx || stepLabel === "Ready";
                  return (
                    <div
                      key={s}
                      className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 border text-xs transition ${
                        done
                          ? "border-[#49B0EA]/35 bg-[#49B0EA]/10 text-[#87D2FA]"
                          : active
                            ? "border-[#49B0EA]/60 bg-[#49B0EA]/15 text-white font-semibold"
                            : "border-white/[0.06] bg-[#0A0D13] text-zinc-500"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{s}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                cancelledRef.current = true;
                if (pollTimerRef.current !== null) window.clearTimeout(pollTimerRef.current);
                setIsProcessing(false);
                submittingRef.current = false;
              }}
              className="w-full h-12 rounded-full border border-white/15 bg-[#12161E] text-xs font-semibold text-zinc-300"
            >
              Cancel processing
            </button>
          </div>
        ) : step === 1 ? (
          <>
            {/* Media Picker Hero Card */}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={`w-full rounded-[28px] border-2 border-dashed p-6 text-center transition active:scale-[0.99] ${
                selectedFile
                  ? "border-[#49B0EA]/60 bg-[#49B0EA]/[0.08]"
                  : "border-white/15 bg-[#10141C]/85"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept={acceptAttr}
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              {selectedFile ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#49B0EA]/20 border border-[#49B0EA]/40 text-[#49B0EA] flex items-center justify-center">
                    {isAudioFile ? (
                      <FileAudio className="w-7 h-7" />
                    ) : (
                      <FileVideo className="w-7 h-7" />
                    )}
                  </div>
                  <div className="space-y-1 max-w-full">
                    <div className="text-sm font-bold text-white truncate px-2">
                      {selectedFile.name}
                    </div>
                    <div className="text-xs text-[#87D2FA] font-medium">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Tap to change
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#49B0EA]/15 border border-[#49B0EA]/35 text-[#49B0EA] flex items-center justify-center">
                    <UploadCloud className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-base font-bold text-white">
                      Choose from Gallery or Files
                    </div>
                    <div className="text-xs text-zinc-400">
                      MP4, MOV, WEBM, MP3 or WAV · Saved to phone storage
                    </div>
                  </div>
                </div>
              )}
            </button>

            {/* Spoken Language */}
            <div className="rounded-[24px] border border-white/[0.08] bg-[#10141C]/90 p-4 space-y-2.5">
              <label
                htmlFor="mp-lang"
                className="text-[11px] font-mono-label uppercase tracking-wider text-zinc-400 flex items-center gap-1.5"
              >
                <Globe2 className="w-3.5 h-3.5 text-[#49B0EA]" />
                Spoken Language
              </label>
              <select
                id="mp-lang"
                value={language}
                onChange={(e) => {
                  const val = e.target.value;
                  setLanguage(val);
                  const opt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === val);
                  if (opt && scriptMode !== "translated") setScriptMode(opt.defaultScriptMode);
                }}
                className="w-full h-12 rounded-2xl border border-white/10 bg-[#080B10] px-3.5 text-sm text-white focus:outline-none focus:border-[#49B0EA]"
              >
                {CAPTION_LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Output Script Mode */}
            <div className="rounded-[24px] border border-white/[0.08] bg-[#10141C]/90 p-4 space-y-2.5">
              <div className="text-[11px] font-mono-label uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 text-[#49B0EA]" />
                Caption Script
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "romanized", label: "Roman", sub: "Telugish / Hinglish" },
                    { id: "original", label: "Native", sub: "Original Script" },
                    { id: "translated", label: "Translate", sub: "Cross-Language" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScriptMode(opt.id)}
                    className={`rounded-2xl border py-3 px-2 text-center transition ${
                      scriptMode === opt.id
                        ? "border-[#49B0EA] bg-[#49B0EA]/18 text-[#87D2FA]"
                        : "border-white/10 bg-[#080B10] text-zinc-300"
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[9px] text-zinc-400 truncate mt-0.5">{opt.sub}</div>
                  </button>
                ))}
              </div>
              {scriptMode === "translated" && (
                <select
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  className="w-full h-11 mt-1 rounded-2xl border border-white/10 bg-[#080B10] px-3.5 text-sm text-[#87D2FA] focus:outline-none focus:border-[#49B0EA]"
                >
                  {TARGET_TRANSLATION_LANGUAGES.map((t) => (
                    <option key={t} value={t}>
                      Translate to {t}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Live Preview */}
            <div className="rounded-[28px] border border-white/[0.08] bg-[#0B0E14]/90 p-5 flex items-center justify-center min-h-[240px]">
              <div
                style={{ backgroundColor }}
                className={`relative rounded-2xl overflow-hidden border border-white/15 shadow-2xl flex items-center justify-center transition-all duration-200 ${activeAspect.previewClass} ${
                  aspectRatio === "16:9"
                    ? "w-full max-w-[300px]"
                    : aspectRatio === "1:1"
                      ? "h-[190px]"
                      : aspectRatio === "4:5"
                        ? "h-[205px]"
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
                    <span className="text-[11px] font-medium text-zinc-200 truncate max-w-[140px]">
                      {selectedFile?.name}
                    </span>
                  </div>
                )}
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/70 font-mono text-[9px] text-white">
                  {activeAspect.label}
                </span>
              </div>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="space-y-2">
              <div className="font-mono-label text-[10px] uppercase tracking-wider text-zinc-400 px-1">
                Aspect Ratio
              </div>
              <div className="grid grid-cols-5 gap-2">
                {ASPECT_OPTIONS.map((opt) => {
                  const active = aspectRatio === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAspectRatio(opt.id)}
                      className={`rounded-2xl border py-3 px-1 flex flex-col items-center justify-center gap-2 transition ${
                        active
                          ? "border-[#49B0EA] bg-[#49B0EA]/16 text-[#87D2FA]"
                          : "border-white/10 bg-[#10141C] text-zinc-400"
                      }`}
                    >
                      <div
                        style={{ width: opt.iconW, height: opt.iconH }}
                        className={`rounded-[3px] border-[1.5px] ${
                          opt.dashed ? "border-dashed" : "border-solid"
                        } ${active ? "border-[#49B0EA]" : "border-current"}`}
                      />
                      <span className="text-[10px] font-bold leading-none">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background Color */}
            <div className="rounded-[24px] border border-white/[0.08] bg-[#10141C]/90 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => colorInputRef.current?.click()}
                    style={{ backgroundColor }}
                    className="w-10 h-10 rounded-xl border border-white/20 shrink-0"
                    aria-label="Pick background color"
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
                  <div>
                    <div className="text-xs font-bold text-white">Canvas Background</div>
                    <div className="text-[10px] text-zinc-400">Editable anytime in studio</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#080B10] px-2.5 py-1.5">
                  <input
                    type="text"
                    value={hexDraft}
                    onChange={(e) => handleHexChange(e.target.value)}
                    onBlur={() => setHexDraft(backgroundColor)}
                    aria-label="Background hex color"
                    className="w-[62px] bg-transparent font-mono text-[11px] text-zinc-100 focus:outline-none uppercase"
                  />
                  <button type="button" onClick={handleCopyHex} className="text-zinc-400">
                    {copiedHex ? (
                      <Check className="w-3.5 h-3.5 text-[#49B0EA]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                {BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setBackgroundColor(hex);
                      setHexDraft(hex);
                    }}
                    style={{ backgroundColor: hex }}
                    aria-label={`Color ${hex}`}
                    className={`w-8 h-8 rounded-full border-2 transition ${
                      backgroundColor.toLowerCase() === hex.toLowerCase()
                        ? "border-[#49B0EA] scale-110"
                        : "border-white/20"
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {error && !isProcessing && (
          <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-200 space-y-2.5">
            <p className="leading-relaxed">{error}</p>
            {isNetworkError && (
              <button
                type="button"
                onClick={openServerSettingsModal}
                className="h-9 px-3.5 rounded-full bg-white/10 text-white text-[11px] font-semibold inline-flex items-center gap-1.5"
              >
                <Server className="w-3.5 h-3.5 text-[#49B0EA]" />
                Configure Backend Server
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Sticky CTA */}
      {!isProcessing && (
        <div className="shrink-0 px-4 pt-3 pb-4 border-t border-white/[0.07] bg-[#08090A]/90 backdrop-blur-xl">
          {step === 1 ? (
            <button
              type="button"
              disabled={!selectedFile}
              onClick={() => {
                void triggerHaptic("light");
                setStep(2);
              }}
              className="w-full h-13 rounded-full bg-[#49B0EA] active:bg-[#0EA5E9] text-[#05080F] text-sm font-bold flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(73,176,234,0.28)] disabled:opacity-40 disabled:shadow-none transition"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartProcessing}
              className="w-full h-13 rounded-full bg-[#49B0EA] active:bg-[#0EA5E9] text-[#05080F] text-sm font-bold flex items-center justify-center gap-2 shadow-[0_10px_28px_rgba(73,176,234,0.28)] transition"
            >
              <span>Create &amp; Generate Captions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
