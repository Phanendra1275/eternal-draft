export type PromoTemplateId =
  | "pr-short-form"
  | "pr-viral-edit"
  | "pr-retention"
  | "pr-attention"
  | "pr-glowing-text"
  | "pr-nonstop-feeling"
  | "pr-transitions"
  | "pr-success"
  | "pr-infinite"
  | "pr-preset-ice";

export interface PromoTemplateMeta {
  id: PromoTemplateId;
  name: string;
  fontFamily: string;
  secondaryFont?: string;
  textColor: string;
  highlightColor: string;
  textTransform: "uppercase" | "lowercase" | "none";
  wordsPerLine: number;
  defaultGlow: number;
  sample: [string, string, string?];
}

export const PROMO_TEMPLATES: PromoTemplateMeta[] = [
  {
    id: "pr-short-form",
    name: "Short Form Gold",
    fontFamily: "Archivo Black",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#FACC15",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["The mistake in", "SHORT FORM"],
  },
  {
    id: "pr-viral-edit",
    name: "Viral Edit Neon",
    fontFamily: "Archivo Black",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#A855F7",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["The key to", "VIRAL EDIT"],
  },
  {
    id: "pr-retention",
    name: "Retention Ruby",
    fontFamily: "Playfair Display",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#EF4444",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["The secret of", "Retention"],
  },
  {
    id: "pr-attention",
    name: "Attention Mint",
    fontFamily: "Archivo Black",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#4ADE80",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["The key to", "ATTENTION"],
  },
  {
    id: "pr-glowing-text",
    name: "Glowing Script",
    fontFamily: "Pinyon Script",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#FDBA74",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["Trending", "Glowing Text", ""],
  },
  {
    id: "pr-nonstop-feeling",
    name: "Nonstop Feeling",
    fontFamily: "Anton",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#6EE7B7",
    textTransform: "uppercase",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["NONSTOP", "FEELING"],
  },
  {
    id: "pr-transitions",
    name: "Transitions Violet",
    fontFamily: "Archivo Black",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#A5B4FC",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["The problem with", "TRANSITIONS"],
  },
  {
    id: "pr-success",
    name: "Success Gold",
    fontFamily: "Archivo Black",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#FDE047",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["The problem with", "SUCCESS"],
  },
  {
    id: "pr-infinite",
    name: "Infinite Gradient",
    fontFamily: "Plus Jakarta Sans",
    textColor: "#E879F9",
    highlightColor: "#60A5FA",
    textTransform: "none",
    wordsPerLine: 4,
    defaultGlow: 8,
    sample: ["One thought.", "Infinite Possibilities", ""],
  },
  {
    id: "pr-preset-ice",
    name: "Trending Ice Serif",
    fontFamily: "Playfair Display",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#7DD3FC",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    sample: ["Trending Text", "Preset", ""],
  },
];

export function isPromoTemplate(id: string | undefined | null): id is PromoTemplateId {
  return Boolean(id && id.startsWith("pr-"));
}
