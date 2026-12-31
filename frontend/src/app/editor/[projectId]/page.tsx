"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Player, PlayerRef } from "@remotion/player";
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  FileCode2,
  Film,
  Flag,
  Grid3X3,
  LayoutPanelLeft,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Scan,
  Scissors,
  Type,
  VolumeX,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ApiError,
  cancelExportVideo,
  fetchBackendHealth,
  fetchExportStatus,
  fetchProject,
  reprocessProjectLanguage,
  resolveMediaUrl,
  saveProject,
  startExportVideo,
  startExportWithMedia,
} from "@/lib/api";
import { apiUrl, hasLiveBackend } from "@/lib/config";
import { idbDeleteMedia, idbGetMedia, resolveExportMediaSource } from "@/lib/mediaStore";
import {
  deleteProjectSnapshot,
  formatRetentionCountdown,
  getProjectSnapshot,
  saveProjectSnapshot,
} from "@/lib/projectVault";
import {
  buildSrtContent,
  downloadTextFile,
  exportVideoInBrowser,
} from "@/lib/clientExporter";
import {
  CAPTION_LANGUAGE_OPTIONS,
  TARGET_TRANSLATION_LANGUAGES,
  resolveLanguagePreset,
} from "@/lib/languages";
import { loadGoogleFont } from "@/lib/fonts";
import {
  AspectRatio,
  DEFAULT_MEDIA_TRANSFORM,
  ExportResolution,
  ExportStatusResponse,
  MediaTransform,
  ProjectData,
  ScriptMode,
  StyleConfig,
} from "@/lib/types";
import { UploadDropzone } from "@/components/landing/UploadDropzone";
import { useLockedNotice } from "@/components/LockedBetaToast";
import { WorkspaceFeedbackModal } from "@/components/WorkspaceFeedbackModal";
import { WorkspaceAvatarMenu } from "@/components/WorkspaceAvatarMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CaptionComposition } from "@/components/remotion/CaptionComposition";
import { MultiTrackTimeline } from "@/components/editor/MultiTrackTimeline";
import { MobileStudioWorkspace } from "@/components/editor/MobileStudioWorkspace";
import {
  SAFE_ZONE_SPECS,
  SafeZoneOverlay,
  SafeZonePlatform,
} from "@/components/editor/SafeZoneOverlay";
import { StudioInspector } from "@/components/editor/StudioInspector";

const FPS = 30;

