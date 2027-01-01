import { LayerStyleOverride, LineLayerKey, StyleConfig, WordItem } from "./types";

export interface TemplateGradient {
  angle: number; // CSS degrees, e.g. 180 = top to bottom, 90 = left to right
  stops: Array<{ offset: number; color: string }>;
}

export interface MultiLineSlotStyle extends LayerStyleOverride {
  gradient?: TemplateGradient;
  strokeWidth?: number;
  strokeColor?: string;
  overlapOffsetY?: number; // px @ 1080 base canvas
  rotateDeg?: number;
  fontSize?: number;
  fontWeight?: number;
  fontFamily?: string;
  textColor?: string;
  highlightColor?: string;
}

export type MultiLineLayoutMode =
  | "stack2"
  | "stack3"
  | "inline"
  | "overlap"
  | "card"
  | "tilted"
  | "stair"
  | "eyebrow-hero";

export type MultiLineBoxStyle =
  | "none"
  | "ink-card"
  | "focus-blue"
  | "glass"
  | "marker-stroke"
  | "creative-green"
  | "frame-tags"
  | "cygle-pill";

export type MultiLineWordMode =
  | "normal"
  | "dim-unspoken"
  | "ink-fill"
  | "highlight-active"
  | "active-pill";

export type MultiLineSpecialFx =
  | "none"
  | "swoosh-red"
  | "extrude-cyan"
  | "stroke-glass"
  | "spread-top";

export interface MultiLineTemplateDef {
  id: string;
  name: string;
  usageLabel: string;
  usageCount: number;
  isNew?: boolean;
  isProFx?: boolean;
  tagline: string;
  layoutMode: MultiLineLayoutMode;
  boxStyle: MultiLineBoxStyle;
  wordMode: MultiLineWordMode;
  specialFx: MultiLineSpecialFx;
  heroSlot: 0 | 1 | 2;
  previewLines: [string, string, string];
  previewHighlightWord?: string;
  previewAccentColor?: string;
  defaultFontFamily: string;
  defaultFontSize: number;
  textColor: string;
  highlightColor: string;
  textTransform: "uppercase" | "lowercase" | "none";
  defaultXPosition: number;
  defaultYPosition: number;
  defaultAnimationSpeed: number;
  defaultAnimationStyle: "smooth" | "impact";
  defaultGlow: number;
  layers: {
    line1: MultiLineSlotStyle;
    line2: MultiLineSlotStyle;
    line3: MultiLineSlotStyle;
  };
}

const BASE_SHADOW: Pick<LayerStyleOverride, "shadowColor" | "shadowOpacity" | "shadowLength" | "shadowSoftness"> = {
  shadowColor: "#000000",
  shadowOpacity: 0.78,
  shadowLength: 4,
  shadowSoftness: 12,
};

function slot(overrides: MultiLineSlotStyle): MultiLineSlotStyle {
  return {
    fontFamily: "Plus Jakarta Sans",
    fontWeight: 700,
    fontSize: 54,
    textColor: "#FFFFFF",
    highlightColor: "#FFE135",
    align: "center",
    lineHeight: 1.05,
    ...BASE_SHADOW,
    ...overrides,
  };
}

function makeTpl(
  cfg: Partial<MultiLineTemplateDef> &
    Pick<MultiLineTemplateDef, "id" | "name" | "usageLabel" | "usageCount" | "tagline" | "previewLines" | "layers">
): MultiLineTemplateDef {
  const l1 = cfg.layers.line1;
  const l2 = cfg.layers.line2;
  return {
    layoutMode: "stack2",
    boxStyle: "none",
    wordMode: "normal",
    specialFx: "none",
    heroSlot: 1,
    defaultFontFamily: l2.fontFamily || l1.fontFamily || "Archivo Black",
    defaultFontSize: l2.fontSize || l1.fontSize || 92,
    textColor: l1.textColor || "#FFFFFF",
    highlightColor: l2.textColor || l1.highlightColor || "#FACC15",
    textTransform: l2.uppercase ? "uppercase" : "none",
    defaultXPosition: 0,
    defaultYPosition: 78,
    defaultAnimationSpeed: 1,
    defaultAnimationStyle: "smooth",
    defaultGlow: 14,
    ...cfg,
  };
}

/**
 * Complete 46-template Eternal Draft Studio catalog.
 * 100% unlocked free in Public Beta (both Light Mode and Premium Mode FX!).
 */
