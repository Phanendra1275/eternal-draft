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
  hollowStroke?: boolean; // outline-only emphasis word (e.g. SilentSpeed "ORDER")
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
  | "hollow-emphasis"
  | "active-pill";

export type MultiLineSpecialFx =
  | "none"
  | "swoosh-white"
  | "extrude-cyan"
  | "chromatic-focus"
  | "center-hotspot"
  | "spread-bottom"
  | "spread-top";

export interface MultiLineTemplateDef {
  id: string;
  name: string;
  usageLabel: string;
  usageCount: number;
  isBeta?: boolean;
  isNew?: boolean;
  isProFx?: boolean;
  isCreatorFx?: boolean;
  tagline: string;
  layoutMode: MultiLineLayoutMode;
  boxStyle: MultiLineBoxStyle;
  wordMode: MultiLineWordMode;
  specialFx: MultiLineSpecialFx;
  heroSlot: 0 | 1 | 2;
  previewLines: [string, string, string];
  previewHighlightWord?: string;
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

function slot(overrides: MultiLineSlotStyle): MultiLineSlotStyle {
  return {
    fontFamily: "Plus Jakarta Sans",
    fontWeight: 700,
    fontSize: 54,
    textColor: "#FFFFFF",
    highlightColor: "#EF4444",
    align: "center",
    lineHeight: 1.0,
    ...overrides,
  };
}

function makeTpl(
  cfg: Partial<MultiLineTemplateDef> &
    Pick<
      MultiLineTemplateDef,
      "id" | "name" | "usageLabel" | "usageCount" | "tagline" | "previewLines" | "layers"
    >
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
    highlightColor: l2.textColor || l1.highlightColor || "#EF4444",
    textTransform: l2.uppercase ? "uppercase" : "none",
    defaultXPosition: 0,
    defaultYPosition: 78,
    defaultAnimationSpeed: 1,
    // DEFAULT: Impact overshoot pop on hero words + word-by-word reveal & slide on white filler words!
    defaultAnimationStyle: "impact",
    defaultGlow: 18,
    ...cfg,
  };
}

/**
 * Complete 47-template Eternal Draft Studio catalog matched pixel-for-pixel
 * to the 9 reference strips. 100% unlocked free in Public Beta!
 */