function formatShortTime(sec: number): string {
  const s = Math.max(0, sec || 0);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

export default function EditorPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const playerRef = useRef<PlayerRef | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{ pointerId: number; rect: DOMRect } | null>(null);
  const mediaDragRef = useRef<{
    pointerId: number;
    mode: "move" | "scale";
    startX: number;
    startY: number;
    startValX: number;
    startValY: number;
    startScale: number;
    startDist: number;
    rect: DOMRect;
  } | null>(null);
  const lastUiSyncRef = useRef(0);
  const lastAutoSkipRef = useRef(0);
  const cutIntervalsRef = useRef<Array<{ start: number; end: number }>>([]);
  const applyAutoTrimRef = useRef(true);
  const durationFramesRef = useRef(FPS * 8);

  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [railTab, setRailTab] = useState<"media" | "text" | "autotrim" | "silence">("media");
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const [textDrawerMode, setTextDrawerMode] = useState<"edit" | "settings">("edit");
  const [languageDraft, setLanguageDraft] = useState<string>("auto");
  const [scriptDraft, setScriptDraft] = useState<ScriptMode>("original");
  const [targetLangDraft, setTargetLangDraft] = useState("English");
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [reprocessError, setReprocessError] = useState<string | null>(null);
  const browserExportAbortRef = useRef<AbortController | null>(null);
  const [exportFallbackNote, setExportFallbackNote] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { notifyLocked, toastNode } = useLockedNotice();
  const [mobilePane, setMobilePane] = useState<"preview" | "tools" | "inspector">("preview");
  const [playerRight, setPlayerRight] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [videoHidden, setVideoHidden] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedWordIds, setSelectedWordIds] = useState<string[]>([]);
  const [pastWords, setPastWords] = useState<ProjectData["words"][]>([]);
  const [futureWords, setFutureWords] = useState<ProjectData["words"][]>([]);
  const [safeZone, setSafeZone] = useState(false);
  const [safeZonePlatform, setSafeZonePlatform] = useState<SafeZonePlatform>("instagram");
  const [previewZoom, setPreviewZoom] = useState(100);
  const [showGrid, setShowGrid] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [isDraggingCaption, setIsDraggingCaption] = useState(false);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [snapGuideX, setSnapGuideX] = useState(false);
  const [snapGuideY, setSnapGuideY] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [applyAutoTrim, setApplyAutoTrim] = useState(true);
  const [renderMode, setRenderMode] = useState<"remotion" | "fast_ass">("remotion");
  const [exportFormat, setExportFormat] = useState<"mp4" | "srt">("mp4");
  const [exportResolution, setExportResolution] = useState<ExportResolution>("1080p");
  const [enhanceColors, setEnhanceColors] = useState(true);

  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [draftWordText, setDraftWordText] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "offline">("idle");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const initialLoadDoneRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);
  const fallbackBlobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => {
      window.clearInterval(id);
      if (fallbackBlobUrlRef.current) {
        URL.revokeObjectURL(fallbackBlobUrlRef.current);
        fallbackBlobUrlRef.current = null;
      }
    };
  }, []);
  const [isExporting, setIsExporting] = useState(false);
  const [exportJobId, setExportJobId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<ExportStatusResponse | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!exportJobId) return;
    let active = true;
    const poll = async () => {
      try {
        const st = await fetchExportStatus(exportJobId);
        if (!active) return;
        setExportStatus(st);
        if (st.status === "completed") {
          setIsExporting(false);
          setExportJobId(null);
        } else if (st.status === "cancelled") {
          setIsExporting(false);
          setExportJobId(null);
          setExportStatus(null);
        } else if (st.status === "failed") {
          setIsExporting(false);
          setExportJobId(null);
          // Automatic browser Canvas + MediaRecorder fallback if backend render failed!
          runBrowserExportFallback(st.error || "Backend export failed");
        }
      } catch {
        // Retry on next 500ms tick
      }
    };
    poll();
    const id = setInterval(poll, 500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [exportJobId]);

  const [mediaTransform, setMediaTransform] = useState<MediaTransform>(DEFAULT_MEDIA_TRANSFORM);

  useEffect(() => {
    let cancelled = false;
    initialLoadDoneRef.current = false;

    const applyLoaded = (data: ProjectData) => {
      setProject(data);
      setLanguageDraft(resolveLanguagePreset(data.language, data.scriptMode));
      setScriptDraft(data.scriptMode);
      if (data.targetLanguage) setTargetLangDraft(data.targetLanguage);
      if (data.styleConfig.mediaTransform) {
        setMediaTransform({ ...DEFAULT_MEDIA_TRANSFORM, ...data.styleConfig.mediaTransform });
      }
      loadGoogleFont(data.styleConfig.fontFamily);
      setLoading(false);
      window.setTimeout(() => {
        initialLoadDoneRef.current = true;
      }, 250);
    };

    (async () => {
      try {
        const data = await fetchProject(projectId);
        if (cancelled) return;
        applyLoaded(data);
        setSaveStatus("saved");
        void saveProjectSnapshot(data);
      } catch (err: unknown) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 410) {
          void deleteProjectSnapshot(projectId);
          void idbDeleteMedia(projectId);
          setError("This project expired after 10 days and has been removed.");
          setLoading(false);
          return;
        }
        const snapshot = await getProjectSnapshot(projectId);
        if (cancelled) return;
        if (snapshot) {
          const cachedFile = await idbGetMedia(projectId).catch(() => null);
          if (cancelled) return;
          let restoredMediaUrl = snapshot.mediaUrl;
          if (cachedFile) {
            if (fallbackBlobUrlRef.current) {
              URL.revokeObjectURL(fallbackBlobUrlRef.current);
            }
            restoredMediaUrl = URL.createObjectURL(cachedFile);
            fallbackBlobUrlRef.current = restoredMediaUrl;
          }
          applyLoaded({ ...snapshot, mediaUrl: restoredMediaUrl });
          setSaveStatus("offline");
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load project");
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Debounced auto-save to browser vault + backend sync
  useEffect(() => {
    if (!project || !initialLoadDoneRef.current) return;
    setSaveStatus("saving");
    if (autoSaveTimerRef.current !== null) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(async () => {
      autoSaveTimerRef.current = null;
      await saveProjectSnapshot(project).catch(() => {});
      try {
        await saveProject(projectId, {
          title: project.title,
          words: project.words,
          silences: project.silences,
          styleConfig: project.styleConfig,
        });
        setSaveStatus("saved");
      } catch {
        setSaveStatus("offline");
      }
    }, 850);
    return () => {
      if (autoSaveTimerRef.current !== null) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, [project, projectId]);

  const durationInFrames = Math.max(FPS, Math.ceil((project?.duration || 8) * FPS));

  // Cut intervals for real-time playback skipping (tight deps so style tweaks never recompute)
  const cutIntervals = useMemo(() => {
    if (!project) return [];
    const cuts: Array<{ start: number; end: number }> = [];
    for (const s of project.silences) {
      if (s.isCut && s.end > s.start) cuts.push({ start: s.start, end: s.end });
    }
    for (const w of project.words) {
      if (w.isCut && w.end > w.start) cuts.push({ start: w.start, end: w.end });
    }
    return cuts.sort((a, b) => a.start - b.start);
  }, [project?.silences, project?.words]);

  // Keep refs updated so Player event listeners attach ONCE without re-subscribing
  useEffect(() => {
    cutIntervalsRef.current = cutIntervals;
  }, [cutIntervals]);
  useEffect(() => {
    applyAutoTrimRef.current = applyAutoTrim;
  }, [applyAutoTrim]);
  useEffect(() => {
    durationFramesRef.current = durationInFrames;
  }, [durationInFrames]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || loading) return;

    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      const t = e.detail.frame / FPS;
      const now = performance.now();
      const playing = player.isPlaying();

      if (applyAutoTrimRef.current && playing && now - lastAutoSkipRef.current > 120) {
        const cuts = cutIntervalsRef.current;
        for (const cut of cuts) {
          if (t >= cut.start && t < cut.end - 0.04) {
            lastAutoSkipRef.current = now;
            const targetFrame = Math.min(durationFramesRef.current - 1, Math.ceil(cut.end * FPS) + 1);
            if (targetFrame !== e.detail.frame) {
              player.seekTo(targetFrame);
              const nextT = targetFrame / FPS;
              lastUiSyncRef.current = now;
              setCurrentTime((prev) => (Math.abs(prev - nextT) > 0.01 ? nextT : prev));
            }
            return;
          }
        }
      }

      // Throttle React UI sync to ~8 Hz during playback; avoid redundant identical setState calls
      if (!playing || now - lastUiSyncRef.current >= 120) {
        lastUiSyncRef.current = now;
        setCurrentTime((prev) => (Math.abs(prev - t) > 0.01 ? t : prev));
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
  }, [loading, isMobile]);

  const handleSeek = useCallback((sec: number) => {
    const frame = Math.max(0, Math.round(sec * FPS));
    playerRef.current?.seekTo(frame);
    lastUiSyncRef.current = performance.now();
    setCurrentTime(sec);
  }, []);

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) player.pause();
    else player.play();
  }, []);

  const handlePause = useCallback(() => {
    const player = playerRef.current;
    if (player && player.isPlaying()) player.pause();
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (audioMuted) player.mute();
    else player.unmute();
  }, [audioMuted, loading]);

  const pushUndoSnapshot = useCallback((snapshot: ProjectData["words"]) => {
    setPastWords((prev) => [...prev.slice(-49), snapshot]);
    setFutureWords([]);
  }, []);

  const handleUndo = useCallback(() => {
    setProject((proj) => {
      if (!proj || pastWords.length === 0) return proj;
      const previous = pastWords[pastWords.length - 1];
      setPastWords((p) => p.slice(0, -1));
      setFutureWords((f) => [proj.words, ...f.slice(0, 49)]);
      return { ...proj, words: previous };
    });
  }, [pastWords]);

  const handleRedo = useCallback(() => {
    setProject((proj) => {
      if (!proj || futureWords.length === 0) return proj;
      const next = futureWords[0];
      setFutureWords((f) => f.slice(1));
      setPastWords((p) => [...p.slice(-49), proj.words]);
      return { ...proj, words: next };
    });
  }, [futureWords]);

  const handleFillGaps = useCallback(() => {
    setProject((proj) => {
      if (!proj || proj.words.length < 2) return proj;
      const sorted = [...proj.words].sort((a, b) => a.start - b.start);
      let changed = false;
      const next = sorted.map((w, i) => {
        const nxt = sorted[i + 1];
        if (!nxt || w.isCut || nxt.isCut) return w;
        const gap = nxt.start - w.end;
        if (gap > 0.005 && gap < 0.6) {
          changed = true;
          return { ...w, end: nxt.start };
        }
        return w;
      });
      if (!changed) return proj;
      pushUndoSnapshot(proj.words);
      return { ...proj, words: next };
    });
  }, [pushUndoSnapshot]);

  const handleSplitAtPlayhead = useCallback(() => {
    setProject((proj) => {
      if (!proj) return proj;
      const t = currentTime;
      const idx = proj.words.findIndex((w) => t > w.start + 0.05 && t < w.end - 0.05);
      if (idx === -1) return proj;
      const target = proj.words[idx];
      const splitRatio = (t - target.start) / Math.max(0.05, target.end - target.start);
      const midChar = Math.max(1, Math.min(target.text.length - 1, Math.round(target.text.length * splitRatio)));
      const firstText = target.text.length > 1 ? target.text.slice(0, midChar) : target.text;
      const secondText = target.text.length > 1 ? target.text.slice(midChar) : target.text;
      const first: ProjectData["words"][number] = {
        ...target,
        end: Number(t.toFixed(3)),
        text: firstText,
      };
      const second: ProjectData["words"][number] = {
        ...target,
        id: `${target.id}-split-${Date.now().toString(36)}`,
        start: Number(t.toFixed(3)),
        text: secondText,
      };
      pushUndoSnapshot(proj.words);
      const next = [...proj.words.slice(0, idx), first, second, ...proj.words.slice(idx + 1)];
      setSelectedWordIds([second.id]);
      return { ...proj, words: next };
    });
  }, [currentTime, pushUndoSnapshot]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedWordIds.length === 0) return;
    setProject((proj) => {
      if (!proj) return proj;
      pushUndoSnapshot(proj.words);
      const selSet = new Set(selectedWordIds);
      const next = proj.words.filter((w) => !selSet.has(w.id));
      setSelectedWordIds([]);
      return { ...proj, words: next };
    });
  }, [selectedWordIds, pushUndoSnapshot]);

  const handleBeginWordDrag = useCallback(() => {
    if (project) pushUndoSnapshot(project.words);
  }, [project, pushUndoSnapshot]);

  const handleUpdateWords = useCallback((nextWords: ProjectData["words"]) => {
    setProject((proj) => (proj ? { ...proj, words: nextWords } : proj));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "Escape" && isFullscreen) {
        e.preventDefault();
        setIsFullscreen(false);
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSplitAtPlayhead();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedWordIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        handleSeek(0);
        return;
      }
      if (e.key === "End" && project) {
        e.preventDefault();
        handleSeek(project.duration);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isFullscreen,
    togglePlay,
    handleUndo,
    handleRedo,
    handleSplitAtPlayhead,
    handleDeleteSelected,
    selectedWordIds.length,
    handleSeek,
    project,
  ]);

  const updateStyle = useCallback((patch: Partial<StyleConfig>) => {
    setProject((prev) =>
      prev ? { ...prev, styleConfig: { ...prev.styleConfig, ...patch } } : prev
    );
  }, []);

  const handleUpdateTransform = useCallback((patch: Partial<MediaTransform>) => {
    setMediaTransform((prev) => {
      const next = { ...prev, ...patch };
      setProject((proj) =>
        proj
          ? { ...proj, styleConfig: { ...proj.styleConfig, mediaTransform: next } }
          : proj
      );
      return next;
    });
  }, []);

  const handleResetTransform = useCallback(() => {
    setMediaTransform(DEFAULT_MEDIA_TRANSFORM);
    setProject((proj) =>
      proj
        ? { ...proj, styleConfig: { ...proj.styleConfig, mediaTransform: DEFAULT_MEDIA_TRANSFORM } }
        : proj
    );
  }, []);

  const handleOpenTextTab = useCallback(() => setRailTab("text"), []);

  const emptyWords = useMemo(() => [], []);
  const playerInputProps = useMemo(
    () => ({
      mediaType: project?.mediaType ?? ("video" as const),
      mediaUrl: project?.mediaUrl ?? "",
      words: captionsOn && project ? project.words : emptyWords,
      styleConfig: project?.styleConfig as StyleConfig,
      canvasBg: project?.styleConfig.canvasBg ?? "#0b0b0d",
      videoHidden,
    }),
    [project?.mediaType, project?.mediaUrl, project?.words, project?.styleConfig, captionsOn, emptyWords, videoHidden]
  );

  const handleReprocessLanguage = async () => {
    if (!project || isReprocessing) return;
    setIsReprocessing(true);
    setReprocessError(null);
    try {
      const opt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === languageDraft);
      const effectiveLang = opt ? opt.baseLanguage : languageDraft;
      const langChanged =
        effectiveLang !== "auto" &&
        effectiveLang.toLowerCase() !== (project.language || "").toLowerCase();
      const updated = await reprocessProjectLanguage(
        projectId,
        scriptDraft,
        scriptDraft === "translated" ? targetLangDraft : undefined,
        effectiveLang,
        langChanged
      );
      setProject(updated);
      setLanguageDraft(resolveLanguagePreset(updated.language, updated.scriptMode));
      setScriptDraft(updated.scriptMode);
    } catch (err) {
      setReprocessError(err instanceof Error ? err.message : "Failed to reprocess captions");
    } finally {
      setIsReprocessing(false);
    }
  };

  const handleSave = async (override?: ProjectData) => {
    const target = override || project;
    if (!target) return;
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setIsSaving(true);
    setSaveStatus("saving");
    try {
      await saveProjectSnapshot(target).catch(() => {});
      await saveProject(projectId, {
        title: target.title,
        words: target.words,
        silences: target.silences,
        styleConfig: target.styleConfig,
      });
      setSaveStatus("saved");
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1600);
    } catch {
      setSaveStatus("offline");
    } finally {
      setIsSaving(false);
    }
  };

  const runBrowserExportFallback = async (reason: string) => {
    if (!project) return;
    const ctrl = new AbortController();
    browserExportAbortRef.current = ctrl;
    setExportError(null);
    setExportFallbackNote(
      reason === "LOCAL_STANDALONE"
        ? "Exporting in-browser with HD templates (H.264 MP4)"
        : reason === "LOW_RAM_CLOUD"
          ? "Rendering full HD templates locally in browser (H.264 MP4)"
          : `Using in-browser HD template exporter (${reason.slice(0, 80)})`
    );
    setIsExporting(true);
    setExportStatus({
      jobId: "browser",
      status: "rendering",
      currentFrame: 0,
      totalFrames: Math.max(30, Math.round(project.duration * 30)),
      percent: 0,
      renderFps: 0,
      etaSeconds: 0,
      width: 0,
      height: 0,
      durationSeconds: 0,
      fileSizeBytes: 0,
      elapsedSeconds: 0,
    });
    try {
      const mediaSource = await resolveExportMediaSource(projectId, project.mediaUrl);
      const result = await exportVideoInBrowser({
        mediaSource,
        mediaType: project.mediaType,
        duration: project.duration,
        title: project.title,
        words: project.words,
        silences: project.silences,
        style: project.styleConfig,
        aspectRatio: project.styleConfig.aspectRatio,
        canvasBg: project.styleConfig.canvasBg,
        resolution: exportResolution,
        applyAutoTrim,
        signal: ctrl.signal,
        onProgress: (p) => {
          setExportStatus((prev) =>
            prev ? { ...prev, status: "rendering", ...p } : prev
          );
        },
      });
      setExportFallbackNote(
        result.engine === "webcodecs"
          ? "Hardware H.264 MP4 rendered in browser"
          : "Rendered locally in browser"
      );
      setIsExporting(false);
      setExportStatus({
        jobId: "browser",
        status: "completed",
        currentFrame: Math.max(30, Math.round(result.durationSeconds * 30)),
        totalFrames: Math.max(30, Math.round(result.durationSeconds * 30)),
        percent: 100,
        renderFps: 30,
        etaSeconds: 0,
        width: result.width,
        height: result.height,
        durationSeconds: result.durationSeconds,
        fileSizeBytes: result.fileSizeBytes,
        elapsedSeconds: result.elapsedSeconds,
        downloadUrl: result.downloadUrl,
        filename: result.filename,
      });
    } catch (fallbackErr: unknown) {
      if (fallbackErr instanceof DOMException && fallbackErr.name === "AbortError") {
        setIsExporting(false);
        setExportStatus(null);
        setExportFallbackNote(null);
        return;
      }
      setIsExporting(false);
      setExportStatus(null);
      setExportFallbackNote(null);
      setExportError(
        fallbackErr instanceof Error
          ? `${reason} · Browser fallback error: ${fallbackErr.message}`
          : reason
      );
    } finally {
      browserExportAbortRef.current = null;
    }
  };

  const handleExportVideo = async () => {
    if (!project) return;
    if (exportFormat === "srt") {
      // 100% instant client-side .SRT download (zero backend round-trip)
      const cleanTitle =
        project.title
          .replace(/[^a-zA-Z0-9\-_ ]+/g, "_")
          .trim()
          .replace(/\s+/g, "-") || "video";
      const srt = buildSrtContent(
        project.words,
        project.silences,
        project.duration,
        project.styleConfig,
        applyAutoTrim
      );
      downloadTextFile(srt, `${cleanTitle}-eternalDraft.srt`, "application/x-subrip;charset=utf-8");
      return;
    }
    setIsExporting(true);
    setExportError(null);
    setExportFallbackNote(null);

    // Serverless Vercel fast path: skip /api/export completely when no live backend exists!
    if (!hasLiveBackend()) {
      await runBrowserExportFallback("LOCAL_STANDALONE");
      return;
    }

    // Fail-closed toward exact HD templates: ONLY use server-side Remotion when the backend
    // explicitly confirms remotionAvailable === true (high-RAM local PC or 16GB HF Space).
    // Low-RAM clouds (e.g. Render Free 512MB), older deployments, or cold sleeps route straight
    // to our exact in-browser Canvas 2D + WebCodecs H.264 template renderer instead of .ass!
    if (renderMode === "remotion") {
      const health = await fetchBackendHealth();
      if (!health || health.remotionAvailable !== true) {
        await runBrowserExportFallback("LOW_RAM_CLOUD");
        return;
      }
    }

    setExportStatus({
      jobId: "pending",
      status: "rendering",
      currentFrame: 0,
      totalFrames: Math.max(30, Math.round(project.duration * 30)),
      percent: 0,
      renderFps: 0,
      etaSeconds: 0,
      width: 0,
      height: 0,
      durationSeconds: 0,
      fileSizeBytes: 0,
      elapsedSeconds: 0,
    });
    const exportPayload = {
      words: project.words,
      silences: project.silences,
      styleConfig: project.styleConfig,
      applyAutoTrim,
      aspectRatio: project.styleConfig.aspectRatio,
      canvasBg: project.styleConfig.canvasBg,
      renderMode,
      resolution: exportResolution,
      enhanceColors,
    };
    try {
      await handleSave(project).catch(() => {});
      const { jobId } = await startExportVideo(projectId, exportPayload);
      setExportJobId(jobId);
    } catch (err: unknown) {
      // Path 1: Backend lost /tmp media file or DB row after sleep (404/410) -> send media directly inside multipart /api/export-with-media!
      if (
        err instanceof ApiError &&
        (err.status === 410 || err.status === 404 || err.code === "MEDIA_EXPIRED")
      ) {
        try {
          const resolvedBlob = await resolveExportMediaSource(projectId, project.mediaUrl);
          const uploadFile =
            resolvedBlob instanceof File
              ? resolvedBlob
              : new File([resolvedBlob], `${project.title || "video"}.mp4`, {
                  type: resolvedBlob.type || "video/mp4",
                });
          setExportFallbackNote("Re-syncing cached media directly with server...");
          const { jobId } = await startExportWithMedia(
            uploadFile,
            {
              projectId,
              title: project.title,
              duration: project.duration,
              mediaType: project.mediaType,
            },
            exportPayload
          );
          setExportJobId(jobId);
          return;
        } catch (uploadErr: unknown) {
          await runBrowserExportFallback(
            uploadErr instanceof Error ? uploadErr.message : "Server re-sync unavailable"
          );
          return;
        }
      }

      // Path 2: Network offline, CORS, timeout, or 5xx -> seamless in-browser Canvas+MediaRecorder export!
      await runBrowserExportFallback(
        err instanceof Error ? err.message : "Backend unreachable"
      );
    }
  };

  const handleCancelExport = async () => {
    const jid = exportJobId;
    if (browserExportAbortRef.current) {
      browserExportAbortRef.current.abort();
      browserExportAbortRef.current = null;
    }
    setExportJobId(null);
    setIsExporting(false);
    setExportStatus(null);
    setExportFallbackNote(null);
    if (jid && jid !== "browser" && jid !== "pending") {
      await cancelExportVideo(jid).catch(() => {});
    }
  };

  const handleResetExportModal = () => {
    setExportJobId(null);
    setIsExporting(false);
    setExportStatus(null);
    setExportError(null);
    setExportFallbackNote(null);
  };

  const handleDirectDownload = () => {
    if (!exportStatus?.downloadUrl || !project) return;
    const cleanTitle =
      project.title
        .replace(/[^a-zA-Z0-9\-_ ]+/g, "_")
        .trim()
        .replace(/\s+/g, "-") || "video";
    const a = document.createElement("a");
    a.href = exportStatus.downloadUrl;
    a.download = exportStatus.filename || `${cleanTitle}-eternalDraft.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  // Group transcript words into readable lines of `wordsPerLine`
  const transcriptLines = useMemo(() => {
    if (!project) return [];
    const n = Math.max(1, Math.min(5, project.styleConfig.wordsPerLine || 3));
    const lines: Array<{ index: number; start: number; end: number; words: typeof project.words }> = [];
    for (let i = 0; i < project.words.length; i += n) {
      const chunk = project.words.slice(i, i + n);
      if (chunk.length) {
        lines.push({
          index: lines.length + 1,
          start: chunk[0].start,
          end: chunk[chunk.length - 1].end,
          words: chunk,
        });
      }
    }
    return lines;
  }, [project?.words, project?.styleConfig.wordsPerLine]);

  if (loading) {
    return (
      <div
        className="h-screen flex flex-col bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100 overflow-hidden"
        aria-busy="true"
        aria-label="Loading Eternal Draft Studio"
      >
        {/* Header Skeleton */}
        <header className="h-12 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0C0E] px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-5 h-5 rounded-[5px] object-cover opacity-80"
            />
            <div className="space-y-1">
              <div className="h-3.5 w-36 rounded skeleton-shimmer" />
              <div className="h-2.5 w-16 rounded skeleton-shimmer" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-7 w-16 rounded-full skeleton-shimmer" />
            <div className="h-7 w-24 rounded-lg skeleton-shimmer hidden sm:block" />
            <div className="h-7 w-20 rounded-lg bg-sky-600/20 dark:bg-[#49B0EA]/20" />
          </div>
        </header>

        {/* Main Workspace Skeleton */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Icon Rail */}
          <div className="hidden lg:flex w-14 shrink-0 border-r border-slate-200 dark:border-white/[0.08] bg-[#ECEFF4] dark:bg-[#0B0D0F] flex-col items-center py-3 gap-3">
            <div className="w-10 h-11 rounded-xl bg-sky-600/25 dark:bg-[#49B0EA]/25" />
            <div className="w-10 h-10 rounded-xl skeleton-shimmer" />
            <div className="w-10 h-10 rounded-xl skeleton-shimmer" />
            <div className="w-10 h-10 rounded-xl skeleton-shimmer" />
          </div>

          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 flex overflow-hidden">
              {/* Left Drawer Skeleton */}
              <div className="hidden lg:flex w-[260px] xl:w-[290px] shrink-0 border-r border-slate-200 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0C0E10] p-4 flex-col gap-4">
                <div className="h-4 w-16 rounded skeleton-shimmer" />
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="aspect-[4/3] rounded-xl skeleton-shimmer border border-slate-200 dark:border-white/[0.08]" />
                  <div className="aspect-[4/3] rounded-xl border border-dashed border-slate-300 dark:border-white/10" />
                </div>
              </div>

              {/* Center Stage Skeleton */}
              <div className="flex-1 studio-dot-grid flex flex-col items-center justify-center p-6 gap-4">
                <div className="relative h-full max-h-[440px] aspect-[9/16] rounded-2xl border border-slate-300 dark:border-white/10 bg-white dark:bg-[#0D1012] overflow-hidden flex flex-col items-center justify-center gap-3 shadow-[0_18px_48px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
                  <div className="absolute inset-0 skeleton-shimmer opacity-50" />
                  <div className="relative z-10 w-10 h-10 rounded-full border-2 border-sky-600/25 border-t-[#0369A1] dark:border-[#49B0EA]/25 dark:border-t-[#49B0EA] animate-spin" />
                  <span className="relative z-10 font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-600 dark:text-zinc-400">
                    Loading Studio
                  </span>
                </div>
                <div className="w-40 h-[3px] rounded-full bg-slate-200 dark:bg-white/[0.08] loading-bar-indeterminate" />
              </div>

              {/* Right Inspector Skeleton */}
              <div className="hidden lg:flex w-[320px] xl:w-[360px] shrink-0 border-l border-slate-200 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0C0E10] p-4 flex-col gap-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.06]">
                  <div className="h-4 w-20 rounded skeleton-shimmer" />
                  <div className="h-3.5 w-12 rounded skeleton-shimmer" />
                </div>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex justify-between">
                      <div className="h-2.5 w-20 rounded skeleton-shimmer" />
                      <div className="h-2.5 w-9 rounded skeleton-shimmer" />
                    </div>
                    <div className="h-1.5 w-full rounded-full skeleton-shimmer" />
                  </div>
                ))}
              </div>
            </div>

            {/* Timeline Skeleton */}
            <div className="border-t border-slate-200 dark:border-white/[0.08] bg-[#ECEFF4] dark:bg-[#0A0C0E] p-3 space-y-2 shrink-0">
              <div className="flex items-center justify-between">
                <div className="h-6 w-28 rounded-md skeleton-shimmer" />
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded skeleton-shimmer" />
                  <div className="w-9 h-9 rounded-full bg-sky-600/25 dark:bg-[#49B0EA]/25" />
                  <div className="w-6 h-6 rounded skeleton-shimmer" />
                </div>
                <div className="h-5 w-32 rounded skeleton-shimmer hidden sm:block" />
              </div>
              <div className="space-y-1.5 pl-12">
                <div className="h-10 w-full rounded-md skeleton-shimmer" />
                <div className="h-7 w-full rounded-md skeleton-shimmer opacity-70" />
                <div className="h-11 w-full rounded-md skeleton-shimmer opacity-55" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#08090A] flex flex-col items-center justify-center gap-4 text-slate-700 dark:text-zinc-300">
        <p className="text-sm text-red-700 dark:text-red-300">{error || "Project not found"}</p>
        <Link
          href="/projects"
          className="px-4 py-2 rounded-full bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] text-xs font-bold"
        >
          Back to Projects
        </Link>
      </div>
    );
  }

  const dims =
    project.styleConfig.aspectRatio === "16:9"
      ? { width: 1920, height: 1080 }
      : project.styleConfig.aspectRatio === "1:1"
        ? { width: 1080, height: 1080 }
        : project.styleConfig.aspectRatio === "4:5"
          ? { width: 1080, height: 1350 }
          : { width: 1080, height: 1920 };

  const totalSavedSec =
    project.silences.filter((s) => s.isCut).reduce((sum, s) => sum + (s.end - s.start), 0) +
    project.words.filter((w) => w.isCut).reduce((sum, w) => sum + (w.end - w.start), 0);

  const thumbUrl = resolveMediaUrl(`/uploads/thumbs/${projectId}.jpg`);

  const playerNode = (
    <div className="flex-1 flex flex-col overflow-hidden studio-dot-grid relative">
      {/* Centered Remotion Stage */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-hidden relative min-h-0">
        {/* Remotion Player Container */}
        <div
          ref={stageRef}
          className="relative rounded-2xl overflow-hidden border border-slate-900/15 dark:border-white/[0.12] shadow-[0_18px_48px_rgba(15,23,42,0.2)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.88)] bg-black flex items-center justify-center transition-transform duration-150"
          style={{
            backgroundColor: project.styleConfig.canvasBg || "#0b0b0d",
            aspectRatio:
              project.styleConfig.aspectRatio === "9:16" || project.styleConfig.aspectRatio === "original"
                ? "9 / 16"
                : project.styleConfig.aspectRatio === "4:5"
                  ? "4 / 5"
                  : project.styleConfig.aspectRatio === "1:1"
                    ? "1 / 1"
                    : "16 / 9",
            height: project.styleConfig.aspectRatio === "16:9" ? "auto" : "100%",
            width: project.styleConfig.aspectRatio === "16:9" ? "100%" : "auto",
            maxHeight: "100%",
            maxWidth: "100%",
            transform: `scale(${previewZoom / 100})`,
            transformOrigin: "center center",
          }}
        >
        <Player
          ref={playerRef}
          component={CaptionComposition}
          inputProps={playerInputProps}
          durationInFrames={durationInFrames}
          fps={FPS}
          compositionWidth={dims.width}
          compositionHeight={dims.height}
          style={{ width: "100%", height: "100%" }}
          controls={false}
        />
        {showGrid && (
          <div className="absolute inset-0 pointer-events-none z-20">
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/20" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/20" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/20" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/20" />
          </div>
        )}
        {safeZone && (
          <SafeZoneOverlay
            platform={safeZonePlatform}
            yPosition={project.styleConfig.yPosition}
            fontSize={project.styleConfig.fontSize}
          />
        )}

        {/* Center snap guidelines (visible while dragging caption OR media near center) */}
        {(isDraggingCaption || isDraggingMedia) && snapGuideX && (
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px border-l border-dashed border-[#49B0EA] pointer-events-none z-30" />
        )}
        {(isDraggingCaption || isDraggingMedia) && snapGuideY && (
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px border-t border-dashed border-[#49B0EA] pointer-events-none z-30" />
        )}

        {/* Interactive Media Bounding Box & 4 Corner Scale Dots (when Media tab selected) */}
        {railTab === "media" && project.mediaType === "video" && (
          <div
            onPointerDown={(e) => {
              const rect = stageRef.current?.getBoundingClientRect();
              if (!rect) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              mediaDragRef.current = {
                pointerId: e.pointerId,
                mode: "move",
                startX: e.clientX,
                startY: e.clientY,
                startValX: mediaTransform.x,
                startValY: mediaTransform.y,
                startScale: mediaTransform.scale,
                startDist: 1,
                rect,
              };
              setIsDraggingMedia(true);
            }}
            onPointerMove={(e) => {
              const d = mediaDragRef.current;
              if (!d || d.pointerId !== e.pointerId) return;
              if (d.mode === "move") {
                const ratioX = dims.width / d.rect.width;
                const ratioY = dims.height / d.rect.height;
                let nx = d.startValX + (e.clientX - d.startX) * ratioX;
                let ny = d.startValY + (e.clientY - d.startY) * ratioY;
                nx = Math.max(-1000, Math.min(1000, nx));
                ny = Math.max(-1000, Math.min(1000, ny));
                const sx = Math.abs(nx) <= 20;
                const sy = Math.abs(ny) <= 20;
                if (sx) nx = 0;
                if (sy) ny = 0;
                setSnapGuideX(sx);
                setSnapGuideY(sy);
                handleUpdateTransform({ x: Math.round(nx), y: Math.round(ny) });
              } else {
                const cx = d.rect.left + d.rect.width / 2;
                const cy = d.rect.top + d.rect.height / 2;
                const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
                const nextScale = Math.max(
                  10,
                  Math.min(300, Math.round(d.startScale * (dist / Math.max(12, d.startDist))))
                );
                handleUpdateTransform({ scale: nextScale });
              }
            }}
            onPointerUp={(e) => {
              if (mediaDragRef.current?.pointerId === e.pointerId) {
                e.currentTarget.releasePointerCapture(e.pointerId);
                mediaDragRef.current = null;
                setIsDraggingMedia(false);
                setSnapGuideX(false);
                setSnapGuideY(false);
              }
            }}
            onPointerCancel={() => {
              mediaDragRef.current = null;
              setIsDraggingMedia(false);
              setSnapGuideX(false);
              setSnapGuideY(false);
            }}
            style={{
              position: "absolute",
              left: `${50 + (mediaTransform.x / dims.width) * 100}%`,
              top: `${50 + (mediaTransform.y / dims.height) * 100}%`,
              width: `${(mediaTransform.scale / 100) * (mediaTransform.width / 100) * 96}%`,
              height: `${(mediaTransform.scale / 100) * (mediaTransform.height / 100) * 96}%`,
              transform: `translate(-50%, -50%) rotate(${mediaTransform.rotate}deg)`,
              zIndex: 35,
              cursor: isDraggingMedia ? "grabbing" : "grab",
              touchAction: "none",
            }}
            className="group rounded-sm"
          >
            {(
              [
                { id: "tl", pos: "-top-1.5 -left-1.5 cursor-nwse-resize" },
                { id: "tr", pos: "-top-1.5 -right-1.5 cursor-nesw-resize" },
                { id: "bl", pos: "-bottom-1.5 -left-1.5 cursor-nesw-resize" },
                { id: "br", pos: "-bottom-1.5 -right-1.5 cursor-nwse-resize" },
              ] as const
            ).map((corner) => (
              <div
                key={corner.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const rect = stageRef.current?.getBoundingClientRect();
                  if (!rect) return;
                  const parent = e.currentTarget.parentElement;
                  parent?.setPointerCapture(e.pointerId);
                  const cx = rect.left + rect.width / 2;
                  const cy = rect.top + rect.height / 2;
                  mediaDragRef.current = {
                    pointerId: e.pointerId,
                    mode: "scale",
                    startX: e.clientX,
                    startY: e.clientY,
                    startValX: mediaTransform.x,
                    startValY: mediaTransform.y,
                    startScale: mediaTransform.scale,
                    startDist: Math.hypot(e.clientX - cx, e.clientY - cy),
                    rect,
                  };
                  setIsDraggingMedia(true);
                }}
                className={`absolute w-3 h-3 rounded-full bg-white border border-black/40 shadow transition-opacity ${
                  isDraggingMedia ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                } ${corner.pos}`}
              />
            ))}
          </div>
        )}

        {/* Direct click-and-drag handle over the caption block */}
        {captionsOn && railTab !== "media" && (
          <div
            role="button"
            tabIndex={0}
            aria-label="Drag to reposition captions"
            title="Drag to move captions (snaps to center)"
            onPointerDown={(e) => {
              const rect = stageRef.current?.getBoundingClientRect();
              if (!rect) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              dragOriginRef.current = { pointerId: e.pointerId, rect };
              setIsDraggingCaption(true);
            }}
            onPointerMove={(e) => {
              const drag = dragOriginRef.current;
              if (!drag || drag.pointerId !== e.pointerId) return;
              const rawXPct = ((e.clientX - drag.rect.left) / drag.rect.width) * 100 - 50;
              const rawYPct = ((e.clientY - drag.rect.top) / drag.rect.height) * 100;

              let nextX = Math.max(-35, Math.min(35, rawXPct));
              let nextY = Math.max(8, Math.min(92, rawYPct));

              const snappedX = Math.abs(nextX) <= 2;
              const snappedY = Math.abs(nextY - 50) <= 2;
              if (snappedX) nextX = 0;
              if (snappedY) nextY = 50;

              setSnapGuideX(snappedX);
              setSnapGuideY(snappedY);
              updateStyle({
                xPosition: Math.round(nextX * 2) / 2,
                yPosition: Math.round(nextY),
              });
            }}
            onPointerUp={(e) => {
              if (dragOriginRef.current?.pointerId === e.pointerId) {
                e.currentTarget.releasePointerCapture(e.pointerId);
                dragOriginRef.current = null;
                setIsDraggingCaption(false);
                setSnapGuideX(false);
                setSnapGuideY(false);
              }
            }}
            onPointerCancel={() => {
              dragOriginRef.current = null;
              setIsDraggingCaption(false);
              setSnapGuideX(false);
              setSnapGuideY(false);
            }}
            style={{
              position: "absolute",
              left: `${50 + (project.styleConfig.xPosition ?? 0)}%`,
              top: `${project.styleConfig.yPosition}%`,
              transform: "translate(-50%, -50%)",
              width: "76%",
              height: "20%",
              zIndex: 30,
              cursor: isDraggingCaption ? "grabbing" : "grab",
              touchAction: "none",
            }}
            className={`rounded-xl transition-colors ${
              isDraggingCaption
                ? "border border-dashed border-[#49B0EA] bg-[#49B0EA]/[0.06]"
                : "border border-transparent hover:border-dashed hover:border-[#49B0EA]/60 hover:bg-[#49B0EA]/[0.03]"
            }`}
          />
        )}
        </div>
      </div>

      {/* Bottom Canvas Control Bar */}
      <div className="h-11 px-3 sm:px-4 border-t border-slate-200 dark:border-white/[0.06] bg-white/95 dark:bg-[#0A0C0E]/95 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex rounded-full bg-slate-100 dark:bg-[#111315] border border-slate-200 dark:border-white/10 p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setApplyAutoTrim(false)}
              className={`px-3 py-1 rounded-full font-semibold transition ${
                !applyAutoTrim ? "bg-white text-[#0369A1] border border-sky-600/40 shadow-xs dark:bg-[#1A3547] dark:text-[#B9E6FD] dark:border-[#49B0EA]/50" : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              Original
            </button>
            <button
              type="button"
              onClick={() => setApplyAutoTrim(true)}
              className={`px-3 py-1 rounded-full font-semibold transition ${
                applyAutoTrim ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F]" : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              Auto-trimmed
            </button>
          </div>

          <div
            className="hidden sm:flex items-center rounded-full border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-[#111315] p-0.5 text-[10px]"
            role="group"
            aria-label="Caption vertical position"
          >
            {(
              [
                { label: "Top", y: 18 },
                { label: "Middle", y: 50 },
                { label: "Bottom", y: 74 },
              ] as const
            ).map((preset) => {
              const active = Math.abs(project.styleConfig.yPosition - preset.y) <= 3;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateStyle({ yPosition: preset.y, xPosition: 0 })}
                  className={`px-2.5 py-0.5 rounded-full font-medium transition ${
                    active
                      ? "bg-sky-600/15 text-[#0369A1] dark:bg-[#49B0EA]/20 dark:text-[#87D2FA] font-semibold"
                      : "text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {safeZone && (
            <div
              className="flex items-center rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#111315] p-0.5 text-[10px]"
              role="group"
              aria-label="Safe zone platform"
            >
              {(["instagram", "youtube", "facebook"] as SafeZonePlatform[]).map((p) => {
                const active = safeZonePlatform === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setSafeZonePlatform(p)}
                    className={`px-2 py-0.5 rounded-full font-medium transition ${
                      active
                        ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] font-semibold"
                        : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                    }`}
                  >
                    {SAFE_ZONE_SPECS[p].shortLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewZoom((z) => Math.max(50, z - 10))}
            className="w-7 h-7 rounded-md hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-white flex items-center justify-center transition"
            title="Zoom out preview"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPreviewZoom(100)}
            className="min-w-[38px] text-center font-mono text-[10px] text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white tabular-nums transition"
            title="Reset preview zoom"
          >
            {previewZoom}%
          </button>
          <button
            type="button"
            onClick={() => setPreviewZoom((z) => Math.min(180, z + 10))}
            className="w-7 h-7 rounded-md hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-white flex items-center justify-center transition"
            title="Zoom in preview"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`w-7 h-7 rounded-md border flex items-center justify-center transition ${
              showGrid
                ? "border-[#0284C7]/60 bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA]/60 dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                : "border-transparent hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-white"
            }`}
            title="Toggle rule-of-thirds grid"
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSafeZone((s) => !s)}
            className={`h-8 px-2.5 rounded-lg border text-[10px] font-medium flex items-center gap-1.5 transition ${
              safeZone
                ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#87D2FA]"
                : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-400 dark:hover:text-white"
            }`}
            title="Toggle platform safe zone overlay"
          >
            <Scan className="w-3.5 h-3.5" />
            <span>Safe zone</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
    {isMobile ? (
      <MobileStudioWorkspace
        project={project}
        playerRef={playerRef}
        playerInputProps={playerInputProps}
        durationInFrames={durationInFrames}
        fps={FPS}
        dims={dims}
        thumbUrl={thumbUrl}
        thumbFailed={thumbFailed}
        onThumbError={() => setThumbFailed(true)}
        currentTime={currentTime}
        isPlaying={isPlaying}
        applyAutoTrim={applyAutoTrim}
        captionsOn={captionsOn}
        audioMuted={audioMuted}
        safeZone={safeZone}
        safeZonePlatform={safeZonePlatform}
        isFullscreen={isFullscreen}
        selectedWordIds={selectedWordIds}
        canUndo={pastWords.length > 0}
        canRedo={futureWords.length > 0}
        exportResolution={exportResolution}
        mediaTransform={mediaTransform}
        totalSavedSec={totalSavedSec}
        scriptDraft={scriptDraft}
        languageDraft={languageDraft}
        targetLangDraft={targetLangDraft}
        isReprocessing={isReprocessing}
        reprocessError={reprocessError}
        onSetScriptDraft={setScriptDraft}
        onSetLanguageDraft={setLanguageDraft}
        onSetTargetLangDraft={setTargetLangDraft}
        onReprocessLanguage={handleReprocessLanguage}
        onTogglePlay={togglePlay}
        onPause={handlePause}
        onSeek={handleSeek}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleSafeZone={() => setSafeZone((s) => !s)}
        onSetSafeZonePlatform={setSafeZonePlatform}
        onToggleCaptions={() => setCaptionsOn((v) => !v)}
        onToggleAudioMuted={() => setAudioMuted((v) => !v)}
        onToggleFullscreen={() => setIsFullscreen((v) => !v)}
        onOpenExport={() => setExportOpen(true)}
        onOpenUpload={() => setUploadOpen(true)}
        onSave={() => handleSave()}
        onUpdateStyle={updateStyle}
        onUpdateTransform={handleUpdateTransform}
        onResetTransform={handleResetTransform}
        onSelectWords={setSelectedWordIds}
        onBeginWordDrag={handleBeginWordDrag}
        onUpdateWords={handleUpdateWords}
        onToggleWordCut={(wordId) =>
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  words: prev.words.map((x) =>
                    x.id === wordId ? { ...x, isCut: !x.isCut } : x
                  ),
                }
              : prev
          )
        }
        onToggleSilenceCut={(silenceId) =>
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  silences: prev.silences.map((x) =>
                    x.id === silenceId ? { ...x, isCut: !x.isCut } : x
                  ),
                }
              : prev
          )
        }
        onCutAllDetected={() =>
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  words: prev.words.map((w) =>
                    w.isFiller || w.cutReason === "filler" || w.cutReason === "repeat"
                      ? { ...w, isCut: true }
                      : w
                  ),
                  silences: prev.silences.map((s) => ({ ...s, isCut: true })),
                }
              : prev
          )
        }
        onRestoreAllCuts={() =>
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  words: prev.words.map((w) => ({ ...w, isCut: false })),
                  silences: prev.silences.map((s) => ({ ...s, isCut: false })),
                }
              : prev
          )
        }
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onFillGaps={handleFillGaps}
        onDeleteSelected={handleDeleteSelected}
      />
    ) : (
    <div className="h-screen flex flex-col bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100 overflow-hidden">
      {/* 1. Top Studio Header Bar */}
      <header className="h-12 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0A0C0E] px-3 sm:px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/projects"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition"
            title="Back to Projects"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <img
            src="/eternal-draft-icon.png"
            alt="Eternal Draft"
            className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-xs dark:shadow-none"
          />
          <div className="min-w-0">
            <input
              value={project.title}
              onChange={(e) =>
                setProject((prev) => (prev ? { ...prev, title: e.target.value } : prev))
              }
              onBlur={() => handleSave()}
              className="bg-transparent text-sm font-semibold text-slate-900 dark:text-white focus:outline-none truncate max-w-[200px]"
            />
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-500">
              <span>Free plan</span>
              <span>·</span>
              <span
                className={
                  saveStatus === "offline"
                    ? "text-amber-600 dark:text-amber-400"
                    : saveStatus === "saving"
                      ? "text-[#0369A1] dark:text-[#49B0EA]"
                      : "text-emerald-600 dark:text-emerald-400"
                }
              >
                {saveStatus === "saving"
                  ? "Saving..."
                  : saveStatus === "offline"
                    ? "Saved locally"
                    : "Saved"}
              </span>
            </div>
          </div>
          {(() => {
            const retention = formatRetentionCountdown(project.expiresAt, project.createdAt, nowMs);
            const toneClass =
              retention.tone === "urgent"
                ? "border-red-500/35 bg-red-500/10 text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300"
                : retention.tone === "soon"
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                  : "border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-300";
            return (
              <span
                title="Projects are kept for 10 days before automatic deletion"
                className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono tabular-nums whitespace-nowrap ${toneClass}`}
              >
                <Clock className="w-2.5 h-2.5 shrink-0" />
                {retention.label}
              </span>
            );
          })()}
          <button
            type="button"
            onClick={() => handleSave()}
            className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200 flex items-center justify-center"
            title="Save project"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0369A1] dark:text-[#49B0EA]" />
            ) : savedNotice ? (
              <Check className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            title="Send feedback"
            className="hidden sm:flex w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>

          {/* Aspect Ratio Selector */}
          <select
            value={project.styleConfig.aspectRatio}
            onChange={(e) =>
              updateStyle({ aspectRatio: e.target.value as AspectRatio })
            }
            className="h-8 px-3 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#111315] text-[11px] font-mono text-slate-800 dark:text-zinc-200 focus:outline-none focus:border-[#0284C7] dark:focus:border-[#49B0EA]"
          >
            <option value="9:16">9:16</option>
            <option value="original">Original</option>
            <option value="4:5">4:5</option>
            <option value="1:1">1:1</option>
            <option value="16:9">16:9</option>
          </select>

          {/* Player right toggle button (desktop) */}
          <button
            type="button"
            onClick={() => setPlayerRight((v) => !v)}
            className={`hidden lg:flex h-8 px-3 rounded-lg border text-xs font-medium items-center gap-1.5 transition ${
              playerRight
                ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                : "border-slate-200 bg-white text-slate-700 hover:text-slate-900 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-300 dark:hover:text-white"
            }`}
          >
            <LayoutPanelLeft className="w-3.5 h-3.5" />
            <span>Player right</span>
          </button>

          {/* Export Button */}
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="h-8 px-3 sm:px-4 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-xs font-bold flex items-center gap-1.5 transition shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          <WorkspaceAvatarMenu onLockedClick={notifyLocked} />
        </div>
      </header>

      {/* Mobile / Tablet Studio Switcher Bar (< lg) */}
      <div className="lg:hidden grid grid-cols-3 border-b border-slate-200 dark:border-white/[0.08] bg-[#ECEFF4] dark:bg-[#0B0D0F] shrink-0">
        {(
          [
            { id: "preview", label: "Preview" },
            { id: "tools", label: "Tools & Text" },
            { id: "inspector", label: "Style & FX" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`h-10 text-xs font-semibold border-b-2 transition ${
              mobilePane === tab.id
                ? "border-[#0284C7] text-[#0369A1] dark:border-[#49B0EA] dark:text-[#49B0EA]"
                : "border-transparent text-slate-500 dark:text-zinc-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Studio Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* 2. Far-Left Vertical Icon Rail */}
        <nav
          className={`w-12 sm:w-14 shrink-0 border-r border-slate-200 dark:border-white/[0.08] bg-[#ECEFF4] dark:bg-[#0B0D0F] flex-col items-center py-3 gap-2 ${
            mobilePane === "tools" ? "flex" : "hidden lg:flex"
          }`}
        >
          {(
            [
              { id: "media", label: "Media", icon: Film },
              { id: "text", label: "Text", icon: Type },
              { id: "autotrim", label: "Auto Trim", icon: Scissors },
              { id: "silence", label: "Silence", icon: Waves },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = railTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRailTab(item.id)}
                className={`w-11 py-2.5 rounded-xl flex flex-col items-center gap-1 text-[9px] font-semibold transition ${
                  active
                    ? "bg-[#0369A1] text-white shadow-[0_6px_16px_rgba(3,105,161,0.28)] dark:bg-[#49B0EA] dark:text-[#05080F] dark:shadow-[0_0_18px_rgba(73,176,234,0.3)]"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/70 dark:text-zinc-500 dark:hover:text-zinc-200 dark:hover:bg-white/[0.04]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Workspace Content (switches cleanly based on `playerRight`) */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Tool Drawer + Main Area + Timeline */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 flex overflow-hidden">
              {/* 3. Dynamic Left Tool Drawer */}
              <aside
                className={`w-full lg:w-[260px] xl:w-[290px] shrink-0 border-r border-slate-200 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0C0E10] flex-col overflow-hidden ${
                  mobilePane === "tools" ? "flex flex-1 lg:flex-none" : "hidden lg:flex"
                }`}
              >
                {railTab === "media" && (
                  <div className="p-4 space-y-4">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Media</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-[#0284C7] dark:border-[#49B0EA] bg-white dark:bg-[#111315] overflow-hidden p-1 space-y-1.5 shadow-[0_6px_16px_rgba(2,132,199,0.14)] dark:shadow-[0_0_14px_rgba(73,176,234,0.16)]">
                        <div className="aspect-[16/10] rounded-lg bg-gradient-to-br from-slate-700 to-slate-900 dark:from-zinc-800 dark:to-zinc-950 relative flex items-center justify-center overflow-hidden">
                          {!thumbFailed ? (
                            <img
                              src={thumbUrl}
                              alt={project.title}
                              onError={() => setThumbFailed(true)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Film className="w-5 h-5 text-zinc-300 dark:text-zinc-500" />
                          )}
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono text-white">
                            {formatShortTime(project.duration)}
                          </span>
                        </div>
                        <div className="text-[10px] font-semibold text-slate-900 dark:text-zinc-100 truncate px-0.5 pb-0.5">
                          {project.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUploadOpen(true)}
                        className="rounded-xl border border-dashed border-slate-300 hover:border-[#0284C7] bg-white hover:bg-slate-50 dark:border-white/15 dark:hover:border-[#49B0EA]/50 dark:bg-[#0D1012] flex flex-col items-center justify-center gap-1 p-2 text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200 transition"
                      >
                        <Plus className="w-4 h-4" />
                        <span className="text-[10px] font-medium">Add media</span>
                      </button>
                    </div>
                  </div>
                )}

                {railTab === "text" && (
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="p-3.5 border-b border-slate-200 dark:border-white/[0.06] space-y-2.5 shrink-0">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">Captions</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
                            {transcriptLines.length} lines · {project.language} · {project.scriptMode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCaptionsOn((v) => !v)}
                          className={`w-9 h-5 rounded-full transition relative ${
                            captionsOn ? "bg-[#0369A1] dark:bg-[#49B0EA]" : "bg-slate-300 dark:bg-zinc-700"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition ${
                              captionsOn ? "left-4" : "left-0.5"
                            }`}
                          />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setTextDrawerMode("edit")}
                          className={`py-1.5 rounded-lg border text-center text-[10px] font-semibold transition ${
                            textDrawerMode === "edit"
                              ? "bg-sky-600/12 border-sky-600/40 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/40 dark:text-[#49B0EA]"
                              : "bg-white border-slate-200 text-slate-600 hover:text-slate-900 dark:bg-[#111315] dark:border-white/10 dark:text-zinc-400 dark:hover:text-zinc-200"
                          }`}
                        >
                          Edit captions
                        </button>
                        <button
                          type="button"
                          onClick={() => setTextDrawerMode("settings")}
                          className={`py-1.5 rounded-lg border text-center text-[10px] font-semibold transition ${
                            textDrawerMode === "settings"
                              ? "bg-sky-600/12 border-sky-600/40 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/40 dark:text-[#49B0EA]"
                              : "bg-white border-slate-200 text-slate-600 hover:text-slate-900 dark:bg-[#111315] dark:border-white/10 dark:text-zinc-400 dark:hover:text-zinc-200"
                          }`}
                        >
                          Settings
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Caption language and script"
                          value={languageDraft}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLanguageDraft(val);
                            const opt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === val);
                            if (opt && scriptDraft !== "translated") {
                              setScriptDraft(opt.defaultScriptMode);
                            }
                          }}
                          className="flex-1 min-w-0 h-8 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] px-2 text-[10px] text-slate-800 dark:text-zinc-200 focus:outline-none focus:border-[#0284C7] dark:focus:border-[#49B0EA]"
                        >
                          {CAPTION_LANGUAGE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={isReprocessing}
                          onClick={handleReprocessLanguage}
                          className="h-8 px-2.5 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] disabled:opacity-60 text-[10px] font-bold flex items-center gap-1 shrink-0 transition"
                          title="Re-generate captions in selected language"
                        >
                          <RefreshCw className={`w-3 h-3 ${isReprocessing ? "animate-spin" : ""}`} />
                          <span>Go</span>
                        </button>
                      </div>
                    </div>

                    {textDrawerMode === "settings" ? (
                      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
                        <div className="space-y-1.5">
                          <label className="font-mono-label text-[10px] uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                            Spoken Language &amp; Script
                          </label>
                          <select
                            value={languageDraft}
                            onChange={(e) => {
                              const val = e.target.value;
                              setLanguageDraft(val);
                              const opt = CAPTION_LANGUAGE_OPTIONS.find((o) => o.value === val);
                              if (opt && scriptDraft !== "translated") {
                                setScriptDraft(opt.defaultScriptMode);
                              }
                            }}
                            className="w-full h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] px-2.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-[#0284C7] dark:focus:border-[#49B0EA]"
                          >
                            {CAPTION_LANGUAGE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="font-mono-label text-[10px] uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                            Script Mode
                          </label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                { id: "romanized", label: "Roman" },
                                { id: "original", label: "Native" },
                                { id: "translated", label: "Translate" },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setScriptDraft(opt.id)}
                                className={`py-1.5 rounded-lg border text-[10px] font-semibold transition ${
                                  scriptDraft === opt.id
                                    ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                                    : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-400 dark:hover:text-white"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {scriptDraft === "translated" && (
                          <div className="space-y-1.5">
                            <label className="font-mono-label text-[10px] uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                              Target Language
                            </label>
                            <select
                              value={targetLangDraft}
                              onChange={(e) => setTargetLangDraft(e.target.value)}
                              className="w-full h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] px-2.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-[#0284C7] dark:focus:border-[#49B0EA]"
                            >
                              {TARGET_TRANSLATION_LANGUAGES.map((lang) => (
                                <option key={lang} value={lang}>
                                  {lang}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {reprocessError && (
                          <div className="rounded-lg border border-red-600/30 bg-red-500/10 px-2.5 py-2 text-[10px] text-red-700 dark:border-red-500/30 dark:text-red-300">
                            {reprocessError}
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={isReprocessing}
                          onClick={handleReprocessLanguage}
                          className="w-full h-9 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] disabled:opacity-60 text-[11px] font-bold flex items-center justify-center gap-1.5 transition"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isReprocessing ? "animate-spin" : ""}`} />
                          {isReprocessing ? "Re-generating captions..." : "Re-generate captions"}
                        </button>

                        <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] space-y-2">
                          <label className="font-mono-label text-[10px] uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                            Capitalization
                          </label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                { id: "none", label: "Normal" },
                                { id: "uppercase", label: "UPPER" },
                                { id: "lowercase", label: "lower" },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => updateStyle({ textTransform: opt.id })}
                                className={`py-1.5 rounded-lg border text-[10px] font-semibold transition ${
                                  project.styleConfig.textTransform === opt.id
                                    ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                                    : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-400 dark:hover:text-white"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="font-mono-label text-[10px] uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                            Words Per Line
                          </label>
                          <div className="grid grid-cols-5 gap-1">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => updateStyle({ wordsPerLine: n })}
                                className={`py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition ${
                                  project.styleConfig.wordsPerLine === n
                                    ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                                    : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-400 dark:hover:text-white"
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Time-coded transcript lines */}
                    <div
                      className={`flex-1 overflow-y-auto p-3 space-y-2 transition-opacity ${
                        isReprocessing ? "opacity-50 pointer-events-none" : ""
                      }`}
                    >
                      {transcriptLines.map((line) => (
                        <div
                          key={line.index}
                          className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#111315] p-2.5 space-y-1.5 shadow-2xs dark:shadow-none"
                        >
                          <div className="font-mono text-[9px] text-slate-500 dark:text-zinc-500">
                            {line.index} · {formatShortTime(line.start)} → {formatShortTime(line.end)}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {line.words.map((word) => {
                              const active = currentTime >= word.start && currentTime < word.end;
                              if (editingWordId === word.id) {
                                return (
                                  <input
                                    key={word.id}
                                    autoFocus
                                    value={draftWordText}
                                    onChange={(e) => setDraftWordText(e.target.value)}
                                    onBlur={() => {
                                      const t = draftWordText.trim();
                                      if (t) {
                                        setProject((prev) =>
                                          prev
                                            ? {
                                                ...prev,
                                                words: prev.words.map((w) =>
                                                  w.id === word.id ? { ...w, text: t } : w
                                                ),
                                              }
                                            : prev
                                        );
                                      }
                                      setEditingWordId(null);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                                      if (e.key === "Escape") setEditingWordId(null);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-slate-50 dark:bg-black border border-[#0284C7] dark:border-[#49B0EA] text-xs text-slate-900 dark:text-white w-24 focus:outline-none"
                                  />
                                );
                              }
                              return (
                                <button
                                  key={word.id}
                                  type="button"
                                  onClick={() => handleSeek(word.start)}
                                  onDoubleClick={() => {
                                    setEditingWordId(word.id);
                                    setDraftWordText(word.text);
                                  }}
                                  className={`px-1.5 py-0.5 rounded text-xs transition ${
                                    word.isCut
                                      ? "bg-red-500/12 text-slate-400 dark:text-zinc-500 line-through"
                                      : active
                                        ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] font-bold"
                                        : "bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-[#08090A] dark:text-zinc-200 dark:hover:bg-white/10"
                                  }`}
                                >
                                  {word.text}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="p-3 border-t border-slate-200 dark:border-white/[0.06] shrink-0">
                      <div className="font-mono-label text-[9px] text-slate-500 dark:text-zinc-500 truncate mb-2">
                        LAYER 1 · {project.title.toUpperCase()} · {Math.round(project.duration)}S
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSave()}
                        className="w-full py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white hover:bg-slate-100 dark:bg-[#111315] dark:hover:bg-[#16191C] text-[11px] font-medium text-slate-800 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition"
                      >
                        <Save className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA]" />
                        Save transcript edits
                      </button>
                    </div>
                      </>
                    )}
                  </div>
                )}

                {railTab === "autotrim" && (() => {
                  const flaggedWords = project.words.filter(
                    (w) => w.isFiller || w.cutReason === "filler" || w.cutReason === "repeat"
                  );
                  return (
                    <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                      <div className="rounded-xl border border-sky-600/30 bg-sky-600/10 dark:border-[#49B0EA]/30 dark:bg-[#49B0EA]/10 p-3 flex items-center justify-between">
                        <div>
                          <div className="font-mono-label text-[9px] text-[#0369A1] dark:text-[#49B0EA]">TIME SAVED</div>
                          <div className="text-lg font-mono font-bold text-[#0369A1] dark:text-[#49B0EA]">
                            {totalSavedSec.toFixed(1)}s
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setProject((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    words: prev.words.map((w) => ({ ...w, isCut: false })),
                                    silences: prev.silences.map((s) => ({ ...s, isCut: false })),
                                  }
                                : prev
                            )
                          }
                          className="text-[10px] text-slate-700 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Restore all
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setProject((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    words: prev.words.map((w) =>
                                      w.isFiller || w.cutReason === "filler" || w.cutReason === "repeat"
                                        ? { ...w, isCut: true }
                                        : w
                                    ),
                                    silences: prev.silences.map((s) => ({ ...s, isCut: true })),
                                  }
                                : prev
                            )
                          }
                          className="py-1.5 rounded-lg bg-sky-600/12 border border-sky-600/35 text-[10px] font-semibold text-[#0369A1] hover:bg-sky-600/20 dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/40 dark:text-[#49B0EA] dark:hover:bg-[#49B0EA]/25 transition"
                        >
                          Cut all detected
                        </button>
                        <button
                          type="button"
                          onClick={() => setRailTab("silence")}
                          className="py-1.5 rounded-lg bg-white border border-slate-200 text-[10px] font-medium text-slate-700 hover:text-slate-900 dark:bg-[#111315] dark:border-white/10 dark:text-zinc-300 dark:hover:text-white transition"
                        >
                          Silences ({project.silences.length})
                        </button>
                      </div>

                      <div className="font-mono-label text-[9px] tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase pt-1">
                        Fillers &amp; Repeats ({flaggedWords.length})
                      </div>

                      {flaggedWords.length === 0 ? (
                        <div className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#111315] p-3 text-[11px] text-slate-600 dark:text-zinc-400">
                          No filler or repeated words detected in this clip.
                        </div>
                      ) : (
                        flaggedWords.map((w) => (
                          <div
                            key={w.id}
                            className={`rounded-xl border px-3 py-2 flex items-center justify-between text-xs ${
                              w.isCut
                                ? "border-red-500/35 bg-red-500/10"
                                : "border-slate-200 bg-white dark:border-white/10 dark:bg-[#111315]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSeek(w.start)}
                              className="min-w-0 text-left"
                            >
                              <div className={`text-[11px] font-medium truncate ${w.isCut ? "line-through text-slate-500 dark:text-zinc-400" : "text-slate-900 dark:text-zinc-100"}`}>
                                {w.text}
                              </div>
                              <div className="font-mono text-[9px] text-slate-500 dark:text-zinc-500">
                                {w.start.toFixed(1)}s · {w.cutReason || "filler"}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setProject((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        words: prev.words.map((x) =>
                                          x.id === w.id ? { ...x, isCut: !x.isCut } : x
                                        ),
                                      }
                                    : prev
                                )
                              }
                              className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200/80 text-slate-800 dark:bg-white/10 dark:text-zinc-200 shrink-0"
                            >
                              {w.isCut ? "Restore" : "Cut"}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })()}

                {railTab === "silence" && (
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                    <div className="rounded-xl border border-sky-600/30 bg-sky-600/10 dark:border-[#49B0EA]/30 dark:bg-[#49B0EA]/10 p-3 flex items-center justify-between">
                      <div>
                        <div className="font-mono-label text-[9px] text-[#0369A1] dark:text-[#49B0EA]">SILENCE CUT</div>
                        <div className="text-lg font-mono font-bold text-[#0369A1] dark:text-[#49B0EA]">
                          {project.silences
                            .filter((s) => s.isCut)
                            .reduce((sum, s) => sum + (s.end - s.start), 0)
                            .toFixed(1)}
                          s
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setProject((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  silences: prev.silences.map((s) => ({ ...s, isCut: false })),
                                }
                              : prev
                          )
                        }
                        className="text-[10px] text-slate-700 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore all
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setProject((prev) =>
                          prev
                            ? {
                                ...prev,
                                silences: prev.silences.map((s) => ({ ...s, isCut: true })),
                              }
                            : prev
                        )
                      }
                      className="w-full py-1.5 rounded-lg bg-sky-600/12 border border-sky-600/35 text-[10px] font-semibold text-[#0369A1] hover:bg-sky-600/20 dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/40 dark:text-[#49B0EA] dark:hover:bg-[#49B0EA]/25 transition"
                    >
                      Cut all silences ({project.silences.length})
                    </button>

                    {project.silences.length === 0 ? (
                      <div className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#111315] p-3 text-[11px] text-slate-600 dark:text-zinc-400">
                        No long silent pauses detected in this clip.
                      </div>
                    ) : null}

                    {project.silences.map((s) => (
                      <div
                        key={s.id}
                        className={`rounded-xl border px-3 py-2 flex items-center justify-between text-xs ${
                          s.isCut
                            ? "border-red-500/35 bg-red-500/10"
                            : "border-slate-200 bg-white dark:border-white/10 dark:bg-[#111315]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSeek(s.start)}
                          className="flex items-center gap-2 text-left"
                        >
                          <VolumeX className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                          <span className="font-mono text-[11px] text-slate-800 dark:text-zinc-200">
                            {s.start.toFixed(1)}s → {s.end.toFixed(1)}s
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setProject((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    silences: prev.silences.map((x) =>
                                      x.id === s.id ? { ...x, isCut: !x.isCut } : x
                                    ),
                                  }
                                : prev
                            )
                          }
                          className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200/80 text-slate-800 dark:bg-white/10 dark:text-zinc-200"
                        >
                          {s.isCut ? "Restore" : "Cut"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </aside>

              {/* Stable Non-Remounting Stage & Inspector (reordered via CSS Flex so Player right is instant!) */}
              <div
                className={
                  playerRight
                    ? `order-2 flex-1 overflow-hidden border-r border-slate-200 dark:border-white/[0.08] ${
                        mobilePane === "inspector" ? "block" : "hidden lg:block"
                      }`
                    : `order-3 w-full lg:w-[320px] xl:w-[360px] shrink-0 border-l border-slate-200 dark:border-white/[0.08] overflow-hidden ${
                        mobilePane === "inspector" ? "block flex-1 lg:flex-none" : "hidden lg:block"
                      }`
                }
              >
                <StudioInspector
                  railTab={railTab}
                  styleConfig={project.styleConfig}
                  mediaTransform={mediaTransform}
                  safeZone={safeZone}
                  safeZonePlatform={safeZonePlatform}
                  onUpdateTransform={handleUpdateTransform}
                  onResetTransform={handleResetTransform}
                  onApplyTemplate={updateStyle}
                  onUpdateStyle={updateStyle}
                />
              </div>

              <div
                className={
                  playerRight
                    ? `order-3 w-full lg:w-[340px] xl:w-[400px] shrink-0 overflow-hidden flex-col border-l border-slate-200 dark:border-white/[0.08] ${
                        mobilePane === "preview" ? "flex flex-1 lg:flex-none" : "hidden lg:flex"
                      }`
                    : `order-2 flex-1 flex-col overflow-hidden ${
                        mobilePane === "preview" ? "flex" : "hidden lg:flex"
                      }`
                }
              >
                {playerNode}
              </div>
            </div>

            {/* Bottom Multi-Track Timeline */}
            <MultiTrackTimeline
              duration={project.duration}
              currentTime={currentTime}
              isPlaying={isPlaying}
              fps={FPS}
              mediaUrl={project.mediaUrl}
              mediaType={project.mediaType}
              thumbnailUrl={thumbFailed ? null : thumbUrl}
              words={project.words}
              silences={project.silences}
              applyAutoTrim={applyAutoTrim}
              captionsOn={captionsOn}
              videoHidden={videoHidden}
              audioMuted={audioMuted}
              isFullscreen={isFullscreen}
              selectedWordIds={selectedWordIds}
              canUndo={pastWords.length > 0}
              canRedo={futureWords.length > 0}
              onTogglePlay={togglePlay}
              onPause={handlePause}
              onSeek={handleSeek}
              onOpenTextTab={handleOpenTextTab}
              onToggleCaptions={() => setCaptionsOn((v) => !v)}
              onToggleVideoHidden={() => setVideoHidden((v) => !v)}
              onToggleAudioMuted={() => setAudioMuted((v) => !v)}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
              onSelectWords={setSelectedWordIds}
              onFillGaps={handleFillGaps}
              onBeginWordDrag={handleBeginWordDrag}
              onUpdateWords={handleUpdateWords}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onSplitAtPlayhead={handleSplitAtPlayhead}
              onDeleteSelected={handleDeleteSelected}
            />
          </div>
        </div>
      </div>
    </div>
    )}

      {/* Fullscreen Theater Preview */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-[#F4F6F9] dark:bg-[#08090A] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="h-12 px-4 sm:px-5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0C0E] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300 truncate">
              {isMobile ? project.title : `${project.title} — Fullscreen Preview (Esc to exit)`}
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="px-3 py-1.5 rounded-full border border-slate-300 dark:border-white/15 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-1.5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
          <div className="flex-1 flex overflow-hidden">{playerNode}</div>
        </div>
      )}

      {/* 3-State Export Modal */}
      {exportOpen && (() => {
        const modalCard = "bg-white border-slate-200 text-slate-900 dark:bg-[#111315] dark:border-white/10 dark:text-white";
        const subSurface = "bg-slate-50 border-slate-200 text-slate-700 dark:bg-[#08090A] dark:border-white/10 dark:text-zinc-300";
        const mutedText = "text-slate-500 dark:text-zinc-400";
        const isCompleted = exportStatus?.status === "completed";
        const isRenderingState =
          isExporting ||
          exportStatus?.status === "rendering" ||
          exportStatus?.status === "compositing";

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/50 backdrop-blur-md flex items-center justify-center p-4">
            <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-5 ${modalCard}`}>
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Download className="w-4 h-4 text-[#0369A1] dark:text-[#49B0EA]" />
                  <span>Export</span>
                </div>
                <button
                  type="button"
                  onClick={() => setExportOpen(false)}
                  className={`p-1 rounded-lg transition ${mutedText} hover:text-[#0369A1] dark:hover:text-[#49B0EA]`}
                  aria-label="Close export modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* STATE 2: Live Rendering Progress */}
              {isRenderingState && exportStatus ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-20 aspect-[9/16] rounded-xl overflow-hidden border shrink-0 flex items-center justify-center ${subSurface}`}
                    >
                      {project.mediaType === "video" && project.mediaUrl ? (
                        <video
                          src={project.mediaUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Waves className="w-6 h-6 text-[#0369A1] dark:text-[#49B0EA]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex w-6 h-6 items-center justify-center rounded-lg bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] shrink-0">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        </span>
                        <p className="text-sm font-semibold truncate">
                          {exportStatus.status === "compositing"
                            ? "Compositing final video..."
                            : `Rendering frame ${exportStatus.currentFrame}/${exportStatus.totalFrames}`}
                        </p>
                      </div>

                      <div className="w-full h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-white/10">
                        <div
                          className="h-full bg-[#0369A1] dark:bg-[#49B0EA] progress-shimmer rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(4, exportStatus.percent)}%` }}
                        />
                      </div>

                      <p className={`text-xs font-mono ${mutedText}`}>
                        {exportStatus.percent}% · {exportStatus.renderFps} fps
                        {exportStatus.etaSeconds > 0 ? ` · ~${exportStatus.etaSeconds}s left` : ""}
                      </p>
                      {exportFallbackNote && (
                        <p className="text-[10px] text-[#0369A1] dark:text-[#7DD3FC] leading-snug">
                          {exportFallbackNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="w-full h-10 rounded-full border text-xs font-semibold transition border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-zinc-200 dark:hover:bg-white/5"
                  >
                    Cancel
                  </button>
                </div>
              ) : isCompleted && exportStatus ? (
                /* STATE 3: Export Complete & Direct Download */
                <div className="flex flex-col items-center text-center space-y-4 pt-1">
                  <div className="w-12 h-12 rounded-full bg-sky-600/12 border border-sky-600/30 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/30 dark:text-[#49B0EA] flex items-center justify-center">
                    <Check className="w-6 h-6" />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-lg font-bold">Export complete</h3>
                    <p className={`text-xs font-mono ${mutedText}`}>
                      {exportStatus.width}×{exportStatus.height} ·{" "}
                      {Math.round(exportStatus.durationSeconds)}s ·{" "}
                      {Math.max(0.1, exportStatus.fileSizeBytes / (1024 * 1024)).toFixed(
                        exportStatus.fileSizeBytes >= 10 * 1024 * 1024 ? 0 : 1
                      )}{" "}
                      MB
                    </p>
                    <p className={`text-[11px] ${mutedText}`}>
                      rendered in {Math.round(exportStatus.elapsedSeconds)}s
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDirectDownload}
                    className="w-full h-11 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </button>

                  <button
                    type="button"
                    onClick={handleResetExportModal}
                    className={`text-xs underline underline-offset-4 transition ${mutedText} hover:text-[#0369A1] dark:hover:text-[#49B0EA]`}
                  >
                    Export again with different settings
                  </button>
                </div>
              ) : (
                /* STATE 1: Export Settings */
                <div className="space-y-4">
                  {/* Format */}
                  <div>
                    <span className={`block text-[11px] font-mono uppercase tracking-wider mb-1.5 ${mutedText}`}>
                      Format
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setExportFormat("mp4")}
                        className={`py-2 rounded-lg text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${
                          exportFormat === "mp4"
                            ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                            : `${subSurface} opacity-85 hover:opacity-100`
                        }`}
                      >
                        <Film className="w-3.5 h-3.5" />
                        MP4 Video
                      </button>
                      <button
                        type="button"
                        onClick={() => setExportFormat("srt")}
                        className={`py-2 rounded-lg text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${
                          exportFormat === "srt"
                            ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                            : `${subSurface} opacity-85 hover:opacity-100`
                        }`}
                      >
                        <FileCode2 className="w-3.5 h-3.5" />
                        SRT Subtitles
                      </button>
                    </div>
                  </div>

                  {exportFormat === "mp4" && (
                    <>
                      {/* Resolution */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`text-[11px] font-mono uppercase tracking-wider ${mutedText}`}>
                            Resolution
                          </span>
                          <span className={`text-[11px] font-mono ${mutedText}`}>
                            {(() => {
                              const mult =
                                exportResolution === "4k" ? 2 : exportResolution === "2k" ? 4 / 3 : 1;
                              const w = Math.round(dims.width * mult);
                              const h = Math.round(dims.height * mult);
                              return `${w}×${h}`;
                            })()}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: "1080p", label: "1080p", sub: "Full HD" },
                              { id: "2k", label: "2K", sub: "QHD" },
                              { id: "4k", label: "4K", sub: "Ultra HD" },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setExportResolution(opt.id)}
                              className={`py-2 px-2 rounded-lg border text-center transition ${
                                exportResolution === opt.id
                                  ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                                  : `${subSurface} opacity-85 hover:opacity-100`
                              }`}
                            >
                              <div className="text-xs font-bold leading-tight">{opt.label}</div>
                              <div className="text-[10px] opacity-75">{opt.sub}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Engine */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRenderMode("remotion")}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                            renderMode === "remotion"
                              ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                              : `${subSurface} opacity-80 hover:opacity-100`
                          }`}
                        >
                          Remotion HQ · Templates
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenderMode("fast_ass")}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                            renderMode === "fast_ass"
                              ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                              : `${subSurface} opacity-80 hover:opacity-100`
                          }`}
                        >
                          Fast Draft · Basic
                        </button>
                      </div>

                      <label className={`flex items-center justify-between text-xs border rounded-xl px-3.5 py-2.5 cursor-pointer ${subSurface}`}>
                        <span>Enhance video colors &amp; sharpness</span>
                        <input
                          type="checkbox"
                          checked={enhanceColors}
                          onChange={(e) => setEnhanceColors(e.target.checked)}
                          className="accent-[#0369A1] dark:accent-[#49B0EA] w-4 h-4"
                        />
                      </label>
                    </>
                  )}

                  <label className={`flex items-center justify-between text-xs border rounded-xl px-3.5 py-2.5 cursor-pointer ${subSurface}`}>
                    <span>Apply Auto-Trim cuts</span>
                    <input
                      type="checkbox"
                      checked={applyAutoTrim}
                      onChange={(e) => setApplyAutoTrim(e.target.checked)}
                      className="accent-[#0369A1] dark:accent-[#49B0EA] w-4 h-4"
                    />
                  </label>

                  {exportError && (
                    <div className="rounded-xl border border-red-600/35 bg-red-500/10 p-3 text-xs text-red-700 dark:border-red-500/40 dark:text-red-300 space-y-1 break-words">
                      <div className="font-semibold text-red-600 dark:text-red-400">Export error</div>
                      <div className="font-mono text-[11px] leading-relaxed select-text">
                        {exportError}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleExportVideo}
                    className="w-full h-11 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    {exportFormat === "srt" ? (
                      <>
                        <Download className="w-4 h-4" />
                        Download .SRT
                      </>
                    ) : (
                      <>
                        <Film className="w-4 h-4" />
                        Start Export
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="absolute -top-11 right-0 w-9 h-9 rounded-full bg-white dark:bg-[#111315] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shadow-sm"
              aria-label="Close upload modal"
            >
              <X className="w-4 h-4" />
            </button>
            <UploadDropzone />
          </div>
        </div>
      )}

      <WorkspaceFeedbackModal
        open={feedbackOpen}
        contextLabel={`Editor · ${project.title}`}
        onClose={() => setFeedbackOpen(false)}
      />
      {toastNode}
    </>
  );
}
