"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

const STORAGE_KEY = "eternaldraft-ny2027-overlay-seen";
const HOLD_MS = 5000;
const FADE_MS = 400;

export const NewYear2027Banner: React.FC = () => {
  const [phase, setPhase] = useState<"hidden" | "entering" | "open" | "closing">("hidden");
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [barStarted, setBarStarted] = useState(false);

  const dismiss = useCallback(() => {
    setPhase((prev) => {
      if (prev === "hidden" || prev === "closing") return prev;
      try {
        window.sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {
        // Ignore restricted storage contexts
      }
      return "closing";
    });
  }, []);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === "1") {
        return;
      }
    } catch {
      // Proceed even if sessionStorage is unavailable
    }

    setPhase("entering");
    setSecondsLeft(5);

    let raf2 = 0;
    const raf = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setPhase("open");
        setBarStarted(true);
      });
    });

    const tickId = window.setInterval(() => {
      setSecondsLeft((s) => (s > 1 ? s - 1 : 1));
    }, 1000);
    const holdTimer = window.setTimeout(() => {
      dismiss();
    }, HOLD_MS);

    return () => {
      window.cancelAnimationFrame(raf);
      window.cancelAnimationFrame(raf2);
      window.clearInterval(tickId);
      window.clearTimeout(holdTimer);
    };
  }, [dismiss]);

  useEffect(() => {
    if (phase !== "closing") return;
    const t = window.setTimeout(() => setPhase("hidden"), FADE_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase === "hidden") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [phase, dismiss]);

  if (phase === "hidden") return null;

  const isVisible = phase === "open";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to 2027 — Eternal Draft"
      data-nosnippet
      onClick={dismiss}
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-950/60 dark:bg-black/72 backdrop-blur-md transition-opacity duration-[400ms] ease-out ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Centered Floating Poster Card Overlay */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[340px] sm:max-w-[410px] aspect-[3/4] max-h-[86vh] rounded-[24px] overflow-hidden bg-[#255BC9] text-white shadow-[0_32px_90px_rgba(0,0,0,0.55)] ring-1 ring-white/25 select-none flex flex-col justify-between transition-all duration-[400ms] ease-out ${
          isVisible ? "scale-100 translate-y-0" : "scale-95 translate-y-2"
        }`}
      >
        {/* Artwork */}
        <img
          src="/new-year-2027-banner.jpg"
          alt="Welcome 2027 — Eternal Draft"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />

        {/* Soft top/bottom legibility gradient */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(to bottom, rgba(18,48,118,0.42) 0%, rgba(18,48,118,0) 20%, rgba(18,48,118,0) 70%, rgba(15,40,104,0.68) 100%)",
          }}
        />

        {/* Top Bar inside Poster Card */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-5 pt-4">
          <div className="flex items-center gap-3 text-[10px] sm:text-[11px] font-medium tracking-[0.02em] text-white/95">
            <span>Eternal Draft</span>
            <span className="text-white/75">AI Captions</span>
            <span className="italic font-semibold text-white">2027</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close New Year overlay"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/30 hover:bg-black/45 backdrop-blur-md border border-white/25 text-[10px] font-mono font-semibold text-white transition cursor-pointer"
            >
              <span>{secondsLeft}s</span>
              <X className="w-3 h-3" />
            </button>
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-7 h-7 rounded-[7px] object-cover border border-white/30 shadow-md"
            />
          </div>
        </div>

        {/* Bottom Tagline + Micro Info inside Poster Card */}
        <div className="relative z-10 px-5 pb-5 space-y-3.5">
          <div className="text-center space-y-0.5">
            <p className="text-base sm:text-lg font-medium tracking-[-0.02em] text-white drop-shadow-[0_2px_8px_rgba(10,28,80,0.5)]">
              Welcome 2027 with
            </p>
            <p className="text-xs sm:text-sm font-bold tracking-[-0.015em] text-[#FFD000] drop-shadow-[0_2px_10px_rgba(10,28,80,0.55)]">
              Eternal Draft &amp; New Opportunities.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-[9px] sm:text-[10px] leading-tight text-white/85">
            <div>
              <div className="font-bold uppercase tracking-[0.05em] text-white">Edition</div>
              <div>New Year 2027</div>
            </div>
            <div className="text-center">
              <div className="font-bold uppercase tracking-[0.05em] text-white">Studio</div>
              <div>Captions · 4K</div>
            </div>
            <div className="text-right">
              <Link
                href="/pricing"
                onClick={dismiss}
                className="group inline-block"
              >
                <div className="font-bold uppercase tracking-[0.05em] text-[#FFD000] group-hover:underline">
                  Offers →
                </div>
                <div className="text-white/90">Start Free</div>
              </Link>
            </div>
          </div>
        </div>

        {/* 5-second Auto-dismiss Progress Bar along bottom edge of card */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20 z-20">
          <div
            className="h-full bg-[#FFD000] origin-left transition-transform ease-linear"
            style={{
              transitionDuration: `${HOLD_MS}ms`,
              transform: barStarted ? "scaleX(0)" : "scaleX(1)",
            }}
          />
        </div>
      </div>
    </div>
  );
};
