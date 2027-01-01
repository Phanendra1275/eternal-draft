export type AnimationScope = "line" | "word";

export interface StudioAnimationMeta {
  id: string;
  name: string;
  scope: AnimationScope;
  group: string;
}

export const STUDIO_ANIMATIONS: StudioAnimationMeta[] = [
  // LETTER & WORD ANIMATIONS (25)
  { id: "letters-rise-up", name: "Letters Rise Up", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "letters-drop-in", name: "Letters Drop In", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "letters-spring", name: "Letters Spring", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "letters-flip-up", name: "Letters Flip Up", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "letters-glide-in", name: "Letters Glide In", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "letters-rise-strong", name: "Letters Rise Strong", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "none", name: "None", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "appear", name: "Appear", scope: "word", group: "LETTER ANIMATIONS" },
  { id: "word-by-word", name: "Word by Word", scope: "word", group: "WORD ANIMATIONS" },
  { id: "pop", name: "Pop", scope: "word", group: "WORD ANIMATIONS" },
  { id: "word-bounce", name: "Word Bounce", scope: "word", group: "WORD ANIMATIONS" },
  { id: "scale-punch", name: "Scale Punch", scope: "word", group: "WORD ANIMATIONS" },
  { id: "color-pulse", name: "Color Pulse", scope: "word", group: "WORD ANIMATIONS" },
  { id: "glow-flash", name: "Glow Flash", scope: "word", group: "WORD ANIMATIONS" },
  { id: "blur-snap", name: "Blur Snap", scope: "word", group: "WORD ANIMATIONS" },
  { id: "stagger-slide", name: "Stagger Slide", scope: "word", group: "WORD ANIMATIONS" },
  { id: "elastic-drop", name: "Elastic Drop", scope: "word", group: "WORD ANIMATIONS" },
  { id: "swing-in", name: "Swing In", scope: "word", group: "WORD ANIMATIONS" },
  { id: "highlight-sweep", name: "Highlight Sweep", scope: "word", group: "WORD ANIMATIONS" },
  { id: "kinetic-stamp", name: "Kinetic Stamp", scope: "word", group: "WORD ANIMATIONS" },
  { id: "micro-zoom", name: "Micro Zoom", scope: "word", group: "WORD ANIMATIONS" },
  { id: "fade-cascade", name: "Fade Cascade", scope: "word", group: "WORD ANIMATIONS" },
  { id: "type-hit", name: "Type Hit", scope: "word", group: "WORD ANIMATIONS" },
  { id: "spotlight", name: "Spotlight", scope: "word", group: "WORD ANIMATIONS" },
  { id: "shake-pop", name: "Shake Pop", scope: "word", group: "WORD ANIMATIONS" },

  // LINE ANIMATIONS (20)
  { id: "line-none", name: "None", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-appear", name: "Appear", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-fade-in", name: "Fade In", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-slide-up", name: "Slide Up", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-slide-down", name: "Slide Down", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-slide-left", name: "Slide Left", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-slide-right", name: "Slide Right", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-zoom-pop", name: "Zoom Pop", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-blur-reveal", name: "Blur Reveal", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-scale-bounce", name: "Scale Bounce", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-flip-up", name: "Flip Up", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-tilt-in", name: "Tilt In", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-elastic-rise", name: "Elastic Rise", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-typewriter", name: "Typewriter", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-kinetic-slam", name: "Kinetic Slam", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-curtain-wipe", name: "Curtain Wipe", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-wave-float", name: "Wave Float", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-glow-surge", name: "Glow Surge", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-whip-pan", name: "Whip Pan", scope: "line", group: "LINE ANIMATIONS" },
  { id: "line-perspective-lift", name: "Perspective Lift", scope: "line", group: "LINE ANIMATIONS" },
];

export function getAnimationName(id?: string | null): string {
  if (!id) return "Appear";
  return STUDIO_ANIMATIONS.find((a) => a.id === id)?.name ?? "Appear";
}
