"use client";

import React from "react";
import Link from "next/link";
import { MarketingNavbar } from "@/components/MarketingNavbar";
import { Footer } from "@/components/Footer";

const CLAUSES = [
  {
    num: "1",
    title: "Acceptance of Terms",
    body: "Using Eternal Draft (eternalDraft) means you agree to these terms. If you are using the studio on behalf of a team or company, you confirm you have authority to accept these terms on their behalf.",
  },
  {
    num: "2",
    title: "Public Beta Access",
    body: "During Public Beta, features are provided free for testing and may evolve rapidly as we improve transcription accuracy, TXTFX rendering, and export speed.",
  },
  {
    num: "3",
    title: "Your Content & Ownership",
    body: "You retain 100% ownership and copyright of every video, audio file, transcript, and exported MP4/SRT you create. Eternal Draft claims zero ownership or license over your footage.",
  },
  {
    num: "4",
    title: "Acceptable Use",
    body: "Do not upload illegal, infringing, hateful, or harmful content, and do not attempt to abuse, reverse-engineer, or scrape our transcription or rendering APIs.",
  },
  {
    num: "5",
    title: "AI Transcription & Accuracy",
    body: "Automated captions, transliterations (Telugish, Hinglish, Tanglish, and 80+ languages), and Auto-Trim edits are AI-assisted; you are responsible for reviewing captions before publishing.",
  },
  {
    num: "6",
    title: "Accounts & Security",
    body: "Keep your login credentials secure. Each account is for a single creator unless you are on an active multi-seat studio plan.",
  },
  {
    num: "7",
    title: "Plans, Billing & Subscriptions",
    body: "Paid subscriptions, one-time passes, and top-up packs are processed securely via Razorpay (UPI, cards, and netbanking) with prices inclusive of applicable Indian GST. Recurring subscriptions can be cancelled anytime and remain active until the end of the paid period.",
  },
  {
    num: "8",
    title: "Refund Policy",
    body: "Subscription plans, one-time passes, and top-up packs are non-refundable for unused periods, except in cases of verified service failure on our end or duplicate billing errors.",
  },
  {
    num: "9",
    title: "Temporary Media Processing",
    body: "Uploaded media and exported renders are processed temporarily to generate your captions and automatically purged from our servers within hours; always download and save your final exports locally.",
  },
  {
    num: "10",
    title: "Service Availability",
    body: "We aim for high uptime, though occasional maintenance or Beta updates may temporarily pause rendering.",
  },
  {
    num: "11",
    title: "Intellectual Property",
    body: "The Eternal Draft brand, UI, code, and bundled TXTFX web implementations belong to Eternal Draft Studio.",
  },
  {
    num: "12",
    title: "Limitation of Liability",
    body: "Eternal Draft is provided \"as is\" during Public Beta; to the fullest extent permitted by law, we are not liable for indirect damages or lost revenue.",
  },
  {
    num: "13",
    title: "Termination",
    body: "You may stop using Eternal Draft anytime; we may suspend accounts that violate fair-play or abuse rules.",
  },
  {
    num: "14",
    title: "Creator Affiliate Program Rules",
    body: "Full terms governing our 10% recurring Creator Program (attribution windows, ₹500 / $10 minimum payouts, UPI/bank transfers, reversals, and brand bidding restrictions) are incorporated directly from our Creators page.",
    linkHref: "/creators",
    linkLabel: "View Creator Program Terms →",
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100">
      <MarketingNavbar active="terms" />

      <main className="max-w-2xl mx-auto px-6 pt-32 pb-8">
        <div className="space-y-4 pb-10 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-slate-500 dark:text-[#71717A]">
            LEGAL · LAST UPDATED DECEMBER 2026
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-tight">
            Terms of{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">Service.</span>
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-zinc-400">
            Clear, straightforward rules for using Eternal Draft — written for creators, not lawyers.
          </p>
        </div>

        <div className="space-y-8 pt-10">
          {CLAUSES.map((clause) => (
            <section key={clause.num} className="pb-8 border-b last:border-b-0 border-slate-200 dark:border-white/[0.08]">
              <h2 className="text-base sm:text-lg font-bold tracking-tight mb-2">
                <span className="text-[#0369A1] dark:text-[#49B0EA] font-mono mr-2">{clause.num}.</span>
                {clause.title}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-zinc-400">{clause.body}</p>
              {clause.linkHref && (
                <Link
                  href={clause.linkHref}
                  className="inline-block mt-2.5 text-xs font-semibold text-[#0369A1] dark:text-[#49B0EA] hover:underline underline-offset-4"
                >
                  {clause.linkLabel}
                </Link>
              )}
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
