"use client";

import React from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { NavAccountPill } from "@/components/auth/NavAccountPill";
import { useLockedNotice } from "@/components/LockedBetaToast";
import { ThemeToggle } from "@/components/ThemeToggle";

export type NavTabId =
  | "home"
  | "autotrim"
  | "templates"
  | "pricing"
  | "creators"
  | "terms"
  | "privacy"
  | "changelog";

interface MarketingNavbarProps {
  active?: NavTabId;
}

export const MarketingNavbar: React.FC<MarketingNavbarProps> = () => {
  const { notifyLocked, toastNode } = useLockedNotice();

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 border-b border-slate-200/80 dark:border-white/[0.06] bg-white/85 dark:bg-[#08090A]/85 backdrop-blur-xl transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand Wordmark */}
          <Link href="/" className="flex items-center gap-2 font-bold text-base tracking-tight shrink-0">
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-6 h-6 rounded-[6px] object-cover shrink-0 shadow-sm dark:shadow-none"
            />
            <span>
              <span className="text-slate-900 dark:text-white">eternal</span>
              <span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
            </span>
            <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-md border border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400 leading-none">
              BETA
            </span>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-600 dark:text-zinc-400">
            <Link href="/#languages" className="hover:text-slate-900 dark:hover:text-white transition">
              Languages
            </Link>
            <Link href="/#templates" className="hover:text-slate-900 dark:hover:text-white transition">
              Templates
            </Link>
            <Link href="/#autotrim" className="hover:text-slate-900 dark:hover:text-white transition">
              Auto Trim
            </Link>
            <button
              type="button"
              onClick={() => notifyLocked("Pricing")}
              title="Locked during Public Beta"
              className="inline-flex items-center gap-1 text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 cursor-not-allowed transition"
            >
              <span>Pricing</span>
              <Lock className="w-3 h-3 opacity-80" />
            </button>
            <button
              type="button"
              onClick={() => notifyLocked("Creator Program")}
              title="Locked during Public Beta"
              className="inline-flex items-center gap-1.5 text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 cursor-not-allowed transition"
            >
              <span>Creators (earn)</span>
              <Lock className="w-3 h-3 opacity-80" />
              <span className="font-mono-label text-[9px] px-1.5 py-0.5 rounded bg-sky-600/10 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] font-bold">
                LOCKED
              </span>
            </button>
          </nav>

          {/* Right Actions: Theme Toggle + Open App + Avatar Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle className="rounded-full" />
            <Link
              href="/projects"
              className="px-4 py-2 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#050505] font-bold text-xs transition shadow-sm"
            >
              Open App
            </Link>
            <NavAccountPill />
          </div>
        </div>
      </header>
      {toastNode}
    </>
  );
};
