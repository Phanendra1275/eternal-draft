const DB_NAME = "eternaldraft-media-cache";
const STORE_NAME = "files";
const DB_VERSION = 1;

// Active session in-memory fallback (tier 1 resolution before IndexedDB)
const memoryMediaMap = new Map<string, File>();

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export interface StoredMediaEntry {
  blob: Blob;
  name: string;
  type: string;
  savedAt: number;
}

export function getInMemoryMedia(projectId: string): File | null {
  return memoryMediaMap.get(projectId) ?? null;
}

export async function idbSetMedia(
  projectId: string,
  fileOrBlob: File | Blob,
  fallbackName = "media.mp4"
): Promise<void> {
  const file =
    fileOrBlob instanceof File
      ? fileOrBlob
      : new File([fileOrBlob], fallbackName, { type: fileOrBlob.type || "video/mp4" });
  memoryMediaMap.set(projectId, file);

  const db = await openDb();
  if (!db) return;
  const entry: StoredMediaEntry = {
    blob: file,
    name: file.name,
    type: file.type || "video/mp4",
    savedAt: Date.now(),
  };
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(entry, projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function idbGetMedia(projectId: string): Promise<File | null> {
  const inMem = memoryMediaMap.get(projectId);
  if (inMem) return inMem;

  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(projectId);
      req.onsuccess = () => {
        const val = req.result as StoredMediaEntry | undefined;
        if (!val || !val.blob) {
          resolve(null);
          return;
        }
        try {
          const restored = new File([val.blob], val.name || "media.mp4", {
            type: val.type || "video/mp4",
          });
          memoryMediaMap.set(projectId, restored);
          resolve(restored);
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function clearInMemoryMedia(): void {
  memoryMediaMap.clear();
}

export async function idbDeleteMedia(projectId: string): Promise<void> {
  memoryMediaMap.delete(projectId);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Resolve a guaranteed CORS-safe local File/Blob for canvas export:
 * 1. In-memory File/Blob
 * 2. IndexedDB stored Blob
 * 3. fetch(mediaUrl).then(r => r.blob()) (safe for public /videos/... or CORS-enabled hosts)
 */
export async function resolveExportMediaSource(
  projectId: string,
  mediaUrl?: string | null,
  inMemoryFile?: File | Blob | null
): Promise<File | Blob> {
  if (inMemoryFile) return inMemoryFile;

  const cached = await idbGetMedia(projectId);
  if (cached) return cached;

  if (mediaUrl) {
    const res = await fetch(mediaUrl, { mode: "cors" });
    if (!res.ok) {
      throw new Error(`Could not fetch source media (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    if (blob.size > 0) {
      return blob;
    }
  }
  throw new Error(
    "Source media file is not available locally. Please re-upload your video to export."
  );
}