export const SAMSAAM_TEMPLATES: MultiLineTemplateDef[] = [
  // 1. Blueberry — Crisp white bold sans overlapping giant sky-blue condensed uppercase
  makeTpl({
    id: "sm-blueberry",
    name: "Blueberry",
    usageLabel: "302",
    usageCount: 302,
    isBeta: true,
    tagline: "Tight white bold sans overlapping electric sky-blue headline",
    layoutMode: "overlap",
    heroSlot: 1,
    previewLines: ["save this for your", "NEXT EDIT", ""],
    defaultGlow: 20,
    layers: {
      line1: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 56,
        textColor: "#FFFFFF",
        highlightColor: "#60A5FA",
        letterSpacing: -1.5,
        lineHeight: 0.9,
        overlapOffsetY: 22,
      }),
      line2: slot({
        fontFamily: "Oswald",
        fontWeight: 700,
        fontSize: 120,
        textColor: "#5B9BFF",
        highlightColor: "#93C5FD",
        uppercase: true,
        letterSpacing: -2,
        lineHeight: 0.85,
        gradient: {
          angle: 180,
          stops: [
            { offset: 0, color: "#7CB3FF" },
            { offset: 1, color: "#4D8DF8" },
          ],
        },
        glowColor: "#3B82F6",
        glowOpacity: 0.48,
        glowSpread: 22,
        strokeWidth: 2,
        strokeColor: "#0B162C",
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 44, textColor: "#DBEAFE" }),
    },
  }),

  // 2. Real Estate — Stacked white/blue + white/orange dual lockup
  makeTpl({
    id: "sm-real-estate",
    name: "Real Estate",
    usageLabel: "377",
    usageCount: 377,
    isBeta: true,
    tagline: "Stacked dual-pair sky-blue & orange editorial punch",
    layoutMode: "stack3",
    heroSlot: 1,
    previewLines: ["your dream", "new", "home"],
    defaultGlow: 14,
    layers: {
      line1: slot({
        fontFamily: "Poppins",
        fontWeight: 900,
        fontSize: 96,
        textColor: "#0EA5E9",
        highlightColor: "#FFFFFF",
        letterSpacing: -3,
        lineHeight: 0.85,
        gradient: {
          angle: 125,
          stops: [
            { offset: 0, color: "#1D4ED8" },
            { offset: 0.55, color: "#0284C7" },
            { offset: 1, color: "#38BDF8" },
          ],
        },
        glowColor: "#0EA5E9",
        glowOpacity: 0.35,
        glowSpread: 14,
      }),
      line2: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 46,
        textColor: "#FFFFFF",
        highlightColor: "#38BDF8",
        lineHeight: 0.9,
        overlapOffsetY: 8,
      }),
      line3: slot({
        fontFamily: "Poppins",
        fontWeight: 900,
        fontSize: 100,
        textColor: "#F97316",
        highlightColor: "#FDBA74",
        letterSpacing: -3,
        lineHeight: 0.85,
        gradient: {
          angle: 180,
          stops: [
            { offset: 0, color: "#FB923C" },
            { offset: 1, color: "#EA580C" },
          ],
        },
        glowColor: "#EA580C",
        glowOpacity: 0.35,
        glowSpread: 14,
      }),
    },
  }),

  // 3. Blue Card — Giant royal-blue italic serif Samsaam + spread white bottom micro-words
  makeTpl({
    id: "sm-blue-card",
    name: "Blue Card",
    usageLabel: "202",
    usageCount: 202,
    isBeta: true,
    tagline: "Royal-blue italic serif hero above spread white bottom tags",
    layoutMode: "stack2",
    specialFx: "spread-bottom",
    heroSlot: 0,
    previewLines: ["Samsaam", "new release today", ""],
    defaultGlow: 22,
    layers: {
      line1: slot({
        fontFamily: "Playfair Display",
        fontWeight: 800,
        fontSize: 120,
        italic: true,
        textColor: "#2563EB",
        highlightColor: "#60A5FA",
        letterSpacing: -3,
        lineHeight: 0.85,
        glowColor: "#2563EB",
        glowOpacity: 0.52,
        glowSpread: 24,
        shadowColor: "#06122E",
      }),
      line2: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 36,
        textColor: "#FFFFFF",
        highlightColor: "#60A5FA",
        overlapOffsetY: -6,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 32, textColor: "#DBEAFE" }),
    },
  }),

  // 4. Fire — Small italic amber top + tall condensed fiery orange/gold haze
  makeTpl({
    id: "sm-fire",
    name: "Fire",
    usageLabel: "750",
    usageCount: 750,
    tagline: "Fiery italic top over tall condensed orange-gold blaze",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["BUT THEN SOMEBODY", "AT YOUR POSITION", ""],
    defaultGlow: 34,
    layers: {
      line1: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 48,
        italic: true,
        uppercase: true,
        letterSpacing: 1,
        textColor: "#FACC15",
        glowColor: "#F59E0B",
        glowOpacity: 0.65,
        glowSpread: 22,
      }),
      line2: slot({
        fontFamily: "Anton",
        fontWeight: 400,
        fontSize: 96,
        uppercase: true,
        textColor: "#F97316",
        gradient: {
          angle: 180,
          stops: [
            { offset: 0, color: "#FEF08A" },
            { offset: 0.5, color: "#F59E0B" },
            { offset: 1, color: "#DC2626" },
          ],
        },
        glowColor: "#F97316",
        glowOpacity: 0.85,
        glowSpread: 38,
        shineEnabled: true,
        shineIntensity: 0.8,
      }),
      line3: slot({ fontFamily: "Anton", fontWeight: 400, fontSize: 64, uppercase: true, textColor: "#FDE68A" }),
    },
  }),

  // 5. Flashy — Spread white top words above massive cyber-yellow CHAMPIONS
  makeTpl({
    id: "sm-flashy",
    name: "Flashy",
    usageLabel: "442",
    usageCount: 442,
    isBeta: true,
    tagline: "Spread white eyebrow tags framing giant yellow hero",
    layoutMode: "stack2",
    specialFx: "spread-top",
    heroSlot: 1,
    previewLines: ["we are the", "CHAMPIONS", ""],
    defaultGlow: 16,
    layers: {
      line1: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 38,
        textColor: "#FFFFFF",
        lineHeight: 0.9,
      }),
      line2: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 98,
        uppercase: true,
        letterSpacing: -3,
        lineHeight: 0.88,
        textColor: "#F5FF00",
        glowColor: "#FACC15",
        glowOpacity: 0.42,
        glowSpread: 20,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 34, textColor: "#FFFFFF" }),
    },
  }),

  // 6. Gap Cut — Editorial light sans giant "overlap" + italic serif top & bottom overlap
  makeTpl({
    id: "sm-gap-cut",
    name: "Gap Cut",
    usageLabel: "540",
    usageCount: 540,
    isBeta: true,
    tagline: "Giant light sans overlap framed by bold italic serif",
    layoutMode: "overlap",
    heroSlot: 1,
    previewLines: ["this is how you", "overlap", "your text"],
    defaultGlow: 8,
    layers: {
      line1: slot({
        fontFamily: "Playfair Display",
        fontWeight: 700,
        fontSize: 40,
        italic: true,
        textColor: "#FFFFFF",
        align: "left",
        overlapOffsetY: 22,
      }),
      line2: slot({
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 400,
        fontSize: 132,
        textColor: "#FFFFFF",
        letterSpacing: -6,
        lineHeight: 0.78,
      }),
      line3: slot({
        fontFamily: "Playfair Display",
        fontWeight: 800,
        fontSize: 66,
        italic: true,
        textColor: "#FFFFFF",
        overlapOffsetY: -36,
      }),
    },
  }),

  // 7. Bouncy Trendy — Thin italic white over ultra-heavy italic neon chartreuse
  makeTpl({
    id: "sm-bouncy-trendy",
    name: "Bouncy Trendy",
    usageLabel: "2.6k",
    usageCount: 2600,
    tagline: "Light italic white uppercase above neon chartreuse impact",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["ONE IDEA", "TEN HOOKS", ""],
    defaultGlow: 16,
    layers: {
      line1: slot({
        fontFamily: "Poppins",
        fontWeight: 500,
        fontSize: 74,
        italic: true,
        uppercase: true,
        textColor: "#FFFFFF",
        lineHeight: 0.9,
      }),
      line2: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 96,
        italic: true,
        uppercase: true,
        letterSpacing: -2,
        lineHeight: 0.88,
        textColor: "#C6FF00",
        glowColor: "#A3E635",
        glowOpacity: 0.42,
        glowSpread: 18,
      }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 52, italic: true, uppercase: true, textColor: "#ECFCCB" }),
    },
  }),

  // 8. Attention — White bold sans over orange-red italic with blinding center burst
  makeTpl({
    id: "sm-attention",
    name: "Attention",
    usageLabel: "2.4k",
    usageCount: 2400,
    tagline: "Bold white lead over glowing orange-red center-burst hero",
    layoutMode: "stack2",
    specialFx: "center-hotspot",
    heroSlot: 1,
    previewLines: ["Now pay", "ATTENTION.", ""],
    defaultGlow: 28,
    layers: {
      line1: slot({
        fontFamily: "Montserrat",
        fontWeight: 800,
        fontSize: 64,
        textColor: "#FFFFFF",
        overlapOffsetY: 10,
      }),
      line2: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 94,
        italic: true,
        uppercase: true,
        letterSpacing: -1,
        textColor: "#FF5500",
        gradient: {
          angle: 90,
          stops: [
            { offset: 0, color: "#FF4500" },
            { offset: 0.5, color: "#FFE89E" },
            { offset: 1, color: "#FF3B00" },
          ],
        },
        glowColor: "#FF5500",
        glowOpacity: 0.78,
        glowSpread: 32,
        shineEnabled: true,
        shineIntensity: 0.95,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 600, fontSize: 44, textColor: "#FED7AA" }),
    },
  }),

  // 9. Trading Bro — Giant glossy 3D red "Trading" + tight white "is not for everyone"
  makeTpl({
    id: "sm-trading-bro",
    name: "Trading Bro",
    usageLabel: "1.9k",
    usageCount: 1900,
    tagline: "Glossy crimson 3D hero word over crisp tight white line",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["Trading", "is not for everyone", ""],
    defaultGlow: 24,
    layers: {
      line1: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 120,
        letterSpacing: -4,
        lineHeight: 0.85,
        textColor: "#FF2222",
        gradient: {
          angle: 180,
          stops: [
            { offset: 0, color: "#FF5A5A" },
            { offset: 0.5, color: "#E60000" },
            { offset: 1, color: "#990000" },
          ],
        },
        glowColor: "#EF4444",
        glowOpacity: 0.55,
        glowSpread: 22,
        strokeWidth: 2,
        strokeColor: "#450A0A",
        shineEnabled: true,
        shineIntensity: 0.75,
      }),
      line2: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 48,
        letterSpacing: -1,
        textColor: "#FFFFFF",
        overlapOffsetY: -8,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 600, fontSize: 40, textColor: "#FECACA" }),
    },
  }),

  // 10. Portugal — Italic white / red italic serif / italic white + white flourish underline
  makeTpl({
    id: "sm-portugal",
    name: "Portugal",
    usageLabel: "1.3k",
    usageCount: 1300,
    tagline: "White italic stack framing glowing red italic serif & flourish",
    layoutMode: "stack3",
    specialFx: "swoosh-white",
    heroSlot: 1,
    previewLines: ["stop making", "assumptions", "every day"],
    defaultGlow: 20,
    layers: {
      line1: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 58,
        italic: true,
        textColor: "#FFFFFF",
        lineHeight: 0.92,
      }),
      line2: slot({
        fontFamily: "Playfair Display",
        fontWeight: 900,
        fontSize: 66,
        italic: true,
        textColor: "#FF1E1E",
        glowColor: "#EF4444",
        glowOpacity: 0.58,
        glowSpread: 22,
        lineHeight: 0.95,
      }),
      line3: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 58,
        italic: true,
        textColor: "#FFFFFF",
        lineHeight: 0.95,
      }),
    },
  }),

  // 11. Crazy — Scattered tilted white bold words around speaker
  makeTpl({
    id: "sm-crazy",
    name: "Crazy",
    usageLabel: "PRO",
    usageCount: 680,
    isProFx: true,
    tagline: "Dynamic tilted stamps popping playfully around the speaker",
    layoutMode: "tilted",
    heroSlot: 1,
    previewLines: ["There", "are", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 72,
        textColor: "#FFFFFF",
        rotateDeg: -16,
        align: "left",
      }),
      line2: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 76,
        textColor: "#FFFFFF",
        rotateDeg: 4,
        align: "right",
      }),
      line3: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 64,
        textColor: "#FFFFFF",
        rotateDeg: -6,
        align: "left",
      }),
    },
  }),

  // 12. Devin Jatho 2.0 — Heavy white uppercase over yellow-peach-pink-magenta gradient
  makeTpl({
    id: "sm-devin-jatho-2",
    name: "Devin Jatho 2.0",
    usageLabel: "779",
    usageCount: 779,
    tagline: "Heavy white uppercase above yellow-to-pink-magenta gradient",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["GROW ON", "INSTAGRAM", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 80,
        uppercase: true,
        letterSpacing: -1.5,
        lineHeight: 0.88,
        textColor: "#FFFFFF",
        shadowColor: "#000000",
        shadowLength: 5,
        shadowSoftness: 10,
        shadowOpacity: 0.9,
      }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 90,
        uppercase: true,
        letterSpacing: -2.5,
        lineHeight: 0.88,
        textColor: "#F472B6",
        gradient: {
          angle: 90,
          stops: [
            { offset: 0, color: "#FDE047" },
            { offset: 0.35, color: "#FDBA74" },
            { offset: 0.72, color: "#F472B6" },
            { offset: 1, color: "#E879F9" },
          ],
        },
        shadowColor: "#000000",
        shadowLength: 6,
        shadowSoftness: 12,
        shadowOpacity: 0.92,
      }),
      line3: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 48, uppercase: true, textColor: "#FDE68A" }),
    },
  }),

  // 13. New Delhi — Tall neon-yellow Anton uppercase over white brush script
  makeTpl({
    id: "sm-new-delhi",
    name: "New Delhi",
    usageLabel: "855",
    usageCount: 855,
    isNew: true,
    tagline: "Tall neon-yellow uppercase over white brush script",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["SUCCESS LOVES", "the daily hustle", ""],
    defaultGlow: 16,
    layers: {
      line1: slot({
        fontFamily: "Anton",
        fontWeight: 400,
        fontSize: 104,
        uppercase: true,
        letterSpacing: 0.5,
        lineHeight: 0.88,
        textColor: "#F5FF38",
        shadowColor: "#000000",
        shadowLength: 6,
        shadowSoftness: 12,
        shadowOpacity: 0.92,
      }),
      line2: slot({
        fontFamily: "Lobster",
        fontWeight: 400,
        fontSize: 60,
        textColor: "#FFFFFF",
        overlapOffsetY: -6,
        shadowColor: "#000000",
        shadowLength: 5,
        shadowSoftness: 10,
        shadowOpacity: 0.92,
      }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 40, textColor: "#FEF08A" }),
    },
  }),

  // 14. Risk Taker — Heavy condensed bright red uppercase above bold white line
  makeTpl({
    id: "sm-risk-taker",
    name: "Risk Taker",
    usageLabel: "638",
    usageCount: 638,
    isNew: true,
    tagline: "Massive red display uppercase over crisp white caption line",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["NOBODY TALKS ABOUT", "this simple money rule", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({
        fontFamily: "Anton",
        fontWeight: 400,
        fontSize: 96,
        uppercase: true,
        lineHeight: 0.88,
        textColor: "#FF1818",
        shadowColor: "#000000",
        shadowLength: 6,
        shadowSoftness: 10,
        shadowOpacity: 0.95,
      }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 44,
        textColor: "#FFFFFF",
        lineHeight: 0.96,
        shadowColor: "#000000",
        shadowLength: 4,
        shadowSoftness: 8,
        shadowOpacity: 0.92,
      }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 600, fontSize: 38, textColor: "#FFE4E6" }),
    },
  }),

  // 15. Devin Jatho — Ultra-heavy italic white stacked over glossy red-pink-red gradient
  makeTpl({
    id: "sm-devin-jatho",
    name: "Devin Jatho",
    usageLabel: "1.3k",
    usageCount: 1300,
    tagline: "Ultra-heavy italic white over diagonal coral-red gradient",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["STOP DOING", "THIS NOW", ""],
    defaultGlow: 16,
    layers: {
      line1: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 80,
        italic: true,
        uppercase: true,
        letterSpacing: -1,
        lineHeight: 0.88,
        textColor: "#FFFFFF",
        shadowColor: "#000000",
        shadowLength: 5,
        shadowSoftness: 10,
        shadowOpacity: 0.95,
      }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 88,
        italic: true,
        uppercase: true,
        letterSpacing: -1,
        lineHeight: 0.88,
        textColor: "#FF1E1E",
        gradient: {
          angle: 95,
          stops: [
            { offset: 0, color: "#FF1818" },
            { offset: 0.42, color: "#FFC2C2" },
            { offset: 0.58, color: "#FFFFFF" },
            { offset: 1, color: "#FF1818" },
          ],
        },
        shadowColor: "#000000",
        shadowLength: 6,
        shadowSoftness: 12,
        shadowOpacity: 0.95,
      }),
      line3: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 48, italic: true, uppercase: true, textColor: "#FECACA" }),
    },
  }),

  // 16. IShowSpeed — Bold white uppercase with HOLLOW yellow-outlined emphasis word
  makeTpl({
    id: "sm-silent-speed",
    name: "IShowSpeed",
    usageLabel: "NEW",
    usageCount: 315,
    isNew: true,
    tagline: "Heavy white uppercase with hollow yellow-stroked emphasis",
    layoutMode: "stack2",
    wordMode: "hollow-emphasis",
    heroSlot: 1,
    previewLines: ["YOU DON'T KNOW", "HOW TO ORDER", ""],
    previewHighlightWord: "ORDER",
    defaultGlow: 10,
    layers: {
      line1: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 66,
        uppercase: true,
        letterSpacing: -1,
        textColor: "#FFFFFF",
        highlightColor: "#FACC15",
        lineHeight: 0.94,
      }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 68,
        uppercase: true,
        letterSpacing: -1,
        textColor: "#FFFFFF",
        highlightColor: "#FACC15",
      }),
      line3: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 52, uppercase: true, textColor: "#FFFFFF", highlightColor: "#FACC15" }),
    },
  }),

  // 17. Tech Bro — Wide white eyebrow over massive compressed yellow Anton with long diagonal 3D shadow
  makeTpl({
    id: "sm-tech-bro",
    name: "Tech Bro",
    usageLabel: "1.1k",
    usageCount: 1100,
    tagline: "Wide white eyebrow over tall neon-yellow Anton with 3D shadow",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["THIS IS HOW YOU", "CAN EARN MONEY", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 44,
        uppercase: true,
        letterSpacing: 1.5,
        textColor: "#FFFFFF",
        lineHeight: 0.9,
      }),
      line2: slot({
        fontFamily: "Anton",
        fontWeight: 400,
        fontSize: 118,
        uppercase: true,
        textColor: "#EEFF00",
        lineHeight: 0.85,
        shadowColor: "#000000",
        shadowLength: 10,
        shadowSoftness: 20,
        shadowOpacity: 0.95,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 600, fontSize: 40, textColor: "#FEF08A" }),
    },
  }),

  // 18. Shadow Text — Massive edge-to-edge yellow "Shadow" overlapped by white brush "text effect"
  makeTpl({
    id: "sm-shadow-text",
    name: "Shadow Text",
    usageLabel: "534",
    usageCount: 534,
    tagline: "Massive yellow rounded sans overlapped by white brush script",
    layoutMode: "overlap",
    heroSlot: 0,
    previewLines: ["Shadow", "text effect", ""],
    defaultGlow: 12,
    layers: {
      line1: slot({
        fontFamily: "Poppins",
        fontWeight: 700,
        fontSize: 142,
        textColor: "#F4FF22",
        letterSpacing: -4,
        lineHeight: 0.82,
        shadowColor: "#000000",
        shadowLength: 10,
        shadowSoftness: 22,
        shadowOpacity: 0.95,
      }),
      line2: slot({
        fontFamily: "Caveat",
        fontWeight: 700,
        fontSize: 68,
        textColor: "#FFFFFF",
        align: "right",
        overlapOffsetY: -38,
        shadowColor: "#000000",
        shadowLength: 5,
        shadowSoftness: 10,
        shadowOpacity: 0.95,
      }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 40, textColor: "#FFFFFF" }),
    },
  }),

  // 19. Aura Glow — Bright neon lime-green MOMENT framed left/right by white
  makeTpl({
    id: "sm-aura-glow",
    name: "Aura Glow",
    usageLabel: "1k",
    usageCount: 1000,
    tagline: "Asymmetric white lead/tail framing radioactive green hero",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["This is your", "MOMENT", "to shine"],
    defaultGlow: 30,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 44, textColor: "#FFFFFF", align: "left", overlapOffsetY: 8 }),
      line2: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 112,
        uppercase: true,
        letterSpacing: -2,
        lineHeight: 0.88,
        textColor: "#00FF1A",
        glowColor: "#00FF1A",
        glowOpacity: 0.72,
        glowSpread: 30,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 44, textColor: "#FFFFFF", align: "right", overlapOffsetY: -8 }),
    },
  }),

  // 20. Foodie 2.0 — Yellow brush marker eyebrow/tail + white condensed centerpiece
  makeTpl({
    id: "sm-foodie-2",
    name: "Foodie 2.0",
    usageLabel: "NEW",
    usageCount: 290,
    isNew: true,
    tagline: "Yellow brush marker accents framing tall white headline",
    layoutMode: "stack3",
    heroSlot: 1,
    previewLines: ["TRY THE", "BEST BIRYANI", "IN LAHORE"],
    defaultGlow: 14,
    layers: {
      line1: slot({
        fontFamily: "Permanent Marker",
        fontWeight: 400,
        fontSize: 44,
        uppercase: true,
        textColor: "#FACC15",
        align: "left",
      }),
      line2: slot({
        fontFamily: "Bebas Neue",
        fontWeight: 400,
        fontSize: 116,
        uppercase: true,
        textColor: "#FFFFFF",
        letterSpacing: 1,
        lineHeight: 0.88,
      }),
      line3: slot({
        fontFamily: "Permanent Marker",
        fontWeight: 400,
        fontSize: 44,
        uppercase: true,
        textColor: "#FACC15",
        align: "right",
      }),
    },
  }),

  // 21. Word by Word — Crisp clean white uppercase lighting words as spoken
  makeTpl({
    id: "sm-word-by-word",
    name: "Word by Word",
    usageLabel: "442",
    usageCount: 442,
    tagline: "Razor-sharp white uppercase lighting each spoken word",
    layoutMode: "inline",
    wordMode: "dim-unspoken",
    heroSlot: 0,
    previewLines: ["SAY IT WITH CLARITY.", "", ""],
    defaultGlow: 6,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 66, uppercase: true, textColor: "#FFFFFF", highlightColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 64, uppercase: true, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 54, uppercase: true, textColor: "#E4E4E7" }),
    },
  }),

  // 22. Twinkle — Cyan brush top/bottom framing giant lime-yellow SUCCESS
  makeTpl({
    id: "sm-twinkle",
    name: "Twinkle",
    usageLabel: "670",
    usageCount: 670,
    tagline: "Cyan handwritten script framing giant lime-yellow hero",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["At just 19", "SUCCESS", "came early"],
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Caveat", fontWeight: 700, fontSize: 56, textColor: "#22D3EE", align: "left", overlapOffsetY: 12 }),
      line2: slot({
        fontFamily: "Montserrat",
        fontWeight: 900,
        fontSize: 108,
        uppercase: true,
        letterSpacing: -2,
        lineHeight: 0.88,
        textColor: "#C6FF00",
        glowColor: "#A3E635",
        glowOpacity: 0.45,
        glowSpread: 20,
      }),
      line3: slot({ fontFamily: "Caveat", fontWeight: 700, fontSize: 56, textColor: "#22D3EE", align: "right", overlapOffsetY: -12 }),
    },
  }),

  // 23. Real Shamani — Glowing white uppercase paired with neon green glowing REGRET
  makeTpl({
    id: "sm-real-shamani",
    name: "Real Shamani",
    usageLabel: "PRO",
    usageCount: 540,
    isProFx: true,
    tagline: "Heavy glowing white paired with radioactive green emphasis",
    layoutMode: "inline",
    wordMode: "highlight-active",
    heroSlot: 0,
    previewLines: ["LIVE WITHOUT REGRET", "", ""],
    previewHighlightWord: "REGRET",
    defaultGlow: 28,
    layers: {
      line1: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 64,
        uppercase: true,
        textColor: "#FFFFFF",
        highlightColor: "#00FF44",
        glowColor: "#00FF44",
        glowOpacity: 0.8,
        glowSpread: 30,
      }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 62, uppercase: true, textColor: "#FFFFFF", highlightColor: "#00FF44" }),
      line3: slot({ fontFamily: "Archivo Black", fontWeight: 800, fontSize: 52, uppercase: true, textColor: "#DCFCE7" }),
    },
  }),

  // 24. Business — Huge pale sage-lime lowercase "business" with tucked white tags
  makeTpl({
    id: "sm-business",
    name: "Business",
    usageLabel: "PRO",
    usageCount: 830,
    isProFx: true,
    tagline: "Oversized sage-lime editorial overlap with crisp white tags",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["Build your", "business", "from anywhere"],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 44, textColor: "#FFFFFF", align: "left", overlapOffsetY: 22 }),
      line2: slot({
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 120,
        textColor: "#DDF99B",
        letterSpacing: -5,
        lineHeight: 0.8,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 42, textColor: "#FFFFFF", align: "right", overlapOffsetY: -18 }),
    },
  }),

  // 25. Tokyo — Ultra-tight chunky lowercase with royal-blue emphasis word
  makeTpl({
    id: "sm-tokyo",
    name: "Tokyo",
    usageLabel: "478",
    usageCount: 478,
    tagline: "Chunky tight-stacked lowercase with vibrant royal-blue word",
    layoutMode: "stack3",
    wordMode: "highlight-active",
    heroSlot: 1,
    previewLines: ["the right", "words win", "hearts"],
    previewHighlightWord: "words",
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 82, textColor: "#FFFFFF", highlightColor: "#3B82F6", lineHeight: 0.8, letterSpacing: -3 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 82, textColor: "#FFFFFF", highlightColor: "#3B82F6", lineHeight: 0.8, letterSpacing: -3, glowColor: "#3B82F6", glowOpacity: 0.4, glowSpread: 16 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 900, fontSize: 82, textColor: "#FFFFFF", highlightColor: "#3B82F6", lineHeight: 0.8, letterSpacing: -3 }),
    },
  }),

  // 26. Ink Card — Pure white card with ink-black spoken / muted-gray unspoken
  makeTpl({
    id: "sm-ink-card",
    name: "Ink Card",
    usageLabel: "287",
    usageCount: 287,
    tagline: "Crisp white card with gray-to-black ink word fill",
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

  // 27. Elite — Small wide white uppercase over warm yellow bold hero
  makeTpl({
    id: "sm-elite",
    name: "Elite",
    usageLabel: "320",
    usageCount: 320,
    isNew: true,
    tagline: "Clean wide white line over bold warm-gold display",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["WHAT NOBODY TELLS", "YOU ABOUT MONEY", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 42, uppercase: true, letterSpacing: 3, textColor: "#FFFFFF" }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 78, uppercase: true, textColor: "#EAB308", gradient: { angle: 180, stops: [{ offset: 0, color: "#FDE047" }, { offset: 1, color: "#CA8A04" }] }, glowColor: "#EAB308", glowOpacity: 0.35, glowSpread: 16 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 40, textColor: "#FEF08A" }),
    },
  }),

  // 28. Focus — Solid royal-blue block with chromatic cyan/magenta edge tint
  makeTpl({
    id: "sm-focus",
    name: "Focus",
    usageLabel: "920",
    usageCount: 920,
    tagline: "Solid electric blue block with bold chromatic white headline",
    layoutMode: "card",
    boxStyle: "focus-blue",
    specialFx: "chromatic-focus",
    heroSlot: 0,
    previewLines: ["FOCUS", "", ""],
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 102, uppercase: true, letterSpacing: 1, textColor: "#FFFFFF", shadowOpacity: 0.25 }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 56, uppercase: true, textColor: "#DBEAFE" }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 700, fontSize: 44, uppercase: true, textColor: "#BFDBFE" }),
    },
  }),

  // 29. Afterglow — Warm yellow-green bold uppercase over tiny white script sub-line
  makeTpl({
    id: "sm-afterglow",
    name: "Afterglow",
    usageLabel: "364",
    usageCount: 364,
    tagline: "Bright lemon-yellow display over crisp tight white sub-line",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["BIG DREAMS WIN", "make it happen", ""],
    defaultGlow: 22,
    layers: {
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 82, uppercase: true, textColor: "#F5FF33", glowColor: "#FACC15", glowOpacity: 0.5, glowSpread: 22, lineHeight: 0.9 }),
      line2: slot({ fontFamily: "Lobster", fontWeight: 400, fontSize: 48, textColor: "#FFFFFF", overlapOffsetY: -6 }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 500, fontSize: 40, italic: true, textColor: "#E2E8F0" }),
    },
  }),

  // 30. Transparent — Giant mint-lime-to-white soft gradient lowercase "business"
  makeTpl({
    id: "sm-transparent",
    name: "Transparent",
    usageLabel: "PRO",
    usageCount: 620,
    isProFx: true,
    tagline: "Giant mint-lime-to-white gradient lowercase display",
    layoutMode: "stack2",
    heroSlot: 0,
    previewLines: ["business", "", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 700,
        fontSize: 120,
        textColor: "#D8F999",
        letterSpacing: -5,
        gradient: {
          angle: 145,
          stops: [
            { offset: 0, color: "#B8F25C" },
            { offset: 0.6, color: "#ECFCCB" },
            { offset: 1, color: "#FFFFFF" },
          ],
        },
        shadowOpacity: 0.5,
        shadowSoftness: 16,
      }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 64, textColor: "#ECFCCB" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 48, textColor: "#FFFFFF" }),
    },
  }),

  // 31. Trendy 2 — Giant golden-yellow BUILD framed top-left & bottom-right
  makeTpl({
    id: "sm-trendy-2",
    name: "Trendy 2",
    usageLabel: "610",
    usageCount: 610,
    tagline: "Colossal golden yellow centerpiece framed left & right",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["how we", "BUILD", "a dream brand"],
    defaultGlow: 18,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 46, textColor: "#FFFFFF", align: "left", overlapOffsetY: 16 }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 128,
        uppercase: true,
        lineHeight: 0.84,
        textColor: "#FFE600",
        gradient: {
          angle: 180,
          stops: [
            { offset: 0, color: "#FFF380" },
            { offset: 0.6, color: "#FACC15" },
            { offset: 1, color: "#F59E0B" },
          ],
        },
        glowColor: "#F59E0B",
        glowOpacity: 0.45,
        glowSpread: 22,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 42, textColor: "#FFFFFF", align: "right", overlapOffsetY: -14 }),
    },
  }),

  // 32. Viral — Gold-amber 3D metallic BRAIN framed by heavy italic white
  makeTpl({
    id: "sm-viral",
    name: "Viral",
    usageLabel: "601",
    usageCount: 601,
    tagline: "Metallic gold-orange 3D hero framed by bold italic white",
    layoutMode: "stack3",
    heroSlot: 1,
    previewLines: ["your", "BRAIN", "loves stories"],
    defaultGlow: 20,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 54, italic: true, textColor: "#FFFFFF", overlapOffsetY: 14 }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 118,
        uppercase: true,
        lineHeight: 0.84,
        textColor: "#F59E0B",
        gradient: {
          angle: 180,
          stops: [
            { offset: 0, color: "#FFF566" },
            { offset: 0.55, color: "#F59E0B" },
            { offset: 1, color: "#B45309" },
          ],
        },
        glowColor: "#F59E0B",
        glowOpacity: 0.48,
        glowSpread: 22,
        shadowColor: "#2C1200",
        shadowLength: 8,
        shineEnabled: true,
        shineIntensity: 0.78,
      }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 50, italic: true, textColor: "#FFFFFF", overlapOffsetY: -10 }),
    },
  }),

  // 33. Spotlight — Sky-blue FUTURE with asymmetric white lead & tail
  makeTpl({
    id: "sm-spotlight",
    name: "Spotlight",
    usageLabel: "331",
    usageCount: 331,
    tagline: "Sky-blue display hero with asymmetric white lead & tail",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["Welcome to the", "FUTURE", "of video"],
    defaultGlow: 22,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 44, textColor: "#FFFFFF", align: "left", overlapOffsetY: 10 }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 108,
        uppercase: true,
        lineHeight: 0.86,
        textColor: "#6DB6FF",
        glowColor: "#60A5FA",
        glowOpacity: 0.58,
        glowSpread: 24,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 44, textColor: "#FFFFFF", align: "right", overlapOffsetY: -10 }),
    },
  }),

  // 34. Green Pop — Bold white geometric uppercase with neon green emphasis
  makeTpl({
    id: "sm-green-pop",
    name: "Green Pop",
    usageLabel: "530",
    usageCount: 530,
    tagline: "Crisp geometric bold white with vibrant green punch word",
    layoutMode: "inline",
    wordMode: "highlight-active",
    heroSlot: 0,
    previewLines: ["OWN THE MOMENT.", "", ""],
    previewHighlightWord: "MOMENT.",
    defaultGlow: 16,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 70, uppercase: true, textColor: "#FFFFFF", highlightColor: "#18E03A", glowColor: "#18E03A", glowOpacity: 0.45, glowSpread: 18 }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 64, uppercase: true, textColor: "#FFFFFF", highlightColor: "#18E03A" }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 52, uppercase: true, textColor: "#DCFCE7" }),
    },
  }),

  // 35. Duo — Clean regular white lowercase over ultra-heavy wide white uppercase
  makeTpl({
    id: "sm-duo",
    name: "Duo",
    usageLabel: "253",
    usageCount: 253,
    tagline: "Minimal white lowercase stacked tightly over bold display",
    layoutMode: "stack2",
    heroSlot: 1,
    previewLines: ["this is your", "BIG DAY", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 500, fontSize: 60, textColor: "#FFFFFF", lineHeight: 0.92 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 112, uppercase: true, lineHeight: 0.85, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 42, textColor: "#E4E4E7" }),
    },
  }),

  // 36. Glass — Dark translucent frosted pill over blue/green/amber aurora mesh
  makeTpl({
    id: "sm-glass",
    name: "Glass",
    usageLabel: "211",
    usageCount: 211,
    tagline: "Dark frosted Apple glass pill over ambient aurora glow",
    layoutMode: "card",
    boxStyle: "glass",
    heroSlot: 0,
    previewLines: ["clear as glass", "", ""],
    defaultGlow: 16,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 72, textColor: "#FFFFFF", letterSpacing: -2, shadowOpacity: 0.3 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 600, fontSize: 54, textColor: "#E0F2FE" }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 600, fontSize: 42, textColor: "#BAE6FD" }),
    },
  }),

  // 37. Simple — Tall ultra-condensed uppercase with bright lime-green accent
  makeTpl({
    id: "sm-simple",
    name: "Simple",
    usageLabel: "880",
    usageCount: 880,
    tagline: "Tall clean Anton uppercase with bright lime-green emphasis",
    layoutMode: "inline",
    wordMode: "highlight-active",
    heroSlot: 0,
    previewLines: ["TURN UP THE ENERGY.", "", ""],
    previewHighlightWord: "ENERGY.",
    defaultGlow: 12,
    layers: {
      line1: slot({ fontFamily: "Anton", fontWeight: 400, fontSize: 92, uppercase: true, letterSpacing: 1, textColor: "#FFFFFF", highlightColor: "#55D633" }),
      line2: slot({ fontFamily: "Anton", fontWeight: 400, fontSize: 82, uppercase: true, letterSpacing: 1, textColor: "#FFFFFF", highlightColor: "#55D633" }),
      line3: slot({ fontFamily: "Anton", fontWeight: 400, fontSize: 68, uppercase: true, letterSpacing: 1, textColor: "#DCFCE7" }),
    },
  }),

  // 38. Podcast — Left-aligned 3-tier heavy lockup with muted slate kicker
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
      line1: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 46, uppercase: true, textColor: "#FFFFFF", align: "left", lineHeight: 0.92 }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 112, uppercase: true, textColor: "#FFFFFF", align: "left", lineHeight: 0.86 }),
      line3: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 40, uppercase: true, textColor: "#555E6D", align: "left", lineHeight: 0.95 }),
    },
  }),

  // 39. After Edit — Tall vivid purple-to-lavender metallic gradient "keyframe"
  makeTpl({
    id: "sm-after-edit",
    name: "After Edit",
    usageLabel: "226",
    usageCount: 226,
    isProFx: true,
    tagline: "Tall electric-purple metallic gradient framed by italic tags",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["this one small", "keyframe", "brings it alive"],
    defaultGlow: 26,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 40, italic: true, textColor: "#FFFFFF", align: "left", overlapOffsetY: 12 }),
      line2: slot({
        fontFamily: "Anton",
        fontWeight: 400,
        fontSize: 122,
        textColor: "#A855F7",
        lineHeight: 0.85,
        gradient: {
          angle: 110,
          stops: [
            { offset: 0, color: "#6D28D9" },
            { offset: 0.5, color: "#E9D5FF" },
            { offset: 1, color: "#7E22CE" },
          ],
        },
        glowColor: "#A855F7",
        glowOpacity: 0.6,
        glowSpread: 26,
        shineEnabled: true,
        shineIntensity: 0.78,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 40, italic: true, textColor: "#FFFFFF", align: "right", overlapOffsetY: -10 }),
    },
  }),

  // 40. Foodie — Wild expressive yellow street-marker brush uppercase
  makeTpl({
    id: "sm-foodie",
    name: "Foodie",
    usageLabel: "460",
    usageCount: 460,
    tagline: "Expressive street-marker handwritten brush uppercase",
    layoutMode: "inline",
    heroSlot: 0,
    previewLines: ["TASTY", "", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Rock Salt", fontWeight: 400, fontSize: 88, uppercase: true, textColor: "#FACC15", glowColor: "#F59E0B", glowOpacity: 0.35, glowSpread: 16 }),
      line2: slot({ fontFamily: "Permanent Marker", fontWeight: 400, fontSize: 76, uppercase: true, textColor: "#FFFFFF" }),
      line3: slot({ fontFamily: "Caveat", fontWeight: 700, fontSize: 64, textColor: "#FDE047" }),
    },
  }),

  // 41. Marker — Slightly skewed solid royal-blue highlighter stroke bars
  makeTpl({
    id: "sm-marker",
    name: "Marker",
    usageLabel: "780",
    usageCount: 780,
    tagline: "Skewed royal-blue highlighter bars wiping behind each line",
    layoutMode: "stack2",
    boxStyle: "marker-stroke",
    heroSlot: 0,
    previewLines: ["Underline what", "matters most.", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 68, textColor: "#FFFFFF", shadowOpacity: 0.25 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 68, textColor: "#FFFFFF", shadowOpacity: 0.25 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 52, textColor: "#E0F2FE" }),
    },
  }),

  // 42. Creative — Deep forest-green rounded pill with thin crisp white border
  makeTpl({
    id: "sm-creative",
    name: "Creative",
    usageLabel: "510",
    usageCount: 510,
    tagline: "Forest-green rounded pill with crisp border & cream-gold text",
    layoutMode: "card",
    boxStyle: "creative-green",
    heroSlot: 0,
    previewLines: ["Design your story", "", ""],
    defaultGlow: 10,
    layers: {
      line1: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 700, fontSize: 66, textColor: "#FEF08A", shadowOpacity: 0.3 }),
      line2: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 52, textColor: "#DCFCE7" }),
      line3: slot({ fontFamily: "Plus Jakarta Sans", fontWeight: 600, fontSize: 44, textColor: "#BBF7D0" }),
    },
  }),

  // 43. Frame Pop — Lime-yellow wireframe bounding box with extended crosshair grid lines
  makeTpl({
    id: "sm-frame-pop",
    name: "Frame Pop",
    usageLabel: "690",
    usageCount: 690,
    tagline: "Wireframe bounding box with extended crosshairs & vertex handles",
    layoutMode: "card",
    boxStyle: "frame-tags",
    heroSlot: 0,
    previewLines: ["1000 FOLLOWERS", "in one week", ""],
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 66, uppercase: true, textColor: "#D9F936", shadowOpacity: 0.8 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 46, textColor: "#FFFFFF", shadowOpacity: 0.8 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 600, fontSize: 38, textColor: "#FEF08A" }),
    },
  }),

  // 44. Gamer — Cyan italic uppercase with thick dark-teal bevel + glow
  makeTpl({
    id: "sm-gamer",
    name: "Gamer",
    usageLabel: "CREATOR",
    usageCount: 920,
    isCreatorFx: true,
    tagline: "Cyan-ice italic uppercase with thick dark-teal 3D bevel",
    layoutMode: "inline",
    specialFx: "extrude-cyan",
    heroSlot: 0,
    previewLines: ["VICTORY", "", ""],
    defaultGlow: 28,
    layers: {
      line1: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 108,
        italic: true,
        uppercase: true,
        textColor: "#00F0FF",
        glowColor: "#00F0FF",
        glowOpacity: 0.65,
        glowSpread: 26,
        strokeWidth: 4,
        strokeColor: "#0A5C66",
        shadowColor: "#042F2E",
        shadowLength: 8,
        shadowSoftness: 0,
        shadowOpacity: 1,
      }),
      line2: slot({ fontFamily: "Archivo Black", fontWeight: 900, fontSize: 76, italic: true, uppercase: true, textColor: "#67E8F9" }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 52, uppercase: true, textColor: "#CFFAFE" }),
    },
  }),

  // 45. Ripple — Active spoken word snaps inside crisp crimson-red pill
  makeTpl({
    id: "sm-ripple",
    name: "Ripple",
    usageLabel: "344",
    usageCount: 344,
    tagline: "Spoken active word snaps inside a vibrant crimson-red pill",
    layoutMode: "stack2",
    boxStyle: "cygle-pill",
    wordMode: "active-pill",
    heroSlot: 0,
    previewLines: ["FOLLOW ALONG WITH", "EVERY WORD", ""],
    previewHighlightWord: "ALONG",
    defaultGlow: 14,
    layers: {
      line1: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 60, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EF0000" }),
      line2: slot({ fontFamily: "Montserrat", fontWeight: 900, fontSize: 62, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EF0000" }),
      line3: slot({ fontFamily: "Montserrat", fontWeight: 800, fontSize: 52, uppercase: true, textColor: "#FFFFFF", highlightColor: "#EF0000" }),
    },
  }),

  // 46. Gaming — White tags framing giant magenta-pink-purple diagonal DROP
  makeTpl({
    id: "sm-gaming",
    name: "Gaming",
    usageLabel: "472",
    usageCount: 472,
    tagline: "Giant magenta-purple diagonal gradient with white tags",
    layoutMode: "eyebrow-hero",
    heroSlot: 1,
    previewLines: ["The biggest", "DROP", "of the year"],
    defaultGlow: 26,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 44, textColor: "#FFFFFF", align: "left", overlapOffsetY: 12 }),
      line2: slot({
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 126,
        italic: true,
        uppercase: true,
        lineHeight: 0.85,
        textColor: "#E879F9",
        gradient: {
          angle: 135,
          stops: [
            { offset: 0, color: "#FBCFE8" },
            { offset: 0.45, color: "#C084FC" },
            { offset: 1, color: "#7E22CE" },
          ],
        },
        glowColor: "#C026D3",
        glowOpacity: 0.55,
        glowSpread: 26,
        shadowColor: "#1F082A",
        shadowLength: 8,
      }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 44, textColor: "#FFFFFF", align: "right", overlapOffsetY: -10 }),
    },
  }),

  // 47. Skyline — Stair-stepped editorial magazine word collage
  makeTpl({
    id: "sm-skyline",
    name: "Skyline",
    usageLabel: "222",
    usageCount: 222,
    tagline: "Stair-stepped editorial collage mixing condensed & tight sans",
    layoutMode: "stair",
    heroSlot: 1,
    previewLines: ["Digital", "Industries", "touch with"],
    defaultGlow: 8,
    layers: {
      line1: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 64, textColor: "#FFFFFF", align: "center", lineHeight: 0.84, letterSpacing: -2 }),
      line2: slot({ fontFamily: "Poppins", fontWeight: 700, fontSize: 70, textColor: "#F8FAFC", align: "center", lineHeight: 0.84, letterSpacing: -2 }),
      line3: slot({ fontFamily: "Poppins", fontWeight: 800, fontSize: 58, textColor: "#FFFFFF", align: "left", lineHeight: 0.88, letterSpacing: -2 }),
    },
  }),
];

