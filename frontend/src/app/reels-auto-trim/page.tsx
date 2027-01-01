import React from "react";
import { SeoLandingPage } from "@/components/seo/SeoLandingPage";
import { buildSeoMetadata, type SeoPageConfig } from "@/components/seo/types";

const CONFIG: SeoPageConfig = {
  path: "/reels-auto-trim",
  breadcrumbLabel: "Reels Auto-Trim",
  metaTitle: "AI Auto-Trim for Instagram Reels & Shorts — Eternal Draft",
  metaDescription:
    "Automatically cut silences, filler words (um, uh, matlab), and repeated takes from Reels and Shorts with FFmpeg + Gemini detection, one-click restore, word-timed captions, and watermark-free 4K exports — free during Public Beta.",
  keywords: [
    "AI auto trim Reels",
    "remove silence from video online",
    "filler word remover video",
    "auto jump cut Shorts",
    "remove um uh matlab video",
    "Indian creator video trimmer",
  ],
  appName: "Eternal Draft — AI Auto-Trim for Reels & Shorts",
  eyebrow: "PUBLIC BETA · 100% FREE DURING BETA",
  headlineStart: "Tighter Reels with",
  headlineAccent: "AI Auto-Trim",
  headlineEnd: "and instant captions.",
  subtitle:
    "Cut dead air, filler words like 'um', 'uh', and 'matlab', and awkward retakes automatically. Review every flagged segment with one-click restore, style word-timed captions across 82 languages, and export watermark-free up to 4K right in your browser.",
  primaryCtaLabel: "Try Auto-Trim Free",
  primaryCtaHref: "/signup",
  secondaryCtaLabel: "Open Studio",
  secondaryCtaHref: "/projects",
  trustStats: [
    "FFmpeg silence detection",
    "Gemini filler & retake flagging",
    "One-click cut restore before export",
  ],
  previewModes: [
    {
      id: "trimmed",
      label: "After Auto-Trim",
      badge: "Auto-Trimmed · Clean",
      words: ["Here's", "the", "real", "hook", "for", "Reels."],
      fontFamily: `"Pinyon Script", "Alex Brush", cursive`,
      textClassName: "text-[48px] font-normal leading-none text-center tracking-tight",
      captionNote: "Silences, fillers, and repeated takes cut cleanly for tighter watch time.",
      intervalMs: 560,
    },
    {
      id: "raw",
      label: "Raw Take",
      badge: "Before · Uncut",
      words: ["Uh...", "matlab", "[pause]", "here's", "uh...", "the", "real", "hook."],
      fontFamily: `"Inter", sans-serif`,
      textClassName: "text-[34px] font-bold leading-tight text-center tracking-tight",
      captionNote: "Raw speech pauses and filler words flagged automatically so you decide what stays.",
      intervalMs: 850,
    },
  ],
  featuresEyebrow: "PACE FIRST, CAPTIONS INCLUDED",
  featuresTitle: "Cut the drag,",
  featuresAccent: "keep every intentional pause.",
  features: [
    {
      eyebrow: "SILENCE DETECTION",
      title: "Frame-accurate dead-air detection via FFmpeg",
      body: "Automatically locate long gaps between sentences without chopping off consonant tails or natural comedic beats — keeping dialogue snappy for 9:16 mobile feeds.",
    },
    {
      eyebrow: "FILLER & RETAKE AI",
      title: "Flag 'um', 'uh', 'matlab' & repeated takes",
      body: "Gemini reviews your word-timed transcript to highlight verbal fillers and flubbed retakes common in unscripted Hindi, Telugu, and English creator recordings.",
    },
    {
      eyebrow: "FULL CONTROL",
      title: "Review & restore any cut in one click",
      body: "Nothing gets destructively lost. Toggle any flagged cut back in before exporting, or fine-tune blocks directly on the multi-track CC timeline with full Undo/Redo.",
    },
    {
      eyebrow: "ALL-IN-ONE STUDIO",
      title: "Auto-Trim, 22 TXTFX templates & 4K export",
      body: "Skip juggling separate trimmer and captioning apps. Once pacing feels tight, pick a caption template across 82 languages and export watermark-free up to 4K plus .SRT/.VTT.",
    },
  ],
  stepsEyebrow: "THREE-STEP FLOW",
  stepsTitle: "Tighten raw footage and publish faster.",
  steps: [
    {
      num: "01",
      title: "Upload your raw talking-head clip",
      body: "Drop an MP4, MOV, WebM, MP3, or WAV file directly into the browser studio with automatic aspect-ratio matching.",
    },
    {
      num: "02",
      title: "Review flagged silences, fillers & retakes",
      body: "Run AI Auto-Trim, inspect highlighted cuts from FFmpeg and Gemini, and restore any intentional pause in one click.",
    },
    {
      num: "03",
      title: "Add captions & export up to 4K",
      body: "Style word-timed captions with 22 TXTFX templates across 82 languages and export watermark-free 1080p, 2K, or 4K MP4.",
    },
  ],
  faqs: [
    {
      q: "How does Eternal Draft detect silences and filler words?",
      a: "Eternal Draft combines FFmpeg silence detection for audio gaps with Gemini transcript analysis to flag filler words (um, uh, matlab, etc.) and repeated takes.",
    },
    {
      q: "Can I undo or restore a cut that Auto-Trim suggests?",
      a: "Yes. Every suggested cut is reviewable before export — restore any word, pause, or take with one click directly in the studio timeline.",
    },
    {
      q: "Does Auto-Trim work on Hindi, Telugu, Hinglish, and English videos?",
      a: "Yes. Because Auto-Trim pairs acoustic silence analysis with Eternal Draft's 82-language transcription pipeline, it handles Indian creator code-switching naturally.",
    },
    {
      q: "Are captions re-synced automatically after trimming?",
      a: "Yes. Caption timestamps stay aligned with your trimmed playback and export seamlessly to 1080p, 2K, 4K MP4, or clean .SRT/.VTT files.",
    },
    {
      q: "Is AI Auto-Trim free during Public Beta?",
      a: "Yes. Auto-Trim, all 82 languages, all 22 TXTFX templates, and watermark-free exports up to 4K are unlocked free during Public Beta.",
    },
  ],
  ctaEyebrow: "PUBLIC BETA · ZERO WATERMARKS",
  ctaTitle: "Tighten every take",
  ctaAccent: "before you hit post.",
  ctaBody:
    "Sign up free during Public Beta to run AI Auto-Trim, caption in 82 languages with 22 TXTFX templates, and export watermark-free up to 4K.",
  relatedLinks: [
    {
      href: "/telugu-captions",
      eyebrow: "GUIDE",
      title: "Telugu & Telugish Captions",
      description: "Word-timed Telugu and Telugish captions with 24 Telugu Google Fonts.",
    },
    {
      href: "/hindi-hinglish-captions",
      eyebrow: "GUIDE",
      title: "Hindi & Hinglish Captions",
      description: "Devanagari and Romanized Hinglish captions built for code-switched Reels.",
    },
    {
      href: "/",
      eyebrow: "STUDIO",
      title: "Explore Eternal Draft",
      description: "See the full browser studio with 82 languages and 22 TXTFX templates.",
    },
  ],
};

