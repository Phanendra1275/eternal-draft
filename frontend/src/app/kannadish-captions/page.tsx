import React from "react";
import { SeoLandingPage } from "@/components/seo/SeoLandingPage";
import { buildSeoMetadata, type SeoPageConfig } from "@/components/seo/types";

const CONFIG: SeoPageConfig = {
  path: "/kannadish-captions",
  breadcrumbLabel: "Kannadish Captions",
  metaTitle: "Kannadish & Kannada Video Caption Generator (Free in Beta)",
  metaDescription:
    "Create word-timed Kannadish (Romanized Kannada) and clean Unicode Kannada (ಕನ್ನಡ) captions for Reels, Shorts & vlogs. Natural spellings, Auto-Trim, and clean MP4 or SRT export.",
  keywords: [
    "Kannadish video captions",
    "Kannada captions generator",
    "Kannadish Reels subtitles",
    "Romanized Kannada captions",
    "Unicode Kannada subtitles",
    "Kannada SRT generator",
  ],
  appName: "Eternal Draft — Kannadish & Kannada Video Caption Generator",
  eyebrow: "PUBLIC BETA · 100% FREE DURING BETA",
  headlineStart: "Effortless",
  headlineAccent: "Kannadish & Kannada",
  headlineEnd: "captions for every Reel.",
  subtitle:
    "Made for Kannada creators making Reels, Shorts, and vlogs. Get everyday spoken Kannadish spellings, clean Unicode ಕನ್ನಡ rendering with generous vowel and ottakshara clearance, TXTFX and Motion Orbit animations, AI Auto-Trim, and watermark-free MP4 or .SRT export.",
  primaryCtaLabel: "Caption in Kannadish Free",
  primaryCtaHref: "/projects?lang=kannadish",
  secondaryCtaLabel: "View Studio Features",
  secondaryCtaHref: "/#templates",
  trustStats: [
    "Everyday Kannadish + Unicode ಕನ್ನಡ",
    "TXTFX & Motion Orbit animations",
    "Auto-Trim & watermark-free MP4 / .SRT",
  ],
  previewModes: [
    {
      id: "romanized",
      label: "Romanized",
      badge: "Kannadish · ಕನ್ನಡ",
      words: ["ee video", "dalli", "simple", "editing", "tips", "nodona"],
      fontFamily: `"Plus Jakarta Sans", "Inter", sans-serif`,
      textClassName: "text-[38px] font-extrabold leading-[1.2] text-center tracking-tight",
      captionNote: "Everyday spoken Kannadish — 'ee video dalli simple editing tips nodona'.",
      intervalMs: 660,
    },
    {
      id: "native",
      label: "Native",
      badge: "Kannada · ಕನ್ನಡ",
      words: ["ಈ", "ವಿಡಿಯೋದಲ್ಲಿ", "ಸಿಂಪಲ್", "ಎಡಿಟಿಂಗ್", "ಟಿಪ್ಸ್", "ನೋಡೋಣ"],
      fontFamily: `"Noto Sans Kannada", "Tunga", system-ui, sans-serif`,
      textClassName: "text-[34px] font-bold leading-[1.35] text-center tracking-normal",
      captionNote: "Unicode ಕನ್ನಡ with generous line-height (>= 1.15) for vowel & ottakshara clearance.",
      intervalMs: 750,
    },
  ],
  featuresEyebrow: "BUILT FOR KANNADA CREATORS",
  featuresTitle: "Natural spoken Kannadish,",
  featuresAccent: "clean ಕನ್ನಡ script.",
  features: [
    {
      eyebrow: "SPOKEN SPELLINGS",
      title: "Everyday Kannadish viewers actually read",
      body: "Generate natural Romanized Kannada like 'ee video dalli simple editing tips nodona' instead of clunky phonetic output — built for fast-scrolling Reels, Shorts, and Bengaluru creator vlogs.",
    },
    {
      eyebrow: "LOANWORD ACCURACY",
      title: "English tech & creator terms stay intact",
      body: "Keep words like reels, edit, camera, lighting, tips, and subscribe cleanly spelled in English inside Kannada sentences without awkward phonetic detours.",
    },
    {
      eyebrow: "SCRIPT & MOTION",
      title: "Unicode ಕನ್ನಡ safety, TXTFX & Motion Orbit",
      body: "Native Kannada renders with line-height clearance (>= 1.15) so ottaksharas and vowel signs stay sharp across 22 TXTFX presets and Motion Orbit word-level animations.",
    },
    {
      eyebrow: "AUTO-TRIM & EXPORT",
      title: "Silence cuts plus clean MP4 & .SRT export",
      body: "Run AI Auto-Trim to flag long silences and fillers with one-click restore, then export watermark-free 1080p, 2K, or 4K MP4 videos or synced .SRT subtitle files free in Public Beta.",
    },
  ],
  stepsEyebrow: "THREE-STEP FLOW",
  stepsTitle: "Caption Kannada & Kannadish videos right in your browser.",
  steps: [
    {
      num: "01",
      title: "Upload your clip & select Kannadish",
      body: "Drop an MP4, MOV, WebM, MP3, or WAV file, choose Kannadish or Kannada, and set 9:16, 4:5, 1:1, or 16:9 canvas framing.",
    },
    {
      num: "02",
      title: "Refine words, Auto-Trim & style",
      body: "Fix names or slang inline on the timeline, trim dead air with AI Auto-Trim, and customize TXTFX or Motion Orbit animations.",
    },
    {
      num: "03",
      title: "Export clean MP4 or .SRT",
      body: "Download watermark-free 1080p, 2K, or 4K MP4 with BT.709 color accuracy, or grab clean .SRT subtitles for YouTube uploads.",
    },
  ],
  faqs: [
    {
      q: "Does Eternal Draft support everyday spoken Kannadish spellings?",
      a: "Yes. Eternal Draft formats Romanized Kannada naturally — like 'ee video dalli simple editing tips nodona' — rather than stiff textbook transliteration.",
    },
    {
      q: "Will Kannada ottaksharas and vowel signs clip inside animated templates?",
      a: "No. Unicode ಕನ್ನಡ captions render with generous line-height (>= 1.15) so stacked ottaksharas and vowel marks stay crisp and unclipped.",
    },
    {
      q: "Are English tech and creator loanwords preserved in Kannadish?",
      a: "Yes. Common English terms such as editing, camera, tips, reels, and subscribe stay spelled naturally in English inside mixed Kannada speech.",
    },
    {
      q: "Can I use Motion Orbit, TXTFX templates, and Auto-Trim with Kannada videos?",
      a: "Yes. Word-timed Kannadish and Kannada captions work across all 22 TXTFX templates, Motion Orbit animations, and AI Auto-Trim silence and filler removal.",
    },
    {
      q: "Is watermark-free MP4 and .SRT export free during Public Beta?",
      a: "Yes. During Public Beta, Kannadish and Kannada captioning, Auto-Trim, templates, and watermark-free MP4 and .SRT exports are completely free.",
    },
  ],
  ctaEyebrow: "PUBLIC BETA · ZERO WATERMARK",
  ctaTitle: "Bring crisp Kannadish captions",
  ctaAccent: "to your next vlog.",
  ctaBody:
    "Launch the browser studio free during Public Beta with Kannadish, Unicode ಕನ್ನಡ, TXTFX, Motion Orbit, Auto-Trim, and watermark-free MP4 or .SRT export.",
  relatedLinks: [],
};

