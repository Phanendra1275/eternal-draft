"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlayerRef } from "@remotion/player";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCode2,
  Film,
  Loader2,
  Server,
  Waves,
  X,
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
import { hasLiveBackend } from "@/lib/config";
import {
  isMobileBundle,
  isNativeApp,
  nativeSaveAndShareMedia,
  openServerSettingsModal,
} from "@/lib/native";
import { exportHref } from "@/lib/navigation";
import { registerBackHandler } from "@/lib/backHandler";
import {
  loadLocalProjectData,
  loadLocalThumbnail,
  resolveLocalMediaUri,
  saveLocalProjectData,
} from "@/lib/mobileStorage";
import { idbDeleteMedia, idbGetMedia, resolveExportMediaSource } from "@/lib/mediaStore";
import {
  deleteProjectSnapshot,
  getProjectSnapshot,
  saveProjectSnapshot,
} from "@/lib/projectVault";
import {
  buildSrtContent,
  downloadTextFile,
  exportVideoInBrowser,
} from "@/lib/clientExporter";
import { syncLiveElementDsp } from "@/lib/audioDsp";
import {
  buildCaptionSegments,
  CaptionSegment,
  loadStudioMeta,
  saveStudioMeta,
} from "@/lib/captionUtils";
import { hydrateCustomFonts } from "@/lib/customFonts";
import { analyzeFaceTrack } from "@/lib/faceTracking";
import { loadGoogleFont } from "@/lib/fonts";
import { resolveLanguagePreset } from "@/lib/languages";
import { idbSetMedia } from "@/lib/mediaStore";
import { AnimationScope } from "@/lib/captionAnimationMath";
import { findSfxById, playSfxPreview, SfxItemMeta } from "@/lib/sfxEngine";
import { getTemplateDisplayName } from "@/templates/studio/types";
import {
  AspectRatio,
  CaptionSettingsConfig,
  DEFAULT_CAPTION_SETTINGS,
  DEFAULT_MEDIA_TRANSFORM,
  ExportResolution,
  ExportStatusResponse,
  MediaTransform,
  ProjectData,
  ScriptMode,
  SfxClipItem,
  StyleConfig,
  TemplateRangeItem,
  WordItem,
} from "@/lib/types";
import { UploadDropzone } from "@/components/landing/UploadDropzone";
import { MobileNewProjectSheet } from "@/components/mobile-app/MobileNewProjectSheet";
import { useLockedNotice } from "@/components/LockedBetaToast";
import { WorkspaceFeedbackModal } from "@/components/WorkspaceFeedbackModal";
import { MobileStudioWorkspace } from "@/components/editor/MobileStudioWorkspace";
import { SafeZonePlatform } from "@/components/editor/SafeZoneOverlay";
import { StudioTopBar } from "@/components/editor/studio/StudioTopBar";
import { CaptionControlCenter } from "@/components/editor/studio/CaptionControlCenter";
import { StudioContextDrawer } from "@/components/editor/studio/StudioContextDrawer";
import { StudioCenterStage, StudioPlaybackRate } from "@/components/editor/studio/StudioCenterStage";
import { StudioRightInspector } from "@/components/editor/studio/StudioRightInspector";
import { StudioSixTrackTimeline } from "@/components/editor/studio/StudioSixTrackTimeline";

const FPS = 30;