export const metadata = buildSeoMetadata(CONFIG);

const SAMPLE_SEGMENTS: Array<{
  text: string;
  state: "keep" | "silence" | "filler" | "retake";
  note: string;
}> = [
  { text: "Uh...", state: "filler", note: "Filler flagged" },
  { text: "1.4s pause", state: "silence", note: "Silence detected" },
  { text: "Aaj main bataunga...", state: "retake", note: "Repeated take" },
  { text: "Aaj main bataunga", state: "keep", note: "Kept" },
  { text: "matlab", state: "filler", note: "Filler flagged" },
  { text: "3 quick editing habits", state: "keep", note: "Kept" },
  { text: "0.9s pause", state: "silence", note: "Silence detected" },
  { text: "for sharper Reels.", state: "keep", note: "Kept" },
];

export default function ReelsAutoTrimPage() {
  const showcase = (
    <section className="space-y-8">
      <div className="space-y-2 max-w-2xl">
        <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
          ILLUSTRATIVE REVIEW PASS
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white leading-[1.1]">
          See every flagged cut{" "}
          <span className="font-serif-italic font-normal text-[#0284C7] dark:text-[#38BDF8]">
            before export.
          </span>
        </h2>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-6 sm:p-8 space-y-6 shadow-sm dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.1em] text-slate-500 dark:text-zinc-400">
            TRANSCRIPT &amp; SILENCE PASS
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Kept
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
              Filler / Retake
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
              Silence
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {SAMPLE_SEGMENTS.map((seg, i) => {
            const cls =
              seg.state === "keep"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                : seg.state === "silence"
                  ? "border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200 line-through opacity-85"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200 line-through opacity-85";

            return (
              <div
                key={`${seg.text}-${i}`}
                title={seg.note}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold ${cls}`}
              >
                <span>{seg.text}</span>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#0284C7]/25 dark:border-[#38BDF8]/25 bg-[#0284C7]/[0.05] dark:bg-[#38BDF8]/[0.06] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-mono-label uppercase tracking-[0.1em] text-[#0369A1] dark:text-[#38BDF8]">
            RESULTING LINE
          </div>
          <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            &ldquo;Aaj main bataunga 3 quick editing habits for sharper Reels.&rdquo;
          </div>
        </div>
      </div>
    </section>
  );

  return <SeoLandingPage config={CONFIG} showcase={showcase} />;
}