export const metadata = buildSeoMetadata(CONFIG);

const SAMPLE_PAIRS = [
  {
    context: "Tutorial hook",
    roman: "ee video dalli simple editing tips nodona",
    native: "ಈ ವಿಡಿಯೋದಲ್ಲಿ ಸಿಂಪಲ್ ಎಡಿಟಿಂಗ್ ಟಿಪ್ಸ್ ನೋಡೋಣ",
  },
  {
    context: "Vlog pacing",
    roman: "Bengaluru traffic nalli morning shoot maadidvi",
    native: "ಬೆಂಗಳೂರು ಟ್ರಾಫಿಕ್ ನಲ್ಲಿ ಮಾರ್ನಿಂಗ್ ಶೂಟ್ ಮಾಡಿದ್ವಿ",
  },
  {
    context: "Outro CTA",
    roman: "ee reel ishta aadre like maadi subscribe maadi",
    native: "ಈ ರೀಲ್ ಇಷ್ಟ ಆದ್ರೆ ಲೈಕ್ ಮಾಡಿ ಸಬ್‌ಸ್ಕ್ರೈಬ್ ಮಾಡಿ",
  },
];

export default function KannadishCaptionsPage() {
  const showcase = (
    <section className="space-y-8">
      <div className="space-y-2 max-w-2xl">
        <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
          KANNADISH ↔ ಕನ್ನಡ SIDE-BY-SIDE
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white leading-[1.1]">
          Spoken flow in Roman,{" "}
          <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
            unclipped in ಕನ್ನಡ.
          </span>
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {SAMPLE_PAIRS.map((pair) => (
          <div
            key={pair.context}
            className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-6 space-y-3 shadow-sm dark:shadow-none"
          >
            <div className="font-mono-label text-[10px] uppercase tracking-[0.12em] text-[#0369A1] dark:text-[#38BDF8]">
              {pair.context}
            </div>
            <p className="text-sm font-semibold leading-relaxed text-slate-900 dark:text-white">
              &ldquo;{pair.roman}&rdquo;
            </p>
            <p
              style={{
                fontFamily: `"Noto Sans Kannada", "Tunga", system-ui, sans-serif`,
                lineHeight: 1.5,
              }}
              className="text-sm font-medium text-slate-600 dark:text-zinc-400"
            >
              {pair.native}
            </p>
          </div>
        ))}
      </div>
    </section>
  );

  return <SeoLandingPage config={CONFIG} showcase={showcase} />;
}
