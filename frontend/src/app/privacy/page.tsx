"use client";

import React from "react";
import { MarketingNavbar } from "@/components/MarketingNavbar";
import { Footer } from "@/components/Footer";

const SECTIONS = [
  {
    num: "1",
    title: "What We Collect",
    bullets: [
      "Media files you upload solely to extract audio, generate word-timed captions, and render your exported MP4/SRT.",
      "Local project edits (captions, timeline cuts, template styles) stored locally in your browser storage.",
      "Basic account or referral details (name, email, and UPI/bank payout info only if you join the Creator Program).",
    ],
  },
  {
    num: "2",
    title: "How Your Videos & Audio Are Processed",
    bullets: [
      "Audio tracks are sent securely over HTTPS to our speech-to-text and transliteration AI providers (Groq and Google Gemini) strictly to generate your captions — never used to train public AI models or sold to third parties.",
      "Temporary server files in /tmp/eternaldraft are automatically deleted within 6 hours.",
    ],
  },
  {
    num: "3",
    title: "Payments & Financial Data",
    bullets: [
      "Paid plans, one-time passes, and Auto Trim top-ups are processed securely via Razorpay (UPI, cards, and netbanking); Eternal Draft never stores your card numbers, CVV, or UPI PINs.",
    ],
  },
  {
    num: "4",
    title: "Cookies & Local Storage",
    bullets: [
      "Used strictly for session state and local project drafts — no invasive ad trackers.",
    ],
  },
  {
    num: "5",
    title: "Your Rights & Data Deletion",
    bullets: [
      "You can clear your local projects anytime from your browser or request full account/referral data deletion by contacting Eternal Draft Studio.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100">
      <MarketingNavbar active="privacy" />

      <main className="max-w-2xl mx-auto px-6 pt-32 pb-8">
        <div className="space-y-4 pb-10 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-slate-500 dark:text-[#71717A]">
            LEGAL · PRIVACY FIRST
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-tight">
            Privacy{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">Policy.</span>
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-zinc-400">
            How Eternal Draft handles your videos, transcripts, and account data — transparently and
            under Indian DPDP data protection standards.
          </p>
        </div>

        <div className="space-y-8 pt-10">
          {SECTIONS.map((sec) => (
            <section key={sec.num} className="pb-8 border-b last:border-b-0 border-slate-200 dark:border-white/[0.08]">
              <h2 className="text-base sm:text-lg font-bold tracking-tight mb-3">
                <span className="text-[#0369A1] dark:text-[#49B0EA] font-mono mr-2">{sec.num}.</span>
                {sec.title}
              </h2>
              <ul className="space-y-2.5 text-sm leading-relaxed list-disc pl-5 text-slate-600 dark:text-zinc-400">
                {sec.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
