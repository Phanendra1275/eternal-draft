const DB_NAME = "eternaldraft-media-cache";
const STORE_NAME = "files";
const DB_VERSION = 1;

function openCacheDb(): Promise<IDBDatabase | null> {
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

export interface CachedMediaEntry {
  blob: Blob;
  name: string;
  type: string;
  savedAt: number;
}

export async function cacheProjectMedia(projectId: string, file: File): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  const entry: CachedMediaEntry = {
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

export async function getCachedProjectMedia(projectId: string): Promise<File | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(projectId);
      req.onsuccess = () => {
        const val = req.result as CachedMediaEntry | undefined;
        if (!val || !val.blob) {
          resolve(null);
          return;
        }
        try {
          resolve(new File([val.blob], val.name || "media.mp4", { type: val.type || "video/mp4" }));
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
