export interface SfxFolderMeta {
  id: string;
  name: string;
  gradient: string;
  backColor: string;
  tabColor: string;
  textColor: string;
  clipColor: string;
}

export interface SfxItemMeta {
  id: string;
  name: string;
  category: string;
  duration: number;
  seed: number;
  kind:
    | "whoosh"
    | "riser"
    | "click"
    | "gear"
    | "pop"
    | "ui"
    | "typing"
    | "glitch"
    | "data"
    | "money"
    | "camera"
    | "custom";
  isCustom?: boolean;
}

/**
 * Exact 12 colorful 3D macOS folder-tab cards matching the reference design:
 * Whooshes (21) + Risers (8) + Clicks (12) + Gears (14) + Pops (6) + UI sounds (16) +
 * Typing (5) + Glitches (4) + Data (5) + Money (4) + Camera (3) = 98 studio SFX!
 */
export const SFX_FOLDERS: SfxFolderMeta[] = [
  { id: "favourites", name: "Favourites", gradient: "linear-gradient(38deg, #1D4ED8 0%, #2563EB 52%, #4B8BFF 100%)", backColor: "#2563EB", tabColor: "#60A5FA", textColor: "#FFFFFF", clipColor: "#2563EB" },
  { id: "whooshes", name: "Whooshes", gradient: "linear-gradient(38deg, #C81E1E 0%, #E52E24 55%, #F85149 100%)", backColor: "#B91C1C", tabColor: "#FCA5A5", textColor: "#FFFFFF", clipColor: "#DC2626" },
  { id: "risers", name: "Risers", gradient: "linear-gradient(38deg, #ECEFF3 0%, #F8FAFC 55%, #FFFFFF 100%)", backColor: "#E2E8F0", tabColor: "#FFFFFF", textColor: "#111827", clipColor: "#94A3B8" },
  { id: "clicks", name: "Clicks", gradient: "linear-gradient(38deg, #F0A30A 0%, #F8BE1C 55%, #FDE047 100%)", backColor: "#E09309", tabColor: "#FEF08A", textColor: "#1C1917", clipColor: "#F59E0B" },
  { id: "gears", name: "Gears", gradient: "linear-gradient(38deg, #6D28D9 0%, #7C3AED 55%, #A37BFF 100%)", backColor: "#7C3AED", tabColor: "#C4B5FD", textColor: "#FFFFFF", clipColor: "#7C3AED" },
  { id: "pops", name: "Pops", gradient: "linear-gradient(38deg, #0D7A3C 0%, #16A34A 55%, #34D399 100%)", backColor: "#14532D", tabColor: "#86EFAC", textColor: "#FFFFFF", clipColor: "#16A34A" },
  { id: "ui", name: "UI sounds", gradient: "linear-gradient(38deg, #0369A1 0%, #0EA5E9 55%, #56CCF2 100%)", backColor: "#0284C7", tabColor: "#BAE6FD", textColor: "#FFFFFF", clipColor: "#0EA5E9" },
  { id: "typing", name: "Typing", gradient: "linear-gradient(38deg, #9D174D 0%, #DB2777 55%, #F472B6 100%)", backColor: "#BE185D", tabColor: "#F9A8D4", textColor: "#FFFFFF", clipColor: "#DB2777" },
  { id: "glitches", name: "Glitches", gradient: "linear-gradient(38deg, #C2410C 0%, #F97316 55%, #FDBA74 100%)", backColor: "#EA580C", tabColor: "#FED7AA", textColor: "#FFFFFF", clipColor: "#F97316" },
  { id: "data", name: "Data", gradient: "linear-gradient(38deg, #0F766E 0%, #0D9488 55%, #2DD4BF 100%)", backColor: "#0F766E", tabColor: "#5EEAD4", textColor: "#FFFFFF", clipColor: "#0D9488" },
  { id: "money", name: "Money", gradient: "linear-gradient(38deg, #4D7C0F 0%, #84CC16 55%, #BEF264 100%)", backColor: "#65A30D", tabColor: "#D9F99D", textColor: "#0F172A", clipColor: "#84CC16" },
  { id: "camera", name: "Camera", gradient: "linear-gradient(38deg, #334155 0%, #475569 55%, #94A3B8 100%)", backColor: "#334155", tabColor: "#CBD5E1", textColor: "#FFFFFF", clipColor: "#64748B" },
];

