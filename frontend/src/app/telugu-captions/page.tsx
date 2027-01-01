import React from "react";
import { SeoLandingPage } from "@/components/seo/SeoLandingPage";
import { buildSeoMetadata, type SeoPageConfig } from "@/components/seo/types";

const CONFIG: SeoPageConfig = {
  path: "/telugu-captions",
  breadcrumbLabel: "Telugu Captions",
  metaTitle: "Telugu & Telugish AI Video Captions — Eternal Draft",
  metaDescription:
    "Generate word-timed Telugu (తెలుగు) and Romanized Telugish captions for Instagram Reels and YouTube Shorts with 24 Telugu Google Fonts, 22 TXTFX templates, and watermark-free exports up to 4K — free during Public Beta.",
  keywords: [
    "Telugu video captions",
    "Telugish captions generator",
    "Telugu Reels subtitles",
    "AI Telugu captions online",
    "Telugu Google Fonts captions",
    "Telugu SRT generator",
  ],
  appName: "Eternal Draft — Telugu & Telugish AI Video Captions",
  eyebrow: "PUBLIC BETA · 100% FREE DURING BETA",
  headlineStart: "Word-timed",
  headlineAccent: "Telugu & Telugish",
  headlineEnd: "captions in seconds.",
  subtitle:
    "Built specifically for Telugu creators on Instagram Reels and YouTube Shorts. Switch cleanly between native తెలుగు script and natural Romanized Telugish, style with 24 loaded Telugu Google Fonts and 22 TXTFX templates, and export watermark-free up to 4K right in your browser.",
  primaryCtaLabel: "Caption a Telugu Video Free",
  primaryCtaHref: "/signup",
  secondaryCtaLabel: "Open Studio",
  secondaryCtaHref: "/projects",
  trustStats: [
    "24 built-in Telugu Google Fonts",
    "22 TXTFX templates",
    "Free watermark-free exports up to 4K",
  ],
  previewModes: [
    {
      id: "telugish",
      label: "Telugish",
      badge: "Telugish · తెలుగు",
      words: ["Eroju", "manam", "super", "reel", "cheddam!"],
      fontFamily: `"Pinyon Script", "Alex Brush", cursive`,
      textClassName: "text-[48px] font-normal leading-none text-center tracking-tight",
      captionNote: "Romanized Telugish preserves spoken Telugu rhythm with crisp English loanwords.",
      intervalMs: 700,
    },
    {
      id: "telugu-native",
      label: "తెలుగు",
      badge: "Telugu · తెలుగు",
      words: ["ఈరోజు", "మనం", "సూపర్", "రీల్", "చేద్దాం!"],
      fontFamily: `var(--font-telugu-noto-sans), "Noto Sans Telugu", sans-serif`,
      textClassName: "text-[40px] font-extrabold leading-tight text-center tracking-tight",
      captionNote: "Native తెలుగు rendered directly with Noto Sans Telugu — zero broken conjuncts.",
      intervalMs: 760,
    },
  ],
  featuresEyebrow: "BUILT FOR TELUGU CREATORS",
  featuresTitle: "Native script clarity,",
  featuresAccent: "zero guesswork.",
  features: [
    {
      eyebrow: "SCRIPT SWITCHING",
      title: "Toggle తెలుగు and Telugish cleanly",
      body: "Keep authentic Telugu script for news, cinema, and storytelling edits, or switch to contextual Romanized Telugish for fast-scrolling Reels — preserving English words like 'video', 'budget', or 'edit' naturally.",
    },
    {
      eyebrow: "TYPOGRAPHY",
      title: "24 Telugu Google Fonts preloaded",
      body: "Choose from Noto Sans Telugu, Anek Telugu, Ramabhadra, Mandali, Tiro Telugu, Noto Serif Telugu, and 18 more Google Fonts with clean matras, bold weights, and legible outlines on 9:16 mobile screens.",
    },
    {
      eyebrow: "MOTION & TIMING",
      title: "22 TXTFX templates on a word-level timeline",
      body: "Every spoken word locks to its exact timestamp. Click any word to seek, double-click to fix Telugu spellings inline, split or trim blocks on the CC timeline, and customize highlight colors, glow, and speed.",
    },
    {
      eyebrow: "EXPORT",
      title: "1080p, 2K, 4K MP4 plus .SRT & .VTT",
      body: "Render watermark-free MP4 exports up to 4K Ultra HD with BT.709 color accuracy directly from the web studio, or download clean .SRT and .VTT subtitle files for YouTube and distribution workflows.",
    },
  ],
  stepsEyebrow: "SIMPLE BROWSER WORKFLOW",
  stepsTitle: "From raw Telugu clip to captioned Reel in three steps.",
  steps: [
    {
      num: "01",
      title: "Upload your clip or audio",
      body: "Drop an MP4, MOV, WebM, MP3, or WAV file, select Telugu or Telugish, and pick 9:16, 4:5, 1:1, 16:9, or original aspect ratio.",
    },
    {
      num: "02",
      title: "Refine words & pick a Telugu font",
      body: "Fix names or colloquial slang inline, run AI Auto-Trim to clear pauses and filler words, and apply any of the 22 TXTFX templates.",
    },
    {
      num: "03",
      title: "Export watermark-free up to 4K",
      body: "Export crisp Full HD, 2K, or 4K MP4 with optional Color Enhance, or download clean .SRT and .VTT subtitle files in one click.",
    },
  ],
  faqs: [
    {
      q: "Can Eternal Draft generate both native Telugu script and Telugish captions?",
      a: "Yes. Choose Telugu (తెలుగు) for native script or Telugish (Telugu · Roman) for contextual Romanized captions that keep everyday English loanwords intact.",
    },
    {
      q: "How many Telugu fonts are available inside Eternal Draft?",
      a: "24 Telugu Google Fonts are preloaded inside the studio, including Noto Sans Telugu, Anek Telugu, Ramabhadra, Mandali, Hind Guntur, Noto Serif Telugu, and Tiro Telugu.",
    },
    {
      q: "Can I fix spelling errors in Telugu names or movie dialogues?",
      a: "Yes. Click any word to jump to that exact moment in the video, double-click to edit the spelling inline, or adjust timing blocks directly on the CC timeline with Undo/Redo.",
    },
    {
      q: "Is Telugu caption generation free during Public Beta?",
      a: "Yes. During Public Beta, Telugu and Telugish captions, all 22 TXTFX templates, Auto-Trim, and watermark-free exports up to 4K are unlocked free.",
    },
    {
      q: "Does Eternal Draft work in my browser without installing desktop software?",
      a: "Yes. Everything — transcription, word-level editing, Telugu font styling, Auto-Trim, and MP4/.SRT/.VTT export — runs directly in Eternal Draft's web studio.",
    },
  ],
  ctaEyebrow: "PUBLIC BETA · NO INSTALL REQUIRED",
  ctaTitle: "Style your next Telugu Reel",
  ctaAccent: "in minutes.",
  ctaBody:
    "Create your account and unlock Telugu, Telugish, 24 Telugu Google Fonts, 22 TXTFX templates, and watermark-free exports up to 4K during Public Beta.",
  relatedLinks: [
    {
      href: "/hindi-hinglish-captions",
      eyebrow: "GUIDE",
      title: "Hindi & Hinglish Captions",
      description: "Devanagari and contextual Romanized Hinglish captions built for Indian creators.",
    },
    {
      href: "/reels-auto-trim",
      eyebrow: "GUIDE",
      title: "AI Auto-Trim for Reels",
      description: "Detect silences, filler words, and repeated takes with one-click restore.",
    },
    {
      href: "/",
      eyebrow: "STUDIO",
      title: "All 82 Languages",
      description: "Explore 14 Indian and 68 international languages inside the Eternal Draft studio.",
    },
  ],
};

