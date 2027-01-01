export interface SfxFolderMeta {
  id: string;
  name: string;
  count: number;
  gradient: string;
  tabColor: string;
  textColor: string;
  clipColor: string;
}

export interface SfxItemMeta {
  id: string;
  name: string;
  category: string;
  duration: number;
  freqStart: number;
  freqEnd: number;
  noise?: boolean;
  kind: "whoosh" | "riser" | "click" | "gear" | "pop" | "ui" | "typing" | "glitch" | "data" | "money" | "camera";
}

export const SFX_FOLDERS: SfxFolderMeta[] = [
  {
    id: "favourites",
    name: "Favourites",
    count: 0,
    gradient: "linear-gradient(155deg, #2563EB 0%, #1D4ED8 100%)",
    tabColor: "#3B82F6",
    textColor: "#FFFFFF",
    clipColor: "#2563EB",
  },
  {
    id: "whooshes",
    name: "Whooshes",
    count: 21,
    gradient: "linear-gradient(155deg, #EF4444 0%, #DC2626 100%)",
    tabColor: "#F87171",
    textColor: "#FFFFFF",
    clipColor: "#EF4444",
  },
  {
    id: "risers",
    name: "Risers",
    count: 8,
    gradient: "linear-gradient(155deg, #F8FAFC 0%, #CBD5E1 100%)",
    tabColor: "#E2E8F0",
    textColor: "#0F172A",
    clipColor: "#94A3B8",
  },
  {
    id: "clicks",
    name: "Clicks",
    count: 12,
    gradient: "linear-gradient(155deg, #FACC15 0%, #D97706 100%)",
    tabColor: "#FDE047",
    textColor: "#18181B",
    clipColor: "#F59E0B",
  },
  {
    id: "gears",
    name: "Gears",
    count: 14,
    gradient: "linear-gradient(155deg, #8B5CF6 0%, #6D28D9 100%)",
    tabColor: "#A78BFA",
    textColor: "#FFFFFF",
    clipColor: "#8B5CF6",
  },
  {
    id: "pops",
    name: "Pops",
    count: 6,
    gradient: "linear-gradient(155deg, #22C55E 0%, #15803D 100%)",
    tabColor: "#4ADE80",
    textColor: "#FFFFFF",
    clipColor: "#16A34A",
  },
  {
    id: "ui",
    name: "UI sounds",
    count: 16,
    gradient: "linear-gradient(155deg, #38BDF8 0%, #0284C7 100%)",
    tabColor: "#7DD3FC",
    textColor: "#FFFFFF",
    clipColor: "#0EA5E9",
  },
  {
    id: "typing",
    name: "Typing",
    count: 5,
    gradient: "linear-gradient(155deg, #EC4899 0%, #BE185D 100%)",
    tabColor: "#F472B6",
    textColor: "#FFFFFF",
    clipColor: "#EC4899",
  },
  {
    id: "glitches",
    name: "Glitches",
    count: 4,
    gradient: "linear-gradient(155deg, #FB923C 0%, #EA580C 100%)",
    tabColor: "#FDBA74",
    textColor: "#FFFFFF",
    clipColor: "#F97316",
  },
  {
    id: "data",
    name: "Data",
    count: 5,
    gradient: "linear-gradient(155deg, #14B8A6 0%, #0F766E 100%)",
    tabColor: "#2DD4BF",
    textColor: "#FFFFFF",
    clipColor: "#0D9488",
  },
  {
    id: "money",
    name: "Money",
    count: 4,
    gradient: "linear-gradient(155deg, #84CC16 0%, #4D7C0F 100%)",
    tabColor: "#A3E635",
    textColor: "#0F172A",
    clipColor: "#84CC16",
  },
  {
    id: "camera",
    name: "Camera",
    count: 3,
    gradient: "linear-gradient(155deg, #64748B 0%, #334155 100%)",
    tabColor: "#94A3B8",
    textColor: "#FFFFFF",
    clipColor: "#64748B",
  },
];

function makeItems(
  category: string,
  kind: SfxItemMeta["kind"],
  names: string[],
  duration: number,
  freqStart: number,
  freqEnd: number,
  noise = false
): SfxItemMeta[] {
  return names.map((name, i) => ({
    id: `${category}-${i + 1}`,
    name,
    category,
    duration: Number((duration + (i % 3) * 0.08).toFixed(2)),
    freqStart: freqStart + i * 28,
    freqEnd: freqEnd + i * 18,
    noise,
    kind,
  }));
}

