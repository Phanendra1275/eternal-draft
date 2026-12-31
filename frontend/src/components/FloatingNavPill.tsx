"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { NavAccountPill } from "@/components/auth/NavAccountPill";
import { ThemeToggle } from "@/components/ThemeToggle";

export type CapsuleTab = "captioner" | "pricing";

interface FloatingNavPillProps {
  active: CapsuleTab;
  extraAction?: React.ReactNode;
}

export const FloatingNavPill: React.FC<FloatingNavPillProps> = ({
  active,
  extraAction,
}) => {
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [selectedTab, setSelectedTab] = useState<CapsuleTab>(active);
  const [hoveredTab, setHoveredTab] = useState<CapsuleTab | null>(null);

  useEffect(() => {
    setSelectedTab(active);
  }, [active]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setMounted(true));
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const isPricing = selectedTab === "pricing";

  return (
    <header
      className={`fixed inset-x-0 z-50 px-3 sm:px-6 flex justify-center items-center gap-2 pointer-events-none transition-[top] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        scrolled ? "top-3" : "top-4 sm:top-5"
      }`}
    >
      {/* Main 3-Slot Floating Capsule Navbar */}
      <div
        className={`pointer-events-auto inline-flex items-center gap-2 sm:gap-3 rounded-full border p-1.5 pl-4 sm:pl-5 max-w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
          mounted
            ? "opacity-100 translate-y-0"
            : "opacity-0 -translate-y-2.5"
        } ${
          scrolled
            ? "scale-[0.985] bg-white/95 dark:bg-[#17191B]/95 backdrop-blur-2xl border-slate-300/80 dark:border-white/[0.15] shadow-[0_18px_46px_-14px_rgba(15,23,42,0.2)] dark:shadow-[0_22px_52px_-14px_rgba(0,0,0,0.92)]"
            : "scale-100 bg-white/88 dark:bg-[#1B1D1F]/88 backdrop-blur-xl border-slate-200/90 dark:border-white/[0.1] shadow-[0_12px_34px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.8)]"
        }`}
      >
        {/* 1. Brand */}
        <Link
          href="/"
          onClick={() => setSelectedTab("captioner")}
          className="group flex items-center gap-2 pr-1 font-bold text-[15px] tracking-[-0.025em] shrink-0 whitespace-nowrap transition-opacity duration-200 hover:opacity-90 active:scale-[0.97]"
        >
          <img
            src="/eternal-draft-icon.png"
            alt="Eternal Draft"
            className="w-5 h-5 rounded-[5px] object-cover shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
          />
          <span>
            <span className="text-slate-900 dark:text-white">eternal</span>
            <span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
          </span>
        </Link>

        {/* 2. Center Segmented Switch with Sliding Spring Thumb */}
        <nav
          aria-label="Primary"
          onMouseLeave={() => setHoveredTab(null)}
          className="relative grid grid-cols-2 items-center rounded-full bg-slate-100 dark:bg-[#242628] border border-slate-200/70 dark:border-white/[0.06] p-1 text-[13px] font-medium shrink-0"
        >
          {/* Subtle Hover Highlight Pill */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-slate-200/65 dark:bg-white/[0.06] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              opacity: hoveredTab && hoveredTab !== selectedTab ? 1 : 0,
              transform:
                hoveredTab === "pricing" ? "translateX(100%)" : "translateX(0%)",
            }}
          />

          {/* Sliding Solid Active Thumb */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-slate-900 dark:bg-[#EAEAEA] shadow-[0_2px_10px_rgba(15,23,42,0.18)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.45)] transition-transform duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              transform: isPricing ? "translateX(100%)" : "translateX(0%)",
            }}
          />

          <Link
            href="/"
            onClick={() => setSelectedTab("captioner")}
            onMouseEnter={() => setHoveredTab("captioner")}
            className={`relative z-10 px-3 sm:px-5 h-8 rounded-full inline-flex items-center justify-center whitespace-nowrap transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] ${
              !isPricing
                ? "text-white dark:text-[#0B0D0F] font-semibold"
                : "text-slate-500 hover:text-slate-900 dark:text-[#8F9499] dark:hover:text-zinc-200"
            }`}
          >
            Captioner
          </Link>

          <Link
            href="/pricing"
            onClick={() => setSelectedTab("pricing")}
            onMouseEnter={() => setHoveredTab("pricing")}
            className={`relative z-10 px-3 sm:px-5 h-8 rounded-full inline-flex items-center justify-center whitespace-nowrap transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] ${
              isPricing
                ? "text-white dark:text-[#0B0D0F] font-semibold"
                : "text-slate-500 hover:text-slate-900 dark:text-[#8F9499] dark:hover:text-zinc-200"
            }`}
          >
            Pricing
          </Link>
        </nav>

        {/* 3. Right Action Pill (Sign In ↗ / Studio ↗) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {extraAction}
          <NavAccountPill />
        </div>
      </div>

      {/* Detached Theme Toggle with Matching Entrance & Scroll Morph */}
      <div
        className={`pointer-events-auto hidden sm:flex transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          mounted ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2.5"
        } ${scrolled ? "scale-[0.96]" : "scale-100"}`}
      >
        <ThemeToggle
          size="circle"
          className="w-10 h-10 bg-white/90 dark:bg-[#1B1D1F]/90 backdrop-blur-xl border-slate-200/90 dark:border-white/[0.1] shadow-[0_12px_34px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.85)] transition-transform duration-200 hover:scale-105 active:scale-95"
        />
      </div>
    </header>
  );
};
