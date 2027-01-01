export type AnimationScope = "line" | "word";

export type AnimationCategory =
  | "BASIC"
  | "LETTER ANIMATIONS"
  | "WORD ANIMATIONS"
  | "KINETIC & CINEMATIC";

export interface StudioAnimationMeta {
  id: string;
  name: string;
  scope: AnimationScope;
  group: AnimationCategory;
  perLetter?: boolean;
}

/**
 * Complete 45-preset animation catalog matching Phase 2 spec:
 * Basic (5) + Letter Animations (14) + Word Animations (12) + Kinetic & Cinematic (14) = 45
 */
export const STUDIO_ANIMATIONS: StudioAnimationMeta[] = [
  // BASIC (5)
  { id: "none", name: "None", scope: "line", group: "BASIC" },
  { id: "appear", name: "Appear", scope: "word", group: "BASIC" },
  { id: "smooth-fade", name: "Smooth Fade", scope: "line", group: "BASIC" },
  { id: "quick-cut", name: "Quick Cut", scope: "word", group: "BASIC" },
  { id: "soft-dissolve", name: "Soft Dissolve", scope: "line", group: "BASIC" },

  // LETTER ANIMATIONS (14)
  { id: "letters-rise-up", name: "Letters Rise Up", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-drop-in", name: "Letters Drop In", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-spring", name: "Letters Spring", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-flip-up", name: "Letters Flip Up", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-glide-in", name: "Letters Glide In", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-rise-strong", name: "Letters Rise Strong", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-wave", name: "Letters Wave", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-elastic", name: "Letters Elastic", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-typewriter", name: "Letters Typewriter", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-blur-in", name: "Letters Blur In", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-scale-pop", name: "Letters Scale Pop", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-cascade", name: "Letters Cascade", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-whip-left", name: "Letters Whip Left", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },
  { id: "letters-spin-in", name: "Letters Spin In", scope: "word", group: "LETTER ANIMATIONS", perLetter: true },

  // WORD ANIMATIONS (12)
  { id: "word-by-word", name: "Word by Word", scope: "word", group: "WORD ANIMATIONS" },
  { id: "pop", name: "Pop", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-bounce", name: "Word Bounce", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-slide-up", name: "Word Slide Up", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-wipe", name: "Word Wipe", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-karaoke-sweep", name: "Word Karaoke Sweep", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-highlight-box", name: "Word Highlight Box", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-slam", name: "Word Slam", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-tilt-pop", name: "Word Tilt Pop", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-whip", name: "Word Whip", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-stagger", name: "Word Stagger", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-pulse", name: "Word Pulse", scope: "word", group: "WORD ANIMATIONS" },

  // KINETIC & CINEMATIC (14)
  { id: "spring-overshoot", name: "Spring Overshoot", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "impact-shake", name: "Impact Shake", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "zoom-punch", name: "Zoom Punch", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "glide-right", name: "Glide Right", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "glide-left", name: "Glide Left", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "drop-bounce", name: "Drop Bounce", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "rubber-band", name: "Rubber Band", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "flip-3d", name: "Flip 3D", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "curtain-reveal", name: "Curtain Reveal", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "neon-flicker", name: "Neon Flicker", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "chromatic-shift", name: "Chromatic Shift", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "float-up", name: "Float Up", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "snap-scale", name: "Snap Scale", scope: "line", group: "KINETIC & CINEMATIC" },
  { id: "echo-trail", name: "Echo Trail", scope: "line", group: "KINETIC & CINEMATIC" },
];

export function getAnimationMeta(id?: string | null): StudioAnimationMeta {
  if (!id) return STUDIO_ANIMATIONS[1]; // Appear
  // Support legacy "line-*" IDs seamlessly
  const clean = id.replace(/^line-/, "");
  return (
    STUDIO_ANIMATIONS.find((a) => a.id === id) ??
    STUDIO_ANIMATIONS.find((a) => a.id === clean) ??
    STUDIO_ANIMATIONS[1]
  );
}