export const SAMSAAM_TEMPLATES: MultiLineTemplateDef[] = [
  // 1. Blueberry
  makeTpl({
    id: "sm-blueberry",
    name: "Blueberry",
    usageLabel: "485",
    usageCount: 485,
    tagline: "White brush script overlapping electric-blue headline",
    layoutMode: "overlap",
    heroSlot: 1,
    previewLines: ["save this for your", "NEXT EDIT", ""],
    defaultAnimationStyle: "smooth",
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Pacifico", fontWeight: 400, fontSize: 56, textColor: "#FFFFFF", highlightColor: "#60A5FA", lineHeight: 1.05, overlapOffsetY: 16 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 102, textColor: "#3B82F6", highlightColor: "#93C5FD", uppercase: true, gradient: { angle: 180, stops: [{ offset: 0, color: "#60A5FA" }, { offset: 1, color: "#2563EB" }] }, glowColor: "#3B82F6", glowOpacity: 0.52, glowSpread: 22, shadowColor: "#0A1A3A", shadowOpacity: 0.88, shadowLength: 6 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#DBEAFE" }),
    },
  }),
  // 2. Real Estate
  makeTpl({
    id: "sm-real-estate",
    name: "Real Estate",
    usageLabel: "1.2K",
    usageCount: 1200,
    tagline: "Stacked dual-pair sky-blue & orange editorial punch",
    layoutMode: "stack3",
    heroSlot: 1,
    previewLines: ["your dream", "new", "home"],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 88, textColor: "#38BDF8", highlightColor: "#FFFFFF", gradient: { angle: 180, stops: [{ offset: 0, color: "#38BDF8" }, { offset: 1, color: "#2563EB" }] }, glowColor: "#2563EB", glowOpacity: 0.3, glowSpread: 14, lineHeight: 0.92 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 46, textColor: "#FFFFFF", highlightColor: "#38BDF8", lineHeight: 0.95 }),
      line3: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 94, textColor: "#F97316", highlightColor: "#FDBA74", glowColor: "#EA580C", glowOpacity: 0.32, glowSpread: 14, lineHeight: 0.92 }),
    },
  }),
  // 3. Blue Cool
  makeTpl({
    id: "sm-blue-cool",
    name: "Blue Cool",
    usageLabel: "540",
    usageCount: 540,
    tagline: "Royal-blue italic serif hero above spaced white micro-tags",
    layoutMode: "stack2",
    specialFx: "spread-top",
    heroSlot: 0,
    previewLines: ["Samsaam", "NEW  RELEASE  TODAY", ""],
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Playfair Display", fontWeight: 900, fontSize: 112, italic: true, textColor: "#2563EB", highlightColor: "#60A5FA", letterSpacing: -2, glowColor: "#3B82F6", glowOpacity: 0.55, glowSpread: 24, shadowColor: "#08142E", shadowOpacity: 0.88 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 36, uppercase: true, letterSpacing: 6, textColor: "#FFFFFF", highlightColor: "#60A5FA" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 32, uppercase: true, letterSpacing: 5, textColor: "#DBEAFE" }),
    },
  }),
  // 4. Fire
  makeTpl({
    id: "sm-fire",
    name: "Fire",
    usageLabel: "790",
    usageCount: 790,
    tagline: "Tight condensed amber & blazing fiery orange bloom",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["BUT THEN", "SOMEBODY", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 26,
    layers: {
      line1: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 78, uppercase: true, letterSpacing: 2, textColor: "#FDE047", glowColor: "#F59E0B", glowOpacity: 0.55, glowSpread: 18 }),
      line2: slot({ fontFamily: "Anton", fontWeight: 400, fontSize: 112, uppercase: true, textColor: "#EA580C", gradient: { angle: 180, stops: [{ offset: 0, color: "#FDE047" }, { offset: 0.55, color: "#F97316" }, { offset: 1, color: "#EA580C" }] }, glowColor: "#F97316", glowOpacity: 0.75, glowSpread: 28, shineEnabled: true, shineIntensity: 0.75 }),
      line3: slot({ fontFamily: "Anton", fontWeight: 400, fontSize: 64, uppercase: true, textColor: "#FDE68A" }),
    },
  }),
  // 5. Flashy
  makeTpl({
    id: "sm-flashy",
    name: "Flashy",
    usageLabel: "1.1K",
    usageCount: 1100,
    tagline: "Tiny eyebrow tags framing colossal cyber-yellow hero",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["ONLY FOR", "CHAMPIONS", "TODAY"],
    defaultAnimationStyle: "impact",
    defaultGlow: 18,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 34, uppercase: true, letterSpacing: 5, textColor: "#FFFFFF", align: "left" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 112, uppercase: true, letterSpacing: -4, textColor: "#FACC15", glowColor: "#FACC15", glowOpacity: 0.48, glowSpread: 22 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 34, uppercase: true, letterSpacing: 5, textColor: "#FFFFFF", align: "right" }),
    },
  }),
  // 6. Cap Cut
  makeTpl({
    id: "sm-cap-cut",
    name: "Cap Cut",
    usageLabel: "630",
    usageCount: 630,
    tagline: "Clean editorial overlap with giant sans & italic serif",
    layoutMode: "overlap",
    heroSlot: 1,
    previewLines: ["this is how you", "overlap", "your text"],
    defaultGlow: 8,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 38, textColor: "#FFFFFF", align: "left", overlapOffsetY: 14 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 120, textColor: "#FFFFFF", letterSpacing: -5, lineHeight: 0.82 }),
      line3: slot({ fontFamily: "Instrument Serif", fontWeight: 400, fontSize: 72, italic: true, textColor: "#F8FAFC", overlapOffsetY: -22 }),
    },
  }),
  // 7. Swamy Trendy
  makeTpl({
    id: "sm-swamy-trendy",
    name: "Swamy Trendy",
    usageLabel: "820",
    usageCount: 820,
    tagline: "Bold italic white stacked over neon lime-green punch",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["ONE IDEA", "TEN HOOKS", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 16,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 72, italic: true, uppercase: true, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 94, italic: true, uppercase: true, textColor: "#A3E635", glowColor: "#A3E635", glowOpacity: 0.45, glowSpread: 18 }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 52, italic: true, uppercase: true, textColor: "#ECFCCB" }),
    },
  }),
  // 8. Attention
  makeTpl({
    id: "sm-attention",
    name: "Attention",
    usageLabel: "910",
    usageCount: 910,
    tagline: "Bold sans lead into fiery red-orange specular shine",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["Now pay", "ATTENTION.", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 54, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 98, italic: true, uppercase: true, textColor: "#FF4500", glowColor: "#FF4500", glowOpacity: 0.55, glowSpread: 22, shineEnabled: true, shineIntensity: 0.9 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 44, textColor: "#FED7AA" }),
    },
  }),
  // 9. Trading Bro
  makeTpl({
    id: "sm-trading-bro",
    name: "Trading Bro",
    usageLabel: "1.4K",
    usageCount: 1400,
    tagline: "Glossy crimson-red giant word above crisp white line",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["Trading", "is not for everyone", ""],
    defaultGlow: 24,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 112, textColor: "#FF2A2A", gradient: { angle: 180, stops: [{ offset: 0, color: "#FF4D4D" }, { offset: 0.55, color: "#DC2626" }, { offset: 1, color: "#991B1B" }] }, glowColor: "#EF4444", glowOpacity: 0.58, glowSpread: 24, shineEnabled: true, shineIntensity: 0.7 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 48, letterSpacing: -1, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 40, textColor: "#FECACA" }),
    },
  }),
  // 10. Portugal
  makeTpl({
    id: "sm-portugal",
    name: "Portugal",
    usageLabel: "410",
    usageCount: 410,
    tagline: "White italic lines framing glowing red script & swoosh",
    layoutMode: "stack3",
    specialFx: "swoosh-red",
    heroSlot: 1,
    previewLines: ["THE REAL", "Passion", "NEVER DIES"],
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 46, italic: true, uppercase: true, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Yellowtail", fontWeight: 400, fontSize: 108, textColor: "#EF4444", glowColor: "#EF4444", glowOpacity: 0.62, glowSpread: 22 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 44, italic: true, uppercase: true, textColor: "#FFFFFF" }),
    },
  }),
  // 11. Crazy
  makeTpl({
    id: "sm-crazy",
    name: "Crazy",
    usageLabel: "PRO",
    usageCount: 680,
    isProFx: true,
    tagline: "Dynamic tilted stamps popping playfully around center",
    layoutMode: "tilted",
    heroSlot: 1,
    previewLines: ["MAKE IT", "CRAZY", "NOW"],
    defaultAnimationStyle: "impact",
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Playfair Display", fontWeight: 900, fontSize: 64, italic: true, textColor: "#FFFFFF", rotateDeg: -8, strokeWidth: 3, strokeColor: "#000000" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 98, uppercase: true, textColor: "#FDE047", rotateDeg: 6, strokeWidth: 4, strokeColor: "#000000" }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 56, uppercase: true, textColor: "#38BDF8", rotateDeg: -5, strokeWidth: 3, strokeColor: "#000000" }),
    },
  }),
  // 12. Devin Jatho 2.0
  makeTpl({
    id: "sm-devin-jatho-2",
    name: "Devin Jatho 2.0",
    usageLabel: "1.6K",
    usageCount: 1600,
    tagline: "White geometric uppercase over sunset-gradient hero",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["GROW ON", "INSTAGRAM", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 70, uppercase: true, letterSpacing: -1, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 96, uppercase: true, letterSpacing: -2, textColor: "#EC4899", gradient: { angle: 90, stops: [{ offset: 0, color: "#F59E0B" }, { offset: 0.5, color: "#EC4899" }, { offset: 1, color: "#A855F7" }] }, glowColor: "#EC4899", glowOpacity: 0.45, glowSpread: 22 }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 48, uppercase: true, textColor: "#FDE68A" }),
    },
  }),
  // 13. Neon Edit
  makeTpl({
    id: "sm-neon-edit",
    name: "Neon Edit",
    usageLabel: "520",
    usageCount: 520,
    tagline: "Tall neon-yellow condensed uppercase over white brush script",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["SUCCESS LOVES", "the daily hustle", ""],
    defaultGlow: 22,
    layers: {
      line1: slot({ fontFamily: "Oswald", fontWeight: 700, fontSize: 92, uppercase: true, textColor: "#FDE047", glowColor: "#FDE047", glowOpacity: 0.58, glowSpread: 24 }),
      line2: slot({ fontFamily: "Pacifico", fontWeight: 400, fontSize: 56, textColor: "#FFFFFF", overlapOffsetY: -10 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 40, textColor: "#FEF08A" }),
    },
  }),
  // 14. Rich Toker
  makeTpl({
    id: "sm-rich-toker",
    name: "Rich Toker",
    usageLabel: "890",
    usageCount: 890,
    tagline: "Heavy crimson uppercase above clean italic serif note",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["NOBODY TALKS ABOUT", "this simple money rule", ""],
    defaultGlow: 16,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 72, uppercase: true, textColor: "#E11D48", glowColor: "#E11D48", glowOpacity: 0.42, glowSpread: 18 }),
      line2: slot({ fontFamily: "Instrument Serif", fontWeight: 400, fontSize: 66, italic: true, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 40, textColor: "#FFE4E6" }),
    },
  }),
  // 15. Devin Jatho
  makeTpl({
    id: "sm-devin-jatho",
    name: "Devin Jatho",
    usageLabel: "1.9K",
    usageCount: 1900,
    tagline: "Ultra-heavy italic white stacked over crimson punch",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["STOP DOING", "THIS NOW", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 18,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 80, italic: true, uppercase: true, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 94, italic: true, uppercase: true, textColor: "#EF4444", glowColor: "#EF4444", glowOpacity: 0.5, glowSpread: 20 }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 48, italic: true, uppercase: true, textColor: "#FECACA" }),
    },
  }),
  // 16. SilentSpeed
  makeTpl({
    id: "sm-silent-speed",
    name: "SilentSpeed",
    usageLabel: "NEW",
    usageCount: 315,
    isNew: true,
    tagline: "Bold white uppercase with glowing olive-gold emphasis word",
    layoutMode: "stack2",
    wordMode: "highlight-active",
    heroSlot: 1,
    previewLines: ["YOU DON'T KNOW", "HOW TO", ""],
    previewHighlightWord: "HOW",
    defaultGlow: 18,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 66, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EAB308" }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 72, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EAB308", glowColor: "#EAB308", glowOpacity: 0.5, glowSpread: 18 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 54, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EAB308" }),
    },
  }),
  // 17. Tech Bro
  makeTpl({
    id: "sm-tech-bro",
    name: "Tech Bro",
    usageLabel: "740",
    usageCount: 740,
    tagline: "Spaced eyebrow above blocky lemon-yellow Anton impact",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["THIS IS HOW YOU", "CAN EARN MONEY", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 38, uppercase: true, letterSpacing: 4, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Anton", fontWeight: 400, fontSize: 96, uppercase: true, textColor: "#FDE047", glowColor: "#FDE047", glowOpacity: 0.35, glowSpread: 16 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 40, textColor: "#FEF08A" }),
    },
  }),
  // 18. Lava Glow
  makeTpl({
    id: "sm-lava-glow",
    name: "Lava Glow",
    usageLabel: "1.3K",
    usageCount: 1300,
    tagline: "Asymmetric lead/tail framing radioactive emerald hero",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["This is your", "MOMENT", "to shine"],
    defaultGlow: 28,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#FFFFFF", align: "left" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 108, uppercase: true, textColor: "#22C55E", glowColor: "#22C55E", glowOpacity: 0.72, glowSpread: 30, shineEnabled: true, shineIntensity: 0.65 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#FFFFFF", align: "right" }),
    },
  }),
  // 19. Foodie 2.0
  makeTpl({
    id: "sm-foodie-2",
    name: "Foodie 2.0",
    usageLabel: "NEW",
    usageCount: 290,
    isNew: true,
    tagline: "Warm gold tag, creamy display center & tilted script",
    layoutMode: "stack3",
    heroSlot: 1,
    previewLines: ["TRY THIS", "BEST BIRYANI", "right now"],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 36, uppercase: true, letterSpacing: 4, textColor: "#FBBF24", align: "left" }),
      line2: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 108, uppercase: true, textColor: "#FFFBEB", letterSpacing: 1 }),
      line3: slot({ fontFamily: "Yellowtail", fontWeight: 400, fontSize: 64, textColor: "#F59E0B", align: "right", rotateDeg: -4, glowColor: "#F59E0B", glowOpacity: 0.42, glowSpread: 16 }),
    },
  }),
  // 20. Word by Word
  makeTpl({
    id: "sm-word-by-word",
    name: "Word by Word",
    usageLabel: "980",
    usageCount: 980,
    tagline: "Minimal condensed uppercase lighting words as spoken",
    layoutMode: "inline",
    wordMode: "dim-unspoken",
    heroSlot: 0,
    previewLines: ["SAY IT WITH CLARITY.", "", ""],
    defaultGlow: 6,
    layers: {
      line1: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 96, uppercase: true, letterSpacing: 2, textColor: "#FFFFFF", highlightColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 88, uppercase: true, letterSpacing: 2, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 72, uppercase: true, letterSpacing: 2, textColor: "#E4E4E7" }),
    },
  }),
  // 21. Twinkle
  makeTpl({
    id: "sm-twinkle",
    name: "Twinkle",
    usageLabel: "670",
    usageCount: 670,
    tagline: "Cyan brush accents framing giant lime-yellow centerpiece",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["real", "SUCCESS", "begins"],
    defaultGlow: 22,
    layers: {
      line1: slot({ fontFamily: "Pacifico", fontWeight: 400, fontSize: 52, textColor: "#38BDF8", align: "left", glowColor: "#38BDF8", glowOpacity: 0.55, glowSpread: 16 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 108, uppercase: true, textColor: "#A3E635", gradient: { angle: 180, stops: [{ offset: 0, color: "#D9F99D" }, { offset: 1, color: "#84CC16" }] }, glowColor: "#A3E635", glowOpacity: 0.5, glowSpread: 22 }),
      line3: slot({ fontFamily: "Pacifico", fontWeight: 400, fontSize: 52, textColor: "#38BDF8", align: "right", glowColor: "#38BDF8", glowOpacity: 0.55, glowSpread: 16 }),
    },
  }),
  // 22. Red Diamond
  makeTpl({
    id: "sm-red-diamond",
    name: "Red Diamond",
    usageLabel: "PRO",
    usageCount: 540,
    isProFx: true,
    tagline: "Metallic italic white paired with neon-green glowing word",
    layoutMode: "inline",
    wordMode: "highlight-active",
    heroSlot: 0,
    previewLines: ["LIVE WITHOUT REGRET", "", ""],
    previewHighlightWord: "REGRET",
    defaultGlow: 24,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 80, italic: true, uppercase: true, textColor: "#FFFFFF", highlightColor: "#22C55E", glowColor: "#22C55E", glowOpacity: 0.72, glowSpread: 26, shineEnabled: true, shineIntensity: 0.8 }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 74, italic: true, uppercase: true, textColor: "#FFFFFF", highlightColor: "#22C55E" }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 58, italic: true, uppercase: true, textColor: "#DCFCE7" }),
    },
  }),
  // 23. Business
  makeTpl({
    id: "sm-business",
    name: "Business",
    usageLabel: "PRO",
    usageCount: 830,
    isProFx: true,
    tagline: "Oversized sage-cream editorial overlap with crisp lead & tail",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["Build your", "business", "smart"],
    defaultGlow: 8,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 40, textColor: "#FFFFFF", align: "left", overlapOffsetY: 16 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 120, textColor: "#ECFCCB", letterSpacing: -5, lineHeight: 0.82 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 38, textColor: "#FFFFFF", align: "right", overlapOffsetY: -12 }),
    },
  }),
  // 24. Tokyo
  makeTpl({
    id: "sm-tokyo",
    name: "Tokyo",
    usageLabel: "760",
    usageCount: 760,
    tagline: "Chunky rounded lowercase with royal-blue active word",
    layoutMode: "stack3",
    wordMode: "highlight-active",
    heroSlot: 1,
    previewLines: ["the right", "words win", "hearts"],
    previewHighlightWord: "words",
    defaultGlow: 12,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 78, textColor: "#FFFFFF", highlightColor: "#2563EB", lineHeight: 0.88, letterSpacing: -2 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 82, textColor: "#FFFFFF", highlightColor: "#2563EB", lineHeight: 0.88, letterSpacing: -2, glowColor: "#2563EB", glowOpacity: 0.4, glowSpread: 16 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 78, textColor: "#FFFFFF", highlightColor: "#2563EB", lineHeight: 0.88, letterSpacing: -2 }),
    },
  }),
  // 25. Ink Card
  makeTpl({
    id: "sm-ink-card",
    name: "Ink Card",
    usageLabel: "590",
    usageCount: 590,
    tagline: "Crisp off-white card with gray-to-black ink word fill",
    layoutMode: "card",
    boxStyle: "ink-card",
    wordMode: "ink-fill",
    heroSlot: 0,
    previewLines: ["Learn it once, own it.", "", ""],
    defaultGlow: 0,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 64, textColor: "#111827", highlightColor: "#111827", shadowOpacity: 0 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 56, textColor: "#111827", shadowOpacity: 0 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 48, textColor: "#374151", shadowOpacity: 0 }),
    },
  }),
  // 26. Elite
  makeTpl({
    id: "sm-elite",
    name: "Elite",
    usageLabel: "840",
    usageCount: 840,
    tagline: "Clean white uppercase line over wide golden-yellow hero",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["WHAT NOBODY TELLS", "YOU ABOUT MONEY", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, uppercase: true, letterSpacing: 2, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 78, uppercase: true, textColor: "#FACC15", glowColor: "#FACC15", glowOpacity: 0.36, glowSpread: 16 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 40, textColor: "#FEF08A" }),
    },
  }),
  // 27. Focus
  makeTpl({
    id: "sm-focus",
    name: "Focus",
    usageLabel: "1.1K",
    usageCount: 1100,
    tagline: "Solid electric royal-blue block holding bold white text",
    layoutMode: "card",
    boxStyle: "focus-blue",
    heroSlot: 0,
    previewLines: ["FOCUS", "", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 94, uppercase: true, letterSpacing: 2, textColor: "#FFFFFF", shadowOpacity: 0.25 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 56, uppercase: true, textColor: "#DBEAFE" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 44, uppercase: true, textColor: "#BFDBFE" }),
    },
  }),
  // 28. Afterglow
  makeTpl({
    id: "sm-afterglow",
    name: "Afterglow",
    usageLabel: "2.1K",
    usageCount: 2100,
    tagline: "Warm golden uppercase display over crisp centered sub-line",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["BIG DREAMS WIN", "make it happen", ""],
    defaultGlow: 22,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 92, uppercase: true, textColor: "#FACC15", glowColor: "#FACC15", glowOpacity: 0.55, glowSpread: 22 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 500, fontSize: 48, italic: true, textColor: "#FFFFFF", glowColor: "#FFFFFF", glowOpacity: 0.2, glowSpread: 8 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 500, fontSize: 40, italic: true, textColor: "#E2E8F0" }),
    },
  }),
  // 29. Transparent
  makeTpl({
    id: "sm-transparent",
    name: "Transparent",
    usageLabel: "PRO",
    usageCount: 620,
    isProFx: true,
    tagline: "Oversized frosted semi-transparent glass typography",
    layoutMode: "stack2",
    specialFx: "stroke-glass",
    heroSlot: 0,
    previewLines: ["business", "", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 108, textColor: "rgba(240,253,244,0.82)", letterSpacing: -4, strokeWidth: 2, strokeColor: "#FFFFFF", shadowOpacity: 0.45, shadowSoftness: 16 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 64, textColor: "rgba(240,253,244,0.72)", strokeWidth: 1.5, strokeColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 48, textColor: "rgba(240,253,244,0.68)" }),
    },
  }),
  // 30. Trendy 2
  makeTpl({
    id: "sm-trendy-2",
    name: "Trendy 2",
    usageLabel: "1.5K",
    usageCount: 1500,
    tagline: "Colossal warm yellow centerpiece framed left & right",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["how we", "BUILD", "a dream brand"],
    defaultGlow: 18,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 44, textColor: "#FFFFFF", align: "left", overlapOffsetY: 12 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 124, uppercase: true, textColor: "#FACC15", gradient: { angle: 180, stops: [{ offset: 0, color: "#FFF380" }, { offset: 0.6, color: "#FACC15" }, { offset: 1, color: "#F59E0B" }] }, glowColor: "#F59E0B", glowOpacity: 0.45, glowSpread: 22, shineEnabled: true, shineIntensity: 0.7 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#FFFFFF", align: "right", overlapOffsetY: -10 }),
    },
  }),
  // 31. Viral
  makeTpl({
    id: "sm-viral",
    name: "Viral",
    usageLabel: "601",
    usageCount: 601,
    tagline: "Metallic gold-orange 3D hero framed by bold italic white",
    layoutMode: "stack3",
    heroSlot: 1,
    previewLines: ["your", "BRAIN", "loves stories"],
    defaultAnimationStyle: "impact",
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 46, italic: true, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 120, uppercase: true, textColor: "#F59E0B", gradient: { angle: 180, stops: [{ offset: 0, color: "#FDE047" }, { offset: 0.55, color: "#F59E0B" }, { offset: 1, color: "#B45309" }] }, glowColor: "#F59E0B", glowOpacity: 0.45, glowSpread: 22, shadowColor: "#2C1200", shadowOpacity: 0.92, shadowLength: 8, shadowSoftness: 16, shineEnabled: true, shineIntensity: 0.75 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 46, italic: true, textColor: "#FFFFFF" }),
    },
  }),
  // 32. Spotlight
  makeTpl({
    id: "sm-spotlight",
    name: "Spotlight",
    usageLabel: "710",
    usageCount: 710,
    tagline: "Oversized ice-blue hero with asymmetric white lead & tail",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["Welcome to the", "FUTURE", "of video"],
    defaultGlow: 24,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#FFFFFF", align: "left" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 112, uppercase: true, textColor: "#60A5FA", glowColor: "#60A5FA", glowOpacity: 0.62, glowSpread: 26 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#FFFFFF", align: "right" }),
    },
  }),
  // 33. Green Pop
  makeTpl({
    id: "sm-green-pop",
    name: "Green Pop",
    usageLabel: "530",
    usageCount: 530,
    tagline: "Crisp geometric bold white with emerald-green punch word",
    layoutMode: "inline",
    wordMode: "highlight-active",
    heroSlot: 0,
    previewLines: ["OWN THE MOMENT.", "", ""],
    previewHighlightWord: "MOMENT.",
    defaultGlow: 16,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 82, uppercase: true, textColor: "#FFFFFF", highlightColor: "#22C55E", glowColor: "#22C55E", glowOpacity: 0.45, glowSpread: 18 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 72, uppercase: true, textColor: "#FFFFFF", highlightColor: "#22C55E" }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 56, uppercase: true, textColor: "#DCFCE7" }),
    },
  }),
  // 34. Deo
  makeTpl({
    id: "sm-deo",
    name: "Deo",
    usageLabel: "640",
    usageCount: 640,
    tagline: "Minimal lowercase sans stacked tight over ultra-heavy white",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["this is your", "BIG DAY", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 46, textColor: "#FFFFFF", lineHeight: 0.95 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 108, uppercase: true, lineHeight: 0.86, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 42, textColor: "#E4E4E7" }),
    },
  }),
  // 35. Glass
  makeTpl({
    id: "sm-glass",
    name: "Glass",
    usageLabel: "1.7K",
    usageCount: 1700,
    tagline: "Frosted Apple glassmorphism pill over subtle aurora glow",
    layoutMode: "card",
    boxStyle: "glass",
    heroSlot: 0,
    previewLines: ["clear as glass", "", ""],
    defaultGlow: 16,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 72, textColor: "#FFFFFF", letterSpacing: -2, shadowOpacity: 0.35, shadowSoftness: 12 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 54, textColor: "#E0F2FE" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 42, textColor: "#BAE6FD" }),
    },
  }),
  // 36. Simple
  makeTpl({
    id: "sm-simple",
    name: "Simple",
    usageLabel: "880",
    usageCount: 880,
    tagline: "Tall clean Bebas Neue uppercase with sage-green highlight",
    layoutMode: "inline",
    wordMode: "highlight-active",
    heroSlot: 0,
    previewLines: ["TURN UP THE ENERGY.", "", ""],
    previewHighlightWord: "ENERGY.",
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 98, uppercase: true, letterSpacing: 3, textColor: "#FFFFFF", highlightColor: "#4ADE80" }),
      line2: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 88, uppercase: true, letterSpacing: 3, textColor: "#FFFFFF", highlightColor: "#4ADE80" }),
      line3: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 72, uppercase: true, letterSpacing: 2, textColor: "#DCFCE7" }),
    },
  }),
  // 37. Podcast
  makeTpl({
    id: "sm-podcast",
    name: "Podcast",
    usageLabel: "930",
    usageCount: 930,
    tagline: "Left-aligned 3-tier podcast lockup with muted slate kicker",
    layoutMode: "stack3",
    heroSlot: 1,
    previewLines: ["THE TRUTH IS", "NOBODY", "TALKS ABOUT THIS"],
    defaultGlow: 6,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 40, uppercase: true, textColor: "#FFFFFF", align: "left", lineHeight: 0.95 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 112, uppercase: true, textColor: "#FFFFFF", align: "left", lineHeight: 0.88 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 38, uppercase: true, textColor: "#64748B", align: "left", lineHeight: 1.0 }),
    },
  }),
  // 38. After Edit
  makeTpl({
    id: "sm-after-edit",
    name: "After Edit",
    usageLabel: "1.2K",
    usageCount: 1200,
    tagline: "Glossy electric-purple hero framed by italic white tags",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["this one small", "keyframe", "brings it alive"],
    defaultGlow: 26,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 38, italic: true, textColor: "#FFFFFF", align: "left" }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 110, textColor: "#C084FC", gradient: { angle: 180, stops: [{ offset: 0, color: "#D8B4FE" }, { offset: 0.55, color: "#A855F7" }, { offset: 1, color: "#7E22CE" }] }, glowColor: "#A855F7", glowOpacity: 0.65, glowSpread: 26, shineEnabled: true, shineIntensity: 0.72 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 38, italic: true, textColor: "#FFFFFF", align: "right" }),
    },
  }),
  // 39. Foodie
  makeTpl({
    id: "sm-foodie",
    name: "Foodie",
    usageLabel: "460",
    usageCount: 460,
    tagline: "Expressive street-marker handwritten brush uppercase",
    layoutMode: "inline",
    heroSlot: 0,
    previewLines: ["TASTY", "", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Permanent Marker", fontWeight: 400, fontSize: 112, uppercase: true, textColor: "#FACC15", glowColor: "#F59E0B", glowOpacity: 0.35, glowSpread: 16 }),
      line2: slot({ fontFamily: "Permanent Marker", fontWeight: 400, fontSize: 82, uppercase: true, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Caveat", fontWeight: 700, fontSize: 64, textColor: "#FDE047" }),
    },
  }),
  // 40. Marker
  makeTpl({
    id: "sm-marker",
    name: "Marker",
    usageLabel: "780",
    usageCount: 780,
    tagline: "Royal-blue highlighter marker stroke wiping behind each line",
    layoutMode: "stack2",
    boxStyle: "marker-stroke",
    heroSlot: 0,
    previewLines: ["Underline what", "matters most.", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 68, textColor: "#FFFFFF", shadowOpacity: 0.25 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 68, textColor: "#FFFFFF", shadowOpacity: 0.25 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 52, textColor: "#E0F2FE" }),
    },
  }),
  // 41. Creative
  makeTpl({
    id: "sm-creative",
    name: "Creative",
    usageLabel: "510",
    usageCount: 510,
    tagline: "Forest-green rounded pill badge with cream-gold bold sans",
    layoutMode: "card",
    boxStyle: "creative-green",
    heroSlot: 0,
    previewLines: ["Design your story", "", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 68, textColor: "#FEF08A", shadowOpacity: 0.3 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 52, textColor: "#DCFCE7" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 44, textColor: "#BBF7D0" }),
    },
  }),
  // 42. FrameTags
  makeTpl({
    id: "sm-frame-tags",
    name: "FrameTags",
    usageLabel: "690",
    usageCount: 690,
    tagline: "Wireframe bounding box with corner handles & guide ticks",
    layoutMode: "card",
    boxStyle: "frame-tags",
    heroSlot: 0,
    previewLines: ["1000 FOLLOWERS", "in one week", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 74, uppercase: true, textColor: "#FDE047", shadowOpacity: 0.7 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 46, textColor: "#FFFFFF", shadowOpacity: 0.7 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 38, textColor: "#FEF08A" }),
    },
  }),
  // 43. Gamer
  makeTpl({
    id: "sm-gamer",
    name: "Gamer",
    usageLabel: "PRO",
    usageCount: 920,
    isProFx: true,
    tagline: "Cyan-ice italic uppercase with thick 3D bevel extrusion",
    layoutMode: "inline",
    specialFx: "extrude-cyan",
    heroSlot: 0,
    previewLines: ["VICTORY", "", ""],
    defaultAnimationStyle: "impact",
    defaultGlow: 26,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 108, italic: true, uppercase: true, textColor: "#22D3EE", glowColor: "#22D3EE", glowOpacity: 0.65, glowSpread: 26, shadowColor: "#0E7490", shadowLength: 8, shadowSoftness: 0, shadowOpacity: 1 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 76, italic: true, uppercase: true, textColor: "#67E8F9" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 800, fontSize: 52, uppercase: true, textColor: "#CFFAFE" }),
    },
  }),
  // 44. Cygle
  makeTpl({
    id: "sm-cygle",
    name: "Cygle",
    usageLabel: "610",
    usageCount: 610,
    tagline: "Spoken active word snaps inside a vibrant crimson-red pill",
    layoutMode: "stack2",
    boxStyle: "cygle-pill",
    wordMode: "active-pill",
    heroSlot: 0,
    previewLines: ["FOLLOW ALONG WITH", "EVERY WORD", ""],
    previewHighlightWord: "ALONG",
    defaultAnimationStyle: "impact",
    defaultGlow: 12,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 66, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EF4444" }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 68, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EF4444" }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 52, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EF4444" }),
    },
  }),
  // 45. Gaming
  makeTpl({
    id: "sm-gaming",
    name: "Gaming",
    usageLabel: "850",
    usageCount: 850,
    tagline: "Giant magenta-purple gradient impact with white tags",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["The biggest", "DROP", "of the year"],
    defaultAnimationStyle: "impact",
    defaultGlow: 24,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#FFFFFF", align: "left" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 124, uppercase: true, textColor: "#F472B6", gradient: { angle: 180, stops: [{ offset: 0, color: "#F472B6" }, { offset: 1, color: "#9333EA" }] }, glowColor: "#C026D3", glowOpacity: 0.55, glowSpread: 26, shadowColor: "#1F082A", shadowOpacity: 0.9, shadowLength: 8 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 42, textColor: "#FFFFFF", align: "right" }),
    },
  }),
  // 46. Stylist
  makeTpl({
    id: "sm-stylist",
    name: "Stylist",
    usageLabel: "490",
    usageCount: 490,
    tagline: "Stair-stepped editorial collage mixing condensed & italic serif",
    layoutMode: "stair",
    heroSlot: 1,
    previewLines: ["Digital", "industries", "touch with"],
    defaultGlow: 8,
    layers: {
      line1: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 78, textColor: "#FFFFFF", align: "left", letterSpacing: 2 }),
      line2: slot({ fontFamily: "Instrument Serif", fontWeight: 400, fontSize: 96, italic: true, textColor: "#F8FAFC", align: "center" }),
      line3: slot({ fontFamily: "Bebas Neue", fontWeight: 400, fontSize: 74, textColor: "#E2E8F0", align: "right", letterSpacing: 2 }),
    },
  }),
];

