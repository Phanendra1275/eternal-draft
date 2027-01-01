import { getSamsaamTemplate } from "@/lib/samsaamTemplates";
import { LayerStyleOverride, LineLayerKey, StyleConfig } from "@/lib/types";

export type StudioTemplateId =
  | "st-afterglow"
  | "st-pure-art"
  | "st-blueberry"
  | "st-real-estate"
  | "st-blue-card"
  | "st-fire"
  | "st-trendy-2"
  | "st-transparent";

export interface StudioTemplateMeta {
  id: StudioTemplateId;
  name: string;
  usageCount: number;
  isBeta?: boolean;
  tagline: string;
  defaultFontFamily: string;
  defaultFontSize: number;
  textColor: string;
  highlightColor: string;
  textTransform: "uppercase" | "lowercase" | "none";
  defaultXPosition: number;
  defaultYPosition: number;
  defaultAnimationSpeed: number;
  defaultGlow: number;
  defaultLayers: Record<LineLayerKey, LayerStyleOverride>;
}

export const STUDIO_TEMPLATES: StudioTemplateMeta[] = [
  {
    id: "st-afterglow",
    name: "Afterglow",
    usageCount: 364,
    tagline: "Bold golden display over crisp italic sub-line",
    defaultFontFamily: "Archivo Black",
    defaultFontSize: 92,
    textColor: "#FFE135",
    highlightColor: "#FFFFFF",
    textTransform: "uppercase",
    defaultXPosition: 0,
    defaultYPosition: 80,
    defaultAnimationSpeed: 1,
    defaultGlow: 14,
    defaultLayers: {
      line1: {
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 92,
        textColor: "#FFE135",
        highlightColor: "#FFF380",
        uppercase: true,
        italic: false,
        align: "center",
        glowColor: "#FACC15",
        glowOpacity: 0.35,
        glowSpread: 18,
        shadowColor: "#000000",
        shadowOpacity: 0.72,
        shadowLength: 4,
        shadowSoftness: 12,
      },
      line2: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 500,
        fontSize: 54,
        textColor: "#FFFFFF",
        highlightColor: "#FFE135",
        uppercase: false,
        italic: true,
        align: "center",
        glowColor: "#FFFFFF",
        glowOpacity: 0.16,
        glowSpread: 8,
        shadowColor: "#000000",
        shadowOpacity: 0.8,
        shadowLength: 3,
        shadowSoftness: 10,
      },
      line3: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 500,
        fontSize: 44,
        textColor: "#E2E8F0",
        highlightColor: "#FFE135",
        uppercase: false,
        italic: true,
        align: "center",
      },
    },
  },
  {
    id: "st-pure-art",
    name: "Pure Art",
    usageCount: 540,
    isBeta: true,
    tagline: "Spread minimal opener, giant bold hero & lime accent",
    defaultFontFamily: "Poppins",
    defaultFontSize: 108,
    textColor: "#FFFFFF",
    highlightColor: "#D9F936",
    textTransform: "none",
    defaultXPosition: 0,
    defaultYPosition: 78,
    defaultAnimationSpeed: 1,
    defaultGlow: 10,
    defaultLayers: {
      line1: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 600,
        fontSize: 38,
        textColor: "#FFFFFF",
        highlightColor: "#D9F936",
        uppercase: false,
        align: "center",
        letterSpacing: 3,
        shadowColor: "#000000",
        shadowOpacity: 0.7,
        shadowLength: 2,
        shadowSoftness: 8,
      },
      line2: {
        fontFamily: "Poppins",
        fontWeight: 900,
        fontSize: 112,
        textColor: "#FFFFFF",
        highlightColor: "#D9F936",
        uppercase: false,
        align: "center",
        letterSpacing: -3,
        shadowColor: "#000000",
        shadowOpacity: 0.85,
        shadowLength: 5,
        shadowSoftness: 16,
      },
      line3: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 700,
        fontSize: 44,
        textColor: "#D9F936",
        highlightColor: "#FFFFFF",
        uppercase: false,
        italic: false,
        align: "center",
        letterSpacing: -1,
        glowColor: "#A3E635",
        glowOpacity: 0.35,
        glowSpread: 14,
      },
    },
  },
  {
    id: "st-blueberry",
    name: "Blueberry",
    usageCount: 302,
    isBeta: true,
    tagline: "Crisp white lead over electric royal blue headline",
    defaultFontFamily: "Archivo Black",
    defaultFontSize: 98,
    textColor: "#FFFFFF",
    highlightColor: "#4F8BFF",
    textTransform: "none",
    defaultXPosition: 0,
    defaultYPosition: 79,
    defaultAnimationSpeed: 1.05,
    defaultGlow: 16,
    defaultLayers: {
      line1: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 800,
        fontSize: 56,
        textColor: "#FFFFFF",
        highlightColor: "#60A5FA",
        uppercase: false,
        align: "center",
        letterSpacing: -1,
        shadowColor: "#000000",
        shadowOpacity: 0.78,
        shadowLength: 4,
        shadowSoftness: 10,
      },
      line2: {
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 96,
        textColor: "#4F8BFF",
        highlightColor: "#93C5FD",
        uppercase: true,
        align: "center",
        glowColor: "#2563EB",
        glowOpacity: 0.45,
        glowSpread: 20,
        shadowColor: "#0A1A3A",
        shadowOpacity: 0.9,
        shadowLength: 6,
        shadowSoftness: 10,
      },
      line3: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 700,
        fontSize: 44,
        textColor: "#DBEAFE",
        highlightColor: "#4F8BFF",
        align: "center",
      },
    },
  },
  {
    id: "st-real-estate",
    name: "Real Estate",
    usageCount: 377,
    isBeta: true,
    tagline: "Dual-color blue & orange editorial punch hierarchy",
    defaultFontFamily: "Poppins",
    defaultFontSize: 96,
    textColor: "#3B82F6",
    highlightColor: "#F97316",
    textTransform: "lowercase",
    defaultXPosition: 0,
    defaultYPosition: 76,
    defaultAnimationSpeed: 1,
    defaultGlow: 8,
    defaultLayers: {
      line1: {
        fontFamily: "Poppins",
        fontWeight: 800,
        fontSize: 52,
        textColor: "#FFFFFF",
        highlightColor: "#3B82F6",
        uppercase: false,
        align: "center",
        shadowColor: "#000000",
        shadowOpacity: 0.7,
        shadowLength: 3,
        shadowSoftness: 8,
      },
      line2: {
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 98,
        textColor: "#3B82F6",
        highlightColor: "#60A5FA",
        uppercase: false,
        align: "center",
        letterSpacing: -2,
        glowColor: "#2563EB",
        glowOpacity: 0.25,
        glowSpread: 12,
        shadowColor: "#000000",
        shadowOpacity: 0.78,
        shadowLength: 5,
        shadowSoftness: 12,
      },
      line3: {
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 98,
        textColor: "#F97316",
        highlightColor: "#FDBA74",
        uppercase: false,
        align: "center",
        letterSpacing: -2,
        glowColor: "#EA580C",
        glowOpacity: 0.25,
        glowSpread: 12,
        shadowColor: "#000000",
        shadowOpacity: 0.78,
        shadowLength: 5,
        shadowSoftness: 12,
      },
    },
  },
  {
    id: "st-blue-card",
    name: "Blue Card",
    usageCount: 202,
    isBeta: true,
    tagline: "Electric royal-blue italic serif hero framed by minimal white footer",
    defaultFontFamily: "Playfair Display",
    defaultFontSize: 108,
    textColor: "#3B82F6",
    highlightColor: "#FFFFFF",
    textTransform: "none",
    defaultXPosition: 0,
    defaultYPosition: 78,
    defaultAnimationSpeed: 1,
    defaultGlow: 20,
    defaultLayers: {
      line1: {
        fontFamily: "Playfair Display",
        fontWeight: 800,
        fontSize: 108,
        textColor: "#3B82F6",
        highlightColor: "#93C5FD",
        italic: true,
        uppercase: false,
        align: "center",
        letterSpacing: -2,
        glowColor: "#2563EB",
        glowOpacity: 0.48,
        glowSpread: 24,
        shadowColor: "#0A1A3A",
        shadowOpacity: 0.85,
        shadowLength: 5,
        shadowSoftness: 14,
      },
      line2: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 600,
        fontSize: 40,
        textColor: "#FFFFFF",
        highlightColor: "#60A5FA",
        uppercase: false,
        align: "center",
        wordSpacing: 18,
        shadowColor: "#000000",
        shadowOpacity: 0.8,
        shadowLength: 3,
        shadowSoftness: 10,
      },
      line3: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 600,
        fontSize: 36,
        textColor: "#DBEAFE",
        highlightColor: "#3B82F6",
        align: "center",
      },
    },
  },
  {
    id: "st-fire",
    name: "Fire",
    usageCount: 750,
    tagline: "Blazing amber-gold uppercase impact with fiery orange bloom",
    defaultFontFamily: "Archivo Black",
    defaultFontSize: 96,
    textColor: "#FACC15",
    highlightColor: "#F97316",
    textTransform: "uppercase",
    defaultXPosition: 0,
    defaultYPosition: 79,
    defaultAnimationSpeed: 1.05,
    defaultGlow: 24,
    defaultLayers: {
      line1: {
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 94,
        textColor: "#FACC15",
        highlightColor: "#F97316",
        uppercase: true,
        italic: true,
        align: "center",
        glowColor: "#F97316",
        glowOpacity: 0.65,
        glowSpread: 26,
        shadowColor: "#451A03",
        shadowOpacity: 0.9,
        shadowLength: 5,
        shadowSoftness: 14,
        shineEnabled: true,
        shineIntensity: 0.7,
      },
      line2: {
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 72,
        textColor: "#FFFFFF",
        highlightColor: "#FACC15",
        uppercase: true,
        align: "center",
        glowColor: "#F59E0B",
        glowOpacity: 0.4,
        glowSpread: 18,
      },
      line3: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 700,
        fontSize: 44,
        textColor: "#FDE68A",
        highlightColor: "#F97316",
        uppercase: true,
        align: "center",
      },
    },
  },
  {
    id: "st-trendy-2",
    name: "Trendy 2",
    usageCount: 610,
    tagline: "Colossal golden yellow centerpiece framed in crisp white",
    defaultFontFamily: "Archivo Black",
    defaultFontSize: 122,
    textColor: "#FFFFFF",
    highlightColor: "#FFD60A",
    textTransform: "none",
    defaultXPosition: 0,
    defaultYPosition: 78,
    defaultAnimationSpeed: 1.05,
    defaultGlow: 16,
    defaultLayers: {
      line1: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 700,
        fontSize: 44,
        textColor: "#FFFFFF",
        highlightColor: "#FFD60A",
        uppercase: false,
        align: "center",
        shadowColor: "#000000",
        shadowOpacity: 0.78,
        shadowLength: 3,
        shadowSoftness: 8,
      },
      line2: {
        fontFamily: "Archivo Black",
        fontWeight: 900,
        fontSize: 122,
        textColor: "#FFD60A",
        highlightColor: "#FFF380",
        uppercase: true,
        align: "center",
        letterSpacing: -2,
        glowColor: "#F59E0B",
        glowOpacity: 0.4,
        glowSpread: 22,
        shadowColor: "#000000",
        shadowOpacity: 0.85,
        shadowLength: 6,
        shadowSoftness: 16,
        shineEnabled: true,
        shineIntensity: 0.65,
      },
      line3: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 700,
        fontSize: 42,
        textColor: "#FFFFFF",
        highlightColor: "#FFD60A",
        uppercase: false,
        align: "center",
        shadowColor: "#000000",
        shadowOpacity: 0.78,
        shadowLength: 3,
        shadowSoftness: 8,
      },
    },
  },
  {
    id: "st-transparent",
    name: "Transparent",
    usageCount: 289,
    tagline: "Minimal soft cream rounded display with clean legibility",
    defaultFontFamily: "Plus Jakarta Sans",
    defaultFontSize: 90,
    textColor: "#F3F8D8",
    highlightColor: "#FFFFFF",
    textTransform: "lowercase",
    defaultXPosition: 0,
    defaultYPosition: 80,
    defaultAnimationSpeed: 0.95,
    defaultGlow: 4,
    defaultLayers: {
      line1: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 700,
        fontSize: 90,
        textColor: "#F3F8D8",
        highlightColor: "#FFFFFF",
        uppercase: false,
        align: "center",
        letterSpacing: -3,
        shadowColor: "#000000",
        shadowOpacity: 0.45,
        shadowLength: 2,
        shadowSoftness: 14,
      },
      line2: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 600,
        fontSize: 58,
        textColor: "#E5ECD0",
        highlightColor: "#FFFFFF",
        uppercase: false,
        align: "center",
        letterSpacing: -1,
        shadowColor: "#000000",
        shadowOpacity: 0.45,
        shadowLength: 2,
        shadowSoftness: 12,
      },
      line3: {
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 500,
        fontSize: 44,
        textColor: "#D4DCC0",
        highlightColor: "#FFFFFF",
        align: "center",
      },
    },
  },
];