export const EditorWorkspace: React.FC<{ projectId: string }> = ({ projectId }) => {
  const router = useRouter();
  const playerRef = useRef<PlayerRef | null>(null);
  const lastUiSyncRef = useRef(0);
  const lastAutoSkipRef = useRef(0);
  const cutIntervalsRef = useRef<Array<{ start: number; end: number }>>([]);
  const applyAutoTrimRef = useRef(true);
  const durationFramesRef = useRef(FPS * 8);
  const initialLoadDoneRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);
  const fallbackBlobUrlRef = useRef<string | null>(null);
  const browserExportAbortRef = useRef<AbortController | null>(null);

  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState<boolean>(() => isMobileBundle());
  const [localThumbUrl, setLocalThumbUrl] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "offline">("idle");
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Studio UI State
  const [contextMode, setContextMode] = useState<"animations" | "sounds">("animations");
  const [contextDrawerOpen, setContextDrawerOpen] = useState(true);
  const [tabletPane, setTabletPane] = useState<"captions" | "drawer" | "inspector">("captions");
  const [selectedSegmentKey, setSelectedSegmentKey] = useState<string | null>(null);
  const [selectedTemplateRangeId, setSelectedTemplateRangeId] = useState<string | null>(null);
  const [selectedSfxClipId, setSelectedSfxClipId] = useState<string | null>(null);
  const [isAnalyzingFace, setIsAnalyzingFace] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<StudioPlaybackRate>(1);
  const [sfxMuted1, setSfxMuted1] = useState(false);
  const [sfxMuted2, setSfxMuted2] = useState(false);
  const lastTriggeredSfxRef = useRef<Map<string, number>>(new Map());
  const prevPlayTimeRef = useRef<number>(0);

  const [languageDraft, setLanguageDraft] = useState<string>("auto");
  const [scriptDraft, setScriptDraft] = useState<ScriptMode>("original");
  const [targetLangDraft, setTargetLangDraft] = useState("English");
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [reprocessError, setReprocessError] = useState<string | null>(null);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { notifyLocked, toastNode } = useLockedNotice();

  const [captionsOn, setCaptionsOn] = useState(true);
  const [audioMuted, setAudioMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedWordIds, setSelectedWordIds] = useState<string[]>([]);
  const [pastWords, setPastWords] = useState<ProjectData["words"][]>([]);
  const [futureWords, setFutureWords] = useState<ProjectData["words"][]>([]);
  const [safeZone, setSafeZone] = useState(false);
  const [safeZonePlatform, setSafeZonePlatform] = useState<SafeZonePlatform>("instagram");
  const [exportOpen, setExportOpen] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [applyAutoTrim, setApplyAutoTrim] = useState(true);
  const [renderMode, setRenderMode] = useState<"remotion" | "fast_ass">("remotion");
  const [exportFormat, setExportFormat] = useState<"mp4" | "srt">("mp4");
  const [exportResolution, setExportResolution] = useState<ExportResolution>("1080p");
  const [enhanceColors, setEnhanceColors] = useState(true);

  const [isExporting, setIsExporting] = useState(false);
  const [exportJobId, setExportJobId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<ExportStatusResponse | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportFallbackNote, setExportFallbackNote] = useState<string | null>(null);
  const [mediaTransform, setMediaTransform] = useState<MediaTransform>(DEFAULT_MEDIA_TRANSFORM);

  useEffect(() => {
    void hydrateCustomFonts();
    return () => {
      if (fallbackBlobUrlRef.current) {
        URL.revokeObjectURL(fallbackBlobUrlRef.current);
        fallbackBlobUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isMobileBundle()) {
      setIsMobile(true);
      return;
    }
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Poll backend export job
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
          runBrowserExportFallback(st.error || "Backend export failed");
        }
      } catch {
        // retry next tick
      }
    };
    poll();
    const id = setInterval(poll, 500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [exportJobId]);

  const mergeExtendedMeta = useCallback(
    (data: ProjectData): ProjectData => {
      const meta = loadStudioMeta(projectId);
      if (!meta) return data;
      const mergedWords = data.words.map((w) => {
        const ext = meta.wordExtras?.[w.id];
        return ext ? { ...w, ...ext } : w;
      });
      const mergedStyle: StyleConfig = {
        ...data.styleConfig,
        ...meta.styleExtras,
        captionSettings: {
          ...DEFAULT_CAPTION_SETTINGS,
          ...(data.styleConfig.captionSettings ?? {}),
          ...(meta.styleExtras?.captionSettings ?? {}),
        },
      };
      return { ...data, words: mergedWords, styleConfig: mergedStyle };
    },
    [projectId]
  );

  useEffect(() => {
    let cancelled = false;
    initialLoadDoneRef.current = false;

    const applyLoaded = (rawData: ProjectData) => {
      const data = mergeExtendedMeta(rawData);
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
      if (isMobileBundle()) {
        const [localData, localThumb, localMediaUri] = await Promise.all([
          loadLocalProjectData(projectId),
          loadLocalThumbnail(projectId),
          resolveLocalMediaUri(projectId),
        ]);
        if (cancelled) return;
        if (localThumb) setLocalThumbUrl(localThumb);
        if (localData) {
          applyLoaded({ ...localData, mediaUrl: localMediaUri || localData.mediaUrl });
          setSaveStatus("saved");
          return;
        }
      }

      try {
        const data = await fetchProject(projectId);
        if (cancelled) return;
        const localMediaUri = isMobileBundle() ? await resolveLocalMediaUri(projectId) : null;
        const merged = localMediaUri ? { ...data, mediaUrl: localMediaUri } : data;
        applyLoaded(merged);
        setSaveStatus("saved");
        if (isMobileBundle()) void saveLocalProjectData(merged, { syncedWithBackend: true });
        void saveProjectSnapshot(merged);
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
            if (fallbackBlobUrlRef.current) URL.revokeObjectURL(fallbackBlobUrlRef.current);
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
  }, [projectId, mergeExtendedMeta]);

  // Debounced auto-save (persists extended Studio meta in localStorage + backend sync)
  useEffect(() => {
    if (!project || !initialLoadDoneRef.current) return;
    setSaveStatus("saving");
    saveStudioMeta(projectId, project.styleConfig, project.words);
    if (autoSaveTimerRef.current !== null) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(async () => {
      autoSaveTimerRef.current = null;
      if (isMobileBundle()) await saveLocalProjectData(project).catch(() => {});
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

  useEffect(() => {
    if (!isFullscreen) return;
    return registerBackHandler(() => {
      setIsFullscreen(false);
      return true;
    });
  }, [isFullscreen]);

  useEffect(() => {
    if (!uploadOpen) return;
    return registerBackHandler(() => {
      setUploadOpen(false);
      return true;
    });
  }, [uploadOpen]);

  const durationInFrames = Math.max(FPS, Math.ceil((project?.duration || 8) * FPS));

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

      if (!playing || now - lastUiSyncRef.current >= 100) {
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

  const handleUpdateWordsWithUndo = useCallback(
    (nextWords: WordItem[]) => {
      setProject((proj) => {
        if (!proj) return proj;
        pushUndoSnapshot(proj.words);
        return { ...proj, words: nextWords };
      });
    },
    [pushUndoSnapshot]
  );

  const handleUpdateWords = useCallback((nextWords: WordItem[]) => {
    setProject((proj) => (proj ? { ...proj, words: nextWords } : proj));
  }, []);

  const handleBeginWordDrag = useCallback(() => {
    if (project) pushUndoSnapshot(project.words);
  }, [project, pushUndoSnapshot]);

  const handleFillGaps = useCallback(() => {
    setProject((proj) => {
      if (!proj || proj.words.length < 2) return proj;
      const sorted = [...proj.words].sort((a, b) => a.start - b.start);
      let changed = false;
      const next = sorted.map((w, i) => {
        const nxt = sorted[i + 1];
        if (!nxt || w.isCut || nxt.isCut) return w;
        const gap = nxt.start - w.end;
        if (gap > 0.005 && gap < 0.5) {
          changed = true;
          return { ...w, end: Number(nxt.start.toFixed(3)) };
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
      const first: WordItem = { ...target, end: Number(t.toFixed(3)), text: target.text.length > 1 ? target.text.slice(0, midChar) : target.text };
      const second: WordItem = { ...target, id: `${target.id}-split-${Date.now().toString(36)}`, start: Number(t.toFixed(3)), text: target.text.length > 1 ? target.text.slice(midChar) : target.text };
      pushUndoSnapshot(proj.words);
      setSelectedWordIds([second.id]);
      return { ...proj, words: [...proj.words.slice(0, idx), first, second, ...proj.words.slice(idx + 1)] };
    });
  }, [currentTime, pushUndoSnapshot]);

  // Sync 7-stage WebAudio DSP chain onto live preview media element whenever checkboxes toggle
  useEffect(() => {
    if (!project || typeof document === "undefined") return;
    const fx = project.styleConfig.audioEffects ?? {};
    const timer = window.setTimeout(() => {
      const mediaEl = document.querySelector<HTMLMediaElement>("main video, main audio");
      syncLiveElementDsp(mediaEl, fx);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [project?.styleConfig.audioEffects, project?.mediaUrl]);

  // Trigger placed SFX 1 / SFX 2 clips live at exact start times during playback
  useEffect(() => {
    if (!project || !isPlaying) {
      prevPlayTimeRef.current = currentTime;
      return;
    }
    const prevT = prevPlayTimeRef.current;
    prevPlayTimeRef.current = currentTime;
    if (currentTime < prevT || currentTime - prevT > 0.6) return;
    const clips = project.styleConfig.sfxClips ?? [];
    for (const clip of clips) {
      if (clip.track === 1 && sfxMuted1) continue;
      if (clip.track === 2 && sfxMuted2) continue;
      if (clip.start >= prevT && clip.start <= currentTime) {
        const last = lastTriggeredSfxRef.current.get(clip.id) ?? 0;
        if (performance.now() - last > 300) {
          lastTriggeredSfxRef.current.set(clip.id, performance.now());
          const meta = findSfxById(clip.soundId);
          if (meta) void playSfxPreview(meta, clip.volume ?? 0.8);
        }
      }
    }
  }, [currentTime, isPlaying, project, sfxMuted1, sfxMuted2]);

  // Run FaceDetector / skin-tone keyframe tracking whenever Face Lock turns ON
  const runFaceAnalysis = useCallback(async () => {
    if (!project?.mediaUrl || project.mediaType !== "video") return;
    setIsAnalyzingFace(true);
    try {
      const kf = await analyzeFaceTrack(project.mediaUrl, project.duration, 10);
      if (kf.length > 0) {
        setProject((prev) =>
          prev
            ? {
                ...prev,
                styleConfig: { ...prev.styleConfig, faceTrackKeyframes: kf },
              }
            : prev
        );
      }
    } finally {
      setIsAnalyzingFace(false);
    }
  }, [project?.mediaUrl, project?.mediaType, project?.duration]);

  useEffect(() => {
    if (
      project?.styleConfig.audioEffects?.faceLock &&
      !project.styleConfig.faceTrackKeyframes?.length &&
      !isAnalyzingFace
    ) {
      void runFaceAnalysis();
    }
  }, [project?.styleConfig.audioEffects?.faceLock, project?.styleConfig.faceTrackKeyframes?.length, isAnalyzingFace, runFaceAnalysis]);

  const handleReplaceVideoFile = useCallback(
    async (file: File) => {
      const url = URL.createObjectURL(file);
      if (fallbackBlobUrlRef.current) URL.revokeObjectURL(fallbackBlobUrlRef.current);
      fallbackBlobUrlRef.current = url;
      void idbSetMedia(projectId, file, file.name);
      const isAudio = file.type.startsWith("audio/");
      setProject((prev) =>
        prev
          ? {
              ...prev,
              mediaUrl: url,
              mediaType: isAudio ? "audio" : "video",
              styleConfig: { ...prev.styleConfig, faceTrackKeyframes: undefined },
            }
          : prev
      );
    },
    [projectId]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedSfxClipId) {
      setProject((proj) =>
        proj
          ? {
              ...proj,
              styleConfig: {
                ...proj.styleConfig,
                sfxClips: (proj.styleConfig.sfxClips ?? []).filter((c) => c.id !== selectedSfxClipId),
              },
            }
          : proj
      );
      setSelectedSfxClipId(null);
      return;
    }
    if (selectedWordIds.length === 0) return;
    setProject((proj) => {
      if (!proj) return proj;
      pushUndoSnapshot(proj.words);
      const selSet = new Set(selectedWordIds);
      setSelectedWordIds([]);
      return { ...proj, words: proj.words.filter((w) => !selSet.has(w.id)) };
    });
  }, [selectedSfxClipId, selectedWordIds, pushUndoSnapshot]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedWordIds.length === 0) return;
    setProject((proj) => {
      if (!proj) return proj;
      const selSet = new Set(selectedWordIds);
      const copies = proj.words
        .filter((w) => selSet.has(w.id))
        .map((w) => ({
          ...w,
          id: `${w.id}-dup-${Date.now().toString(36)}`,
          start: Number(Math.min(proj.duration - 0.1, w.end + 0.04).toFixed(3)),
          end: Number(Math.min(proj.duration, w.end + Math.max(0.25, w.end - w.start) + 0.04).toFixed(3)),
        }));
      if (!copies.length) return proj;
      pushUndoSnapshot(proj.words);
      return {
        ...proj,
        words: [...proj.words, ...copies].sort((a, b) => a.start - b.start),
      };
    });
  }, [selectedWordIds, pushUndoSnapshot]);

  const handleAddLine = useCallback(() => {
    setProject((proj) => {
      if (!proj) return proj;
      const maxSeg = proj.words.reduce((m, w) => Math.max(m, w.segmentIndex ?? 0), -1);
      const start = Number(Math.min(Math.max(0, proj.duration - 0.5), currentTime).toFixed(3));
      const end = Number(Math.min(proj.duration, start + 1.8).toFixed(3));
      const newWord: WordItem = {
        id: `line-${Date.now().toString(36)}`,
        text: "New caption",
        originalText: "New caption",
        start,
        end: Math.max(start + 0.4, end),
        isFiller: false,
        isCut: false,
        cutReason: null,
        segmentIndex: maxSeg + 1,
      };
      pushUndoSnapshot(proj.words);
      const next = [...proj.words, newWord].sort((a, b) => a.start - b.start);
      setSelectedSegmentKey(`seg-${newWord.id}`);
      return { ...proj, words: next };
    });
  }, [currentTime, pushUndoSnapshot]);

  const handleSplitSegment = useCallback(
    (seg: CaptionSegment) => {
      if (seg.words.length < 2) return;
      const mid = Math.ceil(seg.words.length / 2);
      const secondIds = new Set(seg.words.slice(mid).map((w) => w.id));
      setProject((proj) => {
        if (!proj) return proj;
        const maxSeg = proj.words.reduce((m, w) => Math.max(m, w.segmentIndex ?? 0), 0);
        const nextSegIdx = maxSeg + 1;
        pushUndoSnapshot(proj.words);
        const rebuilt = buildCaptionSegments(proj.words, {
          captionSettings: proj.styleConfig.captionSettings,
          fallbackWordsPerLine: proj.styleConfig.wordsPerLine,
          includeCut: true,
        });
        const assignedMap = new Map<string, number>();
        let cursorSeg = 0;
        for (const s of rebuilt) {
          for (const w of s.words) {
            assignedMap.set(w.id, secondIds.has(w.id) ? nextSegIdx : cursorSeg);
          }
          cursorSeg++;
        }
        return {
          ...proj,
          words: proj.words.map((w) => ({
            ...w,
            segmentIndex: assignedMap.get(w.id) ?? w.segmentIndex ?? 0,
            lineIndex: undefined,
          })),
        };
      });
    },
    [pushUndoSnapshot]
  );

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
      if ((e.key === "Delete" || e.key === "Backspace") && selectedWordIds.length > 0) {
        e.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, togglePlay, handleUndo, handleRedo, handleSplitAtPlayhead, handleDeleteSelected, selectedWordIds.length]);

  const updateStyle = useCallback((patch: Partial<StyleConfig>) => {
    setProject((prev) =>
      prev ? { ...prev, styleConfig: { ...prev.styleConfig, ...patch } } : prev
    );
  }, []);

  const handleUpdateTransform = useCallback((patch: Partial<MediaTransform>) => {
    setMediaTransform((prev) => {
      const next = { ...prev, ...patch };
      setProject((proj) =>
        proj ? { ...proj, styleConfig: { ...proj.styleConfig, mediaTransform: next } } : proj
      );
      return next;
    });
  }, []);

  const handleResetTransform = useCallback(() => {
    setMediaTransform(DEFAULT_MEDIA_TRANSFORM);
    setProject((proj) =>
      proj ? { ...proj, styleConfig: { ...proj.styleConfig, mediaTransform: DEFAULT_MEDIA_TRANSFORM } } : proj
    );
  }, []);

  const handleSelectAnimation = useCallback(
    (scope: AnimationScope, id: string) => {
      updateStyle({
        animationPreset: id,
        animationScope: scope,
        ...(scope === "line" ? { lineAnimationId: id } : { wordAnimationId: id }),
      });
    },
    [updateStyle]
  );

  // Auto-assign SFX 1, or SFX 2 if SFX 1 has an overlapping clip at current playhead!
  const handleAddSfxClip = useCallback(
    (item: SfxItemMeta, color: string) => {
      setProject((prev) => {
        if (!prev) return prev;
        const start = Number(Math.max(0, Math.min(prev.duration - 0.1, currentTime)).toFixed(2));
        const end = start + item.duration;
        const existing = prev.styleConfig.sfxClips ?? [];
        const sfx1Busy = existing.some(
          (c) => c.track === 1 && start < c.start + c.duration && end > c.start
        );
        const track: 1 | 2 = sfx1Busy ? 2 : 1;
        const clip: SfxClipItem = {
          id: `sfx-${Date.now().toString(36)}`,
          track,
          soundId: item.id,
          name: item.name,
          category: item.category,
          start,
          duration: item.duration,
          volume: 0.85,
          color,
          isCustom: item.isCustom,
        };
        setSelectedSfxClipId(clip.id);
        return {
          ...prev,
          styleConfig: {
            ...prev.styleConfig,
            sfxClips: [...existing, clip],
          },
        };
      });
    },
    [currentTime]
  );

  // Apply template globally OR only to selected timeline range pill
  const handleApplyTemplateSmart = useCallback(
    (patch: Partial<StyleConfig>) => {
      if (selectedTemplateRangeId && patch.templateId) {
        setProject((prev) => {
          if (!prev) return prev;
          const ranges = (prev.styleConfig.templateRanges ?? []).map((r) =>
            r.id === selectedTemplateRangeId ? { ...r, templateId: patch.templateId! } : r
          );
          return { ...prev, styleConfig: { ...prev.styleConfig, templateRanges: ranges } };
        });
        return;
      }
      updateStyle(patch);
    },
    [selectedTemplateRangeId, updateStyle]
  );

  const handleCreateTemplateRange = useCallback(() => {
    setProject((prev) => {
      if (!prev) return prev;
      const dur = Math.max(1, prev.duration || 1);
      const t = Math.max(0.5, Math.min(dur - 0.5, currentTime || dur * 0.33));
      const existing = prev.styleConfig.templateRanges ?? [];
      if (existing.length === 0) {
        const r1: TemplateRangeItem = { id: `tr-${Date.now()}-a`, templateId: prev.styleConfig.templateId, start: 0, end: Number(t.toFixed(2)) };
        const r2: TemplateRangeItem = { id: `tr-${Date.now()}-b`, templateId: "crimson-hero", start: Number(t.toFixed(2)), end: Number(dur.toFixed(2)) };
        setSelectedTemplateRangeId(r2.id);
        return { ...prev, styleConfig: { ...prev.styleConfig, templateRanges: [r1, r2] } };
      }
      const next: TemplateRangeItem[] = [];
      let createdId: string | null = null;
      for (const r of existing) {
        if (!createdId && t > r.start + 0.5 && t < r.end - 0.5) {
          const splitA: TemplateRangeItem = { ...r, end: Number(t.toFixed(2)) };
          const splitB: TemplateRangeItem = { id: `tr-${Date.now()}`, templateId: "st-blueberry", start: Number(t.toFixed(2)), end: r.end };
          createdId = splitB.id;
          next.push(splitA, splitB);
        } else {
          next.push(r);
        }
      }
      if (!createdId) {
        const s = Number(Math.max(0, Math.min(dur - 1.5, currentTime)).toFixed(2));
        const extra: TemplateRangeItem = { id: `tr-${Date.now()}`, templateId: "st-blueberry", start: s, end: Number(Math.min(dur, s + 4).toFixed(2)) };
        createdId = extra.id;
        next.push(extra);
      }
      setSelectedTemplateRangeId(createdId);
      return { ...prev, styleConfig: { ...prev.styleConfig, templateRanges: next } };
    });
  }, [currentTime]);

  const handleSave = async (override?: ProjectData) => {
    const target = override || project;
    if (!target) return;
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setIsSaving(true);
    setSaveStatus("saving");
    saveStudioMeta(projectId, target.styleConfig, target.words);
    try {
      if (isMobileBundle()) await saveLocalProjectData(target).catch(() => {});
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

  /**
   * Translate captions calling `/api/ai/transcribe` (translation mode) when available,
   * seamlessly falling back to the FastAPI backend `reprocessProjectLanguage` while
   * preserving exact start/end timestamps!
   */
  const handleTranslateCaptions = async (targetLanguage: string) => {
    if (!project || isReprocessing) return;
    setIsReprocessing(true);
    setReprocessError(null);
    setTargetLangDraft(targetLanguage);

    try {
      // 1. Try Next.js /api/ai/transcribe translation route if deployed
      try {
        const aiRes = await fetch("/api/ai/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "translate",
            targetLanguage,
            words: project.words.map((w) => ({
              id: w.id,
              text: w.text,
              start: w.start,
              end: w.end,
            })),
          }),
        });
        if (aiRes.ok) {
          const payload = await aiRes.json();
          if (Array.isArray(payload?.words) && payload.words.length > 0) {
            const mapped: WordItem[] = project.words.map((orig, i) => ({
              ...orig,
              text: String(payload.words[i]?.text ?? orig.text),
              start: orig.start,
              end: orig.end,
            }));
            handleUpdateWordsWithUndo(mapped);
            return;
          }
        }
      } catch {
        // Proceed to backend reprocess endpoint
      }

      // 2. Fallback to existing FastAPI backend translation endpoint
      const isRomanPreset = /telugish|hinglish|tanglish/i.test(targetLanguage);
      const updated = await reprocessProjectLanguage(
        projectId,
        isRomanPreset ? "romanized" : "translated",
        isRomanPreset ? undefined : targetLanguage,
        isRomanPreset ? targetLanguage.toLowerCase().replace("ish", "u") : undefined,
        false
      );
      // Preserve exact original timestamps aligned to words
      const aligned = updated.words.map((w, i) => ({
        ...w,
        start: project.words[i]?.start ?? w.start,
        end: project.words[i]?.end ?? w.end,
      }));
      setProject({ ...updated, words: aligned });
    } catch (err) {
      setReprocessError(
        err instanceof Error
          ? err.message
          : "Translation service unavailable. Connect your AI backend to translate captions."
      );
    } finally {
      setIsReprocessing(false);
    }
  };

  const handleReprocessLanguage = async () => {
    if (!project || isReprocessing) return;
    setIsReprocessing(true);
    setReprocessError(null);
    try {
      const updated = await reprocessProjectLanguage(
        projectId,
        scriptDraft,
        scriptDraft === "translated" ? targetLangDraft : undefined,
        languageDraft,
        false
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
        sfxMutedTracks: { track1: sfxMuted1, track2: sfxMuted2 },
        signal: ctrl.signal,
        onProgress: (p) => {
          setExportStatus((prev) => (prev ? { ...prev, status: "rendering", ...p } : prev));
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
      const cleanTitle =
        project.title.replace(/[^a-zA-Z0-9\-_ ]+/g, "_").trim().replace(/\s+/g, "-") || "video";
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

    if (!hasLiveBackend()) {
      await runBrowserExportFallback("LOCAL_STANDALONE");
      return;
    }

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
            { projectId, title: project.title, duration: project.duration, mediaType: project.mediaType },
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
      await runBrowserExportFallback(err instanceof Error ? err.message : "Backend unreachable");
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

  const handleDirectDownload = () => {
    if (!exportStatus?.downloadUrl || !project) return;
    const cleanTitle =
      project.title.replace(/[^a-zA-Z0-9\-_ ]+/g, "_").trim().replace(/\s+/g, "-") || "video";
    const filename = exportStatus.filename || `${cleanTitle}-eternalDraft.mp4`;
    if (isNativeApp()) {
      nativeSaveAndShareMedia(exportStatus.downloadUrl, filename).catch((err) => {
        setExportError(err instanceof Error ? err.message : "Could not save exported video.");
      });
      return;
    }
    const a = document.createElement("a");
    a.href = exportStatus.downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const emptyWords = useMemo(() => [], []);
  const playerInputProps = useMemo(
    () => ({
      mediaType: project?.mediaType ?? ("video" as const),
      mediaUrl: project?.mediaUrl ?? "",
      words: captionsOn && project ? project.words : emptyWords,
      styleConfig: project?.styleConfig as StyleConfig,
      canvasBg: project?.styleConfig.canvasBg ?? "#0b0b0d",
    }),
    [project?.mediaType, project?.mediaUrl, project?.words, project?.styleConfig, captionsOn, emptyWords]
  );

  if (loading) {
    return (
      <div className="h-screen flex flex-col bg-[#0B0D12] text-zinc-100 overflow-hidden" aria-busy="true">
        <div className="h-12 border-b border-white/[0.07] bg-[#0B0D12] px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/eternal-draft-icon.png" alt="Eternal Draft" className="w-5 h-5 rounded-[5px]" />
            <div className="h-3.5 w-40 rounded skeleton-shimmer" />
          </div>
          <div className="h-7 w-40 rounded-full skeleton-shimmer" />
        </div>
        <div className="flex-1 flex items-center justify-center flex-col gap-3">
          <div className="w-9 h-9 rounded-full border-2 border-[#2563EB]/30 border-t-[#38BDF8] animate-spin" />
          <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-400">
            Loading Studio
          </span>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-dvh bg-[#0B0D12] flex flex-col items-center justify-center gap-4 px-6 text-center text-zinc-300">
        <p className="text-sm text-red-300 max-w-xs">{error || "Project not found"}</p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {isMobileBundle() && (
            <button
              type="button"
              onClick={openServerSettingsModal}
              className="h-10 px-4 rounded-full border border-white/15 bg-[#12151E] text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Server className="w-3.5 h-3.5 text-[#38BDF8]" />
              Backend Server
            </button>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-10 px-4 rounded-full border border-white/15 bg-[#12151E] text-xs font-semibold text-white"
          >
            Retry
          </button>
          <Link
            href="/projects"
            className="h-10 px-5 rounded-full bg-[#2563EB] text-white text-xs font-bold inline-flex items-center"
          >
            Back to Projects
          </Link>
        </div>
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

  const thumbUrl = localThumbUrl || resolveMediaUrl(`/uploads/thumbs/${projectId}.jpg`);
  const captionSettings: CaptionSettingsConfig = {
    ...DEFAULT_CAPTION_SETTINGS,
    ...(project.styleConfig.captionSettings ?? {}),
  };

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
          saveStatus={saveStatus}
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
          onOpenExport={() => {
            if (isMobileBundle()) {
              void saveLocalProjectData(project).finally(() => router.push(exportHref(projectId)));
              return;
            }
            setExportOpen(true);
          }}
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
              prev ? { ...prev, words: prev.words.map((x) => (x.id === wordId ? { ...x, isCut: !x.isCut } : x)) } : prev
            )
          }
          onToggleSilenceCut={(silenceId) =>
            setProject((prev) =>
              prev ? { ...prev, silences: prev.silences.map((x) => (x.id === silenceId ? { ...x, isCut: !x.isCut } : x)) } : prev
            )
          }
          onCutAllDetected={() =>
            setProject((prev) =>
              prev
                ? {
                    ...prev,
                    words: prev.words.map((w) =>
                      w.isFiller || w.cutReason === "filler" || w.cutReason === "repeat" ? { ...w, isCut: true } : w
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
        <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#0A0B0E] text-[#E5E7EB] font-sans select-none">
          {/* Top Header Bar (44px) */}
          <StudioTopBar
            title={project.title}
            aspectRatio={project.styleConfig.aspectRatio}
            saveStatus={saveStatus}
            isSaving={isSaving}
            savedNotice={savedNotice}
            canUndo={pastWords.length > 0}
            canRedo={futureWords.length > 0}
            onTitleChange={(title) => setProject((prev) => (prev ? { ...prev, title } : prev))}
            onTitleBlur={() => handleSave()}
            onAspectChange={(aspectRatio: AspectRatio) => updateStyle({ aspectRatio })}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onLockedClick={notifyLocked}
          />

          {/* Compact Tablet/Laptop Switcher (< 1200px) */}
          <div className="min-[1200px]:hidden flex items-center justify-center gap-1.5 h-9 px-3 border-b border-white/[0.07] bg-[#0D0F14] shrink-0">
            {(
              [
                { id: "captions" as const, label: "Captions" },
                { id: "drawer" as const, label: contextMode === "sounds" ? "Sounds" : "Animations" },
                { id: "inspector" as const, label: "Inspector" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTabletPane(t.id)}
                className={`h-6 px-3 rounded-full text-[11px] font-medium transition ${
                  tabletPane === t.id
                    ? "bg-[#2563EB] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* EXACT ASYMMETRIC MAIN BODY: Left Workspace = flex-1, Center Stage = tight aspect-fitted, Right Inspector = 330px */}
          <div className="flex-1 min-h-0 flex gap-2 p-2 bg-[#0A0B0E] overflow-hidden">
            {/* 1. LEFT WORKSPACE BLOCK: Claims all remaining width so Captions & Timeline are spacious! */}
            <div className="flex flex-col flex-1 min-w-0 min-[1200px]:min-w-[580px] gap-2 min-h-0">
              {/* Top Half: Panel 1 (Captions) + Panel 2 (Animations / Sounds) */}
              <div className="flex-1 min-h-0 flex gap-2">
                {/* Panel 1 — Caption Control Center */}
                <div
                  className={`min-h-0 flex-1 min-w-0 min-[1200px]:min-w-[340px] bg-[#11131A] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden ${
                    tabletPane === "captions" ? "flex" : "hidden min-[1200px]:flex"
                  }`}
                >
                  <CaptionControlCenter
                    words={project.words}
                    captionSettings={captionSettings}
                    hiddenLineKeys={project.styleConfig.hiddenLineKeys ?? []}
                    importantLineKeys={project.styleConfig.importantLineKeys ?? []}
                    selectedSegmentKey={selectedSegmentKey}
                    currentTime={currentTime}
                    wordsPerLine={project.styleConfig.wordsPerLine}
                    isTranslating={isReprocessing}
                    translateError={reprocessError}
                    onSelectSegment={(key, startSec) => {
                      setSelectedSegmentKey(key);
                      handleSeek(startSec);
                    }}
                    onUpdateWordsWithUndo={handleUpdateWordsWithUndo}
                    onUpdateCaptionSettings={(next) => updateStyle({ captionSettings: next })}
                    onToggleHideLine={(segKey) => {
                      const cur = new Set(project.styleConfig.hiddenLineKeys ?? []);
                      if (cur.has(segKey)) cur.delete(segKey);
                      else cur.add(segKey);
                      updateStyle({ hiddenLineKeys: Array.from(cur) });
                    }}
                    onSetImportantKeys={(keys) => updateStyle({ importantLineKeys: keys })}
                    onAddLine={handleAddLine}
                    onSplitSegment={handleSplitSegment}
                    onTranslateCaptions={handleTranslateCaptions}
                  />
                </div>

                {/* Panel 2 — Animations / Sounds Drawer (fixed crisp desktop width, tablet-only flex-1) */}
                <div
                  className={`min-h-0 shrink-0 bg-[#11131A] border border-white/[0.08] rounded-xl flex-col overflow-hidden ${
                    tabletPane === "drawer"
                      ? `flex max-[1199px]:flex-1 max-[1199px]:min-w-0 ${
                          contextDrawerOpen
                            ? "min-[1200px]:w-[250px] min-[1440px]:w-[264px] min-[1700px]:w-[288px]"
                            : "min-[1200px]:hidden"
                        }`
                      : contextDrawerOpen
                        ? "hidden min-[1200px]:flex min-[1200px]:w-[250px] min-[1440px]:w-[264px] min-[1700px]:w-[288px]"
                        : "hidden"
                  }`}
                >
                  <StudioContextDrawer
                    mode={contextMode}
                    animationPreset={
                      project.styleConfig.animationPreset ||
                      project.styleConfig.wordAnimationId ||
                      project.styleConfig.lineAnimationId ||
                      "appear"
                    }
                    animationScope={project.styleConfig.animationScope || "word"}
                    animationStyle={project.styleConfig.animationStyle || "impact"}
                    animationSpeed={project.styleConfig.animationSpeed ?? 1}
                    onSelectAnimation={handleSelectAnimation}
                    onAddSfxClip={handleAddSfxClip}
                    onCloseSounds={() => setContextMode("animations")}
                  />
                </div>

                {/* Collapse edge chevron on desktop when needed */}
              </div>

              {/* Bottom Half: 6-Track Timeline (DOCKED STRICTLY under Panels 1 & 2!) */}
              <div className="h-[248px] shrink-0 bg-[#11131A] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden">
                <StudioSixTrackTimeline
                  duration={project.duration}
                  currentTime={currentTime}
                  fps={FPS}
                  mediaUrl={project.mediaUrl}
                  words={project.words}
                  silences={project.silences}
                  captionSettings={captionSettings}
                  wordsPerLine={project.styleConfig.wordsPerLine}
                  activeTemplateId={project.styleConfig.templateId}
                  templateRanges={project.styleConfig.templateRanges ?? []}
                  selectedTemplateRangeId={selectedTemplateRangeId}
                  sfxClips={project.styleConfig.sfxClips ?? []}
                  selectedSfxClipId={selectedSfxClipId}
                  sfxMuted1={sfxMuted1}
                  sfxMuted2={sfxMuted2}
                  soundsOpen={contextMode === "sounds" && contextDrawerOpen}
                  selectedWordIds={selectedWordIds}
                  onSeek={handleSeek}
                  onAddLine={handleAddLine}
                  onSplitAtPlayhead={handleSplitAtPlayhead}
                  onDeleteSelected={handleDeleteSelected}
                  onDuplicateSelected={handleDuplicateSelected}
                  onSelectWords={setSelectedWordIds}
                  onBeginWordDrag={handleBeginWordDrag}
                  onUpdateWords={handleUpdateWords}
                  onCreateTemplateRange={handleCreateTemplateRange}
                  onSelectTemplateRange={setSelectedTemplateRangeId}
                  onUpdateTemplateRange={(range: TemplateRangeItem) =>
                    updateStyle({
                      templateRanges: (project.styleConfig.templateRanges ?? []).map((r) =>
                        r.id === range.id ? range : r
                      ),
                    })
                  }
                  onRemoveTemplateRange={(id) => {
                    if (selectedTemplateRangeId === id) setSelectedTemplateRangeId(null);
                    updateStyle({
                      templateRanges: (project.styleConfig.templateRanges ?? []).filter((r) => r.id !== id),
                    });
                  }}
                  onSelectSfxClip={setSelectedSfxClipId}
                  onUpdateSfxClip={(clip) =>
                    updateStyle({
                      sfxClips: (project.styleConfig.sfxClips ?? []).map((c) => (c.id === clip.id ? clip : c)),
                    })
                  }
                  onRemoveSfxClip={(id) => {
                    if (selectedSfxClipId === id) setSelectedSfxClipId(null);
                    updateStyle({
                      sfxClips: (project.styleConfig.sfxClips ?? []).filter((c) => c.id !== id),
                    });
                  }}
                  onToggleSfxMute={(track) =>
                    track === 1 ? setSfxMuted1((m) => !m) : setSfxMuted2((m) => !m)
                  }
                  onToggleSoundsDrawer={() => {
                    if (contextMode === "sounds" && contextDrawerOpen) {
                      setContextMode("animations");
                    } else {
                      setContextMode("sounds");
                      setContextDrawerOpen(true);
                      if (typeof window !== "undefined" && window.innerWidth < 1200) {
                        setTabletPane("drawer");
                      }
                    }
                  }}
                />
              </div>
            </div>

            {/* Seam Collapse Handle Between Panel 2 and Center Video Stage */}
            <button
              type="button"
              onClick={() => setContextDrawerOpen((o) => !o)}
              title={contextDrawerOpen ? "Collapse drawer" : "Expand drawer"}
              className="hidden min-[1200px]:flex w-3 self-center h-10 rounded-full border border-white/[0.12] bg-[#161922] hover:bg-[#2563EB] hover:border-[#3B82F6] items-center justify-center text-zinc-400 hover:text-white shrink-0 transition -mx-1 z-20"
            >
              {contextDrawerOpen ? <ChevronLeft className="w-2.5 h-2.5" /> : <ChevronRight className="w-2.5 h-2.5" />}
            </button>

            {/* 2. CENTER FULL-HEIGHT 9:16 VIDEO STAGE (Hugs video aspect ratio matching reference ~25.5%) */}
            <div className="hidden min-[900px]:flex shrink-0 w-[300px] min-[1200px]:w-[clamp(330px,25.5vw,485px)] min-h-0 bg-[#11131A] border border-white/[0.08] rounded-xl flex-col overflow-hidden">
              <StudioCenterStage
                playerRef={playerRef}
                playerInputProps={playerInputProps}
                duration={project.duration}
                durationInFrames={durationInFrames}
                fps={FPS}
                dims={dims}
                aspectRatio={project.styleConfig.aspectRatio}
                currentTime={currentTime}
                isPlaying={isPlaying}
                playbackRate={playbackRate}
                captionsOn={captionsOn}
                audioMuted={audioMuted}
                safeZone={safeZone}
                safeZonePlatform={safeZonePlatform}
                isFullscreen={isFullscreen}
                exportResolution={exportResolution}
                xPosition={project.styleConfig.xPosition ?? 0}
                yPosition={project.styleConfig.yPosition ?? 80}
                fontSize={project.styleConfig.fontSize}
                faceLock={Boolean(project.styleConfig.audioEffects?.faceLock)}
                faceTrackKeyframes={project.styleConfig.faceTrackKeyframes}
                fitMode={project.styleConfig.mediaTransform?.fitMode === "cover" ? "cover" : "contain"}
                onToggleFitMode={() => {
                  const cur = project.styleConfig.mediaTransform;
                  const nextFit = cur?.fitMode === "cover" ? "contain" : "cover";
                  updateStyle({
                    mediaTransform: {
                      ...(cur ?? DEFAULT_MEDIA_TRANSFORM),
                      fitMode: nextFit,
                    },
                  });
                }}
                onTogglePlay={togglePlay}
                onSeek={handleSeek}
                onCyclePlaybackRate={() =>
                  setPlaybackRate((r) =>
                    r === 0.75 ? 1 : r === 1 ? 1.25 : r === 1.25 ? 1.5 : r === 1.5 ? 2 : 0.75
                  )
                }
                onToggleMute={() => setAudioMuted((v) => !v)}
                onToggleFullscreen={() => setIsFullscreen((v) => !v)}
                onToggleSafeZone={() => setSafeZone((v) => !v)}
                onSelectPlatform={setSafeZonePlatform}
                onReplaceVideoFile={handleReplaceVideoFile}
                onUpdatePosition={(xPosition, yPosition) => updateStyle({ xPosition, yPosition })}
              />
            </div>

            {/* 3. FAR-RIGHT FULL-HEIGHT 5-TAB INSPECTOR + DOCKED EXPORT */}
            <div
              className={`min-h-0 shrink-0 bg-[#11131A] border border-white/[0.08] rounded-xl flex-col overflow-hidden ${
                tabletPane === "inspector"
                  ? "flex w-[320px] min-[1200px]:w-[330px] min-[1700px]:w-[364px]"
                  : "hidden min-[1200px]:flex min-[1200px]:w-[330px] min-[1700px]:w-[364px]"
              }`}
            >
              <StudioRightInspector
                styleConfig={project.styleConfig}
                selectedTemplateRangeLabel={(() => {
                  const r = (project.styleConfig.templateRanges ?? []).find(
                    (x) => x.id === selectedTemplateRangeId
                  );
                  return r ? `${getTemplateDisplayName(r.templateId)}` : null;
                })()}
                isAnalyzingFace={isAnalyzingFace}
                onReanalyzeFace={runFaceAnalysis}
                onClearSelectedRange={() => setSelectedTemplateRangeId(null)}
                onUpdateStyle={updateStyle}
                onApplyTemplate={handleApplyTemplateSmart}
                onOpenExport={() => setExportOpen(true)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Theater Preview */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-[#0B0D12] flex flex-col">
          <div className="h-12 px-5 border-b border-white/[0.08] flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-200 truncate">
              {project.title} — Fullscreen Preview (Esc to exit)
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="px-3 py-1.5 rounded-full border border-white/15 text-xs text-zinc-200 hover:bg-white/10 flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
          <div className="flex-1 min-h-0 flex">
            <StudioCenterStage
              playerRef={playerRef}
              playerInputProps={playerInputProps}
              duration={project.duration}
              durationInFrames={durationInFrames}
              fps={FPS}
              dims={dims}
              aspectRatio={project.styleConfig.aspectRatio}
              currentTime={currentTime}
              isPlaying={isPlaying}
              playbackRate={playbackRate}
              captionsOn={captionsOn}
              audioMuted={audioMuted}
              safeZone={safeZone}
              safeZonePlatform={safeZonePlatform}
              isFullscreen={isFullscreen}
              exportResolution={exportResolution}
              xPosition={project.styleConfig.xPosition ?? 0}
              yPosition={project.styleConfig.yPosition ?? 80}
              fontSize={project.styleConfig.fontSize}
              faceLock={Boolean(project.styleConfig.audioEffects?.faceLock)}
              faceTrackKeyframes={project.styleConfig.faceTrackKeyframes}
              onTogglePlay={togglePlay}
              onSeek={handleSeek}
              onCyclePlaybackRate={() =>
                setPlaybackRate((r) =>
                  r === 0.75 ? 1 : r === 1 ? 1.25 : r === 1.25 ? 1.5 : r === 1.5 ? 2 : 0.75
                )
              }
              onToggleMute={() => setAudioMuted((v) => !v)}
              onToggleFullscreen={() => setIsFullscreen(false)}
              onToggleSafeZone={() => setSafeZone((v) => !v)}
              onSelectPlatform={setSafeZonePlatform}
              onReplaceVideoFile={handleReplaceVideoFile}
              onUpdatePosition={(xPosition, yPosition) => updateStyle({ xPosition, yPosition })}
            />
          </div>
        </div>
      )}

      {/* 3-State Export Modal (WebCodecs MP4 + SRT Intact) */}
      {exportOpen && (() => {
        const isCompleted = exportStatus?.status === "completed";
        const isRenderingState =
          isExporting ||
          exportStatus?.status === "rendering" ||
          exportStatus?.status === "compositing";

        return (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#12151E] text-white p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Download className="w-4 h-4 text-[#38BDF8]" />
                  <span>Export Video</span>
                </div>
                <button
                  type="button"
                  onClick={() => setExportOpen(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white"
                  aria-label="Close export modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isRenderingState && exportStatus ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-[#38BDF8]" />
                    <p className="text-sm font-semibold">
                      {exportStatus.status === "compositing"
                        ? "Compositing final video..."
                        : `Rendering frame ${exportStatus.currentFrame}/${exportStatus.totalFrames}`}
                    </p>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden bg-white/10">
                    <div
                      className="h-full bg-[#2563EB] progress-shimmer rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(4, exportStatus.percent)}%` }}
                    />
                  </div>
                  <p className="text-xs font-mono text-zinc-400">
                    {exportStatus.percent}% · {exportStatus.renderFps} fps
                    {exportStatus.etaSeconds > 0 ? ` · ~${exportStatus.etaSeconds}s left` : ""}
                  </p>
                  {exportFallbackNote && (
                    <p className="text-[11px] text-[#38BDF8]">{exportFallbackNote}</p>
                  )}
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="w-full h-10 rounded-xl border border-white/15 text-xs font-semibold hover:bg-white/5"
                  >
                    Cancel
                  </button>
                </div>
              ) : isCompleted && exportStatus ? (
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#2563EB]/20 border border-[#38BDF8]/40 text-[#38BDF8] flex items-center justify-center">
                    <Check className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold">Export complete</h3>
                    <p className="text-xs font-mono text-zinc-400">
                      {exportStatus.width}×{exportStatus.height} ·{" "}
                      {Math.round(exportStatus.durationSeconds)}s ·{" "}
                      {Math.max(0.1, exportStatus.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDirectDownload}
                    className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportJobId(null);
                      setIsExporting(false);
                      setExportStatus(null);
                      setExportError(null);
                    }}
                    className="text-xs text-zinc-400 hover:text-white underline underline-offset-4"
                  >
                    Export again with different settings
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setExportFormat("mp4")}
                      className={`py-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                        exportFormat === "mp4"
                          ? "border-[#2563EB] bg-[#2563EB]/20 text-[#93C5FD]"
                          : "border-white/10 bg-[#0B0D12] text-zinc-400"
                      }`}
                    >
                      <Film className="w-3.5 h-3.5" />
                      MP4 Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFormat("srt")}
                      className={`py-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                        exportFormat === "srt"
                          ? "border-[#2563EB] bg-[#2563EB]/20 text-[#93C5FD]"
                          : "border-white/10 bg-[#0B0D12] text-zinc-400"
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      SRT Subtitles
                    </button>
                  </div>

                  {exportFormat === "mp4" && (
                    <>
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400">
                          Aspect Ratio
                        </span>
                        <div className="grid grid-cols-4 gap-2">
                          {(["9:16", "16:9", "1:1", "4:5"] as AspectRatio[]).map((ratio) => (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() => updateStyle({ aspectRatio: ratio })}
                              className={`py-1.5 rounded-lg border text-xs font-semibold ${
                                project.styleConfig.aspectRatio === ratio
                                  ? "border-[#2563EB] bg-[#2563EB]/20 text-[#93C5FD]"
                                  : "border-white/10 bg-[#0B0D12] text-zinc-400 hover:text-white"
                              }`}
                            >
                              {ratio}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(["1080p", "2k", "4k"] as const).map((res) => (
                          <button
                            key={res}
                            type="button"
                            onClick={() => setExportResolution(res)}
                            className={`py-2 rounded-lg border text-xs font-bold uppercase ${
                              exportResolution === res
                                ? "border-[#2563EB] bg-[#2563EB]/20 text-[#93C5FD]"
                                : "border-white/10 bg-[#0B0D12] text-zinc-400"
                            }`}
                          >
                            {res}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRenderMode("remotion")}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border ${
                            renderMode === "remotion"
                              ? "border-[#2563EB] bg-[#2563EB]/20 text-[#93C5FD]"
                              : "border-white/10 bg-[#0B0D12] text-zinc-400"
                          }`}
                        >
                          WebCodecs HQ
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenderMode("fast_ass")}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border ${
                            renderMode === "fast_ass"
                              ? "border-[#2563EB] bg-[#2563EB]/20 text-[#93C5FD]"
                              : "border-white/10 bg-[#0B0D12] text-zinc-400"
                          }`}
                        >
                          Fast Draft
                        </button>
                      </div>
                      <label className="flex items-center justify-between text-xs border border-white/10 bg-[#0B0D12] rounded-xl px-3.5 py-2.5 cursor-pointer">
                        <span>Enhance colors &amp; sharpness</span>
                        <input
                          type="checkbox"
                          checked={enhanceColors}
                          onChange={(e) => setEnhanceColors(e.target.checked)}
                          className="accent-[#2563EB] w-4 h-4"
                        />
                      </label>
                    </>
                  )}

                  <label className="flex items-center justify-between text-xs border border-white/10 bg-[#0B0D12] rounded-xl px-3.5 py-2.5 cursor-pointer">
                    <span>Apply Auto-Trim cuts</span>
                    <input
                      type="checkbox"
                      checked={applyAutoTrim}
                      onChange={(e) => setApplyAutoTrim(e.target.checked)}
                      className="accent-[#2563EB] w-4 h-4"
                    />
                  </label>

                  {exportError && (
                    <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                      {exportError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleExportVideo}
                    className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(37,99,235,0.45)] cursor-pointer"
                  >
                    {exportFormat === "srt" ? <Download className="w-4 h-4" /> : <Waves className="w-4 h-4" />}
                    {exportFormat === "srt" ? "Download .SRT" : "Start Export"}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {uploadOpen &&
        (isMobileBundle() ? (
          <MobileNewProjectSheet open={uploadOpen} onClose={() => setUploadOpen(false)} />
        ) : (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
            <div className="relative w-full max-w-2xl">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="absolute -top-11 right-0 w-9 h-9 rounded-full bg-[#12151E] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center"
                aria-label="Close upload modal"
              >
                <X className="w-4 h-4" />
              </button>
              <UploadDropzone />
            </div>
          </div>
        ))}

      <WorkspaceFeedbackModal
        open={feedbackOpen}
        contextLabel={`Editor · ${project.title}`}
        onClose={() => setFeedbackOpen(false)}
      />
      {toastNode}
    </>
  );
};

export default EditorWorkspace;