export function getAnimationName(id?: string | null): string {
  return getAnimationMeta(id).name;
}

export function isPerLetterAnimation(id?: string | null): boolean {
  return Boolean(getAnimationMeta(id).perLetter);
}

export interface MotionTransform {
  opacity: number;
  translateX: number; // px @ 1080 base
  translateY: number; // px @ 1080 base
  scale: number;
  rotateDeg: number;
  skewX: number;
  blurPx: number;
  clipProgress: number; // 0..1 wipe progress
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const p = clamp01(t);
  return 1 - Math.pow(1 - p, 3);
}

function easeOutExpo(t: number): number {
  const p = clamp01(t);
  return p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
}

function easeOutBack(t: number, overshoot = 1.75): number {
  const p = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + overshoot * Math.pow(p - 1, 2);
}

function easeOutElastic(t: number): number {
  const p = clamp01(t);
  if (p === 0 || p === 1) return p;
  return Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

function easeOutBounce(t: number): number {
  let x = clamp01(t);
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
}

export interface ComputeMotionParams {
  presetId: string;
  progress: number; // 0..1 raw progress
  charIndex?: number;
  charCount?: number;
  wordIndex?: number;
  wordCount?: number;
  speed?: number; // 0.25..2
  mode?: "smooth" | "impact";
}

/**
 * Pure deterministic caption motion math shared 1:1 between:
 * - Panel 2 live animated preview mini-cards
 * - Remotion live preview (StudioMultiLineTemplate.tsx)
 * - 2D Canvas WebCodecs MP4 exporter (templateCanvasRenderer.ts)
 */
export function computeCaptionMotion({
  presetId,
  progress,
  charIndex = 0,
  charCount = 1,
  wordIndex = 0,
  wordCount = 1,
  speed = 1,
  mode = "smooth",
}: ComputeMotionParams): MotionTransform {
  const base: MotionTransform = {
    opacity: 1,
    translateX: 0,
    translateY: 0,
    scale: 1,
    rotateDeg: 0,
    skewX: 0,
    blurPx: 0,
    clipProgress: 1,
  };

  const id = (presetId || "appear").replace(/^line-/, "");
  if (id === "none") return base;

  const isImpact = mode === "impact";
  const speedMul = Math.max(0.35, Math.min(2.5, speed || 1));

  // Per-item stagger window
  const cSpan = Math.max(1, charCount);
  const wSpan = Math.max(1, wordCount);
  const charDelay = Math.min(0.45, (charIndex / Math.max(1, cSpan)) * 0.42);
  const wordDelay = Math.min(0.45, (wordIndex / Math.max(1, wSpan)) * 0.36);

  const localCharP = clamp01((progress * speedMul - charDelay) / Math.max(0.28, 1 - charDelay));
  const localWordP = clamp01((progress * speedMul - wordDelay) / Math.max(0.3, 1 - wordDelay));
  const globalP = clamp01(progress * speedMul);
  const ease = isImpact ? (x: number) => easeOutBack(x, 2.15) : easeOutExpo;

  switch (id) {
    // BASIC
    case "appear":
      return { ...base, opacity: easeOutCubic(globalP), translateY: (1 - ease(globalP)) * 10 };
    case "smooth-fade":
    case "fade-in":
      return { ...base, opacity: easeOutCubic(globalP) };
    case "quick-cut":
      return { ...base, opacity: globalP > 0.08 ? 1 : 0 };
    case "soft-dissolve":
      return { ...base, opacity: easeOutCubic(globalP), blurPx: (1 - easeOutCubic(globalP)) * 6 };

    // LETTER ANIMATIONS (14)
    case "letters-rise-up": {
      const p = ease(localCharP);
      return { ...base, opacity: easeOutCubic(localCharP), translateY: (1 - p) * (isImpact ? 32 : 22) };
    }
    case "letters-drop-in": {
      const p = ease(localCharP);
      return { ...base, opacity: easeOutCubic(localCharP), translateY: -(1 - p) * (isImpact ? 36 : 24) };
    }
    case "letters-spring": {
      const p = easeOutBack(localCharP, isImpact ? 2.6 : 1.9);
      return { ...base, opacity: easeOutCubic(localCharP), translateY: (1 - p) * 20, scale: 0.68 + 0.32 * p };
    }
    case "letters-flip-up": {
      const p = ease(localCharP);
      return { ...base, opacity: easeOutCubic(localCharP), rotateDeg: (1 - p) * -28, translateY: (1 - p) * 16, scale: 0.8 + 0.2 * p };
    }
    case "letters-glide-in": {
      const p = easeOutExpo(localCharP);
      return { ...base, opacity: easeOutCubic(localCharP), translateX: (1 - p) * 26, skewX: (1 - p) * -12 };
    }
    case "letters-rise-strong": {
      const p = easeOutBack(localCharP, 1.8);
      return { ...base, opacity: clamp01(localCharP * 2.2), translateY: (1 - p) * 44, scale: 0.85 + 0.15 * p };
    }
    case "letters-wave": {
      const wave = Math.sin(globalP * Math.PI * 2 + charIndex * 0.55) * (1 - globalP * 0.65);
      return { ...base, opacity: easeOutCubic(localCharP), translateY: wave * (isImpact ? 18 : 12) };
    }
    case "letters-elastic": {
      const p = easeOutElastic(localCharP);
      return { ...base, opacity: clamp01(localCharP * 2.5), translateY: (1 - p) * 24, scale: 0.72 + 0.28 * p };
    }
    case "letters-typewriter": {
      return { ...base, opacity: localCharP > 0.15 ? 1 : 0 };
    }
    case "letters-blur-in": {
      const p = easeOutExpo(localCharP);
      return { ...base, opacity: p, blurPx: (1 - p) * 12, scale: 1.08 - 0.08 * p };
    }
    case "letters-scale-pop": {
      const p = easeOutBack(localCharP, 2.2);
      return { ...base, opacity: clamp01(localCharP * 2.6), scale: 0.3 + 0.7 * p };
    }
    case "letters-cascade": {
      const p = ease(localCharP);
      return { ...base, opacity: p, translateX: -(1 - p) * 16, translateY: -(1 - p) * 18 };
    }
    case "letters-whip-left": {
      const p = easeOutExpo(localCharP);
      return { ...base, opacity: p, translateX: (1 - p) * 48, skewX: (1 - p) * 18 };
    }
    case "letters-spin-in": {
      const p = easeOutBack(localCharP, 1.5);
      return { ...base, opacity: clamp01(localCharP * 2), rotateDeg: (1 - p) * 45, scale: 0.55 + 0.45 * p };
    }

    // WORD ANIMATIONS (12)
    case "word-by-word":
      return { ...base, opacity: localWordP > 0.12 ? easeOutCubic(localWordP) : 0, translateY: (1 - ease(localWordP)) * 8 };
    case "pop": {
      const p = easeOutBack(localWordP, isImpact ? 2.5 : 1.85);
      return { ...base, opacity: clamp01(localWordP * 3), scale: 0.6 + 0.4 * p };
    }
    case "word-bounce": {
      const p = easeOutBounce(localWordP);
      return { ...base, opacity: clamp01(localWordP * 3), translateY: -(1 - p) * 28 };
    }
    case "word-slide-up":
    case "slide-up": {
      const p = ease(localWordP);
      return { ...base, opacity: easeOutCubic(localWordP), translateY: (1 - p) * 30 };
    }
    case "word-wipe":
      return { ...base, opacity: localWordP > 0.02 ? 1 : 0, clipProgress: easeOutExpo(localWordP) };
    case "word-karaoke-sweep":
      return { ...base, opacity: 0.55 + 0.45 * easeOutCubic(localWordP), clipProgress: Math.max(0.2, easeOutCubic(localWordP)) };
    case "word-highlight-box": {
      const p = easeOutBack(localWordP, 1.4);
      return { ...base, opacity: clamp01(localWordP * 3), scale: 0.92 + 0.08 * p };
    }
    case "word-slam": {
      const p = easeOutExpo(localWordP);
      return { ...base, opacity: clamp01(localWordP * 4), scale: 1.55 - 0.55 * p };
    }
    case "word-tilt-pop": {
      const p = easeOutBack(localWordP, 2.0);
      const sign = wordIndex % 2 === 0 ? -1 : 1;
      return { ...base, opacity: clamp01(localWordP * 3), rotateDeg: (1 - p) * 10 * sign, scale: 0.72 + 0.28 * p };
    }
    case "word-whip": {
      const p = easeOutExpo(localWordP);
      return { ...base, opacity: p, translateX: (1 - p) * 42, skewX: (1 - p) * -14 };
    }
    case "word-stagger": {
      const p = ease(localWordP);
      return { ...base, opacity: p, translateY: (1 - p) * (wordIndex % 2 === 0 ? 18 : -18) };
    }
    case "word-pulse": {
      const pulse = Math.sin(clamp01(localWordP) * Math.PI);
      return { ...base, opacity: easeOutCubic(localWordP), scale: 1 + pulse * (isImpact ? 0.16 : 0.1) };
    }

    // KINETIC & CINEMATIC (14)
    case "spring-overshoot": {
      const p = easeOutBack(globalP, isImpact ? 2.6 : 1.9);
      return { ...base, opacity: clamp01(globalP * 2.5), scale: 0.65 + 0.35 * p };
    }
    case "impact-shake": {
      const damp = 1 - globalP;
      const shakeX = Math.sin(globalP * Math.PI * 10) * 14 * damp * (isImpact ? 1.3 : 1);
      return { ...base, opacity: clamp01(globalP * 5), translateX: shakeX, scale: 1 + damp * 0.12 };
    }
    case "zoom-punch": {
      const p = easeOutBack(globalP, 1.8);
      return { ...base, opacity: clamp01(globalP * 3.5), scale: 1.45 - 0.45 * p };
    }
    case "glide-right":
    case "slide-right": {
      const p = easeOutExpo(globalP);
      return { ...base, opacity: p, translateX: -(1 - p) * 56 };
    }
    case "glide-left":
    case "slide-left": {
      const p = easeOutExpo(globalP);
      return { ...base, opacity: p, translateX: (1 - p) * 56 };
    }
    case "drop-bounce":
    case "slide-down": {
      const p = easeOutBounce(globalP);
      return { ...base, opacity: clamp01(globalP * 3), translateY: -(1 - p) * 44 };
    }
    case "rubber-band": {
      const p = easeOutElastic(globalP);
      return { ...base, opacity: clamp01(globalP * 3), scale: 0.8 + 0.2 * p, skewX: (1 - p) * 8 };
    }
    case "flip-3d": {
      const p = easeOutExpo(globalP);
      return { ...base, opacity: p, rotateDeg: (1 - p) * -18, scale: 0.8 + 0.2 * p };
    }
    case "curtain-reveal":
      return { ...base, opacity: 1, clipProgress: easeOutExpo(globalP) };
    case "neon-flicker": {
      const flick =
        globalP > 0.72
          ? 1
          : Math.sin(globalP * 55) > 0.1
            ? 1
            : 0.28;
      return { ...base, opacity: clamp01(globalP * 2) * flick };
    }
    case "chromatic-shift": {
      const damp = 1 - easeOutExpo(globalP);
      return { ...base, opacity: clamp01(globalP * 2.5), translateX: damp * 12, blurPx: damp * 4 };
    }
    case "float-up": {
      const p = easeOutCubic(globalP);
      return { ...base, opacity: p, translateY: (1 - p) * 26 };
    }
    case "snap-scale": {
      const p = easeOutExpo(globalP);
      return { ...base, opacity: clamp01(globalP * 4), scale: 0.4 + 0.6 * p };
    }
    case "echo-trail": {
      const p = easeOutExpo(globalP);
      return { ...base, opacity: p, translateX: -(1 - p) * 24, blurPx: (1 - p) * 5 };
    }
    default:
      return { ...base, opacity: easeOutCubic(globalP), translateY: (1 - ease(globalP)) * 12 };
  }
}

/**
 * Exact easing for cubic-bezier(0.16, 1, 0.3, 1) (ultra-smooth editorial glide).
 */
export function easeCubicBezier16(t: number): number {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  // Fast analytical approximation of cubic-bezier(0.16, 1, 0.3, 1) matching CSS keyframes
  // Newton-Raphson solve for parameter u where Bx(u) = x
  const cx = 3 * 0.16;
  const bx = 3 * (0.3 - 0.16) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * 1.0;
  const by = 3 * (1.0 - 1.0) - cy;
  const ay = 1 - cy - by;
  let u = x;
  for (let i = 0; i < 6; i++) {
    const xErr = ((ax * u + bx) * u + cx) * u - x;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(xErr) < 1e-4 || Math.abs(dx) < 1e-5) break;
    u = clamp01(u - xErr / dx);
  }
  return clamp01(((ay * u + by) * u + cy) * u);
}

