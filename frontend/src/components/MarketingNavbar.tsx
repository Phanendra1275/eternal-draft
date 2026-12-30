"use client";

import React from "react";
import Link from "next/link";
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

export const MarketingNavbar: React.FC<MarketingNavbarProps> = ({ active }) => {
  const { notifyLocked, toastNode } = useLockedNotice();

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 border-b border-slate-200/80 dark:border-white/[0.06] bg-white/90 dark:bg-[#08090A]/90 backdrop-blur-xl transition-colors">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Left Cluster: Brand Wordmark + Inline Nav Links */}
          <div className="flex items-center gap-8 lg:gap-9 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 font-bold text-[16px] tracking-[-0.02em] shrink-0 whitespace-nowrap"
            >
              <img
                src="/eternal-draft-icon.png"
                alt="Eternal Draft"
                className="w-6 h-6 rounded-[6px] object-cover shrink-0 shadow-xs dark:shadow-none"
              />
              <span>
                <span className="text-slate-900 dark:text-white">eternal</span>
                <span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-slate-600 dark:text-zinc-400">
              <Link
                href="/#languages"
                className="hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap"
              >
                Languages
              </Link>
              <Link
                href="/#templates"
                className="hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap"
              >
                Templates
              </Link>
              <Link
                href="/#autotrim"
                className="hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap"
              >
                Auto Trim
              </Link>
              <Link
                href="/pricing"
                className={`transition whitespace-nowrap ${
                  active === "pricing"
                    ? "text-slate-900 dark:text-white font-semibold"
                    : "hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Pricing
              </Link>
              <button
                type="button"
                onClick={() => notifyLocked("Creator Program")}
                title="Coming soon — locked during Beta"
                className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap cursor-pointer"
              >
                <span>Creators (earn)</span>
                <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/18 dark:text-[#49B0EA] leading-none">
                  BETA
                </span>
              </button>
            </nav>
          </div>

          {/* Right Cluster: Theme Circle + Open App Pill + Avatar Dropdown Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle size="circle" />
            <Link
              href="/projects"
              className="h-9 px-5 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] font-bold text-[13px] tracking-[-0.01em] inline-flex items-center justify-center transition whitespace-nowrap shadow-xs shrink-0"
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