const LEGACY_MAP: Record<string, string> = {
  "st-afterglow": "sm-afterglow",
  "st-pure-art": "sm-cap-cut",
  "st-blueberry": "sm-blueberry",
  "st-real-estate": "sm-real-estate",
  "st-blue-card": "sm-blue-cool",
  "st-fire": "sm-fire",
  "st-trendy-2": "sm-trendy-2",
  "st-transparent": "sm-transparent",
};

const SAMSAAM_MAP = new Map<string, MultiLineTemplateDef>(
  SAMSAAM_TEMPLATES.map((t) => [t.id, t])
);

export function resolveSamsaamId(id?: string | null): string | null {
  if (!id) return null;
  if (SAMSAAM_MAP.has(id)) return id;
  if (LEGACY_MAP[id]) return LEGACY_MAP[id];
  return null;
}

export function isSamsaamTemplate(id?: string | null): boolean {
  return resolveSamsaamId(id) !== null;
}

export function getSamsaamTemplate(id?: string | null): MultiLineTemplateDef | null {
  const rid = resolveSamsaamId(id);
  return rid ? SAMSAAM_MAP.get(rid) ?? null : null;
}

export function getMergedSamsaamSlot(
  tpl: MultiLineTemplateDef,
  style: StyleConfig,
  layerKey: LineLayerKey
): MultiLineSlotStyle & {
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  align: "left" | "center" | "right";
} {
  const base = tpl.layers[layerKey];
  const user = style.layers?.[layerKey] ?? {};
  return {
    ...base,
    ...user,
    fontFamily: user.fontFamily ?? base.fontFamily ?? style.fontFamily ?? "Plus Jakarta Sans",
    fontWeight: user.fontWeight ?? base.fontWeight ?? style.fontWeight ?? 700,
    fontSize: user.fontSize ?? base.fontSize ?? 64,
    textColor: user.textColor ?? base.textColor ?? "#FFFFFF",
    highlightColor: user.highlightColor ?? base.highlightColor ?? style.highlightColor ?? "#FACC15",
    bgColor: user.bgColor ?? base.bgColor ?? (style.bgOpacity > 0 ? style.bgColor : "transparent"),
    bgOpacity: user.bgOpacity ?? base.bgOpacity ?? 0,
    italic: user.italic ?? base.italic ?? false,
    underline: user.underline ?? base.underline ?? false,
    uppercase: user.uppercase ?? base.uppercase ?? false,
    align: user.align ?? base.align ?? "center",
    lineHeight: user.lineHeight ?? base.lineHeight ?? 1.05,
    wordSpacing: user.wordSpacing ?? base.wordSpacing ?? style.wordSpacing ?? 0,
    letterSpacing: user.letterSpacing ?? base.letterSpacing ?? 0,
    glowColor: user.glowColor ?? base.glowColor,
    glowOpacity: user.glowOpacity ?? base.glowOpacity ?? 0.35,
    glowSpread: user.glowSpread ?? base.glowSpread ?? 0,
    shadowColor: user.shadowColor ?? base.shadowColor ?? "#000000",
    shadowLength: user.shadowLength ?? base.shadowLength ?? 4,
    shadowSoftness: user.shadowSoftness ?? base.shadowSoftness ?? 12,
    shadowOpacity: user.shadowOpacity ?? base.shadowOpacity ?? 0.78,
    shineEnabled: user.shineEnabled ?? base.shineEnabled ?? false,
    shineIntensity: user.shineIntensity ?? base.shineIntensity ?? 0.65,
    gradient: base.gradient,
    strokeWidth: base.strokeWidth,
    strokeColor: base.strokeColor,
    overlapOffsetY: base.overlapOffsetY,
    rotateDeg: base.rotateDeg,
  };
}

