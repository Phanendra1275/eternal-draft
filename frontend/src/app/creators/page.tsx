"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { MarketingNavbar } from "@/components/MarketingNavbar";
import { Footer } from "@/components/Footer";

export default function CreatorsPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100">
      <MarketingNavbar active="creators" />

      <main className="max-w-2xl mx-auto px-6 pt-32 pb-8">
        <div className="rounded-2xl border p-8 sm:p-10 text-center space-y-6 bg-white dark:bg-[#111315] border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-zinc-100 shadow-sm dark:shadow-none">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-600/10 border border-sky-600/25 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/30 dark:text-[#49B0EA] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <div className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[#0369A1] dark:text-[#49B0EA]">
              PUBLIC BETA · LOCKED
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
              Creator Program is{" "}
              <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">locked.</span>
            </h1>
            <p className="text-sm leading-relaxed max-w-md mx-auto text-slate-600 dark:text-zinc-400">
              Our 10% recurring Creator Affiliate Program (₹500 / $10 minimum payouts via UPI &amp;
              bank transfer) is currently locked without access during Public Beta.
            </p>
          </div>

          <div className="rounded-xl border p-4 text-left space-y-2 text-xs bg-slate-50 dark:bg-[#08090A] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-zinc-400">
            <div className="font-semibold text-[#0369A1] dark:text-[#49B0EA]">Program Rules (Section 14 Preview)</div>
            <p>
              • 10% recurring commission on referred paid subscriptions, ₹500 / $10 payout threshold,
              UPI/bank transfers, standard 30-day attribution window, and no brand-keyword ad
              bidding.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/projects"
              className="px-6 py-3 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] font-bold text-xs inline-flex items-center gap-2 transition"
            >
              Open Studio Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/"
              className="px-5 py-3 rounded-full border border-slate-300 dark:border-white/15 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/5 text-xs font-semibold transition"
            >
              Back to home
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
