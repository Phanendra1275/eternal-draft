import React from "react";
import { SeoLandingPage } from "@/components/seo/SeoLandingPage";
import { buildSeoMetadata, type SeoPageConfig } from "@/components/seo/types";

const CONFIG: SeoPageConfig = {
  path: "/hindi-hinglish-captions",
  breadcrumbLabel: "Hindi & Hinglish Captions",
  metaTitle: "Hindi & Hinglish AI Video Captions — Eternal Draft",
  metaDescription:
    "Create accurate Hindi (हिन्दी) and Romanized Hinglish captions for Instagram Reels and YouTube Shorts with contextual English loanwords, 22 TXTFX templates, 82 languages, and watermark-free exports up to 4K — free during Public Beta.",
  keywords: [
    "Hinglish captions generator",
    "Hindi video captions",
    "Hindi Reels subtitles",
    "Romanized Hindi captions",
    "Indian language auto captions",
    "Hinglish SRT generator",
  ],
  appName: "Eternal Draft — Hindi & Hinglish AI Video Captions",
  eyebrow: "PUBLIC BETA · 100% FREE DURING BETA",
  headlineStart: "Effortless",
  headlineAccent: "Hindi & Hinglish",
  headlineEnd: "captions that sound natural.",
  subtitle:
    "Stop rewriting awkward auto-translated subtitles by hand. Eternal Draft pairs word-timed Hindi transcription with contextual Hinglish Romanization, keeps English words spelled right, and exports watermark-free up to 4K directly in your browser.",
  primaryCtaLabel: "Caption a Hindi Reel Free",
  primaryCtaHref: "/signup",
  secondaryCtaLabel: "Open Studio",
  secondaryCtaHref: "/projects",
  trustStats: [
    "14 Indian languages (82 total)",
    "22 TXTFX templates",
    "Free watermark-free exports up to 4K",
  ],
  previewModes: [
    {
      id: "hinglish",
      label: "Hinglish",
      badge: "Hinglish · हिन्दी",
      words: ["Aaj", "video", "edit", "karna", "hai", "bhai!"],
      fontFamily: `"Pinyon Script", "Alex Brush", cursive`,
      textClassName: "text-[48px] font-normal leading-none text-center tracking-tight",
      captionNote: "Contextual Hinglish keeps English terms like 'video' and 'edit' natural.",
      intervalMs: 650,
    },
    {
      id: "hindi-native",
      label: "हिन्दी",
      badge: "Hindi · हिन्दी",
      words: ["आज", "वीडियो", "एडिट", "करना", "है", "भाई!"],
      fontFamily: `"Noto Sans Devanagari", "Poppins", "Inter", sans-serif`,
      textClassName: "text-[42px] font-extrabold leading-tight text-center tracking-tight",
      captionNote: "Crisp Devanagari script timed word-by-word for high-retention Reels.",
      intervalMs: 700,
    },
  ],
  featuresEyebrow: "BUILT FOR CODE-SWITCHED SPEECH",
  featuresTitle: "Natural Hinglish,",
  featuresAccent: "not awkward transliteration.",
  features: [
    {
      eyebrow: "CODE-SWITCHING",
      title: "Devanagari and Romanized Hinglish in one studio",
      body: "Switch cleanly between हिन्दी script and conversational Hinglish — ideal for talking-head Reels, tech reviews, podcasts, and comedy skits where speakers blend Hindi and English every sentence.",
    },
    {
      eyebrow: "14 INDIAN LANGUAGES",
      title: "Beyond Hindi — one workflow for India",
      body: "Produce native or Romanized captions across Telugu, Tamil, Malayalam, Kannada, Marathi, Gujarati, Bengali, Punjabi, Urdu, Odia, Assamese, Nepali, and more — 82 languages in total.",
    },
    {
      eyebrow: "INLINE TIMELINE",
      title: "Fix any word & style with 22 TXTFX templates",
      body: "Click any word to jump straight to that moment, double-click to edit slang or brand names inline, trim blocks on the CC timeline, and customize font, colors, glow radius, and speed.",
    },
    {
      eyebrow: "EXPORT",
      title: "Clean 9:16 exports up to 4K & .SRT/.VTT",
      body: "Download watermark-free 1080p Full HD, 2K QHD, or 4K Ultra HD MP4 exports with BT.709 color accuracy, or grab clean .SRT and .VTT subtitle tracks for YouTube uploads.",
    },
  ],
  stepsEyebrow: "THREE-STEP FLOW",
  stepsTitle: "Caption Hindi & Hinglish videos straight in your browser.",
  steps: [
    {
      num: "01",
      title: "Upload your video or audio",
      body: "Drop an MP4, MOV, WebM, MP3, or WAV clip, choose Hindi or Hinglish (or auto-detect), and match 9:16, 4:5, 1:1, or 16:9 framing.",
    },
    {
      num: "02",
      title: "Review, Auto-Trim, and style",
      body: "Tidy up spellings inline, strip dead air or fillers like 'matlab' and 'um' with AI Auto-Trim, and apply any of the 22 TXTFX templates.",
    },
    {
      num: "03",
      title: "Export up to 4K watermark-free",
      body: "Save sharp MP4 video with optional Color Enhance or download clean .SRT and .VTT subtitle files — no desktop install required.",
    },
  ],
  faqs: [
    {
      q: "How does Eternal Draft handle Hinglish mixed with English words?",
      a: "Contextual Romanization keeps natural Hindi-English phrasing intact instead of mangling English words into literal phonetic spellings.",
    },
    {
      q: "Which other Indian languages are supported alongside Hindi?",
      a: "Eternal Draft supports 14 Indian languages (and 82 total), including Telugu/Telugish, Tamil/Tanglish, Malayalam/Manglish, Kannada/Kannadish, Marathi, Gujarati, Bengali, Punjabi, Urdu, Odia, and Assamese.",
    },
    {
      q: "Can I remove filler words like 'matlab' or long pauses automatically?",
      a: "Yes. AI Auto-Trim detects silences via FFmpeg and flags filler words (um, uh, matlab, etc.) plus repeated takes using Gemini so you can approve or restore any cut before exporting.",
    },
    {
      q: "Can I export clean .SRT or .VTT files for YouTube?",
      a: "Yes. Export watermark-free MP4 videos up to 4K or download properly timed .SRT and .VTT subtitle files with one click.",
    },
    {
      q: "Is Hinglish captioning free right now?",
      a: "Yes. During Public Beta, all 82 languages, all 22 TXTFX templates, Auto-Trim, and watermark-free exports up to 4K are unlocked free.",
    },
  ],
  ctaEyebrow: "PUBLIC BETA · ALL 82 LANGUAGES UNLOCKED",
  ctaTitle: "Make every Hindi & Hinglish Reel",
  ctaAccent: "impossible to scroll past.",
  ctaBody:
    "Sign up free during Public Beta to caption, Auto-Trim, style across 22 TXTFX templates, and export watermark-free up to 4K.",
  relatedLinks: [
    {
      href: "/telugu-captions",
      eyebrow: "GUIDE",
      title: "Telugu & Telugish Captions",
      description: "24 preloaded Telugu Google Fonts plus native తెలుగు and Telugish switching.",
    },
    {
      href: "/reels-auto-trim",
      eyebrow: "GUIDE",
      title: "AI Auto-Trim for Reels",
      description: "Cut dead air, filler words, and retakes with one-click restore before export.",
    },
    {
      href: "/",
      eyebrow: "STUDIO",
      title: "All 82 Languages",
      description: "Try the live 20-language previewer directly on the Eternal Draft home page.",
    },
  ],
};

