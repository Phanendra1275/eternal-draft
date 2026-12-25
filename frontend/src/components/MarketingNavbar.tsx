"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown, Lock } from "lucide-react";
import { useLockedNotice } from "@/components/LockedBetaToast";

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
      <header className="fixed top-0 inset-x-0 z-50 border-b border-white/[0.06] bg-[#08090A]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand Wordmark */}
          <Link href="/" className="flex items-center gap-2 font-bold text-base tracking-tight shrink-0">
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-6 h-6 rounded-[6px] object-cover shrink-0"
            />
            <span>
              <span className="text-white">eternal</span>
              <span className="text-[#49B0EA]">Draft</span>
            </span>
            <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 leading-none">
              BETA
            </span>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-400">
            <Link href="/#languages" className="hover:text-white transition">
              Languages
            </Link>
            <Link href="/#templates" className="hover:text-white transition">
              Templates
            </Link>
            <Link href="/#autotrim" className="hover:text-white transition">
              Auto Trim
            </Link>
            <button
              type="button"
              onClick={() => notifyLocked("Pricing")}
              title="Locked during Public Beta"
              className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-300 cursor-not-allowed transition"
            >
              <span>Pricing</span>
              <Lock className="w-3 h-3 opacity-80" />
            </button>
            <button
              type="button"
              onClick={() => notifyLocked("Creator Program")}
              title="Locked during Public Beta"
              className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-300 cursor-not-allowed transition"
            >
              <span>Creators (earn)</span>
              <Lock className="w-3 h-3 opacity-80" />
              <span className="font-mono-label text-[9px] px-1.5 py-0.5 rounded bg-[#49B0EA]/15 text-[#49B0EA] font-bold">
                LOCKED
              </span>
            </button>
          </nav>

          {/* Right Actions: Open App + Avatar Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/projects"
              className="px-4 py-2 rounded-full bg-[#49B0EA] hover:bg-[#87D2FA] text-[#050505] font-bold text-xs transition"
            >
              Open App
            </Link>
            <Link
              href="/projects"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#111315] hover:bg-[#16191C] pl-1 pr-2 py-1 transition"
              title="Studio Projects"
            >
              <span className="w-6 h-6 rounded-full bg-[#49B0EA]/20 text-[#49B0EA] text-[10px] font-bold flex items-center justify-center">
                E
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </Link>
          </div>
        </div>
      </header>
      {toastNode}
    </>
  );
};
