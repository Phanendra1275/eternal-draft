"use client";

import React from "react";
import { Check } from "lucide-react";
import { MarketingNavbar } from "@/components/MarketingNavbar";
import { Footer } from "@/components/Footer";

const RELEASES = [
  {
    version: "v0.9.0-beta",
    title: "Public Beta Launch",
    date: "December 2026",
    highlights: [
      "Launched Eternal Draft Public Beta with unlimited free captioning & Auto-Trim testing.",
      "Unlocked signature TXTFX animated presets (TXT 01–TXT 22) + full Telugu (తెలుగు) Google Font library.",
      "Added transparent Remotion overlay + native FFmpeg 1080p / 2K / 4K BT.709 color-enhanced export pipeline.",
      "Added Instagram Reels, YouTube Shorts, and Facebook Reels realistic Safe Zone overlays + Top / Middle / Bottom quick positioning.",
      "Launched Creator Affiliate Program (/creators) and full NLE multi-track timeline shortcuts.",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100">
      <MarketingNavbar active="changelog" />

      <main className="max-w-2xl mx-auto px-6 pt-32 pb-8">
        <div className="space-y-4 pb-10 border-b border-slate-200 dark:border-white/[0.08]">
          <div className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-slate-500 dark:text-[#71717A]">
            PRODUCT UPDATES
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-tight">
            Version{" "}
            <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">log.</span>
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-zinc-400">
            Every release, template drop, and rendering upgrade shipped in Eternal Draft.
          </p>
        </div>

        <div className="pt-10 space-y-6">
          {RELEASES.map((rel) => (
            <article
              key={rel.version}
              className="rounded-2xl border p-6 sm:p-7 space-y-5 bg-white dark:bg-[#111315] border-slate-200 dark:border-white/[0.08] shadow-sm dark:shadow-none"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-sky-600/10 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]">
                    {rel.version}
                  </span>
                  <h2 className="text-lg font-bold tracking-tight">{rel.title}</h2>
                </div>
                <span className="font-mono-label text-[11px] uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {rel.date}
                </span>
              </div>

              <ul className="space-y-3">
                {rel.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed">
                    <span className="w-4 h-4 rounded-full bg-sky-600/10 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] flex items-center justify-center shrink-0 mt-1">
                      <Check className="w-2.5 h-2.5" />
                    </span>
                    <span className="text-slate-600 dark:text-zinc-400">{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