export function isStudioTemplate(id?: string | null): id is StudioTemplateId {
  return Boolean(id && STUDIO_TEMPLATES.some((t) => t.id === id));
}

export function getStudioTemplate(id?: string | null): StudioTemplateMeta | null {
  if (!id) return null;
  return STUDIO_TEMPLATES.find((t) => t.id === id) ?? null;
}

export function getTemplateDisplayName(templateId: string): string {
  const sm = getSamsaamTemplate(templateId);
  if (sm) return sm.name;
  const st = getStudioTemplate(templateId);
  if (st) return st.name;
  if (templateId === "crimson-hero") return "Crimson Hero";
  if (templateId === "motion-orbit") return "Motion Orbit";
  if (templateId.startsWith("txt")) return templateId.toUpperCase();
  if (templateId.startsWith("fc-")) return templateId.replace(/^fc-/, "").replace(/-/g, " ");
  if (templateId.startsWith("pr-")) return templateId.replace(/^pr-/, "").replace(/-/g, " ");
  return templateId;
}

export function mergeLayerStyle(
  tpl: StudioTemplateMeta | null,
  style: StyleConfig,
  layerKey: LineLayerKey
): Required<Pick<LayerStyleOverride, "fontFamily" | "fontWeight" | "fontSize" | "textColor" | "highlightColor" | "align">> &
  LayerStyleOverride {
  const baseLayer = tpl?.defaultLayers[layerKey] ?? {};
  const userLayer = style.layers?.[layerKey] ?? {};
  const defaultSize =
    layerKey === "line1"
      ? tpl?.defaultLayers.line1.fontSize ?? style.fontSize ?? 72
      : layerKey === "line2"
        ? tpl?.defaultLayers.line2.fontSize ?? Math.round((style.fontSize || 72) * 0.65)
        : tpl?.defaultLayers.line3.fontSize ?? Math.round((style.fontSize || 72) * 0.52);

  return {
    ...baseLayer,
    ...userLayer,
    fontFamily: userLayer.fontFamily ?? baseLayer.fontFamily ?? style.fontFamily ?? "Archivo Black",
    fontWeight: userLayer.fontWeight ?? baseLayer.fontWeight ?? style.fontWeight ?? (style.bold === false ? 500 : 800),
    fontSize: userLayer.fontSize ?? baseLayer.fontSize ?? defaultSize,
    textColor: userLayer.textColor ?? baseLayer.textColor ?? style.textColor ?? "#FFFFFF",
    highlightColor: userLayer.highlightColor ?? baseLayer.highlightColor ?? style.highlightColor ?? "#FFE135",
    bgColor: userLayer.bgColor ?? baseLayer.bgColor ?? (style.bgOpacity > 0 ? style.bgColor : "transparent"),
    bgOpacity: userLayer.bgOpacity ?? baseLayer.bgOpacity ?? style.bgOpacity ?? 0,
    italic: userLayer.italic ?? baseLayer.italic ?? style.italic ?? false,
    underline: userLayer.underline ?? baseLayer.underline ?? style.underline ?? false,
    uppercase:
      userLayer.uppercase ??
      baseLayer.uppercase ??
      (style.textTransform === "uppercase" ? true : style.textTransform === "lowercase" ? false : false),
    align: userLayer.align ?? baseLayer.align ?? style.align ?? "center",
    lineHeight: userLayer.lineHeight ?? baseLayer.lineHeight ?? style.lineHeight ?? 1.08,
    wordSpacing: userLayer.wordSpacing ?? baseLayer.wordSpacing ?? style.wordSpacing ?? 0,
    letterSpacing: userLayer.letterSpacing ?? baseLayer.letterSpacing ?? style.letterSpacing ?? 0,
    glowColor: userLayer.glowColor ?? baseLayer.glowColor ?? style.glowColor,
    glowOpacity: userLayer.glowOpacity ?? baseLayer.glowOpacity ?? style.glowOpacity ?? 0.35,
    glowSpread: userLayer.glowSpread ?? baseLayer.glowSpread ?? style.glowSpread ?? style.glowIntensity ?? 12,
    shadowColor: userLayer.shadowColor ?? baseLayer.shadowColor ?? style.shadowColor ?? "#000000",
    shadowLength: userLayer.shadowLength ?? baseLayer.shadowLength ?? style.shadowLength ?? 4,
    shadowSoftness: userLayer.shadowSoftness ?? baseLayer.shadowSoftness ?? style.shadowSoftness ?? style.shadowBlur ?? 12,
    shadowOpacity: userLayer.shadowOpacity ?? baseLayer.shadowOpacity ?? style.shadowOpacity ?? 0.78,
    shineEnabled: userLayer.shineEnabled ?? baseLayer.shineEnabled ?? style.shineEnabled ?? false,
    shineIntensity: userLayer.shineIntensity ?? baseLayer.shineIntensity ?? style.shineIntensity ?? 0.55,
  };
}
