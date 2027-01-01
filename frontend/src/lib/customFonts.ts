const DB_NAME = "eternaldraft-custom-fonts";
const STORE_NAME = "fonts";
const DB_VERSION = 1;

export interface CustomFontRecord {
  id: string;
  family: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
  data: ArrayBuffer;
}

export interface CustomFontMeta {
  id: string;
  family: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
}

const registeredFamilies = new Set<string>();
const cachedMetas: CustomFontMeta[] = [];
let hydrated = false;

function openFontDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function cleanFontFamilyFromFilename(filename: string): string {
  const base = filename.replace(/\.(ttf|otf|woff2|woff)$/i, "");
  const cleaned = base
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Custom Font";
}

async function registerFontBuffer(family: string, data: ArrayBuffer): Promise<void> {
  if (typeof window === "undefined" || typeof FontFace === "undefined") return;
  try {
    const face = new FontFace(family, data.slice(0), {
      weight: "100 900",
      style: "normal",
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    registeredFamilies.add(family);
  } catch {
    // Fallback without weight range descriptor for strict TTFs
    const face = new FontFace(family, data.slice(0));
    const loaded = await face.load();
    document.fonts.add(loaded);
    registeredFamilies.add(family);
  }
}

export function isRegisteredCustomFont(family?: string | null): boolean {
  return Boolean(family && registeredFamilies.has(family));
}

export function getCachedCustomFonts(): CustomFontMeta[] {
  return [...cachedMetas];
}

export async function listCustomFonts(): Promise<CustomFontMeta[]> {
  const db = await openFontDb();
  if (!db) return getCachedCustomFonts();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as CustomFontRecord[] | undefined) ?? [];
        const metas = rows
          .map(({ id, family, fileName, mimeType, sizeBytes, createdAt }) => ({
            id,
            family,
            fileName,
            mimeType,
            sizeBytes,
            createdAt,
          }))
          .sort((a, b) => b.createdAt - a.createdAt);
        cachedMetas.length = 0;
        cachedMetas.push(...metas);
        resolve(metas);
      };
      req.onerror = () => resolve(getCachedCustomFonts());
    } catch {
      resolve(getCachedCustomFonts());
    }
  });
}

export async function hydrateCustomFonts(): Promise<CustomFontMeta[]> {
  if (hydrated && cachedMetas.length > 0) return getCachedCustomFonts();
  const db = await openFontDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = async () => {
        const rows = (req.result as CustomFontRecord[] | undefined) ?? [];
        const metas: CustomFontMeta[] = [];
        for (const row of rows) {
          if (row.data && !registeredFamilies.has(row.family)) {
            await registerFontBuffer(row.family, row.data).catch(() => {});
          }
          metas.push({
            id: row.id,
            family: row.family,
            fileName: row.fileName,
            mimeType: row.mimeType,
            sizeBytes: row.sizeBytes,
            createdAt: row.createdAt,
          });
        }
        metas.sort((a, b) => b.createdAt - a.createdAt);
        cachedMetas.length = 0;
        cachedMetas.push(...metas);
        hydrated = true;
        resolve(metas);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveCustomFont(file: File): Promise<CustomFontMeta> {
  const lower = file.name.toLowerCase();
  if (
    !lower.endsWith(".ttf") &&
    !lower.endsWith(".otf") &&
    !lower.endsWith(".woff2") &&
    !lower.endsWith(".woff")
  ) {
    throw new Error("Please upload a .ttf, .otf, or .woff2 font file.");
  }
  const buffer = await file.arrayBuffer();
  const family = cleanFontFamilyFromFilename(file.name);
  await registerFontBuffer(family, buffer);

  const record: CustomFontRecord = {
    id: `font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    family,
    fileName: file.name,
    mimeType: file.type || "font/ttf",
    sizeBytes: file.size,
    createdAt: Date.now(),
    data: buffer,
  };

  const db = await openFontDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const meta: CustomFontMeta = {
    id: record.id,
    family: record.family,
    fileName: record.fileName,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  };
  cachedMetas.unshift(meta);
  return meta;
}

export async function deleteCustomFont(id: string): Promise<void> {
  const idx = cachedMetas.findIndex((m) => m.id === id);
  if (idx >= 0) {
    const [removed] = cachedMetas.splice(idx, 1);
    if (removed) registeredFamilies.delete(removed.family);
  }
  const db = await openFontDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
