"use client";

import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { isNativeApp } from "./native";
import { idbDeleteMedia, idbGetMedia, idbSetMedia } from "./mediaStore";
import type { AspectRatio, ExportResolution, ProjectData, ProjectSummary, ScriptMode } from "./types";

const INDEX_KEY = "eternaldraft:mobile-projects:v1";
const EXPORTS_KEY = "eternaldraft:mobile-exports:v1";
const PREFS_KEY = "eternaldraft:mobile-prefs:v1";
const GUEST_KEY = "eternaldraft:guest-profile:v1";
const FEEDBACK_KEY = "eternaldraft:feedback";
const SPLASH_SHOWN_KEY = "eternaldraft:splash-seen";

const DATA_ROOT = "eternaldraft";
const INDEX_PATH = `${DATA_ROOT}/projects-index.json`;
const PROJECTS_DIR = `${DATA_ROOT}/projects`;
const MEDIA_DIR = `${DATA_ROOT}/media`;
const THUMBS_DIR = `${DATA_ROOT}/thumbs`;

const IDB_META_DB = "eternaldraft-project-store";
const IDB_META_STORE = "projects";
const IDB_THUMBS_STORE = "thumbs";

export interface LocalProjectMeta extends ProjectSummary {
  isFavorite?: boolean;
  hasLocalMedia?: boolean;
  hasLocalThumbnail?: boolean;
  mediaExt?: string;
  mediaSizeBytes?: number;
  thumbnailSizeBytes?: number;
  wordCount?: number;
  savedSec?: number;
  lastExportedAt?: string | null;
  syncedWithBackend?: boolean;
}

export interface LocalExportRecord {
  id: string;
  projectId: string;
  title: string;
  format: "mp4" | "srt";
  resolution: string;
  fileSizeBytes: number;
  durationSeconds: number;
  exportedAt: string;
}

export interface MobilePrefs {
  defaultResolution: ExportResolution;
  enhanceColorsByDefault: boolean;
  applyAutoTrimByDefault: boolean;
  onboardingCompleted: boolean;
}

export interface GuestProfile {
  displayName: string;
  createdAt: string;
}

export interface DeviceStorageStats {
  totalProjects: number;
  localMediaCount: number;
  mediaBytes: number;
  thumbnailBytes: number;
  metadataBytes: number;
  exportCacheBytes: number;
  totalBytes: number;
  exportCount: number;
}

const DEFAULT_PREFS: MobilePrefs = {
  defaultResolution: "1080p",
  enhanceColorsByDefault: false,
  applyAutoTrimByDefault: true,
  onboardingCompleted: false,
};

function notifyProjectsChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("eternaldraft:local-projects-changed"));
}

function openMetaDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_META_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_META_STORE)) {
          db.createObjectStore(IDB_META_STORE);
        }
        if (!db.objectStoreNames.contains(IDB_THUMBS_STORE)) {
          db.createObjectStore(IDB_THUMBS_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(store: string, key: string, value: T): Promise<void> {
  const db = await openMetaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(store, "readwrite");
      tx.objectStore(store).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGet<T>(store: string, key: string): Promise<T | null> {
  const db = await openMetaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbDelete(store: string, key: string): Promise<void> {
  const db = await openMetaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(store, "readwrite");
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function arrayBufferToBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + step));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function writeBlobToNativeData(relPath: string, blob: Blob): Promise<boolean> {
  if (!isNativeApp()) return false;
  const CHUNK_SIZE = 3 * 1024 * 128; // 384 KiB (exact multiple of 3 bytes for padding-free chunks)
  try {
    if (blob.size === 0) {
      await Filesystem.writeFile({
        path: relPath,
        data: "",
        directory: Directory.Data,
        recursive: true,
      });
      return true;
    }
    let offset = 0;
    let first = true;
    while (offset < blob.size) {
      const end = Math.min(blob.size, offset + CHUNK_SIZE);
      const buf = new Uint8Array(await blob.slice(offset, end).arrayBuffer());
      const b64 = arrayBufferToBase64(buf);
      if (first) {
        await Filesystem.writeFile({
          path: relPath,
          data: b64,
          directory: Directory.Data,
          recursive: true,
        });
        first = false;
      } else {
        await Filesystem.appendFile({
          path: relPath,
          data: b64,
          directory: Directory.Data,
        });
      }
      offset = end;
    }
    return true;
  } catch {
    return false;
  }
}

async function writeJsonToNative(relPath: string, data: unknown): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Filesystem.writeFile({
      path: relPath,
      data: JSON.stringify(data),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } catch {
    // Non-fatal fallback to localStorage/IndexedDB
  }
}

async function readJsonFromNative<T>(relPath: string): Promise<T | null> {
  if (!isNativeApp()) return null;
  try {
    const res = await Filesystem.readFile({
      path: relPath,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    if (typeof res.data !== "string") return null;
    return JSON.parse(res.data) as T;
  } catch {
    return null;
  }
}

async function deleteNativeFile(relPath: string): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Filesystem.deleteFile({ path: relPath, directory: Directory.Data });
  } catch {
    // Ignore if already absent
  }
}

function getFileExt(name: string, mime?: string): string {
  const fromName = name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  if (mime?.includes("webm")) return "webm";
  if (mime?.includes("quicktime")) return "mov";
  if (mime?.includes("mpeg")) return "mp3";
  if (mime?.includes("wav")) return "wav";
  return "mp4";
}

function readLocalIndexSync(): LocalProjectMeta[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalProjectMeta[]) : [];
  } catch {
    return [];
  }
}

function writeLocalIndexSync(items: LocalProjectMeta[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
  void writeJsonToNative(INDEX_PATH, items);
  notifyProjectsChanged();
}

/**
 * Load all projects stored on mobile device storage.
 * Mirrors Directory.Data (native Android) and localStorage for instant offline startup.
 */
export async function listLocalProjects(): Promise<LocalProjectMeta[]> {
  let items = readLocalIndexSync();
  if (isNativeApp()) {
    const nativeItems = await readJsonFromNative<LocalProjectMeta[]>(INDEX_PATH);
    if (Array.isArray(nativeItems) && nativeItems.length > 0) {
      const merged = new Map<string, LocalProjectMeta>();
      for (const item of nativeItems) merged.set(item.projectId, item);
      for (const item of items) {
        const existing = merged.get(item.projectId);
        if (!existing) {
          merged.set(item.projectId, item);
        } else {
          const existingTs = Date.parse(existing.updatedAt || existing.createdAt || "") || 0;
          const localTs = Date.parse(item.updatedAt || item.createdAt || "") || 0;
          if (localTs >= existingTs) merged.set(item.projectId, item);
        }
      }
      items = Array.from(merged.values());
      try {
        window.localStorage.setItem(INDEX_KEY, JSON.stringify(items));
      } catch {
        // Ignore
      }
    }
  }
  return items.sort((a, b) => {
    const ta = Date.parse(a.updatedAt || a.createdAt || "") || 0;
    const tb = Date.parse(b.updatedAt || b.createdAt || "") || 0;
    return tb - ta;
  });
}

export async function upsertLocalProjectMeta(
  patch: Partial<LocalProjectMeta> & { projectId: string }
): Promise<LocalProjectMeta[]> {
  const existing = await listLocalProjects();
  const idx = existing.findIndex((p) => p.projectId === patch.projectId);
  const now = new Date().toISOString();
  if (idx === -1) {
    const record: LocalProjectMeta = {
      projectId: patch.projectId,
      title: patch.title || "Untitled Project",
      mediaType: patch.mediaType || "video",
      duration: patch.duration || 0,
      language: patch.language || "auto",
      scriptMode: (patch.scriptMode || "original") as ScriptMode,
      status: patch.status || "ready",
      step: patch.step || "Ready",
      progress: patch.progress ?? 100,
      aspectRatio: (patch.aspectRatio || "9:16") as AspectRatio,
      createdAt: patch.createdAt || now,
      updatedAt: patch.updatedAt || now,
      thumbnailUrl: patch.thumbnailUrl ?? null,
      isFavorite: patch.isFavorite ?? false,
      hasLocalMedia: patch.hasLocalMedia ?? false,
      hasLocalThumbnail: patch.hasLocalThumbnail ?? false,
      mediaExt: patch.mediaExt,
      mediaSizeBytes: patch.mediaSizeBytes ?? 0,
      thumbnailSizeBytes: patch.thumbnailSizeBytes ?? 0,
      wordCount: patch.wordCount ?? 0,
      savedSec: patch.savedSec ?? 0,
      lastExportedAt: patch.lastExportedAt ?? null,
      syncedWithBackend: patch.syncedWithBackend ?? true,
    };
    existing.unshift(record);
  } else {
    existing[idx] = {
      ...existing[idx],
      ...patch,
      updatedAt: patch.updatedAt || now,
    };
  }
  writeLocalIndexSync(existing);
  return existing;
}

/**
 * Persist full project JSON (captions, silences, style config) to device storage.
 */
export async function saveLocalProjectData(data: ProjectData, extra?: Partial<LocalProjectMeta>): Promise<void> {
  const relPath = `${PROJECTS_DIR}/${data.projectId}.json`;
  const savedSec =
    (data.silences || []).filter((s) => s.isCut).reduce((sum, s) => sum + (s.end - s.start), 0) +
    (data.words || []).filter((w) => w.isCut).reduce((sum, w) => sum + (w.end - w.start), 0);

  await Promise.all([
    idbPut(IDB_META_STORE, data.projectId, data),
    writeJsonToNative(relPath, data),
  ]);

  await upsertLocalProjectMeta({
    projectId: data.projectId,
    title: data.title,
    mediaType: data.mediaType,
    duration: data.duration,
    language: data.language,
    scriptMode: data.scriptMode,
    status: "ready",
    step: "Ready",
    progress: 100,
    aspectRatio: data.styleConfig?.aspectRatio || (data.mediaType === "audio" ? "1:1" : "9:16"),
    wordCount: data.words?.length ?? 0,
    savedSec: Number(savedSec.toFixed(2)),
    ...extra,
  });
}

/**
 * Retrieve full project JSON from mobile device storage (Directory.Data -> IndexedDB).
 */
export async function loadLocalProjectData(projectId: string): Promise<ProjectData | null> {
  const relPath = `${PROJECTS_DIR}/${projectId}.json`;
  const idbData = await idbGet<ProjectData>(IDB_META_STORE, projectId);
  if (idbData) return idbData;
  const nativeData = await readJsonFromNative<ProjectData>(relPath);
  if (nativeData) {
    void idbPut(IDB_META_STORE, projectId, nativeData);
    return nativeData;
  }
  return null;
}

/**
 * Persist the original media file (video/audio) on mobile device storage.
 * Writes to Capacitor Directory.Data on Android AND IndexedDB for fast WebView access.
 */
export async function saveLocalProjectMedia(projectId: string, file: File): Promise<string | null> {
  const ext = getFileExt(file.name, file.type);
  const relPath = `${MEDIA_DIR}/${projectId}.${ext}`;
  const tasks: Promise<unknown>[] = [idbSetMedia(projectId, file, file.name)];
  if (isNativeApp()) {
    tasks.push(writeBlobToNativeData(relPath, file));
  }
  await Promise.all(tasks);

  await upsertLocalProjectMeta({
    projectId,
    hasLocalMedia: true,
    mediaExt: ext,
    mediaSizeBytes: file.size,
  });

  return resolveLocalMediaUri(projectId, ext);
}

/**
 * Resolve a playable URL from local mobile storage without needing the backend server.
 */
export async function resolveLocalMediaUri(
  projectId: string,
  knownExt?: string
): Promise<string | null> {
  const meta = knownExt
    ? { mediaExt: knownExt }
    : (await listLocalProjects()).find((p) => p.projectId === projectId);
  const ext = meta?.mediaExt || "mp4";

  if (isNativeApp()) {
    try {
      const relPath = `${MEDIA_DIR}/${projectId}.${ext}`;
      const stat = await Filesystem.stat({ path: relPath, directory: Directory.Data });
      if (stat.uri) {
        return Capacitor.convertFileSrc(stat.uri);
      }
    } catch {
      // Fallback to IndexedDB blob URL below
    }
  }

  const cachedFile = await idbGetMedia(projectId);
  if (cachedFile) {
    return URL.createObjectURL(cachedFile);
  }
  return null;
}

/**
 * Extract a compact JPEG cover frame from a local video File on-device and store it.
 */
export async function extractAndSaveThumbnail(projectId: string, file: File): Promise<string | null> {
  if (!file.type.startsWith("video/") && !file.name.match(/\.(mp4|mov|webm)$/i)) {
    return null;
  }
  if (typeof document === "undefined") return null;

  const objectUrl = URL.createObjectURL(file);
  try {
    const dataUrl = await new Promise<string | null>((resolve) => {
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      const timer = window.setTimeout(() => resolve(null), 4000);
      video.onerror = () => {
        window.clearTimeout(timer);
        resolve(null);
      };
      video.onloadedmetadata = () => {
        const target = Number.isFinite(video.duration) ? Math.min(0.8, video.duration * 0.2) : 0;
        try {
          video.currentTime = Math.max(0, target);
        } catch {
          window.clearTimeout(timer);
          resolve(null);
        }
      };
      video.onseeked = () => {
        window.clearTimeout(timer);
        try {
          const maxW = 360;
          const ratio = video.videoHeight > 0 && video.videoWidth > 0 ? video.videoWidth / video.videoHeight : 9 / 16;
          const canvas = document.createElement("canvas");
          canvas.width = maxW;
          canvas.height = Math.round(maxW / ratio);
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(null);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        } catch {
          resolve(null);
        }
      };
      video.src = objectUrl;
    });

    if (dataUrl) {
      await saveLocalThumbnail(projectId, dataUrl);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function saveLocalThumbnail(projectId: string, dataUrl: string): Promise<void> {
  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  await idbPut(IDB_THUMBS_STORE, projectId, dataUrl);

  if (isNativeApp()) {
    try {
      const b64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      await Filesystem.writeFile({
        path: `${THUMBS_DIR}/${projectId}.jpg`,
        data: b64,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // IndexedDB fallback already persisted
    }
  }

  await upsertLocalProjectMeta({
    projectId,
    hasLocalThumbnail: true,
    thumbnailSizeBytes: approxBytes,
    thumbnailUrl: dataUrl,
  });
}

export async function loadLocalThumbnail(projectId: string): Promise<string | null> {
  const cached = await idbGet<string>(IDB_THUMBS_STORE, projectId);
  if (cached) return cached;

  if (isNativeApp()) {
    try {
      const res = await Filesystem.readFile({
        path: `${THUMBS_DIR}/${projectId}.jpg`,
        directory: Directory.Data,
      });
      if (typeof res.data === "string" && res.data.length > 0) {
        const url = res.data.startsWith("data:") ? res.data : `data:image/jpeg;base64,${res.data}`;
        void idbPut(IDB_THUMBS_STORE, projectId, url);
        return url;
      }
    } catch {
      // Absent
    }
  }
  return null;
}

/**
 * Merge remote project summaries into mobile device storage without losing local flags/media metadata.
 */
export async function mergeRemoteProjectsIntoLocal(
  remoteItems: ProjectSummary[]
): Promise<LocalProjectMeta[]> {
  const local = await listLocalProjects();
  const byId = new Map<string, LocalProjectMeta>();
  for (const item of local) byId.set(item.projectId, item);

  for (const remote of remoteItems) {
    const prev = byId.get(remote.projectId);
    if (prev) {
      byId.set(remote.projectId, {
        ...prev,
        title: prev.title || remote.title,
        status: remote.status === "ready" ? "ready" : prev.status === "ready" ? "ready" : remote.status,
        step: remote.step || prev.step,
        progress: Math.max(prev.progress ?? 0, remote.progress ?? 0),
        duration: prev.duration || remote.duration,
        language: prev.language || remote.language,
        scriptMode: prev.scriptMode || remote.scriptMode,
        aspectRatio: prev.aspectRatio || remote.aspectRatio,
        thumbnailUrl: prev.hasLocalThumbnail ? prev.thumbnailUrl : remote.thumbnailUrl ?? prev.thumbnailUrl,
        syncedWithBackend: true,
      });
    } else {
      byId.set(remote.projectId, {
        ...remote,
        isFavorite: false,
        hasLocalMedia: false,
        hasLocalThumbnail: false,
        mediaSizeBytes: 0,
        thumbnailSizeBytes: 0,
        wordCount: 0,
        savedSec: 0,
        syncedWithBackend: true,
      });
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) => {
    const ta = Date.parse(a.updatedAt || a.createdAt || "") || 0;
    const tb = Date.parse(b.updatedAt || b.createdAt || "") || 0;
    return tb - ta;
  });
  writeLocalIndexSync(merged);
  return merged;
}

export async function toggleLocalProjectFavorite(projectId: string): Promise<boolean> {
  const items = await listLocalProjects();
  const target = items.find((p) => p.projectId === projectId);
  if (!target) return false;
  const next = !target.isFavorite;
  await upsertLocalProjectMeta({ projectId, isFavorite: next, updatedAt: target.updatedAt || undefined });
  return next;
}

export async function renameLocalProject(projectId: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (!trimmed) return;
  await upsertLocalProjectMeta({ projectId, title: trimmed });
  const data = await loadLocalProjectData(projectId);
  if (data) {
    await saveLocalProjectData({ ...data, title: trimmed });
  }
}

export async function deleteLocalProject(projectId: string): Promise<void> {
  const items = await listLocalProjects();
  const target = items.find((p) => p.projectId === projectId);
  const next = items.filter((p) => p.projectId !== projectId);
  writeLocalIndexSync(next);

  await Promise.all([
    idbDelete(IDB_META_STORE, projectId),
    idbDelete(IDB_THUMBS_STORE, projectId),
    idbDeleteMedia(projectId),
    deleteNativeFile(`${PROJECTS_DIR}/${projectId}.json`),
    deleteNativeFile(`${THUMBS_DIR}/${projectId}.jpg`),
    ...(target?.mediaExt ? [deleteNativeFile(`${MEDIA_DIR}/${projectId}.${target.mediaExt}`)] : []),
  ]);
}

export function listLocalExports(): LocalExportRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EXPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalExportRecord[]) : [];
  } catch {
    return [];
  }
}

export function recordLocalExport(record: Omit<LocalExportRecord, "id" | "exportedAt">): void {
  if (typeof window === "undefined") return;
  const existing = listLocalExports();
  const entry: LocalExportRecord = {
    ...record,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    exportedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(EXPORTS_KEY, JSON.stringify([entry, ...existing].slice(0, 60)));
  } catch {
    // Ignore
  }
  void upsertLocalProjectMeta({ projectId: record.projectId, lastExportedAt: entry.exportedAt });
}

export async function getDeviceStorageStats(): Promise<DeviceStorageStats> {
  const items = await listLocalProjects();
  const exportsList = listLocalExports();
  let mediaBytes = 0;
  let thumbnailBytes = 0;
  let localMediaCount = 0;
  let metadataBytes = 0;

  try {
    metadataBytes += (window.localStorage.getItem(INDEX_KEY) || "").length * 2;
    metadataBytes += (window.localStorage.getItem(EXPORTS_KEY) || "").length * 2;
  } catch {
    // Ignore
  }

  for (const item of items) {
    if (item.hasLocalMedia) localMediaCount++;
    mediaBytes += item.mediaSizeBytes || 0;
    thumbnailBytes += item.thumbnailSizeBytes || 0;
    metadataBytes += Math.max(1024, (item.wordCount || 0) * 140);
  }

  let exportCacheBytes = 0;
  if (isNativeApp()) {
    try {
      const dir = await Filesystem.readdir({ path: "exports", directory: Directory.Cache });
      for (const f of dir.files) {
        exportCacheBytes += f.size || 0;
      }
    } catch {
      // Cache folder may not exist yet
    }
  }

  return {
    totalProjects: items.length,
    localMediaCount,
    mediaBytes,
    thumbnailBytes,
    metadataBytes,
    exportCacheBytes,
    totalBytes: mediaBytes + thumbnailBytes + metadataBytes + exportCacheBytes,
    exportCount: exportsList.length,
  };
}

export async function clearExportCache(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Filesystem.rmdir({ path: "exports", directory: Directory.Cache, recursive: true });
  } catch {
    // Folder absent
  }
}

export async function clearAllLocalProjects(): Promise<void> {
  const items = await listLocalProjects();
  for (const item of items) {
    await deleteLocalProject(item.projectId);
  }
  await clearExportCache();
}

export function getMobilePrefs(): MobilePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<MobilePrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveMobilePrefs(patch: Partial<MobilePrefs>): MobilePrefs {
  const next = { ...getMobilePrefs(), ...patch };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function getGuestProfile(): GuestProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GuestProfile;
  } catch {
    return null;
  }
}

export function setGuestProfile(displayName: string): GuestProfile {
  const profile: GuestProfile = {
    displayName: displayName.trim() || "Creator",
    createdAt: getGuestProfile()?.createdAt || new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(GUEST_KEY, JSON.stringify(profile));
    } catch {
      // Ignore
    }
  }
  return profile;
}

export function clearGuestProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    // Ignore
  }
}

export function hasSeenSplash(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(SPLASH_SHOWN_KEY) === "1";
  } catch {
    return false;
  }
}

export function markSplashSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SPLASH_SHOWN_KEY, "1");
  } catch {
    // Ignore
  }
}

export function getFeedbackCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(FEEDBACK_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown[]) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function saveFeedbackEntry(entry: {
  message: string;
  rating?: number;
  tags?: string[];
  email?: string | null;
  context?: string;
}): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(FEEDBACK_KEY);
    const existing = raw ? (JSON.parse(raw) as unknown[]) : [];
    existing.unshift({
      message: entry.message.trim(),
      rating: entry.rating ?? null,
      tags: entry.tags ?? [],
      email: entry.email?.trim() || null,
      context: entry.context || "mobile-app",
      createdAt: new Date().toISOString(),
    });
    window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(existing.slice(0, 60)));
  } catch {
    // Ignore
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
