export type FluxoTemplateId =
  | "fc-lyrical-pop"
  | "fc-center-script"
  | "fc-script-lessons"
  | "fc-hand-wiggle"
  | "fc-hand-underline"
  | "fc-red-signature"
  | "fc-glow-caps"
  | "fc-italic-glow"
  | "fc-mint-pop"
  | "fc-paper-tags"
  | "fc-ekdam"
  | "fc-kinetic-stack"
  | "fc-trio-lockup"
  | "fc-neon-script"
  | "fc-zyada"
  | "fc-magazine"
  | "fc-felt-forever"
  | "fc-editorial-justify"
  | "fc-back-green"
  | "fc-yellow-signature";

export interface FluxoTemplateMeta {
  id: FluxoTemplateId;
  name: string;
  isNew?: boolean;
  cardGlow: string;
  fontFamily: string;
  secondaryFont?: string;
  textColor: string;
  highlightColor: string;
  textTransform: "uppercase" | "lowercase" | "none";
  wordsPerLine: number;
  defaultGlow: number;
  defaultSample: string[];
}

export const FLUXO_TEMPLATES: FluxoTemplateMeta[] = [
  {
    id: "fc-lyrical-pop",
    name: "Lyrical Pop",
    isNew: true,
    cardGlow: "radial-gradient(circle at 50% 85%, rgba(168, 85, 247, 0.28), rgba(24, 16, 36, 0.85) 55%, #0c0c12 100%)",
    fontFamily: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "lowercase",
    wordsPerLine: 4,
    defaultGlow: 10,
    defaultSample: ["zaroorat", "hi", "nahi", "hai."],
  },
  {
    id: "fc-center-script",
    name: "Center Script",
    isNew: true,
    cardGlow: "radial-gradient(circle at 50% 30%, rgba(20, 184, 166, 0.28), rgba(10, 26, 34, 0.9) 55%, #08090c 100%)",
    fontFamily: "Inter",
    secondaryFont: "Caveat",
    textColor: "#FFFFFF",
    highlightColor: "#EF233C",
    textTransform: "lowercase",
    wordsPerLine: 4,
    defaultGlow: 16,
    defaultSample: ["tum", "ek", "video", "banao"],
  },
  {
    id: "fc-script-lessons",
    name: "Script Lessons",
    isNew: true,
    cardGlow: "radial-gradient(circle at 50% 25%, rgba(161, 161, 170, 0.28), rgba(24, 24, 28, 0.92) 55%, #0a0a0c 100%)",
    fontFamily: "Bebas Neue",
    secondaryFont: "Pinyon Script",
    textColor: "#FFFFFF",
    highlightColor: "#EF233C",
    textTransform: "uppercase",
    wordsPerLine: 4,
    defaultGlow: 14,
    defaultSample: ["Are", "THE", "REAL", "LESSONS"],
  },
  {
    id: "fc-hand-wiggle",
    name: "Hand Wiggle",
    isNew: true,
    cardGlow: "radial-gradient(circle at 50% 28%, rgba(20, 184, 166, 0.24), rgba(12, 22, 24, 0.92) 55%, #080a0b 100%)",
    fontFamily: "Caveat",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "lowercase",
    wordsPerLine: 3,
    defaultGlow: 8,
    defaultSample: ["salpie", "algorithm", "views"],
  },
  {
    id: "fc-hand-underline",
    name: "Hand Underline",
    isNew: true,
    cardGlow: "radial-gradient(circle at 50% 70%, rgba(190, 24, 93, 0.24), rgba(22, 12, 34, 0.92) 55%, #0a0810 100%)",
    fontFamily: "Caveat",
    textColor: "#FFFFFF",
    highlightColor: "#EF4444",
    textTransform: "lowercase",
    wordsPerLine: 3,
    defaultGlow: 8,
    defaultSample: ["salpie", "algorithm", "views"],
  },
  {
    id: "fc-red-signature",
    name: "Red Signature",
    isNew: true,
    cardGlow: "radial-gradient(circle at 55% 28%, rgba(79, 70, 229, 0.36), rgba(24, 14, 42, 0.92) 58%, #0a0812 100%)",
    fontFamily: "Anton",
    secondaryFont: "Pinyon Script",
    textColor: "#DC2626",
    highlightColor: "#FFFFFF",
    textTransform: "uppercase",
    wordsPerLine: 4,
    defaultGlow: 16,
    defaultSample: ["BUT", "YOU", "NEED", "TO", "Love Hard"],
  },
  {
    id: "fc-glow-caps",
    name: "Glow Caps",
    isNew: true,
    cardGlow: "radial-gradient(circle at 55% 28%, rgba(20, 184, 166, 0.34), rgba(10, 26, 36, 0.92) 58%, #070b0e 100%)",
    fontFamily: "Montserrat",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "uppercase",
    wordsPerLine: 4,
    defaultGlow: 20,
    defaultSample: ["WHAT", "DO", "YOU", "ALL"],
  },
  {
    id: "fc-italic-glow",
    name: "Italic Glow",
    isNew: true,
    cardGlow: "radial-gradient(circle at 55% 35%, rgba(34, 197, 94, 0.24), rgba(12, 24, 18, 0.92) 58%, #080c09 100%)",
    fontFamily: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "lowercase",
    wordsPerLine: 2,
    defaultGlow: 18,
    defaultSample: ["has", "enough"],
  },
  {
    id: "fc-mint-pop",
    name: "Mint Pop",
    isNew: true,
    cardGlow: "radial-gradient(circle at 55% 40%, rgba(34, 197, 94, 0.28), rgba(10, 28, 20, 0.92) 58%, #070c09 100%)",
    fontFamily: "Anton",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#22C55E",
    textTransform: "lowercase",
    wordsPerLine: 3,
    defaultGlow: 12,
    defaultSample: ["apne", "school", "me"],
  },
  {
    id: "fc-paper-tags",
    name: "Paper Tags",
    isNew: true,
    cardGlow: "radial-gradient(circle at 55% 28%, rgba(79, 70, 229, 0.34), rgba(32, 16, 40, 0.92) 58%, #0c0810 100%)",
    fontFamily: "Plus Jakarta Sans",
    textColor: "#FFFFFF",
    highlightColor: "#A05A38",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 0,
    defaultSample: ["i'm", "back", "with"],
  },
  {
    id: "fc-ekdam",
    name: "Ekdam",
    isNew: false,
    cardGlow: "radial-gradient(circle at 55% 32%, rgba(34, 197, 94, 0.24), rgba(12, 26, 20, 0.92) 58%, #070b08 100%)",
    fontFamily: "Plus Jakarta Sans",
    textColor: "#FFFFFF",
    highlightColor: "#F97316",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    defaultSample: ["So", "Incredibly", "Good"],
  },
  {
    id: "fc-kinetic-stack",
    name: "Kinetic Stack",
    isNew: false,
    cardGlow: "radial-gradient(circle at 55% 35%, rgba(34, 197, 94, 0.22), rgba(10, 24, 16, 0.92) 58%, #070a08 100%)",
    fontFamily: "Anton",
    textColor: "#FFFFFF",
    highlightColor: "#D9F936",
    textTransform: "uppercase",
    wordsPerLine: 3,
    defaultGlow: 10,
    defaultSample: ["PURE", "KINETIC", "ENERGY"],
  },
  {
    id: "fc-trio-lockup",
    name: "Trio Lockup",
    isNew: false,
    cardGlow: "radial-gradient(circle at 50% 25%, rgba(217, 119, 6, 0.28), rgba(32, 24, 10, 0.92) 58%, #0b0906 100%)",
    fontFamily: "Inter",
    secondaryFont: "Caveat",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 10,
    defaultSample: ["just", "Unbelievable", "RIGHT"],
  },
  {
    id: "fc-neon-script",
    name: "Neon Script",
    isNew: false,
    cardGlow: "radial-gradient(circle at 55% 30%, rgba(79, 70, 229, 0.36), rgba(36, 12, 42, 0.92) 58%, #0b0710 100%)",
    fontFamily: "Archivo Black",
    secondaryFont: "Pinyon Script",
    textColor: "#39FF14",
    highlightColor: "#FFFFFF",
    textTransform: "lowercase",
    wordsPerLine: 2,
    defaultGlow: 20,
    defaultSample: ["glowing", "vibes"],
  },
  {
    id: "fc-zyada",
    name: "Zyada",
    isNew: false,
    cardGlow: "radial-gradient(circle at 50% 28%, rgba(217, 119, 6, 0.26), rgba(28, 22, 10, 0.92) 58%, #0a0906 100%)",
    fontFamily: "Archivo Black",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#22C55E",
    textTransform: "uppercase",
    wordsPerLine: 3,
    defaultGlow: 12,
    defaultSample: ["KEEP IT", "HYPER CLEAN"],
  },
  {
    id: "fc-magazine",
    name: "Magazine",
    isNew: false,
    cardGlow: "radial-gradient(circle at 55% 34%, rgba(34, 197, 94, 0.24), rgba(10, 26, 20, 0.92) 58%, #070b09 100%)",
    fontFamily: "Montserrat",
    secondaryFont: "Pinyon Script",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "uppercase",
    wordsPerLine: 3,
    defaultGlow: 10,
    defaultSample: ["And THEN", "EVERYTHING", "just made sense"],
  },
  {
    id: "fc-felt-forever",
    name: "Felt Forever",
    isNew: false,
    cardGlow: "radial-gradient(circle at 50% 26%, rgba(161, 161, 170, 0.30), rgba(26, 26, 30, 0.92) 58%, #09090b 100%)",
    fontFamily: "Pinyon Script",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "none",
    wordsPerLine: 4,
    defaultGlow: 14,
    defaultSample: ["felt", "Forever", "in a moment"],
  },
  {
    id: "fc-editorial-justify",
    name: "Editorial Justify",
    isNew: false,
    cardGlow: "radial-gradient(circle at 50% 24%, rgba(161, 161, 170, 0.28), rgba(24, 24, 28, 0.92) 58%, #0a0a0c 100%)",
    fontFamily: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#FFFFFF",
    textTransform: "none",
    wordsPerLine: 4,
    defaultGlow: 6,
    defaultSample: ["All", "the", "content", "CREATORS"],
  },
  {
    id: "fc-back-green",
    name: "Back Pop",
    isNew: false,
    cardGlow: "radial-gradient(circle at 55% 24%, rgba(168, 85, 247, 0.26), rgba(52, 24, 20, 0.88) 55%, #0c080b 100%)",
    fontFamily: "Archivo Black",
    secondaryFont: "Inter",
    textColor: "#FFFFFF",
    highlightColor: "#22C55E",
    textTransform: "none",
    wordsPerLine: 3,
    defaultGlow: 12,
    defaultSample: ["i'm", "BACK", "with"],
  },
  {
    id: "fc-yellow-signature",
    name: "Yellow Signature",
    isNew: false,
    cardGlow: "radial-gradient(circle at 55% 26%, rgba(168, 85, 247, 0.26), rgba(58, 22, 18, 0.88) 55%, #0c080b 100%)",
    fontFamily: "Anton",
    secondaryFont: "Caveat",
    textColor: "#FDE047",
    highlightColor: "#EF233C",
    textTransform: "uppercase",
    wordsPerLine: 3,
    defaultGlow: 14,
    defaultSample: ["I'M", "BACK", "With"],
  },
];

export function isFluxoTemplate(id: string | undefined | null): id is FluxoTemplateId {
  return Boolean(id && id.startsWith("fc-"));
}