export interface HeroPopState {
  scale: number;
  opacity: number;
  progress: number;
}

/**
 * Shared Pop & Scale-In with slight overshoot bounce for ALL Hero / Emphasized words:
 * - Impact (default):
 *   - 0% -> 65% (~140ms @ 1x): scale(0.72 -> 1.07), opacity(0 -> 1)
 *   - 65% -> 100% (~90ms @ 1x): settles smoothly scale(1.07 -> 1.00)
 * - Smooth: gentler glide scale(0.90 -> 1.00), opacity(0 -> 1)
 */
export function computeHeroPopMotion(
  elapsedSec: number,
  speedMultiplier = 1,
  mode: "smooth" | "impact" = "impact"
): HeroPopState {
  const spd = Math.max(0.25, Math.min(3, speedMultiplier || 1));
  const totalDur = (mode === "impact" ? 0.23 : 0.28) / spd; // 140ms + 90ms = 230ms base
  if (elapsedSec < 0) return { scale: mode === "impact" ? 0.72 : 0.9, opacity: 0, progress: 0 };
  const p = clamp01(elapsedSec / totalDur);
  if (mode === "smooth") {
    const e = easeCubicBezier16(p);
    return {
      scale: 0.9 + 0.1 * e,
      opacity: clamp01(p * 2.2),
      progress: p,
    };
  }
  // Exact 0..65% overshoot pop, 65..100% smooth settle
  if (p <= 0.65) {
    const u = p / 0.65;
    const e = easeOutCubic(u);
    return {
      scale: 0.72 + (1.07 - 0.72) * e,
      opacity: clamp01(u * 1.45),
      progress: p,
    };
  }
  const u = (p - 0.65) / 0.35;
  const e = easeOutCubic(u);
  return {
    scale: 1.07 + (1.0 - 1.07) * e,
    opacity: 1,
    progress: p,
  };
}

export interface SecondarySlideState {
  translateX: number; // px @ 1080 base (-6px -> 0)
  translateY: number; // px @ 1080 base (+10px -> 0)
  opacity: number;
  progress: number;
}

/**
 * Shared Word-by-Word Reveal & Slide for ALL regular/secondary words:
 * - 140ms @ 1x, cubic-bezier(0.16, 1, 0.3, 1)
 * - opacity(0 -> 1) + translate3d(-6px, 10px, 0) -> translate3d(0, 0, 0)
 */
export function computeSecondarySlideMotion(
  elapsedSec: number,
  speedMultiplier = 1
): SecondarySlideState {
  const spd = Math.max(0.25, Math.min(3, speedMultiplier || 1));
  const totalDur = 0.14 / spd;
  if (elapsedSec < 0) return { translateX: -6, translateY: 10, opacity: 0, progress: 0 };
  const p = clamp01(elapsedSec / totalDur);
  const e = easeCubicBezier16(p);
  return {
    translateX: -6 * (1 - e),
    translateY: 10 * (1 - e),
    opacity: e,
    progress: p,
  };
}
