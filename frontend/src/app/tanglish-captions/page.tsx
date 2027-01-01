import React from "react";
import { SeoLandingPage } from "@/components/seo/SeoLandingPage";
import { buildSeoMetadata, type SeoPageConfig } from "@/components/seo/types";

const CONFIG: SeoPageConfig = {
  path: "/tanglish-captions",
  breadcrumbLabel: "Tanglish Captions",
  metaTitle: "Tanglish & Tamil Video Caption Generator (Free in Beta)",
  metaDescription:
    "Generate millisecond word-timed Tanglish (Romanized Tamil) and Unicode Tamil (தமிழ்) captions for Reels, Shorts & YouTube. English loanwords preserved, zero watermark in Public Beta.",
  keywords: [
    "Tanglish video captions",
    "Tamil captions generator",
    "Tanglish Reels subtitles",
    "Romanized Tamil captions",
    "Unicode Tamil subtitles",
    "Tamil SRT generator",
  ],
  appName: "Eternal Draft — Tanglish & Tamil Video Caption Generator",
  eyebrow: "PUBLIC BETA · 100% FREE DURING BETA",
  headlineStart: "Natural",
  headlineAccent: "Tanglish & Tamil",
  headlineEnd: "captions timed to the word.",
  subtitle:
    "Built for Tamil creators posting daily on Instagram Reels, YouTube Shorts, and YouTube. Keep everyday Chennai creator Tanglish spelling without stiff academic diacritics, switch cleanly to Unicode தமிழ், style with TXTFX and Motion Orbit, and export watermark-free up to 4K.",
  primaryCtaLabel: "Caption in Tanglish Free",
  primaryCtaHref: "/projects?lang=tanglish",
  secondaryCtaLabel: "View Studio Features",
  secondaryCtaHref: "/#templates",
  trustStats: [
    "Conversational Tanglish + Unicode தமிழ்",
    "TXTFX (TXT 01–TXT 08+) & Motion Orbit",
    "Watermark-free 1080p / 2K / 4K & .SRT",
  ],
  previewModes: [
    {
      id: "romanized",
      label: "Romanized",
      badge: "Tanglish · தமிழ்",
      words: ["indha", "video la", "namma", "editing", "trick", "paakalam", "bro"],
      fontFamily: `"Plus Jakarta Sans", "Inter", sans-serif`,
      textClassName: "text-[36px] font-extrabold leading-[1.2] text-center tracking-tight",
      captionNote: "Natural Tanglish — 'indha video la namma editing trick paakalam bro'.",
      intervalMs: 650,
    },
    {
      id: "native",
      label: "Native",
      badge: "Tamil · தமிழ்",
      words: ["இந்த", "வீடியோல", "நம்ம", "எடிட்டிங்", "ட்ரிக்", "பாக்கலாம்", "ப்ரோ"],
      fontFamily: `"Noto Sans Tamil", "Latha", system-ui, sans-serif`,
      textClassName: "text-[34px] font-bold leading-[1.32] text-center tracking-normal",
      captionNote: "Unicode தமிழ் rendered with generous line-height (>= 1.15) for clean vowel marks.",
      intervalMs: 740,
    },
  ],
  featuresEyebrow: "BUILT FOR TAMIL CREATORS",
  featuresTitle: "Chennai creator Tanglish,",
  featuresAccent: "zero textbook stiffness.",
  features: [
    {
      eyebrow: "CONVERSATIONAL SPELLING",
      title: "Natural Tanglish without academic diacritics",
      body: "Instead of rigid transliteration no viewer reads on mobile, Eternal Draft produces natural creator-style Tanglish like 'indha video la namma editing trick paakalam bro' — readable in a split second.",
    },
    {
      eyebrow: "LOANWORD PRESERVATION",
      title: "English creator terms stay spelled right",
      body: "Everyday code-switched words — reels, edit, camera, subscribe, bro — stay cleanly spelled in English alongside spoken Tamil, keeping your hook natural and scroll-stopping.",
    },
    {
      eyebrow: "TEMPLATES & MOTION",
      title: "TXTFX (TXT 01–TXT 08+) & Motion Orbit styling",
      body: "Pair millisecond word timing with 22 TXTFX presets (including TXT 01 through TXT 08) and Motion Orbit animations — customizing fonts, primary/highlight colors, glow, and playback speed.",
    },
    {
      eyebrow: "AUTO-TRIM & EXPORT",
      title: "Filler cuts plus 1080p, 2K, 4K MP4 & .SRT",
      body: "Remove dead air and verbal fillers with AI Auto-Trim, review every cut before export, and download watermark-free 1080p, 2K, or 4K MP4 videos or clean .SRT files during Public Beta.",
    },
  ],
  stepsEyebrow: "THREE-STEP FLOW",
  stepsTitle: "From Tamil clip to Tanglish Reel in minutes.",
  steps: [
    {
      num: "01",
      title: "Upload your clip & pick Tanglish",
      body: "Drop an MP4, MOV, WebM, MP3, or WAV file directly in the studio, select Tanglish or Tamil, and match 9:16, 4:5, 1:1, or 16:9 framing.",
    },
    {
      num: "02",
      title: "Edit inline, Auto-Trim & animate",
      body: "Fix slang or names inline on the word-level timeline, trim filler words or pauses, and apply TXTFX (TXT 01–TXT 08+) or Motion Orbit.",
    },
    {
      num: "03",
      title: "Export watermark-free MP4 or .SRT",
      body: "Render clean 1080p, 2K, or 4K MP4 with BT.709 color accuracy directly in your browser, or export synced .SRT subtitles for YouTube.",
    },
  ],
  faqs: [
    {
      q: "How does Eternal Draft spell Tanglish compared to literal transliteration tools?",
      a: "Eternal Draft uses conversational creator-style Tanglish without stiff academic diacritics, so phrases like 'indha video la namma editing trick paakalam bro' read naturally on Reels and Shorts.",
    },
    {
      q: "Does it preserve English words like reels, edit, camera, subscribe, and bro?",
      a: "Yes. Common English tech and creator loanwords stay intact in standard English spelling while spoken Tamil is cleanly Romanized or rendered in Unicode தமிழ்.",
    },
    {
      q: "Can I switch between Tanglish and Unicode Tamil (தமிழ்) script?",
      a: "Yes. Toggle between Romanized Tanglish and native Unicode தமிழ் script directly in the studio, rendered with comfortable line-height (>= 1.15) so Tamil vowel signs never clip.",
    },
    {
      q: "Which animation styles work with Tanglish captions?",
      a: "All 22 TXTFX templates (including TXT 01 through TXT 08) and Motion Orbit animations support word-timed Tanglish and Tamil captions with customizable colors, fonts, glow, and speed.",
    },
    {
      q: "Are watermark-free 1080p, 2K, 4K MP4 and .SRT exports free during Public Beta?",
      a: "Yes. During Public Beta, Tanglish and Tamil captions, Auto-Trim filler removal, all templates, and watermark-free 1080p, 2K, and 4K MP4 plus .SRT exports are completely free.",
    },
  ],
  ctaEyebrow: "PUBLIC BETA · ZERO WATERMARK",
  ctaTitle: "Caption your next Tamil Reel",
  ctaAccent: "in clean Tanglish.",
  ctaBody:
    "Open the browser studio free during Public Beta with conversational Tanglish, Unicode தமிழ், TXTFX, Motion Orbit, Auto-Trim, and watermark-free exports up to 4K.",
  relatedLinks: [],
};

