export interface TeluguFontMeta {
  name: string;
  category: "display" | "serif" | "script";
  cssVar?: string;
}

export const TELUGU_FONTS: TeluguFontMeta[] = [
  // Bold / Display / Sans
  { name: "Noto Sans Telugu", category: "display", cssVar: "--font-telugu-noto-sans" },
  { name: "Anek Telugu", category: "display", cssVar: "--font-telugu-anek" },
  { name: "Mandali", category: "display", cssVar: "--font-telugu-mandali" },
  { name: "Ramabhadra", category: "display", cssVar: "--font-telugu-ramabhadra" },
  { name: "NTR", category: "display", cssVar: "--font-telugu-ntr" },
  { name: "Tenali Ramakrishna", category: "display", cssVar: "--font-telugu-tenali" },
  { name: "Hind Guntur", category: "display", cssVar: "--font-telugu-hind-guntur" },
  { name: "Chathura", category: "display", cssVar: "--font-telugu-chathura" },
  // Serif / Traditional / Editorial
  { name: "Noto Serif Telugu", category: "serif", cssVar: "--font-telugu-noto-serif" },
  { name: "Tiro Telugu", category: "serif", cssVar: "--font-telugu-tiro" },
  { name: "Suranna", category: "serif", cssVar: "--font-telugu-suranna" },
  { name: "Peddana", category: "serif", cssVar: "--font-telugu-peddana" },
  { name: "Gidugu", category: "serif", cssVar: "--font-telugu-gidugu" },
  { name: "Ramaraja", category: "serif", cssVar: "--font-telugu-ramaraja" },
  { name: "Timmana", category: "serif", cssVar: "--font-telugu-timmana" },
  { name: "Sree Krushnadevaraya", category: "serif", cssVar: "--font-telugu-sree" },
  { name: "Gurajada", category: "serif", cssVar: "--font-telugu-gurajada" },
  { name: "Lakki Reddy", category: "serif", cssVar: "--font-telugu-lakki" },
  { name: "Mallanna", category: "serif", cssVar: "--font-telugu-mallanna" },
  { name: "Dhurjati", category: "serif", cssVar: "--font-telugu-dhurjati" },
  { name: "Ravi Prakash", category: "serif", cssVar: "--font-telugu-ravi" },
  { name: "Suravaram", category: "serif", cssVar: "--font-telugu-suravaram" },
  // Decorative / Handwritten
  { name: "Ponnala", category: "script", cssVar: "--font-telugu-ponnala" },
  { name: "Akaya Telivigala", category: "script", cssVar: "--font-telugu-akaya" },
  { name: "Sirivennela", category: "script" },
];

export const TELUGU_FONT_MAP = new Map<string, TeluguFontMeta>(
  TELUGU_FONTS.map((f) => [f.name, f])
);

export const DISPLAY_FONTS: string[] = [
  "Anton",
  "Archivo Black",
  "Bebas Neue",
  "Oswald",
  "Montserrat",
  "Poppins",
  "Inter",
  "Plus Jakarta Sans",
  "Baloo 2",
  "Kanit",
  "Urbanist",
  "Syne",
  "Space Grotesk",
  "Unbounded",
  "Fredoka",
  "Bangers",
  "Lilita One",
  "Black Ops One",
  "Bungee",
  "Passion One",
  "Titan One",
  "Luckiest Guy",
  "Alfa Slab One",
  "Abril Fatface",
  "Chakra Petch",
  "Exo 2",
  "Orbitron",
  "Audiowide",
  "Michroma",
  "Rubik",
  "DM Sans",
  "Outfit",
  "Sora",
  "Manrope",
  "Lexend",
  "Barlow Condensed",
  "Teko",
  "Righteous",
  "JetBrains Mono",
  "Fira Code",
  "Space Mono",
  "IBM Plex Mono",
  "Bricolage Grotesque",
  "Chivo",
  "Work Sans",
  "Nunito",
  "Quicksand",
  "Raleway",
  "Titillium Web",
  "Fjalla One",
  "Staatliches",
  "Russo One",
];

export const SCRIPT_FONTS: string[] = [
  "Pacifico",
  "Yellowtail",
  "Caveat",
  "Permanent Marker",
  "Rock Salt",
  "Sedgwick Ave Display",
  "Kaushan Script",
  "Lobster",
  "Lobster Two",
  "Dancing Script",
  "Satisfy",
  "Shadows Into Light",
  "Indie Flower",
  "Architects Daughter",
  "Patrick Hand",
  "Kalam",
  "Pinyon Script",
  "Great Vibes",
  "Alex Brush",
];

export const SERIF_FONTS: string[] = [
  "Playfair Display",
  "Instrument Serif",
  "DM Serif Display",
  "Bodoni Moda",
  "Cinzel",
  "Cinzel Decorative",
  "Cormorant Garamond",
  "Fraunces",
  "Libre Baskerville",
  "Rozha One",
  "Lora",
  "Merriweather",
  "PT Serif",
];

export const CREATOR_FONTS: string[] = [
  ...TELUGU_FONTS.map((f) => f.name),
  ...DISPLAY_FONTS,
  ...SCRIPT_FONTS,
  ...SERIF_FONTS,
];

const TELUGU_REGEX = /[\u0C00-\u0C7F]/;

