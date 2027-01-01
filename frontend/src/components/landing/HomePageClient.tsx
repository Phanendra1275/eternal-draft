"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Lock, Plus, X } from "lucide-react";
import { HomeNavbar } from "@/components/landing/HomeNavbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { NewYear2027Banner } from "@/components/landing/NewYear2027Banner";
import { HOME_FAQS } from "@/components/landing/homeFaqs";
import { useLockedNotice } from "@/components/LockedBetaToast";
import {
  AutoTrimSection,
  LanguageShowcaseSection,
  TemplatesShowcaseSection,
  ZeroPluginExportSection,
} from "@/components/landing/LandingShowcase";

export const HomePageClient: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const { notifyLocked, toastNode } = useLockedNotice();

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100 overflow-x-hidden">
      {/* New Year 2027 5-Second Welcome Overlay */}
      <NewYear2027Banner />

      {/* 1. Centered Floating Capsule Navbar */}
      <HomeNavbar />

      {/* 2. Hero Section (SSR-rendered h1 & subtitle at top of DOM) */}
      <HeroSection />

      {/* 3. Select your Language (Native | Roman Switcher + 3D iPhone Preview) */}
      <LanguageShowcaseSection />

      {/* 4. All your Favourite Templates + Up to 97%+ Accuracy Banner */}
      <TemplatesShowcaseSection />

      {/* 6. Zero-Plugin Pro Export (4K MP4, .SRT & Transparent Overlay) */}
      <ZeroPluginExportSection />

      {/* 7. Smart Auto-Trim */}
      <AutoTrimSection />

      {/* 8. Public Beta Locked Banner */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 border-t border-slate-200 dark:border-white/5">
        <div className="rounded-[24px] sm:rounded-[28px] border border-emerald-600/25 dark:border-emerald-500/25 bg-white/95 dark:bg-[#111315]/90 backdrop-blur-xl p-6 sm:p-12 text-center space-y-6 shadow-sm dark:shadow-none">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 font-mono-label text-[10px] uppercase tracking-[0.14em] font-bold">
            <Check className="w-3 h-3" />
            PUBLIC BETA · 100% FREE DURING BETA
          </div>

          <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.035em] text-slate-900 dark:text-white leading-[1.08]">
            Everything unlocked —{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">
              free during Public Beta.
            </span>
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-3xl mx-auto">
            {[
              "82 Languages (14 Indian · 68 International)",
              "22 TXTFX Templates",
              "Smart AI Auto-Trim",
              "Watermark-Free Exports up to 4K",
              "No Card Required",
            ].map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] text-xs font-medium text-slate-700 dark:text-zinc-200"
              >
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                {pill}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/projects"
              className="px-7 py-3.5 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#050505] font-bold text-xs sm:text-sm transition shadow-[0_10px_28px_rgba(3,105,161,0.25)] dark:shadow-[0_0_28px_rgba(73,176,234,0.3)]"
            >
              Start Captioning Free →
            </Link>
            <Link
              href="/pricing"
              className="px-6 py-3.5 rounded-full border border-slate-300 dark:border-white/15 bg-white dark:bg-[#16191C] hover:bg-slate-100 dark:hover:bg-white/10 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white transition"
            >
              Explore Beta Access →
            </Link>
          </div>
        </div>
      </section>

      {/* 9. Founder Manifesto */}
      <section className="py-16 sm:py-24 border-t border-slate-200 dark:border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mx-auto rounded-[24px] sm:rounded-[28px] p-6 sm:p-8 md:p-12 border border-sky-600/20 dark:border-[#49B0EA]/20 bg-white/95 dark:bg-[#111315]/85 backdrop-blur-xl space-y-5 shadow-sm dark:shadow-none">
            <div className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[#0369A1] dark:text-[#49B0EA]">
              MANIFESTO
            </div>
            <h3 className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white">
              Why we Built{" "}
              <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">
                Eternal Draft?
              </span>
            </h3>
            <div className="space-y-4 text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
              <p>
                Western captioning tools ignored Indian languages. They mangled Telugish and
                Hinglish spellings, sliced off Telugu vowel marks (గుణింతాలు), and locked clean
                1080p exports behind giant watermarks.
              </p>
              <p>
                We built Eternal Draft specifically for our creator community — combining native
                and Romanized accuracy across 82 languages, smart Auto-Trim, 22 TXTFX
                templates, and crisp 4K BT.709 exports directly in the browser.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Home FAQ Accordion */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-20 border-t border-slate-200 dark:border-white/5">
        <div className="font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A] mb-3">
          FAQ
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white mb-8">
          Fair questions, straight answers.
        </h2>

        <div className="space-y-3">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] overflow-hidden shadow-xs dark:shadow-none"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left text-xs sm:text-sm font-medium text-slate-900 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-[#16191C] transition cursor-pointer"
                >
                  <span>{item.q}</span>
                  <span className="text-[#0369A1] dark:text-[#49B0EA] ml-4 shrink-0">
                    {isOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed border-t border-slate-200/80 dark:border-white/5 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Multi-Column Home Footer + Giant eternalDraft Wordmark */}
      <footer className="mt-16 border-t border-slate-200 dark:border-white/10 pt-16 pb-8">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-12 gap-10 mb-12">
          <div className="md:col-span-5 space-y-2.5">
            <Link href="/" className="inline-flex items-center gap-2 font-bold text-base tracking-tight">
              <img
                src="/eternal-draft-icon.png"
                alt="Eternal Draft"
                className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-sm dark:shadow-none"
              />
              <span>
                <span className="text-slate-900 dark:text-white">eternal</span>
                <span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
              </span>
              <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-md border border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400 leading-none">
                BETA
              </span>
            </Link>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Made by Desi Creators, For Desi Creators.
            </p>
          </div>

          <div className="md:col-span-7 flex flex-wrap gap-x-7 gap-y-3 items-start md:justify-end text-xs font-medium text-slate-600 dark:text-zinc-400">
            <Link href="/" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Captioner
            </Link>
            <Link href="/projects" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Studio
            </Link>
            <a href="#languages" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Languages
            </a>
            <a href="#templates" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Templates
            </a>
            <Link href="/telugu-captions" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Telugu Captions
            </Link>
            <Link href="/hindi-hinglish-captions" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Hinglish Captions
            </Link>
            <Link href="/tanglish-captions" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Tanglish Captions
            </Link>
            <Link href="/kannadish-captions" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Kannadish Captions
            </Link>
            <Link href="/manglish-captions" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Manglish Captions
            </Link>
            <Link href="/reels-auto-trim" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Auto-Trim Reels
            </Link>
            <button
              type="button"
              onClick={() => notifyLocked("Creator Program")}
              title="Locked during Public Beta"
              className="inline-flex items-center gap-1 text-slate-500 dark:text-zinc-500 hover:text-slate-800 dark:hover:text-zinc-300 cursor-not-allowed transition"
            >
              <span>Creator Program</span>
              <Lock className="w-3 h-3 opacity-80" />
            </button>
            <Link href="/pricing" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Pricing
            </Link>
            <Link href="/changelog" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Version Log
            </Link>
            <a
              href="https://www.instagram.com/eternal_draft/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition"
            >
              Instagram
            </a>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-6 mb-14 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A]">
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Terms &amp; Conditions
            </Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Privacy Policy
            </Link>
          </div>
          <span>© 2027 ETERNALDRAFT</span>
        </div>

        <div className="w-full overflow-hidden select-none text-center">
          <div className="text-[15vw] font-extrabold tracking-[-0.04em] leading-[0.85] whitespace-nowrap">
            <span className="text-slate-900 dark:text-zinc-100">eternal</span>
            <span className="text-[#0284C7] dark:text-[#49B0EA]">Draft</span>
          </div>
        </div>
      </footer>
      {toastNode}
    </div>
  );
};;