function makeCatalog(
  category: string,
  kind: SfxItemMeta["kind"],
  names: string[],
  baseDuration: number
): SfxItemMeta[] {
  return names.map((name, i) => ({
    id: `${category}-${i + 1}`,
    name,
    category,
    duration: Number((baseDuration + (i % 4) * 0.09).toFixed(2)),
    seed: i + 1,
    kind,
  }));
}

export const BUILTIN_SFX_LIBRARY: SfxItemMeta[] = [
  ...makeCatalog("whooshes", "whoosh", [
    "Crisp Air Swipe", "Fast Whip Left", "Deep Cinema Whoosh", "Subtle Text Fly",
    "Soft Breeze Pass", "Turbo Zoom In", "Wind Cut Short", "Velvet Transition",
    "Blade Swoosh", "Heavy Air Sweep", "Stereo Whip Right", "Clean Slide Whoosh",
    "Low Punch Whoosh", "Bright Swish", "Quick Flick", "Snap Pan",
    "Air Rush", "Echo Swoosh", "Tight Pass By", "Smooth Reveal", "Feather Swipe",
  ], 0.42),
  ...makeCatalog("risers", "riser", [
    "Tension Build", "Bright Synth Lift", "Subtle Hook Rise", "Cinema Swell",
    "Clean Air Riser", "Drop Anticipation", "Harmonic Climb", "Short Whip Rise",
  ], 1.15),
  ...makeCatalog("clicks", "click", [
    "Tactile Tap", "Crisp Mouse Click", "Hard Switch", "Soft Toggle",
    "Double Snap", "Studio Button", "Mechanical Tick", "Dry Wood Click",
    "Clean Tick High", "Subtle Select", "Focus Lock", "Pulse Click",
  ], 0.14),
  ...makeCatalog("gears", "gear", [
    "Clockwork Turn", "Ratchet Tick", "Precision Dial", "Shutter Gear",
    "Micro Servo", "Lock Tumbler", "Smooth Rotor", "Metallic Latch",
    "Scroll Detent", "Watch Winding", "Lens Focus Ring", "Tripod Lock",
    "Brass Click", "Tiny Cog",
  ], 0.28),
  ...makeCatalog("pops", "pop", [
    "Bubble Pop", "Caption Cork", "Soft Cheek Pop", "Warm Bloop", "Spark Pop", "Punchy Plop",
  ], 0.18),
  ...makeCatalog("ui", "ui", [
    "Notification Chime", "Success Ding", "Soft Ping", "Glass Tap",
    "Slide Confirm", "Open Panel", "Close Panel", "Badge Unlock",
    "Error Thud", "Bookmark Pluck", "Hover Spark", "Bright Bell",
    "Minimal Tone", "Alert Twin", "Checkmark Pop", "Smooth Swipe UI",
  ], 0.26),
  ...makeCatalog("typing", "typing", [
    "Mechanical Key", "Laptop Tap", "Fast Type Burst", "Enter Return", "Spacebar Thump",
  ], 0.22),
  ...makeCatalog("glitches", "glitch", [
    "Digital Tear", "Signal Stutter", "RGB Zap", "Static Burst",
  ], 0.30),
  ...makeCatalog("data", "data", [
    "Telemetry Beep", "Scan Complete", "Counter Tick", "Radar Blip", "Matrix Stream",
  ], 0.32),
  ...makeCatalog("money", "money", [
    "Cash Register", "Coin Clink", "Card Swipe", "Profit Chime",
  ], 0.44),
  ...makeCatalog("camera", "camera", [
    "DSLR Shutter", "Polaroid Snap", "Film Advance",
  ], 0.24),
];

// IndexedDB persistence for user-imported custom SFX files
const SFX_DB_NAME = "eternaldraft-custom-sfx";
const SFX_STORE_NAME = "clips";

