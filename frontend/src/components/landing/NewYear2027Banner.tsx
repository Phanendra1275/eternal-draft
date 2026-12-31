"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

const STORAGE_KEY = "eternaldraft-ny2027-banner-seen";
const HOLD_MS = 5000;
const FADE_MS = 450;

export const NewYear2027Banner: React.FC = () => {
  const [phase, setPhase] = useState<"hidden" | "open" | "closing">("hidden");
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
      // Proceed to display even if sessionStorage is unavailable
    }
    setPhase("open");
    setSecondsLeft(5);

    let raf2 = 0;
    const raf = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to 2027 — Eternal Draft"
      className={`fixed inset-0 z-[100] flex flex-col justify-between bg-[#255BC9] text-white overflow-hidden select-none transition-opacity duration-[450ms] ease-out ${
        phase === "closing" ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Seamless royal-blue radial glow + centered overhead-painters 2027 artwork */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, #3470E4 0%, #265ECC 58%, #1C48A3 100%)",
        }}
      />
      <img
        src="/new-year-2027-banner.jpg"
        alt="Welcome 2027"
        className="absolute inset-0 w-full h-full object-contain sm:object-cover object-center pointer-events-none"
      />
      {/* Gentle edge vignette so editorial white typography stays razor crisp */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(to bottom, rgba(20,52,128,0.48) 0%, rgba(20,52,128,0.0) 18%, rgba(20,52,128,0.0) 72%, rgba(16,44,112,0.72) 100%)",
        }}
      />

      {/* Top Editorial Bar */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-10 pt-5 sm:pt-7">
        <div className="flex items-center gap-4 sm:gap-8 text-[11px] sm:text-xs font-medium tracking-[0.02em] text-white/95">
          <span>Eternal Draft</span>
          <span className="hidden sm:inline text-white/80">AI Captions</span>
          <span className="italic font-semibold text-white">2027 Edition</span>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={dismiss}
            aria-label="Skip New Year banner"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-[11px] font-mono font-semibold text-white transition cursor-pointer"
          >
            <span>Skip · {secondsLeft}s</span>
            <X className="w-3.5 h-3.5" />
          </button>
          <img
            src="/eternal-draft-icon.png"
            alt="Eternal Draft"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-white/30 shadow-lg"
          />
        </div>
      </div>

      {/* Bottom Tagline + Editorial Strip */}
      <div className="relative z-10 px-5 sm:px-10 pb-6 sm:pb-8 space-y-5 sm:space-y-6">
        <div className="text-center space-y-0.5 sm:space-y-1">
          <p className="text-lg sm:text-2xl md:text-[26px] font-medium tracking-[-0.02em] text-white drop-shadow-[0_2px_10px_rgba(12,34,90,0.45)]">
            Welcome 2027 with
          </p>
          <p className="text-sm sm:text-lg md:text-xl font-bold tracking-[-0.015em] text-[#FFD000] drop-shadow-[0_2px_12px_rgba(12,34,90,0.5)]">
            Eternal Draft &amp; New Opportunities.
          </p>
        </div>

        <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 text-[10px] sm:text-[11px] leading-snug text-white/85">
          <div>
            <div className="font-bold uppercase tracking-[0.06em] text-white">Edition</div>
            <div>Happy New Year 2027</div>
            <div className="text-white/70">Creator Launch</div>
          </div>
          <div>
            <div className="font-bold uppercase tracking-[0.06em] text-white">Studio</div>
            <div>AI Video Captions</div>
            <div className="text-white/70">Auto-Trim · 4K Export</div>
          </div>
          <div className="hidden sm:block">
            <div className="font-bold uppercase tracking-[0.06em] text-white">Languages</div>
            <div>18 Caption Presets</div>
            <div className="text-white/70">Telugu · Hindi · More</div>
          </div>
          <div className="text-right sm:text-left">
            <Link
              href="/pricing"
              onClick={dismiss}
              className="group inline-block"
            >
              <div className="font-bold uppercase tracking-[0.06em] text-[#FFD000] group-hover:underline">
                Explore Offers
              </div>
              <div className="text-white/90">Start Free Today →</div>
            </Link>
          </div>
        </div>
      </div>

      {/* 5-second Auto-dismiss Progress Bar */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15 z-20">
        <div
          className="h-full bg-[#FFD000] origin-left transition-transform ease-linear"
          style={{
            transitionDuration: `${HOLD_MS}ms`,
            transform: barStarted ? "scaleX(0)" : "scaleX(1)",
          }}
        />
      </div>
    </div>
  );
};
