import { ScriptMode } from "./types";

export interface LanguageOption {
  value: string;
  label: string;
  defaultScriptMode: ScriptMode;
  baseLanguage: string;
}

export const CAPTION_LANGUAGE_OPTIONS: LanguageOption[] = [
  { value: "auto", label: "Auto-detect Spoken Language", defaultScriptMode: "original", baseLanguage: "auto" },
  { value: "english", label: "English", defaultScriptMode: "original", baseLanguage: "english" },
  { value: "hindi", label: "Hindi (हिन्दी)", defaultScriptMode: "original", baseLanguage: "hindi" },
  { value: "hinglish", label: "Hinglish (Hindi · Roman)", defaultScriptMode: "romanized", baseLanguage: "hindi" },
  { value: "telugu", label: "Telugu (తెలుగు)", defaultScriptMode: "original", baseLanguage: "telugu" },
  { value: "telugish", label: "Telugish (Telugu · Roman)", defaultScriptMode: "romanized", baseLanguage: "telugu" },
  { value: "tamil", label: "Tamil (தமிழ்)", defaultScriptMode: "original", baseLanguage: "tamil" },
  { value: "tanglish", label: "Tanglish (Tamil · Roman)", defaultScriptMode: "romanized", baseLanguage: "tamil" },
  { value: "kannada", label: "Kannada (ಕನ್ನಡ)", defaultScriptMode: "original", baseLanguage: "kannada" },
  { value: "kannadish", label: "Kannadish (Kannada · Roman)", defaultScriptMode: "romanized", baseLanguage: "kannada" },
  { value: "malayalam", label: "Malayalam (മലയാളം)", defaultScriptMode: "original", baseLanguage: "malayalam" },
  { value: "manglish", label: "Manglish (Malayalam · Roman)", defaultScriptMode: "romanized", baseLanguage: "malayalam" },
  { value: "bengali", label: "Bengali (বাংলা)", defaultScriptMode: "original", baseLanguage: "bengali" },
  { value: "punjabi", label: "Punjabi (ਪੰਜਾਬੀ)", defaultScriptMode: "original", baseLanguage: "punjabi" },
  { value: "gujarati", label: "Gujarati (ગુજરાતી)", defaultScriptMode: "original", baseLanguage: "gujarati" },
  { value: "marathi", label: "Marathi (मराठी)", defaultScriptMode: "original", baseLanguage: "marathi" },
  { value: "spanish", label: "Spanish (Español)", defaultScriptMode: "original", baseLanguage: "spanish" },
  { value: "japanese", label: "Japanese (日本語)", defaultScriptMode: "original", baseLanguage: "japanese" },
];

export const TARGET_TRANSLATION_LANGUAGES = [
  "English",
  "Hindi",
  "Telugu",
  "Tamil",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Spanish",
  "French",
  "German",
  "Japanese",
];

export function resolveLanguagePreset(
  language?: string | null,
  scriptMode?: ScriptMode
): string {
  const norm = (language || "auto").trim().toLowerCase();
  if (scriptMode === "romanized") {
    if (norm === "hindi" || norm === "hi" || norm === "hinglish") return "hinglish";
    if (norm === "telugu" || norm === "te" || norm === "tel" || norm === "telugish") return "telugish";
    if (norm === "tamil" || norm === "ta" || norm === "tanglish") return "tanglish";
    if (norm === "kannada" || norm === "kn" || norm === "kannadish") return "kannadish";
    if (norm === "malayalam" || norm === "ml" || norm === "manglish") return "manglish";
  }
  const match = CAPTION_LANGUAGE_OPTIONS.find((opt) => opt.value === norm);
  if (match) return match.value;
  if (norm === "en") return "english";
  if (norm === "hi") return "hindi";
  if (norm === "te" || norm === "tel") return "telugu";
  if (norm === "ta") return "tamil";
  if (norm === "kn") return "kannada";
  if (norm === "ml") return "malayalam";
  if (norm === "bn") return "bengali";
  if (norm === "pa") return "punjabi";
  if (norm === "gu") return "gujarati";
  if (norm === "mr") return "marathi";
  if (norm === "es") return "spanish";
  if (norm === "ja") return "japanese";
  return "auto";
}