export const metadata = buildSeoMetadata(CONFIG);

const CODE_SWITCH_ROWS = [
  { lang: "Hindi / Hinglish", native: "आज वीडियो एडिट करना है भाई!", roman: "Aaj video edit karna hai bhai!" },
  { lang: "Marathi / Marathish", native: "आज आपण कडक रील बनवूया!", roman: "Aaj aapan kadak reel banvuya!" },
  { lang: "Punjabi / Punjabish", native: "ਅੱਜ ਅਸੀਂ ਘੈਂਟ ਰੀਲ ਬਣਾਵਾਂਗੇ!", roman: "Ajj assi ghaint reel banavange!" },
  { lang: "Gujarati / Gujaratish", native: "આજે આપણે જોરદાર વીડિયો બનાવીશું!", roman: "Aaje aapde jordar video banavshu!" },
  { lang: "Bengali / Bengalish", native: "আজকে আমরা দারুণ ভিডিও বানাবো!", roman: "Aajke amra darun video banabo!" },
  { lang: "Urdu / Roman Urdu", native: "آج ہم بہترین ویڈیو بنائیں گے!", roman: "Aaj hum behtareen video banayenge!" },
];

export default function HindiHinglishCaptionsPage() {
  const showcase = (
    <section className="space-y-8">
      <div className="space-y-2 max-w-2xl">
        <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
          NATIVE ↔ ROMANIZED EXAMPLES
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white leading-[1.1]">
          One studio across{" "}
          <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
            14 Indian languages.
          </span>
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CODE_SWITCH_ROWS.map((row) => (
          <div
            key={row.lang}
            className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 space-y-2.5 shadow-sm dark:shadow-none"
          >
            <div className="font-mono-label text-[10px] uppercase tracking-[0.12em] text-[#0369A1] dark:text-[#38BDF8]">
              {row.lang}
            </div>
            <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug">
              {row.native}
            </div>
            <div className="text-sm font-medium text-slate-600 dark:text-zinc-400">
              {row.roman}
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  return <SeoLandingPage config={CONFIG} showcase={showcase} />;
}