/**
 * Automatic Phrase-to-Line Mapping:
 * Respects user manual `lineIndex` rows first; otherwise routes emphasized/hero
 * words cleanly into the template's focal hero slot (`line1`, `line2`, or `line3`).
 */
export function assignPhraseToTemplateSlots(
  words: WordItem[],
  tpl: MultiLineTemplateDef,
  maxChars = 18
): WordItem[][] {
  if (!words.length) return [];

  const hasManual = words.some((w) => typeof w.lineIndex === "number");
  if (hasManual) {
    const map = new Map<number, WordItem[]>();
    let maxIdx = 0;
    for (const w of words) {
      const idx = Math.max(0, Math.min(2, w.lineIndex ?? 0));
      if (idx > maxIdx) maxIdx = idx;
      const arr = map.get(idx) ?? [];
      arr.push(w);
      map.set(idx, arr);
    }
    const out: WordItem[][] = [];
    for (let i = 0; i <= maxIdx; i++) {
      if ((map.get(i) ?? []).length) out.push(map.get(i)!);
    }
    return out;
  }

  if (tpl.layoutMode === "inline" || tpl.layoutMode === "card" && tpl.boxStyle !== "frame-tags") {
    return [words];
  }

  const wants3 =
    tpl.layoutMode === "stack3" ||
    tpl.layoutMode === "eyebrow-hero" ||
    tpl.layoutMode === "tilted" ||
    tpl.layoutMode === "stair" ||
    (tpl.layoutMode === "overlap" && words.length >= 3);

  if (words.length === 1) return [words];

  if (wants3 && words.length >= 3) {
    // Prefer an emphasized word as the center hero slot when one sits inside the phrase
    const emphIdx = words.findIndex((w, i) => i > 0 && i < words.length - 1 && w.emphasized);
    if (emphIdx !== -1) {
      return [words.slice(0, emphIdx), [words[emphIdx]], words.slice(emphIdx + 1)];
    }
    // Otherwise split cleanly into 3 visual rows (lead, 1-2 hero words, tail)
    const leadCount = words.length >= 5 ? 2 : 1;
    const heroCount = words.length >= 6 ? 2 : 1;
    const r0 = words.slice(0, leadCount);
    const r1 = words.slice(leadCount, leadCount + heroCount);
    const r2 = words.slice(leadCount + heroCount);
    return [r0, r1, r2].filter((r) => r.length > 0);
  }

  // 2-line split respecting emphasized focal word or balanced maxChars wrap
  if (tpl.heroSlot === 0 && words.length >= 2) {
    const firstEmph = words.findIndex((w) => w.emphasized);
    if (firstEmph === 0) return [[words[0]], words.slice(1)];
    const cut = Math.max(1, Math.min(words.length - 1, Math.ceil(words.length * 0.45)));
    return [words.slice(0, cut), words.slice(cut)];
  }
  const lastEmph = words.findIndex((w, i) => i > 0 && w.emphasized);
  if (lastEmph > 0 && lastEmph < words.length) {
    const r0 = words.slice(0, lastEmph);
    const r1 = words.slice(lastEmph);
    if (r0.map((w) => w.text).join(" ").length <= maxChars + 10) {
      return [r0, r1];
    }
  }
  const split = Math.ceil(words.length * 0.55);
  return [words.slice(0, split), words.slice(split)].filter((r) => r.length > 0);
}