interface StoredCustomSfx {
  id: string;
  name: string;
  duration: number;
  mimeType: string;
  data: ArrayBuffer;
}

const bufferCache = new Map<string, AudioBuffer>();
const customSfxMetas: SfxItemMeta[] = [];
const customSfxBuffers = new Map<string, ArrayBuffer>();
let sharedPlayCtx: AudioContext | null = null;
let sfxHydrated = false;

function getPlayAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedPlayCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedPlayCtx = new Ctx();
  }
  if (sharedPlayCtx.state === "suspended") {
    sharedPlayCtx.resume().catch(() => {});
  }
  return sharedPlayCtx;
}

function openSfxDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(SFX_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(SFX_STORE_NAME)) {
          req.result.createObjectStore(SFX_STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function hydrateCustomSfx(): Promise<SfxItemMeta[]> {
  if (sfxHydrated) return [...customSfxMetas];
  const db = await openSfxDb();
  if (!db) {
    sfxHydrated = true;
    return [];
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SFX_STORE_NAME, "readonly");
      const req = tx.objectStore(SFX_STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredCustomSfx[] | undefined) ?? [];
        customSfxMetas.length = 0;
        for (const r of rows) {
          customSfxBuffers.set(r.id, r.data);
          customSfxMetas.push({
            id: r.id,
            name: r.name,
            category: "favourites",
            duration: r.duration,
            seed: 1,
            kind: "custom",
            isCustom: true,
          });
        }
        sfxHydrated = true;
        resolve([...customSfxMetas]);
      };
      req.onerror = () => {
        sfxHydrated = true;
        resolve([]);
      };
    } catch {
      sfxHydrated = true;
      resolve([]);
    }
  });
}

export function getAllSfxItems(): SfxItemMeta[] {
  return [...customSfxMetas, ...BUILTIN_SFX_LIBRARY];
}

export function findSfxById(soundId: string): SfxItemMeta | null {
  return (
    customSfxMetas.find((s) => s.id === soundId) ??
    BUILTIN_SFX_LIBRARY.find((s) => s.id === soundId) ??
    null
  );
}

export async function importCustomSfxFile(file: File): Promise<SfxItemMeta> {
  const data = await file.arrayBuffer();
  const id = `custom-sfx-${Date.now().toString(36)}`;
  let duration = 0.8;
  const ctx = getPlayAudioCtx();
  if (ctx) {
    try {
      const decoded = await ctx.decodeAudioData(data.slice(0));
      duration = Number(Math.max(0.1, Math.min(30, decoded.duration)).toFixed(2));
      bufferCache.set(id, decoded);
    } catch {
      // keep default duration
    }
  }
  const meta: SfxItemMeta = {
    id,
    name: file.name.replace(/\.(mp3|wav|ogg|m4a|aac)$/i, "").trim() || "Custom SFX",
    category: "favourites",
    duration,
    seed: 1,
    kind: "custom",
    isCustom: true,
  };
  customSfxBuffers.set(id, data);
  customSfxMetas.unshift(meta);

  const db = await openSfxDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(SFX_STORE_NAME, "readwrite");
        tx.objectStore(SFX_STORE_NAME).put({
          id: meta.id,
          name: meta.name,
          duration: meta.duration,
          mimeType: file.type || "audio/wav",
          data,
        } satisfies StoredCustomSfx);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  return meta;
}