export const metadata = buildSeoMetadata(CONFIG);

const SAMPLE_PAIRS = [
  {
    context: "Tutorial hook",
    roman: "indha video la namma editing trick paakalam bro",
    native: "இந்த வீடியோல நம்ம எடிட்டிங் ட்ரிக் பாக்கலாம் ப்ரோ",
  },
  {
    context: "Gear review",
    roman: "indha camera low light la semma output tharudhu",
    native: "இந்த கேமரா லோ லைட்ல செம்ம அவுட்புட் தருது",
  },
  {
    context: "Outro CTA",
    roman: "reels pudichirundha follow panni subscribe pannunga",
    native: "ரீல்ஸ் புடிச்சிருந்தா ஃபாலோ பண்ணி சப்ஸ்கிரைப் பண்ணுங்க",
  },
];

export default function TanglishCaptionsPage() {
  const showcase = (
    <section className="space-y-8">
      <div className="space-y-2 max-w-2xl">
        <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
          TANGLISH ↔ தமிழ் SIDE-BY-SIDE
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white leading-[1.1]">
          Readable on mobile,{" "}
          <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
            glyph-safe in Tamil.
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
                fontFamily: `"Noto Sans Tamil", "Latha", system-ui, sans-serif`,
                lineHeight: 1.45,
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