export const SFX_LIBRARY: SfxItemMeta[] = [
  ...makeItems(
    "whooshes",
    "whoosh",
    [
      "Crisp Air Swipe",
      "Fast Whip Left",
      "Deep Cinema Whoosh",
      "Subtle Text Fly",
      "Soft Breeze Pass",
      "Turbo Zoom In",
      "Wind Cut Short",
      "Velvet Transition",
      "Blade Swoosh",
      "Heavy Air Sweep",
      "Stereo Whip Right",
      "Clean Slide Whoosh",
      "Low Punch Whoosh",
      "Bright Swish",
      "Quick Flick",
      "Snap Pan",
      "Air Rush",
      "Echo Swoosh",
      "Tight Pass By",
      "Smooth Reveal",
      "Feather Swipe",
    ],
    0.45,
    180,
    980,
    true
  ),
  ...makeItems(
    "risers",
    "riser",
    [
      "Tension Build",
      "Bright Synth Lift",
      "Subtle Hook Rise",
      "Cinema Swell",
      "Clean Air Riser",
      "Drop Anticipation",
      "Harmonic Climb",
      "Short Whip Rise",
    ],
    1.1,
    140,
    1100,
    true
  ),
  ...makeItems(
    "clicks",
    "click",
    [
      "Tactile Tap",
      "Crisp Mouse Click",
      "Hard Switch",
      "Soft Toggle",
      "Double Snap",
      "Studio Button",
      "Mechanical Tick",
      "Dry Wood Click",
      "Clean Tick High",
      "Subtle Select",
      "Focus Lock",
      "Pulse Click",
    ],
    0.14,
    900,
    380,
    false
  ),
  ...makeItems(
    "gears",
    "gear",
    [
      "Clockwork Turn",
      "Ratchet Tick",
      "Precision Dial",
      "Shutter Gear",
      "Micro Servo",
      "Lock Tumbler",
      "Smooth Rotor",
      "Metallic Latch",
      "Scroll Detent",
      "Watch Winding",
      "Lens Focus Ring",
      "Tripod Lock",
      "Brass Click",
      "Tiny Cog",
    ],
    0.28,
    360,
    640,
    false
  ),
  ...makeItems(
    "pops",
    "pop",
    ["Bubble Pop", "Caption Cork", "Soft Cheek Pop", "Warm Bloop", "Spark Pop", "Punchy Plop"],
    0.18,
    240,
    720,
    false
  ),
  ...makeItems(
    "ui",
    "ui",
    [
      "Notification Chime",
      "Success Ding",
      "Soft Ping",
      "Glass Tap",
      "Slide Confirm",
      "Open Panel",
      "Close Panel",
      "Badge Unlock",
      "Error Thud",
      "Bookmark Pluck",
      "Hover Spark",
      "Bright Bell",
      "Minimal Tone",
      "Alert Twin",
      "Checkmark Pop",
      "Smooth Swipe UI",
    ],
    0.24,
    580,
    1020,
    false
  ),
  ...makeItems(
    "typing",
    "typing",
    ["Mechanical Key", "Laptop Tap", "Fast Type Burst", "Enter Return", "Spacebar Thump"],
    0.22,
    420,
    240,
    true
  ),
  ...makeItems(
    "glitches",
    "glitch",
    ["Digital Tear", "Signal Stutter", "RGB Zap", "Static Burst"],
    0.32,
    160,
    1400,
    true
  ),
  ...makeItems(
    "data",
    "data",
    ["Telemetry Beep", "Scan Complete", "Counter Tick", "Radar Blip", "Matrix Stream"],
    0.28,
    780,
    1320,
    false
  ),
  ...makeItems(
    "money",
    "money",
    ["Cash Register", "Coin Clink", "Card Swipe", "Profit Chime"],
    0.42,
    920,
    1680,
    false
  ),
  ...makeItems(
    "camera",
    "camera",
    ["DSLR Shutter", "Polaroid Snap", "Film Advance"],
    0.24,
    520,
    200,
    true
  ),
];

const customSfxUrls = new Map<string, string>();
let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function registerCustomSfxFile(file: File): SfxItemMeta {
  const id = `custom-${Date.now().toString(36)}`;
  const url = URL.createObjectURL(file);
  customSfxUrls.set(id, url);
  const item: SfxItemMeta = {
    id,
    name: file.name.replace(/\.(mp3|wav|ogg|m4a)$/i, ""),
    category: "favourites",
    duration: 0.8,
    freqStart: 440,
    freqEnd: 440,
    kind: "ui",
  };
  SFX_LIBRARY.unshift(item);
  return item;
}

export function playSfxPreview(item: SfxItemMeta): void {
  const customUrl = customSfxUrls.get(item.id);
  if (customUrl) {
    const audio = new Audio(customUrl);
    audio.volume = 0.6;
    audio.play().catch(() => {});
    return;
  }

  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dur = Math.max(0.08, Math.min(1.2, item.duration));

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.exponentialRampToValueAtTime(item.noise ? 0.2 : 0.16, now + Math.min(0.04, dur * 0.2));
  master.gain.exponentialRampToValueAtTime(0.0008, now + dur);
  master.connect(ctx.destination);

  if (item.noise) {
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = item.kind === "typing" || item.kind === "camera" ? "highpass" : "bandpass";
    filter.frequency.setValueAtTime(item.freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, item.freqEnd), now + dur);
    filter.Q.value = item.kind === "whoosh" ? 1.8 : 0.9;

    noiseSrc.connect(filter);
    filter.connect(master);
    noiseSrc.start(now);
    noiseSrc.stop(now + dur + 0.02);
  } else {
    const osc = ctx.createOscillator();
    osc.type =
      item.kind === "money" || item.kind === "ui"
        ? "triangle"
        : item.kind === "glitch" || item.kind === "data"
          ? "square"
          : "sine";
    osc.frequency.setValueAtTime(Math.max(60, item.freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, item.freqEnd), now + dur);
    osc.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
}
