"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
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
      <header className="fixed top-4 inset-x-0 z-50 px-3 sm:px-6 flex justify-center pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-slate-200/90 dark:border-white/[0.12] bg-white/85 dark:bg-[#141618]/85 backdrop-blur-xl px-2 sm:px-2.5 py-1.5 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.16)] dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] max-w-full">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2 pl-2 pr-2 sm:pr-3 font-bold text-[14px] tracking-[-0.02em] shrink-0 whitespace-nowrap"
          >
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-5 h-5 rounded-[5px] object-cover shrink-0"
            />
            <span>
              <span className="text-slate-900 dark:text-white">eternal</span>
              <span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
            </span>
          </Link>

          {/* Compact Pill Navigation Links */}
          <nav className="hidden md:flex items-center gap-0.5 rounded-full bg-slate-100/90 dark:bg-white/[0.05] p-0.5 text-[12px] font-medium text-slate-600 dark:text-zinc-400">
            <Link
              href="/#languages"
              className="px-3 py-1.5 rounded-full hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap"
            >
              Languages
            </Link>
            <Link
              href="/#templates"
              className="px-3 py-1.5 rounded-full hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap"
            >
              Templates
            </Link>
            <Link
              href="/#autotrim"
              className="px-3 py-1.5 rounded-full hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap"
            >
              Auto Trim
            </Link>
            <Link
              href="/pricing"
              className={`px-3 py-1.5 rounded-full transition whitespace-nowrap ${
                active === "pricing"
                  ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] font-semibold"
                  : "hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Pricing
            </Link>
            <button
              type="button"
              onClick={() => notifyLocked("Creator Program")}
              title="Coming soon"
              className="px-3 py-1.5 rounded-full hover:text-slate-900 dark:hover:text-white transition whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
            >
              <span>Creators</span>
              <span className="text-[8px] font-mono font-bold px-1 py-0.5 rounded bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/18 dark:text-[#49B0EA] leading-none">
                BETA
              </span>
            </button>
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 pl-1 shrink-0">
            <ThemeToggle size="circle" className="w-8 h-8" />
            <Link
              href="/projects"
              className="h-8 px-4 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] font-bold text-[12px] tracking-[-0.01em] inline-flex items-center gap-1 transition whitespace-nowrap shrink-0"
            >
              <span>Open App</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <NavAccountPill />
          </div>
        </div>
      </header>
      {toastNode}
    </>
  );
};