export function hasTeluguScript(text: string): boolean {
  return TELUGU_REGEX.test(text);
}

export function isTeluguFont(fontName?: string): boolean {
  return Boolean(fontName && TELUGU_FONT_MAP.has(fontName));
}

export function getFontCssStack(fontName: string): string {
  const meta = TELUGU_FONT_MAP.get(fontName);
  if (meta) {
    const fallback = meta.category === "serif" ? "serif" : meta.category === "script" ? "cursive" : "sans-serif";
    return meta.cssVar
      ? `var(${meta.cssVar}), "${meta.name}", "Noto Sans Telugu", ${fallback}`
      : `"${meta.name}", "Noto Sans Telugu", ${fallback}`;
  }
  return `"${fontName}", sans-serif`;
}

export function resolveTeluguAwareFont(
  selectedFont: string | undefined,
  role: "display" | "serif" | "script",
  isTelugu: boolean
): string | null {
  if (!isTelugu) return null;
  if (selectedFont && TELUGU_FONT_MAP.has(selectedFont)) {
    return getFontCssStack(selectedFont);
  }
  if (role === "script") {
    return `var(--font-telugu-ponnala), "Ponnala", var(--font-telugu-akaya), "Akaya Telivigala", "Noto Sans Telugu", cursive`;
  }
  if (role === "serif") {
    return `var(--font-telugu-tiro), "Tiro Telugu", var(--font-telugu-noto-serif), "Noto Serif Telugu", serif`;
  }
  return `var(--font-telugu-ramabhadra), "Ramabhadra", var(--font-telugu-anek), "Anek Telugu", var(--font-telugu-noto-sans), "Noto Sans Telugu", sans-serif`;
}

const loadedFonts = new Set<string>([
  "Inter",
  "Poppins",
  "Montserrat",
  "Bebas Neue",
  "Syne",
  "Space Grotesk",
  "Caveat",
  "Playfair Display",
  ...TELUGU_FONTS.map((f) => f.name),
]);

export function loadGoogleFont(fontFamily: string): void {
  if (typeof document === "undefined" || !fontFamily || loadedFonts.has(fontFamily)) {
    return;
  }
  loadedFonts.add(fontFamily);
  const encoded = encodeURIComponent(fontFamily).replace(/%20/g, "+");
  const isSingleWeightDisplay =
    fontFamily === "Anton" ||
    fontFamily === "Archivo Black" ||
    fontFamily === "Bebas Neue" ||
    fontFamily === "Permanent Marker" ||
    fontFamily === "Rock Salt" ||
    fontFamily === "Pacifico" ||
    fontFamily === "Yellowtail" ||
    fontFamily === "Black Ops One" ||
    fontFamily === "Bungee" ||
    fontFamily === "Titan One" ||
    fontFamily === "Luckiest Guy" ||
    fontFamily === "Alfa Slab One" ||
    fontFamily === "Abril Fatface" ||
    fontFamily === "Lilita One" ||
    fontFamily === "Staatliches" ||
    fontFamily === "Russo One" ||
    fontFamily === "Fjalla One" ||
    fontFamily === "Righteous" ||
    fontFamily === "Sedgwick Ave Display" ||
    fontFamily === "Bangers" ||
    fontFamily === "Rozha One" ||
    fontFamily === "Kaushan Script" ||
    fontFamily === "Lobster" ||
    fontFamily === "Satisfy" ||
    fontFamily === "Great Vibes" ||
    fontFamily === "Alex Brush" ||
    fontFamily === "Pinyon Script" ||
    fontFamily === "Shadows Into Light" ||
    fontFamily === "Indie Flower" ||
    fontFamily === "Architects Daughter" ||
    fontFamily === "Patrick Hand";
  const isItalicOnlySerif = fontFamily === "Instrument Serif" || fontFamily === "DM Serif Display";
  const weights = isItalicOnlySerif
    ? "ital,wght@0,400;1,400"
    : isSingleWeightDisplay
      ? "wght@400"
      : "ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,600;1,700;1,800;1,900";
  const href = `https://fonts.googleapis.com/css2?family=${encoded}:${weights}&display=swap`;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.onerror = () => {
    // Fallback without italic axis if a font lacks italic faces
    const fb = document.createElement("link");
    fb.rel = "stylesheet";
    fb.href = `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
    document.head.appendChild(fb);
  };
  document.head.appendChild(link);
}

const STUDIO_REQUIRED_FONTS = [
  "Archivo Black",
  "Anton",
  "Bebas Neue",
  "Oswald",
  "Montserrat",
  "Poppins",
  "Plus Jakarta Sans",
  "Playfair Display",
  "Instrument Serif",
  "DM Serif Display",
  "Pacifico",
  "Yellowtail",
  "Permanent Marker",
  "Rock Salt",
  "Caveat",
  "Barlow Condensed",
  "Teko",
  "Staatliches",
  "Unbounded",
  "Lilita One",
];

let studioFontsPreloaded = false;
export function preloadAllStudioFonts(): void {
  if (typeof document === "undefined" || studioFontsPreloaded) return;
  studioFontsPreloaded = true;
  STUDIO_REQUIRED_FONTS.forEach((f) => loadGoogleFont(f));
}