const LEGACY_MAP: Record<string, string> = {
  "st-afterglow": "sm-afterglow",
  "st-pure-art": "sm-gap-cut",
  "st-blueberry": "sm-blueberry",
  "st-real-estate": "sm-real-estate",
  "st-blue-card": "sm-blue-card",
  "st-fire": "sm-fire",
  "st-trendy-2": "sm-trendy-2",
  "st-transparent": "sm-transparent",
  "sm-blue-cool": "sm-blue-card",
  "sm-cap-cut": "sm-gap-cut",
  "sm-swamy-trendy": "sm-bouncy-trendy",
  "sm-neon-edit": "sm-new-delhi",
  "sm-rich-toker": "sm-risk-taker",
  "sm-lava-glow": "sm-aura-glow",
  "sm-red-diamond": "sm-real-shamani",
  "sm-deo": "sm-duo",
  "sm-frame-tags": "sm-frame-pop",
  "sm-cygle": "sm-ripple",
  "sm-stylist": "sm-skyline",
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
    highlightColor: user.highlightColor ?? base.highlightColor ?? style.highlightColor ?? "#EF4444",
    bgColor: user.bgColor ?? base.bgColor ?? (style.bgOpacity > 0 ? style.bgColor : "transparent"),
    bgOpacity: user.bgOpacity ?? base.bgOpacity ?? 0,
    italic: user.italic ?? base.italic ?? false,
    underline: user.underline ?? base.underline ?? false,
    uppercase: user.uppercase ?? base.uppercase ?? false,
    align: user.align ?? base.align ?? "center",
    lineHeight: user.lineHeight ?? base.lineHeight ?? 0.95,
    wordSpacing: user.wordSpacing ?? base.wordSpacing ?? style.wordSpacing ?? 0,
    letterSpacing: user.letterSpacing ?? base.letterSpacing ?? 0,
    glowColor: user.glowColor ?? base.glowColor,
    glowOpacity: user.glowOpacity ?? base.glowOpacity ?? 0.42,
    glowSpread: user.glowSpread ?? base.glowSpread ?? 0,
    shadowColor: user.shadowColor ?? base.shadowColor ?? "#000000",
    shadowLength: user.shadowLength ?? base.shadowLength,
    shadowSoftness: user.shadowSoftness ?? base.shadowSoftness,
    shadowOpacity: user.shadowOpacity ?? base.shadowOpacity,
    shineEnabled: user.shineEnabled ?? base.shineEnabled ?? false,
    shineIntensity: user.shineIntensity ?? base.shineIntensity ?? 0.72,
    gradient: base.gradient,
    strokeWidth: base.strokeWidth,
    strokeColor: base.strokeColor,
    overlapOffsetY: base.overlapOffsetY,
    rotateDeg: base.rotateDeg,
  };
}

