"use client";

import React from "react";
import Link from "next/link";

export const HeroSection: React.FC = () => {
  return (
    <section
      className="relative overflow-hidden min-h-[82vh] flex items-center justify-center pt-36 pb-16 px-6 text-center border-b border-slate-200 dark:border-transparent"
      style={{ backgroundColor: "#08090A" }}
    >
      {/* Seamless Looping Black Hole Background Video (intentional dark cinema frame in both themes) */}
      <video
        src="/videos/hero-blackhole.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        style={{ transform: "translateZ(0) scale(1.05)", willChange: "transform" }}
        className="absolute inset-0 h-full w-full object-cover object-top pointer-events-none opacity-70"
      />

      {/* Faint 48px x 48px Hairline Grid + Top Radial Sky Glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-[1] bg-[linear-gradient(to_right,rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:48px_48px]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[280px] pointer-events-none z-[1]"
        style={{
          background:
            "radial-gradient(ellipse 50% 140px at 50% 0%, rgba(73,176,234,0.16), transparent)",
        }}
      />

      {/* Dark Gradient Vignette (keeps hero typography WCAG AAA over video in both light & dark modes) */}
      <div
        className="absolute inset-0 pointer-events-none z-[1]"
        style={{
          background:
            "linear-gradient(to bottom, rgba(8,9,10,0.72) 0%, rgba(8,9,10,0.42) 55%, #08090A 100%)",
        }}
      />

      <div className="max-w-4xl mx-auto relative z-10 flex flex-col items-center">
        <h1 className="text-4xl sm:text-5xl lg:text-[60px] font-bold tracking-[-0.035em] leading-[1.08] mb-5 text-white">
          Word-Timed Captions &amp; Auto-Trim, Made by Desi Creators,{" "}
          <span className="font-serif-italic font-normal text-[#49B0EA]">
            For Desi Creators
          </span>
        </h1>

        <p className="text-sm sm:text-base max-w-2xl mb-8 leading-relaxed text-zinc-300">
          Auto-generate accurate word-timed captions and strip silences, filler words, &amp; bad
          takes in all major <strong className="text-white font-semibold">desi &amp; global languages</strong>{" "}
          in seconds.
        </p>

        <div className="flex flex-col items-center gap-3">
          <Link
            href="/projects"
            className="px-7 py-3.5 rounded-full bg-[#49B0EA] hover:bg-[#87D2FA] text-[#050505] font-bold text-xs sm:text-sm transition shadow-[0_0_32px_rgba(73,176,234,0.38),inset_0_1px_0_rgba(255,255,255,0.4)]"
          >
            Get started now →
          </Link>
          <span className="font-mono-label text-[11px] uppercase tracking-[0.1em] text-zinc-400">
            100% Free Public Beta · No Watermark
          </span>
        </div>
      </div>
    </section>
  );
};

export const HeroSectionMemo = React.memo(HeroSection);
