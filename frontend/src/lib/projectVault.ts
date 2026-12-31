import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ProjectData, ProjectSummary } from "@/lib/types";

export const PROJECT_RETENTION_DAYS = 10;
export const PROJECT_RETENTION_MS = PROJECT_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const DB_NAME = "eternaldraft-project-vault";
const STORE_NAME = "snapshots";
const DB_VERSION = 2;

interface VaultEntry {
  key: string; // `${userId}:${projectId}`
  userId: string;
  projectId: string;
  data: ProjectData;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

async function resolveVaultUserId(explicitUserId?: string | null): Promise<string | null> {
  if (explicitUserId && explicitUserId.trim() && explicitUserId.trim() !== "local") {
    return explicitUserId.trim();
  }
  try {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id?.trim() || "";
    if (!uid || uid === "local") return null;
    return uid;
  } catch {
    return null;
  }
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = req.result;
        // v2 enforces strict per-user isolation; wipe any legacy v1/shared "local:*" snapshots.
        if (event.oldVersion < 2 && db.objectStoreNames.contains(STORE_NAME)) {
          db.deleteObjectStore(STORE_NAME);
        }
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getProjectExpiryMs(item: {
  expiresAt?: string | null;
  createdAt?: string | null;
}): number | null {
  if (item.expiresAt) {
    const parsed = Date.parse(item.expiresAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (item.createdAt) {
    const created = Date.parse(item.createdAt);
    if (!Number.isNaN(created)) return created + PROJECT_RETENTION_MS;
  }
  return null;
}

export function formatRetentionCountdown(
  expiresAt?: string | null,
  createdAt?: string | null,
  nowMs: number = Date.now()
): { label: string; tone: "normal" | "soon" | "urgent"; expired: boolean } {
  const expMs = getProjectExpiryMs({ expiresAt, createdAt });
  if (expMs === null) {
    return { label: `${PROJECT_RETENTION_DAYS}d left`, tone: "normal", expired: false };
  }
  const remainingMs = expMs - nowMs;
  if (remainingMs <= 0) {
    return { label: "Expired", tone: "urgent", expired: true };
  }
  const totalMinutes = Math.floor(remainingMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  let label: string;
  if (days >= 1) {
    label = `${days}d ${hours}h left`;
  } else if (hours >= 1) {
    label = `${hours}h ${minutes}m left`;
  } else if (minutes >= 1) {
    label = `${minutes}m left`;
  } else {
    label = "Expiring soon";
  }

  const tone: "normal" | "soon" | "urgent" =
    remainingMs <= 6 * 3600 * 1000
      ? "urgent"
      : remainingMs <= 2 * 86400 * 1000
        ? "soon"
        : "normal";

  return { label, tone, expired: false };
}

function buildVaultKey(userId: string, projectId: string): string {
  return `${userId}:${projectId}`;
}

export async function saveProjectSnapshot(
  project: ProjectData,
  explicitUserId?: string | null
): Promise<ProjectData> {
  const now = new Date();
  const nowIso = now.toISOString();
  const userId = await resolveVaultUserId(explicitUserId);
  if (!userId) {
    return project;
  }
  const key = buildVaultKey(userId, project.projectId);

  const db = await openVaultDb();
  let existing: VaultEntry | null = null;
  if (db) {
    existing = await new Promise<VaultEntry | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as VaultEntry | undefined) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  const createdAt = project.createdAt || existing?.createdAt || nowIso;
  const expiresAt =
    project.expiresAt ||
    existing?.expiresAt ||
    new Date(Date.parse(createdAt) + PROJECT_RETENTION_MS).toISOString();

  const persistedMediaUrl =
    project.mediaUrl && !project.mediaUrl.startsWith("blob:")
      ? project.mediaUrl
      : existing?.data.mediaUrl && !existing.data.mediaUrl.startsWith("blob:")
        ? existing.data.mediaUrl
        : "";

  const stamped: ProjectData = {
    ...project,
    createdAt,
    updatedAt: nowIso,
    expiresAt,
  };

  if (db) {
    const entry: VaultEntry = {
      key,
      userId,
      projectId: project.projectId,
      data: { ...stamped, mediaUrl: persistedMediaUrl },
      createdAt,
      updatedAt: nowIso,
      expiresAt,
    };
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  return stamped;
}

export async function getProjectSnapshot(
  projectId: string,
  explicitUserId?: string | null
): Promise<ProjectData | null> {
  const db = await openVaultDb();
  if (!db) return null;
  const userId = await resolveVaultUserId(explicitUserId);
  if (!userId) return null;
  const key = buildVaultKey(userId, projectId);

  const entry = await new Promise<VaultEntry | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as VaultEntry | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  if (!entry || entry.userId !== userId) return null;
  const expMs = getProjectExpiryMs(entry);
  if (expMs !== null && expMs <= Date.now()) {
    await deleteProjectSnapshot(projectId, userId);
    return null;
  }
  return {
    ...entry.data,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    expiresAt: entry.expiresAt,
  };
}

export async function listProjectSnapshots(
  explicitUserId?: string | null
): Promise<ProjectSummary[]> {
  const db = await openVaultDb();
  if (!db) return [];
  const userId = await resolveVaultUserId(explicitUserId);
  if (!userId) return [];
  const nowMs = Date.now();

  const entries = await new Promise<VaultEntry[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as VaultEntry[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  const valid: ProjectSummary[] = [];
  const expiredKeys: string[] = [];

  for (const entry of entries) {
    if (!entry.userId || entry.userId === "local") {
      expiredKeys.push(entry.key);
      continue;
    }
    if (entry.userId !== userId) continue;
    const expMs = getProjectExpiryMs(entry);
    if (expMs !== null && expMs <= nowMs) {
      expiredKeys.push(entry.key);
      continue;
    }
    valid.push({
      projectId: entry.projectId,
      title: entry.data.title || "Untitled Project",
      mediaType: entry.data.mediaType,
      duration: entry.data.duration || 0,
      language: entry.data.language || "auto",
      scriptMode: entry.data.scriptMode || "romanized",
      status: "ready",
      step: "Ready",
      progress: 100,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      expiresAt: entry.expiresAt,
      retentionDays: PROJECT_RETENTION_DAYS,
      thumbnailUrl: null,
      aspectRatio: entry.data.styleConfig?.aspectRatio || (entry.data.mediaType === "audio" ? "1:1" : "9:16"),
    });
  }

  if (expiredKeys.length > 0) {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      expiredKeys.forEach((k) => store.delete(k));
    } catch {
      // Ignore best-effort cleanup errors
    }
  }

  return valid;
}

export async function deleteProjectSnapshot(
  projectId: string,
  explicitUserId?: string | null
): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  const userId = await resolveVaultUserId(explicitUserId);
  if (!userId) return;
  const key = buildVaultKey(userId, projectId);
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function mergeProjectSummaries(
  serverItems: ProjectSummary[],
  localItems: ProjectSummary[],
  nowMs: number = Date.now()
): ProjectSummary[] {
  const map = new Map<string, ProjectSummary>();
  for (const item of localItems) {
    const expMs = getProjectExpiryMs(item);
    if (expMs !== null && expMs <= nowMs) continue;
    map.set(item.projectId, item);
  }
  for (const item of serverItems) {
    const expMs = getProjectExpiryMs(item);
    if (expMs !== null && expMs <= nowMs) continue;
    const prev = map.get(item.projectId);
    map.set(item.projectId, {
      ...prev,
      ...item,
      expiresAt: item.expiresAt || prev?.expiresAt || null,
      thumbnailUrl: item.thumbnailUrl ?? prev?.thumbnailUrl ?? null,
    });
  }
  return Array.from(map.values()).sort((a, b) => {
    const ta = Date.parse(a.updatedAt || a.createdAt || "") || 0;
    const tb = Date.parse(b.updatedAt || b.createdAt || "") || 0;
    return tb - ta;
  });
}
