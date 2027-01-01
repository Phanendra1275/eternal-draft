"use client";

import React from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { useLockedNotice } from "@/components/LockedBetaToast";

export const Footer: React.FC = () => {
  const { notifyLocked, toastNode } = useLockedNotice();

  return (
    <>
      <footer className="mt-24 border-t border-slate-200 dark:border-white/10 pt-16 pb-8 text-slate-900 dark:text-zinc-100">
        {/* Row 1: Brand + Nav Links */}
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-12">
          <div>
            <Link href="/" className="flex items-center gap-2 font-bold text-sm tracking-tight">
              <img
                src="/eternal-draft-icon.png"
                alt="Eternal Draft"
                className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-sm dark:shadow-none"
              />
              <span>
                eternal<span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
              </span>
              <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-md border border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400 leading-none">
                BETA
              </span>
            </Link>
            <p className="text-xs mt-2.5 text-slate-500 dark:text-zinc-500">
              Built to save editor&apos;s time.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-slate-600 dark:text-zinc-400">
            <Link href="/#languages" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Languages
            </Link>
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
            <Link href="/pricing" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Pricing
            </Link>
            <button
              type="button"
              onClick={() => notifyLocked("Creator Program")}
              title="Locked during Public Beta"
              className="inline-flex items-center gap-1 text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 cursor-not-allowed transition"
            >
              <span>Creators</span>
              <Lock className="w-3 h-3 opacity-80" />
            </button>
            <Link href="/changelog" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Version log
            </Link>
            <a
              href="https://www.instagram.com/eternal_draft/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition"
            >
              Instagram
            </a>
            <Link href="/terms" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-[#0369A1] dark:hover:text-[#49B0EA] transition">
              Privacy
            </Link>
          </nav>
        </div>

        {/* Row 2: Monospace Sub-Footer */}
        <div className="max-w-6xl mx-auto px-6 mb-14 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono-label text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-[#71717A]">
          <span>© 2027 ETERNALDRAFT</span>
          <span>BUILT WITH LOVE BY ETERNAL DRAFT STUDIO</span>
        </div>

        {/* Row 3: Oversized Full-Width Wordmark */}
        <div className="w-full overflow-hidden select-none text-center">
          <div className="text-[15vw] font-extrabold tracking-[-0.04em] leading-[0.85] whitespace-nowrap">
            <span className="text-slate-900 dark:text-white">eternal</span>
            <span className="text-[#0284C7] dark:text-[#49B0EA]">Draft</span>
          </div>
        </div>
      </footer>
      {toastNode}
    </>
  );
};