export function getHeroSlotKey(tpl: MultiLineTemplateDef): LineLayerKey {
  return tpl.heroSlot === 0 ? "line1" : tpl.heroSlot === 2 ? "line3" : "line2";
}

export function getSecondarySlotKey(tpl: MultiLineTemplateDef): LineLayerKey {
  return tpl.heroSlot === 0 ? "line2" : "line1";
}

/**
 * Automatic Phrase-to-Line Mapping:
 * Respects user manual `lineIndex` rows first; otherwise routes emphasized/hero
 * words cleanly into the template's focal hero slot (`line1`, `line2`, or `line3`)
 * so toggling Emphasis in the Captions tab immediately promotes any word to hero tier!
 */
export function assignPhraseToTemplateSlots(
  words: WordItem[],
  tpl: MultiLineTemplateDef,
  maxChars = 18
): Array<{ words: WordItem[]; layerKey: LineLayerKey; isHeroRow: boolean }> {
  if (!words.length) return [];

  const heroKey = getHeroSlotKey(tpl);
  const secKey = getSecondarySlotKey(tpl);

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
    const out: Array<{ words: WordItem[]; layerKey: LineLayerKey; isHeroRow: boolean }> = [];
    for (let i = 0; i <= maxIdx; i++) {
      const rw = map.get(i) ?? [];
      if (!rw.length) continue;
      const lk: LineLayerKey = i === 0 ? "line1" : i === 1 ? "line2" : "line3";
      out.push({ words: rw, layerKey: lk, isHeroRow: i === tpl.heroSlot || rw.some((w) => w.emphasized) });
    }
    return out;
  }

  // Inline / badge-card templates stay single-line (word-level auto-emphasis promotion!)
  if (tpl.layoutMode === "inline" || (tpl.layoutMode === "card" && tpl.boxStyle !== "frame-tags")) {
    return [{ words, layerKey: heroKey, isHeroRow: true }];
  }

  if (words.length === 1) {
    return [{ words, layerKey: words[0].emphasized ? heroKey : secKey, isHeroRow: Boolean(words[0].emphasized) }];
  }

  // If user emphasized specific words inside this phrase, dynamically promote them to the focal hero row!
  const firstEmphIdx = words.findIndex((w) => w.emphasized);
  if (firstEmphIdx !== -1) {
    let lastEmphIdx = firstEmphIdx;
    while (lastEmphIdx + 1 < words.length && words[lastEmphIdx + 1].emphasized) {
      lastEmphIdx++;
    }
    const before = words.slice(0, firstEmphIdx);
    const heroRun = words.slice(firstEmphIdx, lastEmphIdx + 1);
    const after = words.slice(lastEmphIdx + 1);
    const result: Array<{ words: WordItem[]; layerKey: LineLayerKey; isHeroRow: boolean }> = [];
    if (before.length) result.push({ words: before, layerKey: secKey === heroKey ? "line1" : secKey, isHeroRow: false });
    result.push({ words: heroRun, layerKey: heroKey, isHeroRow: true });
    if (after.length) result.push({ words: after, layerKey: heroKey === "line3" ? "line2" : "line3", isHeroRow: false });
    return result;
  }

  const wants3 =
    tpl.layoutMode === "stack3" ||
    tpl.layoutMode === "eyebrow-hero" ||
    tpl.layoutMode === "tilted" ||
    tpl.layoutMode === "stair" ||
    (tpl.layoutMode === "overlap" && words.length >= 3);

  if (wants3 && words.length >= 3) {
    const leadCount = words.length >= 5 ? 2 : 1;
    const heroCount = words.length >= 6 ? 2 : 1;
    const r0 = words.slice(0, leadCount);
    const r1 = words.slice(leadCount, leadCount + heroCount);
    const r2 = words.slice(leadCount + heroCount);
    const rows: Array<{ words: WordItem[]; layerKey: LineLayerKey; isHeroRow: boolean }> = [];
    if (r0.length) rows.push({ words: r0, layerKey: "line1", isHeroRow: tpl.heroSlot === 0 });
    if (r1.length) rows.push({ words: r1, layerKey: "line2", isHeroRow: tpl.heroSlot === 1 });
    if (r2.length) rows.push({ words: r2, layerKey: "line3", isHeroRow: tpl.heroSlot === 2 });
    return rows;
  }

  if (tpl.heroSlot === 0) {
    const cut = Math.max(1, Math.min(words.length - 1, Math.ceil(words.length * 0.45)));
    return [
      { words: words.slice(0, cut), layerKey: "line1", isHeroRow: true },
      { words: words.slice(cut), layerKey: "line2", isHeroRow: false },
    ];
  }
  const split = Math.ceil(words.length * 0.55);
  const r0 = words.slice(0, split);
  const maxCheck = r0.map((w) => w.text).join(" ").length > maxChars + 10 ? Math.max(1, Math.floor(words.length / 2)) : split;
  const out: Array<{ words: WordItem[]; layerKey: LineLayerKey; isHeroRow: boolean }> = [
    { words: words.slice(0, maxCheck), layerKey: "line1", isHeroRow: false },
    { words: words.slice(maxCheck), layerKey: "line2", isHeroRow: true },
  ];
  return out.filter((r) => r.words.length > 0);
}