// Deterministic pseudo-random helper for consistent synthesis
function seededRand(seed: number): () => number {
  let s = Math.max(1, seed * 16807) % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Render any of the 96 built-in studio SFX (or imported custom SFX) into a real stereo AudioBuffer
 * using OfflineAudioContext so preview AND MP4 export share identical studio-grade audio!
 */
export async function renderSfxAudioBuffer(item: SfxItemMeta, sampleRate = 48000): Promise<AudioBuffer | null> {
  const cacheKey = `${item.id}@${sampleRate}`;
  const cached = bufferCache.get(cacheKey);
  if (cached) return cached;

  if (item.isCustom) {
    const raw = customSfxBuffers.get(item.id);
    if (!raw) return null;
    try {
      const ctx = new OfflineAudioContext(2, sampleRate, sampleRate);
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      bufferCache.set(cacheKey, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  const dur = Math.max(0.08, Math.min(2.5, item.duration));
  const length = Math.ceil(dur * sampleRate);
  const offline = new OfflineAudioContext(2, length, sampleRate);
  const rng = seededRand(item.seed * 31 + item.category.charCodeAt(0));

  const master = offline.createGain();
  master.gain.setValueAtTime(0.001, 0);
  master.connect(offline.destination);

  const createNoiseBuffer = () => {
    const buf = offline.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < length; i++) d[i] = rng() * 2 - 1;
    }
    return buf;
  };

  if (item.kind === "whoosh") {
    const src = offline.createBufferSource();
    src.buffer = createNoiseBuffer();
    const filter = offline.createBiquadFilter();
    filter.type = "bandpass";
    const fLow = 140 + (item.seed % 6) * 55;
    const fPeak = 950 + (item.seed % 7) * 280;
    filter.frequency.setValueAtTime(fLow, 0);
    filter.frequency.exponentialRampToValueAtTime(fPeak, dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(120, dur);
    filter.Q.value = 1.6 + (item.seed % 4) * 0.55;
    const pan = offline.createStereoPanner();
    const dir = item.seed % 2 === 0 ? 1 : -1;
    pan.pan.setValueAtTime(-0.75 * dir, 0);
    pan.pan.linearRampToValueAtTime(0.75 * dir, dur);
    master.gain.exponentialRampToValueAtTime(0.65, dur * 0.42);
    master.gain.exponentialRampToValueAtTime(0.001, dur);
    src.connect(filter);
    filter.connect(pan);
    pan.connect(master);
    src.start(0);
  } else if (item.kind === "riser") {
    const src = offline.createBufferSource();
    src.buffer = createNoiseBuffer();
    const filter = offline.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(120 + item.seed * 18, 0);
    filter.frequency.exponentialRampToValueAtTime(3200 + item.seed * 140, dur * 0.96);
    filter.Q.value = 2.8;
    const osc = offline.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(85 + item.seed * 10, 0);
    osc.frequency.exponentialRampToValueAtTime(520 + item.seed * 38, dur);
    const oscGain = offline.createGain();
    oscGain.gain.value = 0.22;
    master.gain.exponentialRampToValueAtTime(0.75, dur * 0.92);
    master.gain.exponentialRampToValueAtTime(0.001, dur);
    src.connect(filter);
    filter.connect(master);
    osc.connect(oscGain);
    oscGain.connect(master);
    src.start(0);
    osc.start(0);
  } else if (item.kind === "click" || item.kind === "typing") {
    const hits = item.kind === "typing" && item.seed === 3 ? 4 : item.seed === 5 && item.kind === "click" ? 2 : 1;
    for (let h = 0; h < hits; h++) {
      const t0 = h * 0.055;
      if (t0 >= dur - 0.02) break;
      const noise = offline.createBufferSource();
      noise.buffer = createNoiseBuffer();
      const hp = offline.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = item.kind === "typing" ? 1800 : 1200 + item.seed * 120;
      const g = offline.createGain();
      g.gain.setValueAtTime(0.75, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.04);
      noise.connect(hp);
      hp.connect(g);
      g.connect(master);
      noise.start(t0);
    }
    master.gain.setValueAtTime(0.85, 0);
    master.gain.setValueAtTime(0.85, dur);
  } else if (item.kind === "gear") {
    const steps = 4 + (item.seed % 4);
    for (let s = 0; s < steps; s++) {
      const t0 = (s / steps) * (dur * 0.88);
      const osc = offline.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(420 + (item.seed % 5) * 90 + (s % 2) * 140, t0);
      osc.frequency.exponentialRampToValueAtTime(160, t0 + 0.03);
      const g = offline.createGain();
      g.gain.setValueAtTime(0.32, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.038);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.042);
    }
    master.gain.setValueAtTime(0.8, 0);
  } else if (item.kind === "pop") {
    const osc = offline.createOscillator();
    osc.type = "sine";
    const startF = 300 + item.seed * 55;
    osc.frequency.setValueAtTime(startF, 0);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.4, dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(90, dur);
    master.gain.exponentialRampToValueAtTime(0.85, 0.012);
    master.gain.exponentialRampToValueAtTime(0.001, dur);
    osc.connect(master);
    osc.start(0);
  } else if (item.kind === "ui") {
    const baseF = 520 + (item.seed % 9) * 85;
    const osc1 = offline.createOscillator();
    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(baseF, 0);
    const osc2 = offline.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(baseF * 1.5, dur * 0.25);
    const g2 = offline.createGain();
    g2.gain.setValueAtTime(0.001, 0);
    g2.gain.linearRampToValueAtTime(0.45, dur * 0.28);
    g2.gain.exponentialRampToValueAtTime(0.001, dur);
    master.gain.exponentialRampToValueAtTime(0.65, 0.015);
    master.gain.exponentialRampToValueAtTime(0.001, dur);
    osc1.connect(master);
    osc2.connect(g2);
    g2.connect(master);
    osc1.start(0);
    osc2.start(dur * 0.24);
  } else if (item.kind === "glitch") {
    const bursts = 6 + (item.seed % 5);
    for (let b = 0; b < bursts; b++) {
      const t0 = rng() * (dur * 0.8);
      const osc = offline.createOscillator();
      osc.type = b % 2 === 0 ? "sawtooth" : "square";
      osc.frequency.setValueAtTime(140 + rng() * 1900, t0);
      const g = offline.createGain();
      g.gain.setValueAtTime(0.4, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.03 + rng() * 0.04);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.08);
    }
    master.gain.setValueAtTime(0.75, 0);
  } else if (item.kind === "money") {
    const tones = item.seed === 2 ? [1480, 2120] : [1046, 1568];
    tones.forEach((freq, idx) => {
      const t0 = idx * 0.08;
      const osc = offline.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t0);
      const g = offline.createGain();
      g.gain.setValueAtTime(0.55, t0);
      g.gain.exponentialRampToValueAtTime(0.001, Math.min(dur, t0 + 0.32));
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
    });
    master.gain.setValueAtTime(0.85, 0);
  } else if (item.kind === "camera") {
    const noise = offline.createBufferSource();
    noise.buffer = createNoiseBuffer();
    const bp = offline.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200, 0);
    bp.frequency.exponentialRampToValueAtTime(600, dur);
    bp.Q.value = 1.4;
    master.gain.setValueAtTime(0.8, 0);
    master.gain.exponentialRampToValueAtTime(0.001, dur);
    noise.connect(bp);
    bp.connect(master);
    noise.start(0);
  } else {
    // data telemetry beeps
    const beeps = 3 + (item.seed % 3);
    for (let b = 0; b < beeps; b++) {
      const t0 = (b / beeps) * dur * 0.86;
      const osc = offline.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(760 + item.seed * 60 + b * 240, t0);
      const g = offline.createGain();
      g.gain.setValueAtTime(0.35, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.05);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.06);
    }
    master.gain.setValueAtTime(0.8, 0);
  }

  const rendered = await offline.startRendering();
  bufferCache.set(cacheKey, rendered);
  return rendered;
}

export async function playSfxPreview(item: SfxItemMeta, volume = 0.72): Promise<void> {
  const ctx = getPlayAudioCtx();
  if (!ctx) return;
  const buf = await renderSfxAudioBuffer(item, ctx.sampleRate);
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.value = Math.max(0, Math.min(1, volume));
  src.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

export function getClipWaveformBars(seed: number, count = 16): number[] {
  const rng = seededRand(seed * 97 + 13);
  return Array.from({ length: count }).map((_, i) => {
    const env = Math.sin(((i + 0.5) / count) * Math.PI);
    return Math.max(18, Math.round((0.3 + rng() * 0.7) * env * 95));
  });
}