export const metadata = buildSeoMetadata(CONFIG);

const TELUGU_SPECIMENS = [
  { name: "Noto Sans Telugu", cssVar: "var(--font-telugu-noto-sans)", weight: 800, role: "Crisp Reels default" },
  { name: "Anek Telugu", cssVar: "var(--font-telugu-anek)", weight: 800, role: "Modern bold punch" },
  { name: "Ramabhadra", cssVar: "var(--font-telugu-ramabhadra)", weight: 400, role: "Cinema title energy" },
  { name: "Mandali", cssVar: "var(--font-telugu-mandali)", weight: 400, role: "Clean conversational" },
  { name: "Noto Serif Telugu", cssVar: "var(--font-telugu-noto-serif)", weight: 700, role: "Editorial storytelling" },
  { name: "Tiro Telugu", cssVar: "var(--font-telugu-tiro)", weight: 400, role: "Classic literary serif" },
];

export default function TeluguCaptionsPage() {
  const showcase = (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
            REAL LOADED SPECIMENS · 6 OF 24
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white leading-[1.1]">
            Telugu fonts that render{" "}
            <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
              sharp.
            </span>
          </h2>
        </div>
        <div className="font-mono-label text-[11px] uppercase tracking-[0.1em] text-[#0369A1] dark:text-[#38BDF8]">
          తెలుగు ↔ TELUGISH
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TELUGU_SPECIMENS.map((font) => (
          <div
            key={font.name}
            className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-6 space-y-3 shadow-sm dark:shadow-none"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                {font.name}
              </span>
              <span className="font-mono-label text-[10px] uppercase tracking-[0.08em] text-slate-500 dark:text-zinc-400">
                {font.role}
              </span>
            </div>
            <div
              style={{ fontFamily: `${font.cssVar}, sans-serif`, fontWeight: font.weight }}
              className="text-2xl sm:text-[26px] leading-snug text-slate-900 dark:text-white"
            >
              ఈరోజు సూపర్ రీల్
            </div>
            <div className="font-mono-label text-[11px] text-[#0369A1] dark:text-[#38BDF8]">
              Eroju super reel
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  return <SeoLandingPage config={CONFIG} showcase={showcase} />;
}
