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

const SPRING_EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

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
      const y = window.scrollY;
      // Hysteresis prevents flicker near the collapse threshold
      setScrolled((prev) => (prev ? y > 28 : y > 64));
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
      className={`fixed inset-x-0 z-50 px-3 sm:px-6 flex justify-center items-center pointer-events-none transition-[top] duration-500 ${SPRING_EASE} motion-reduce:transition-none ${
        scrolled ? "top-3" : "top-4 sm:top-5"
      }`}
    >
      {/* Main Capsule Navbar: expands at top, morphs cleanly into center [Captioner | Pricing] on scroll */}
      <div
        className={`pointer-events-auto inline-flex items-center rounded-full border max-w-full transition-all duration-[440ms] ${SPRING_EASE} motion-reduce:transition-none motion-reduce:transform-none ${
          mounted ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2.5"
        } ${
          scrolled
            ? "gap-0 p-1 bg-[#F4F6F9]/92 dark:bg-[#17191B]/95 backdrop-blur-2xl border-slate-300/80 dark:border-white/[0.12] shadow-[0_14px_38px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_46px_-12px_rgba(0,0,0,0.92)]"
            : "gap-2 sm:gap-3 p-1.5 pl-4 sm:pl-5 bg-white/88 dark:bg-[#1B1D1F]/88 backdrop-blur-xl border-slate-200/90 dark:border-white/[0.1] shadow-[0_12px_34px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.8)]"
        }`}
      >
        {/* 1. Brand Slot — collapses smoothly to 0 width when scrolled */}
        <div
          aria-hidden={scrolled}
          className={`grid transition-[grid-template-columns,opacity,transform] duration-[420ms] ${SPRING_EASE} motion-reduce:transition-none ${
            scrolled
              ? "grid-cols-[0fr] opacity-0 scale-90 pointer-events-none"
              : "grid-cols-[1fr] opacity-100 scale-100"
          }`}
        >
          <div className="min-w-0 overflow-hidden">
            <Link
              href="/"
              tabIndex={scrolled ? -1 : undefined}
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
          </div>
        </div>

        {/* 2. Center Segmented Switch — stays centered as the sole capsule when scrolled */}
        <nav
          aria-label="Primary"
          onMouseLeave={() => setHoveredTab(null)}
          className={`relative grid grid-cols-2 items-center rounded-full shrink-0 text-[13px] font-medium transition-all duration-[420ms] ${SPRING_EASE} motion-reduce:transition-none ${
            scrolled
              ? "p-0.5 bg-transparent border border-transparent"
              : "p-1 bg-slate-100 dark:bg-[#242628] border border-slate-200/70 dark:border-white/[0.06]"
          }`}
        >
          {/* Subtle Hover Highlight Pill */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full bg-slate-200/65 dark:bg-white/[0.06] transition-all duration-300 ${SPRING_EASE} motion-reduce:transition-none ${
              scrolled
                ? "top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)]"
                : "top-1 bottom-1 left-1 w-[calc(50%-4px)]"
            }`}
            style={{
              opacity: hoveredTab && hoveredTab !== selectedTab ? 1 : 0,
              transform:
                hoveredTab === "pricing" ? "translateX(100%)" : "translateX(0%)",
            }}
          />

          {/* Sliding Solid Active Thumb */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full bg-slate-900 dark:bg-[#EAEAEA] shadow-[0_2px_10px_rgba(15,23,42,0.18)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.45)] transition-all duration-[360ms] ${SPRING_EASE} motion-reduce:transition-none ${
              scrolled
                ? "top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)]"
                : "top-1 bottom-1 left-1 w-[calc(50%-4px)]"
            }`}
            style={{
              transform: isPricing ? "translateX(100%)" : "translateX(0%)",
            }}
          />

          <Link
            href="/"
            onClick={() => setSelectedTab("captioner")}
            onMouseEnter={() => setHoveredTab("captioner")}
            className={`relative z-10 px-3 sm:px-5 h-8 rounded-full inline-flex items-center justify-center whitespace-nowrap transition-colors duration-300 ${SPRING_EASE} active:scale-[0.96] ${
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
            className={`relative z-10 px-3 sm:px-5 h-8 rounded-full inline-flex items-center justify-center whitespace-nowrap transition-colors duration-300 ${SPRING_EASE} active:scale-[0.96] ${
              isPricing
                ? "text-white dark:text-[#0B0D0F] font-semibold"
                : "text-slate-500 hover:text-slate-900 dark:text-[#8F9499] dark:hover:text-zinc-200"
            }`}
          >
            Pricing
          </Link>
        </nav>

        {/* 3. Right Action Slot — collapses smoothly to 0 width when scrolled */}
        <div
          aria-hidden={scrolled}
          className={`grid transition-[grid-template-columns,opacity,transform] duration-[420ms] ${SPRING_EASE} motion-reduce:transition-none ${
            scrolled
              ? "grid-cols-[0fr] opacity-0 scale-90 pointer-events-none"
              : "grid-cols-[1fr] opacity-100 scale-100"
          }`}
        >
          <div className="min-w-0 overflow-hidden flex items-center gap-1.5">
            {extraAction}
            <NavAccountPill />
          </div>
        </div>
      </div>

      {/* Detached Theme Toggle — collapses cleanly so the compact pill stays dead-center */}
      <div
        aria-hidden={scrolled}
        className={`pointer-events-auto hidden sm:flex items-center overflow-hidden transition-all duration-[420ms] ${SPRING_EASE} motion-reduce:transition-none ${
          mounted ? "translate-y-0" : "-translate-y-2.5"
        } ${
          scrolled
            ? "w-0 ml-0 opacity-0 scale-75 pointer-events-none"
            : "w-10 ml-2 opacity-100 scale-100"
        }`}
      >
        <ThemeToggle
          size="circle"
          className="w-10 h-10 shrink-0 bg-white/90 dark:bg-[#1B1D1F]/90 backdrop-blur-xl border-slate-200/90 dark:border-white/[0.1] shadow-[0_12px_34px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.85)] transition-transform duration-200 hover:scale-105 active:scale-95"
        />
      </div>
    </header>
  );
};
