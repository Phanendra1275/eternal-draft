export interface HomeFaqItem {
  q: string;
  a: string;
}

export const HOME_FAQS: HomeFaqItem[] = [
  {
    q: "How accurate are Desi languages and Telugish / Hinglish captions?",
    a: "Eternal Draft supports 82 languages (14 Indian and 68 international) and pairs speech-to-text alignment with contextual Romanization so natural Telugu, Hindi, Tamil, and other Indian scripts keep accurate spellings while preserving English loanwords.",
  },
  {
    q: "How does AI Auto-Trim work?",
    a: "Eternal Draft detects silences via FFmpeg and flags filler words (um, uh, matlab, etc.) plus repeated takes using Gemini — review any cut and restore it with one click before exporting.",
  },
  {
    q: "Can I edit the transcript or trim caption blocks on the timeline?",
    a: "Yes. Click any word to seek, double-click to fix spelling inline, or drag, trim, split (S), and fill gaps directly on the multi-track CC timeline with full Undo/Redo.",
  },
  {
    q: "What export formats and resolutions are supported?",
    a: "Export 1080p Full HD, 2K QHD, or 4K Ultra HD MP4s with BT.709 color accuracy and optional Color Enhance, or download clean .SRT and .VTT subtitle files.",
  },
  {
    q: "Can I customize the 22 TXTFX templates?",
    a: "Yes — all 22 TXTFX templates let you customize Telugu and Google Fonts, size, primary/highlight hex colors, glow radius, animation speed, and canvas position.",
  },
  {
    q: "Is Eternal Draft really free during Public Beta?",
    a: "Yes. All 82 languages, all 22 TXTFX templates, Auto-Trim, and watermark-free exports up to 4K are unlocked free during Public Beta.",
  },
];
