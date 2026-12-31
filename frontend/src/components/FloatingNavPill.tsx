"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { NavAccountPill } from "@/components/auth/NavAccountPill";
import { ThemeToggle } from "@/components/ThemeToggle";

export type CapsuleTab = "home" | "captioner";

interface FloatingNavPillProps {
  active?: CapsuleTab | "none";
  extraAction?: React.ReactNode;
}

const FLUID_SPRING = "ease-[cubic-bezier(0.16,1,0.3,1)]";

interface ThumbRect {
  left: number;
  width: number;
  ready: boolean;
}

export const FloatingNavPill: React.FC<FloatingNavPillProps> = ({
  active = "home",
  extraAction,
}) => {
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [selectedTab, setSelectedTab] = useState<CapsuleTab | "none">(active);
  const [hoveredTab, setHoveredTab] = useState<CapsuleTab | null>(null);

  const navRef = useRef<HTMLElement | null>(null);
  const homeRef = useRef<HTMLAnchorElement | null>(null);
  const captionerRef = useRef<HTMLAnchorElement | null>(null);

  const [activeRect, setActiveRect] = useState<ThumbRect>({
    left: 4,
    width: 40,
    ready: false,
  });
  const [hoverRect, setHoverRect] = useState<ThumbRect>({
    left: 4,
    width: 40,
    ready: false,
  });

  useEffect(() => {
    setSelectedTab(active);
  }, [active]);

  const measureSlot = useCallback((tab: CapsuleTab | "none"): ThumbRect | null => {
    const nav = navRef.current;
    if (!nav || tab === "none") return null;
    const el = tab === "home" ? homeRef.current : captionerRef.current;
    if (!el) return null;
    return {
      left: el.offsetLeft,
      width: el.offsetWidth,
      ready: true,
    };
  }, []);

  const syncThumbs = useCallback(() => {
    const nextActive = measureSlot(selectedTab);
    if (nextActive) setActiveRect(nextActive);
    else setActiveRect((prev) => ({ ...prev, ready: false }));

    if (hoveredTab) {
      const nextHover = measureSlot(hoveredTab);
      if (nextHover) setHoverRect(nextHover);
    }
  }, [hoveredTab, measureSlot, selectedTab]);

  useLayoutEffect(() => {
    syncThumbs();
  }, [syncThumbs, scrolled]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setMounted(true);
      syncThumbs();
    });

    const nav = navRef.current;
    const ro =
      typeof ResizeObserver !== "undefined" && nav
        ? new ResizeObserver(() => syncThumbs())
        : null;
    if (ro && nav) ro.observe(nav);

    let scrollRaf: number | null = null;
    const updateScroll = () => {
      scrollRaf = null;
      const y = window.scrollY;
      // Wide hysteresis keeps the collapse buttery with zero flicker
      setScrolled((prev) => (prev ? y > 24 : y > 72));
    };
    const onScroll = () => {
      if (scrollRaf !== null) return;
      scrollRaf = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      if (scrollRaf !== null) window.cancelAnimationFrame(scrollRaf);
      window.removeEventListener("scroll", onScroll);
      ro?.disconnect();
    };
  }, [syncThumbs]);

  const showHover = Boolean(hoverRect.ready && hoveredTab && hoveredTab !== selectedTab);

  return (
    <header
      className={`fixed inset-x-0 z-50 px-3 sm:px-6 flex justify-center items-center pointer-events-none transition-transform duration-[520ms] ${FLUID_SPRING} motion-reduce:transition-none`}
      style={{
        top: "16px",
        transform: scrolled ? "translate3d(0, -4px, 0)" : "translate3d(0, 0, 0)",
      }}
    >
      {/* Main Capsule Navbar — keeps constant backdrop-blur to avoid GPU raster flicker */}
      <div
        className={`pointer-events-auto inline-flex items-center rounded-full border max-w-full backdrop-blur-xl transition-[padding,background-color,border-color,box-shadow,transform,opacity] duration-[520ms] ${FLUID_SPRING} motion-reduce:transition-none motion-reduce:transform-none will-change-[transform,opacity] ${
          mounted ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"
        } ${
          scrolled
            ? "p-1 bg-[#F4F6F9]/92 dark:bg-[#17191B]/94 border-slate-300/80 dark:border-white/[0.12] shadow-[0_14px_38px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_46px_-12px_rgba(0,0,0,0.9)]"
            : "p-1.5 bg-white/90 dark:bg-[#1B1D1F]/90 border-slate-200/90 dark:border-white/[0.1] shadow-[0_12px_34px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.82)]"
        }`}
      >
        {/* 1. Left Brand Icon Slot — hidden on tiny <430px phones, collapses cleanly on scroll */}
        <div
          aria-hidden={scrolled}
          className={`hidden min-[430px]:grid transition-[grid-template-columns,opacity,transform,margin] duration-[500ms] ${FLUID_SPRING} motion-reduce:transition-none will-change-[opacity,transform] ${
            scrolled
              ? "grid-cols-[0fr] opacity-0 -translate-x-1 scale-95 mr-0 pointer-events-none"
              : "grid-cols-[1fr] opacity-100 translate-x-0 scale-100 mr-1.5 sm:mr-2.5"
          }`}
        >
          <div className="min-w-0 overflow-hidden">
            <Link
              href="/"
              tabIndex={scrolled ? -1 : undefined}
              aria-label="Eternal Draft Home"
              onClick={() => setSelectedTab("home")}
              className="group flex items-center pl-1.5 sm:pl-2 pr-0.5 shrink-0 transition-opacity duration-200 hover:opacity-90 active:scale-[0.94]"
            >
              <img
                src="/eternal-draft-icon.png"
                alt="Eternal Draft"
                className={`w-7 h-7 rounded-full object-cover shrink-0 transition-transform duration-[380ms] ${FLUID_SPRING} group-hover:scale-105`}
              />
            </Link>
          </div>
        </div>

        {/* 2. Center Segmented Switch: [ Eternal Draft (/) | Captioner (/projects) ] */}
        <nav
          ref={navRef}
          aria-label="Primary"
          onMouseLeave={() => setHoveredTab(null)}
          className={`relative inline-flex items-center rounded-full shrink-0 transition-[padding,background-color,border-color] duration-[480ms] ${FLUID_SPRING} motion-reduce:transition-none ${
            scrolled
              ? "p-0.5 bg-transparent border border-transparent"
              : "p-1 bg-slate-100/95 dark:bg-[#242628] border border-slate-200/70 dark:border-white/[0.06]"
          }`}
        >
          {/* Fluid Hover Highlight Pill */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full bg-slate-200/70 dark:bg-white/[0.07] transition-[transform,width,opacity,top,bottom] duration-[380ms] ${FLUID_SPRING} motion-reduce:transition-none will-change-[transform,width,opacity]`}
            style={{
              left: 0,
              top: scrolled ? "2px" : "4px",
              bottom: scrolled ? "2px" : "4px",
              width: `${hoverRect.width}px`,
              transform: `translate3d(${hoverRect.left}px, 0, 0)`,
              opacity: showHover ? 1 : 0,
            }}
          />

          {/* Fluid Measured Active Pill Thumb — bright crisp pill so exact #0F172B / #0284C7 logo colors shine in BOTH themes */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full bg-white dark:bg-[#F1F5F9] ring-1 ring-slate-200/80 dark:ring-0 shadow-[0_2px_10px_rgba(15,23,43,0.12)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.45)] transition-[transform,width,opacity,top,bottom] duration-[440ms] ${FLUID_SPRING} motion-reduce:transition-none will-change-[transform,width]`}
            style={{
              left: 0,
              top: scrolled ? "2px" : "4px",
              bottom: scrolled ? "2px" : "4px",
              width: `${activeRect.width}px`,
              transform: `translate3d(${activeRect.left}px, 0, 0)`,
              opacity: activeRect.ready ? 1 : 0,
            }}
          />

          {/* Left Slot: Eternal Draft → Home (/) using exact logo colors (#0F172B + #0284C7) */}
          <Link
            ref={homeRef}
            href="/"
            onClick={() => setSelectedTab("home")}
            onMouseEnter={() => setHoveredTab("home")}
            className={`relative z-10 px-2.5 sm:px-5 h-8 rounded-full inline-flex items-center justify-center text-[12px] sm:text-[13px] tracking-[-0.02em] whitespace-nowrap transition-opacity duration-[320ms] ${FLUID_SPRING} active:scale-[0.95] ${
              selectedTab === "home"
                ? "font-bold opacity-100"
                : "font-semibold opacity-75 hover:opacity-100"
            }`}
          >
            <span className={selectedTab === "home" ? "text-[#0F172B]" : "text-[#0F172B] dark:text-[#E2E8F0]"}>
              eternal
            </span>
            <span className="text-[#0284C7]">Draft</span>
          </Link>

          {/* Right Slot: Captioner → Studio (/projects) */}
          <Link
            ref={captionerRef}
            href="/projects"
            onClick={() => setSelectedTab("captioner")}
            onMouseEnter={() => setHoveredTab("captioner")}
            className={`relative z-10 px-2.5 sm:px-5 h-8 rounded-full inline-flex items-center justify-center text-[12px] sm:text-[13px] whitespace-nowrap transition-colors duration-[360ms] ${FLUID_SPRING} active:scale-[0.95] ${
              selectedTab === "captioner"
                ? "text-[#0F172B] font-bold"
                : "text-[#0F172B]/70 hover:text-[#0F172B] dark:text-[#9CA1A7] dark:hover:text-white font-medium"
            }`}
          >
            Captioner
          </Link>
        </nav>

        {/* 3. Right Action Slot (Sign In ↗ / Studio ↗) — smoothly collapses on scroll */}
        <div
          aria-hidden={scrolled}
          className={`grid transition-[grid-template-columns,opacity,transform,margin] duration-[500ms] ${FLUID_SPRING} motion-reduce:transition-none will-change-[opacity,transform] ${
            scrolled
              ? "grid-cols-[0fr] opacity-0 translate-x-1 scale-95 ml-0 pointer-events-none"
              : "grid-cols-[1fr] opacity-100 translate-x-0 scale-100 ml-1.5 sm:ml-3"
          }`}
        >
          <div className="min-w-0 overflow-hidden flex items-center gap-1.5">
            {extraAction}
            <NavAccountPill />
          </div>
        </div>
      </div>

      {/* Detached Theme Toggle — visible on all screens, collapses smoothly on scroll */}
      <div
        aria-hidden={scrolled}
        className={`pointer-events-auto grid transition-[grid-template-columns,opacity,transform,margin] duration-[500ms] ${FLUID_SPRING} motion-reduce:transition-none will-change-[opacity,transform] ${
          mounted ? "translate-y-0" : "-translate-y-2"
        } ${
          scrolled
            ? "grid-cols-[0fr] ml-0 opacity-0 scale-75 pointer-events-none"
            : "grid-cols-[1fr] ml-1.5 sm:ml-2 opacity-100 scale-100"
        }`}
      >
        <div className="min-w-0 overflow-hidden p-0.5">
          <ThemeToggle
            size="circle"
            className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 bg-white/90 dark:bg-[#1B1D1F]/90 backdrop-blur-xl border-slate-200/90 dark:border-white/[0.1] shadow-[0_12px_34px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.82)] transition-transform duration-250 hover:scale-105 active:scale-95"
          />
        </div>
      </div>
    </header>
  );
};
