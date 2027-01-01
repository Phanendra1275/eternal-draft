"use client";

import React from "react";

interface PhoneMockupPlayerProps {
  videoSrc?: string;
  activeWord: string;
  wordKey: string;
  languageBadge: string;
  captionFontFamily?: string;
  captionClassName?: string;
}

export const PhoneMockupPlayer: React.FC<PhoneMockupPlayerProps> = ({
  videoSrc = "/showcase/demo-reel.mp4",
  activeWord,
  wordKey,
  languageBadge,
  captionFontFamily = `"Pinyon Script", "Alex Brush", cursive`,
  captionClassName = "text-[48px] font-normal leading-none text-center lowercase tracking-tight",
}) => {
  return (
    <div className="relative w-full max-w-[320px] sm:max-w-[340px] mx-auto select-none">
      {/* Left Side Titanium Hardware Buttons (Action + Volume Up / Down) */}
      <div
        aria-hidden="true"
        className="absolute -left-[3px] top-[88px] w-[3px] h-6 rounded-l-sm bg-gradient-to-b from-[#3A3E45] to-[#1F2227] shadow-sm"
      />
      <div
        aria-hidden="true"
        className="absolute -left-[3px] top-[130px] w-[3px] h-11 rounded-l-sm bg-gradient-to-b from-[#3A3E45] to-[#1F2227] shadow-sm"
      />
      <div
        aria-hidden="true"
        className="absolute -left-[3px] top-[184px] w-[3px] h-11 rounded-l-sm bg-gradient-to-b from-[#3A3E45] to-[#1F2227] shadow-sm"
      />

      {/* Right Side Power Button */}
      <div
        aria-hidden="true"
        className="absolute -right-[3px] top-[148px] w-[3px] h-16 rounded-r-sm bg-gradient-to-b from-[#3A3E45] to-[#1F2227] shadow-sm"
      />

      {/* Outer Titanium Chassis (intentionally dark hardware frame in both themes) */}
      <div className="rounded-[48px] p-[10px] bg-gradient-to-b from-[#2A2D32] via-[#141619] to-[#23262B] ring-1 ring-slate-900/15 dark:ring-white/15 shadow-[0_28px_64px_-15px_rgba(15,23,42,0.28)] dark:shadow-[0_30px_80px_-15px_rgba(73,176,234,0.16)]">
        {/* Inner Screen */}
        <div className="relative w-full aspect-[9/19.2] rounded-[38px] overflow-hidden bg-black">
          {/* Looping 9:16 Creator Demo Video */}
          <video
            src={videoSrc}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Subtle top/bottom contrast vignette */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/65 pointer-events-none z-10" />

          {/* Top Status Bar + Dynamic Island */}
          <div className="absolute top-0 inset-x-0 px-6 pt-3.5 flex items-center justify-between pointer-events-none z-20">
            <span className="text-[11px] font-semibold text-white tracking-tight">9:41</span>

            {/* Dynamic Island */}
            <div className="absolute left-1/2 -translate-x-1/2 top-3 w-[92px] h-[25px] rounded-full bg-black ring-1 ring-white/10 flex items-center justify-end pr-2.5">
              <span className="w-2 h-2 rounded-full bg-[#111827] ring-1 ring-white/10" />
            </div>

            {/* Signal, Wi-Fi & Battery Icons */}
            <div className="flex items-center gap-1.5 text-white">
              {/* Cellular bars */}
              <svg width="13" height="10" viewBox="0 0 13 10" fill="currentColor" aria-hidden="true">
                <rect x="0" y="6" width="2" height="4" rx="0.5" />
                <rect x="3.5" y="4.2" width="2" height="5.8" rx="0.5" />
                <rect x="7" y="2.2" width="2" height="7.8" rx="0.5" />
                <rect x="10.5" y="0" width="2" height="10" rx="0.5" />
              </svg>
              {/* Wi-Fi */}
              <svg width="12" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <path d="M1.5 3.5C5.2 0.2 10.8 0.2 14.5 3.5" />
                <path d="M4.2 6.3C6.4 4.3 9.6 4.3 11.8 6.3" />
                <circle cx="8" cy="9.8" r="1" fill="currentColor" stroke="none" />
              </svg>
              {/* Battery */}
              <div className="flex items-center gap-0.5">
                <div className="w-[18px] h-[9px] rounded-[2.5px] border border-white/80 p-[1px] flex items-center">
                  <div className="w-full h-full bg-white rounded-[1px]" />
                </div>
                <div className="w-[1.5px] h-[3.5px] bg-white/80 rounded-r-sm" />
              </div>
            </div>
          </div>

          {/* Top-Left eternalDraft Brand Pill */}
          <div className="absolute top-12 left-3.5 z-20 pointer-events-none bg-black/45 backdrop-blur-md border border-white/15 rounded-full px-2.5 py-1 flex items-center gap-1.5 shadow-sm">
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-3.5 h-3.5 rounded-[3px] object-cover shrink-0"
            />
            <span className="text-[11px] font-bold tracking-tight text-white leading-none">
              eternal<span className="text-[#49B0EA]">Draft</span>
            </span>
            <span className="font-mono-label text-[7px] font-bold uppercase tracking-[0.06em] px-1 py-[2px] rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 leading-none">
              BETA
            </span>
          </div>

          {/* Top-Right Active Language Tag */}
          <div className="absolute top-12 right-3.5 z-20 pointer-events-none bg-black/45 backdrop-blur-md border border-white/15 rounded-full px-2.5 py-1 text-[10px] font-medium text-white/95 leading-none shadow-sm">
            {languageBadge}
          </div>

          {/* Animated Word-Timed Captions (Lower-Middle Safe Zone) */}
          <div className="absolute inset-x-4 bottom-20 z-20 flex items-center justify-center pointer-events-none">
            <span
              key={wordKey}
              style={{
                fontFamily: captionFontFamily,
                color: "#FFFFFF",
                textShadow: "0 4px 20px rgba(0,0,0,0.82)",
              }}
              className={captionClassName}
            >
              {activeWord}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
