"use client";

import React from "react";
import { ArrowUpRight, Plus } from "lucide-react";

const INSTAGRAM_URL =
  "https://www.instagram.com/eternal_draft?jplx=MWFydjBwcDk2YWdmNg==";

const IG_GLYPH_PATH =
  "M12 2.163c3.204 0 3.584.012 4.85.07 1.366.062 2.633.336 3.608 1.311.975.975 1.249 2.242 1.311 3.608.058 1.266.07 1.646.07 4.85s-.012 3.584-.07 4.85c-.062 1.366-.336 2.633-1.311 3.608-.975.975-2.242 1.249-3.608 1.311-1.266.058-1.646.07-4.85.07s-3.584-.012-4.85-.07c-1.366-.062-2.633-.336-3.608-1.311-.975-.975-1.249-2.242-1.311-3.608C2.175 15.584 2.163 15.204 2.163 12s.012-3.584.07-4.85c.062-1.366.336-2.633 1.311-3.608.975-.975 2.242-1.249 3.608-1.311 1.266-.058 1.646-.07 4.85-.07zM12 0C8.741 0 8.333.014 7.053.072 5.775.13 4.903.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.014 8.333 0 8.741 0 12s.014 3.668.072 4.948c.058 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.986 8.741 24 12 24s3.668-.014 4.948-.072c1.277-.058 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.058-1.28.072-1.687.072-4.948s-.014-3.667-.072-4.947c-.058-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm7.846-10.405a1.44 1.44 0 1 1-2.88 0 1.44 1.44 0 0 1 2.88 0z";

function IgGlyph({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d={IG_GLYPH_PATH} />
    </svg>
  );
}

interface FloatingBadgeProps {
  className?: string;
  sizeClass?: string;
  iconClass?: string;
  transformStyle: string;
}

function FloatingIgTile({
  className = "",
  sizeClass = "w-16 h-16 rounded-[18px]",
  iconClass = "w-8 h-8",
  transformStyle,
}: FloatingBadgeProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute ${className}`}
      style={{ transform: transformStyle }}
    >
      <div
        className={`${sizeClass} relative flex items-center justify-center bg-gradient-to-br from-white via-[#F6F9FF] to-[#DFEAFF] text-[#1C82F7] transition-transform duration-500`}
        style={{
          boxShadow: [
            "3px 4px 0 #CFE0FF",
            "6px 8px 0 #B6CEFF",
            "9px 12px 0 #9AB9F8",
            "16px 22px 34px rgba(10, 44, 145, 0.42)",
          ].join(", "),
        }}
      >
        <IgGlyph className={iconClass} />
      </div>
    </div>
  );
}

interface InstagramPromoPosterProps {
  className?: string;
  contained?: boolean;
}

export const InstagramPromoPoster: React.FC<InstagramPromoPosterProps> = ({
  className = "",
  contained = true,
}) => {
  return (
    <section
      aria-label="Follow @eternal_draft on Instagram for promo codes"
      className={`${contained ? "max-w-5xl mx-auto px-4 sm:px-6" : "w-full"} ${className}`}
    >
      {/* Obsidian Satin Silk Stage (keeps rich reference contrast in both light & dark modes) */}
      <div className="relative overflow-hidden rounded-[24px] sm:rounded-[34px] bg-[#050608] border border-slate-300/60 dark:border-white/[0.08] px-4 sm:px-10 md:px-14 py-10 sm:py-24 shadow-[0_30px_80px_-28px_rgba(15,23,42,0.35)] dark:shadow-[0_34px_90px_-30px_rgba(0,0,0,0.85)]">
        {/* Photorealistic Dark Silk Texture */}
        <img
          src="/silk-backdrop.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-75 brightness-[0.82]"
        />

        {/* Deep Edge Vignette for Seamless Depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_78%_74%_at_50%_50%,rgba(0,0,0,0.08)_22%,rgba(3,4,6,0.88)_100%)]"
        />

        {/* Soft Electric Blue Backlight Radiating Behind the Banner */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] max-w-[760px] h-[240px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(31,158,255,0.48)_0%,rgba(66,92,246,0.28)_48%,transparent_75%)] blur-2xl"
        />

        {/* Floating Vibrant Gradient Banner Card */}
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative z-10 mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6 md:gap-4 w-full max-w-[760px] rounded-[22px] sm:rounded-[28px] px-5 sm:px-10 py-7 sm:py-10 bg-[linear-gradient(108deg,#19A8F6_0%,#1D7DF7_58%,#4F5AF6_100%)] ring-1 ring-white/25 transition-transform duration-300 ease-out hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          style={{
            boxShadow:
              "0 24px 64px -16px rgba(24, 128, 248, 0.62), inset 0 1px 0 rgba(255,255,255,0.34)",
          }}
        >
          {/* Subtle Top-Left Gloss Highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[24px] sm:rounded-[28px] bg-[radial-gradient(ellipse_65%_85%_at_12%_0%,rgba(255,255,255,0.22),transparent_62%)]"
          />

          {/* Left Copy Block */}
          <div className="relative z-20 flex flex-col justify-between gap-5 max-w-[285px]">
            <h2 className="text-[36px] sm:text-[46px] font-bold tracking-[-0.035em] leading-[1.02] text-white drop-shadow-[0_2px_12px_rgba(0,40,120,0.2)]">
              Discounts
              <br />
              Updates
              <br />
              Offers
            </h2>

            <div className="flex items-start gap-3">
              <span className="mt-0.5 w-7 h-7 rounded-full bg-white text-[#1C82F7] flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(0,30,110,0.22)]">
                <Plus className="w-4 h-4 stroke-[3]" />
              </span>
              <p className="text-[12px] sm:text-[13px] leading-[1.42] text-white/95 font-medium">
                Follow{" "}
                <strong className="font-bold text-white">@eternal_draft</strong>{" "}
                on Instagram to claim your promo code for a special discount.
              </p>
            </div>
          </div>

          {/* Right 3D Floating Visual Cluster */}
          <div className="relative z-20 w-full md:w-[360px] h-[200px] sm:h-[214px] md:-my-10 shrink-0 flex items-center justify-center md:justify-end">
            {/* Curved Dashed Flight Path */}
            <svg
              aria-hidden="true"
              viewBox="0 0 380 220"
              fill="none"
              className="pointer-events-none absolute -inset-x-4 -inset-y-6 w-[calc(100%+32px)] h-[calc(100%+48px)] opacity-75"
            >
              <path
                d="M178 214C224 148 258 96 318 46"
                stroke="rgba(255,255,255,0.68)"
                strokeWidth="2"
                strokeDasharray="7 7"
                strokeLinecap="round"
              />
              <path
                d="M36 92C78 70 112 72 152 104"
                stroke="rgba(255,255,255,0.4)"
                strokeWidth="1.75"
                strokeDasharray="5 6"
                strokeLinecap="round"
              />
            </svg>

            {/* Large Floating 3D Instagram Badge (Left of QR) */}
            <FloatingIgTile
              className="left-0 sm:left-1 top-2 md:-top-4 z-30 transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:-translate-x-1"
              sizeClass="w-[56px] h-[56px] sm:w-[82px] sm:h-[82px] rounded-[16px] sm:rounded-[24px]"
              iconClass="w-7 h-7 sm:w-11 sm:h-11"
              transformStyle="perspective(760px) rotateZ(-14deg) rotateY(18deg) rotateX(10deg)"
            />

            {/* Hero 3D Extruded White QR Code Tile */}
            <div
              className="relative z-20 ml-8 sm:ml-0 md:mr-14 w-[144px] h-[144px] sm:w-[196px] sm:h-[196px] rounded-[22px] sm:rounded-[30px] p-2.5 sm:p-3.5 bg-gradient-to-br from-white via-[#F9FBFF] to-[#E8F0FF] transition-transform duration-500 ease-out [transform:perspective(860px)_rotateZ(-9deg)_rotateY(-12deg)_rotateX(10deg)] group-hover:[transform:perspective(860px)_rotateZ(-6deg)_rotateY(-6deg)_rotateX(6deg)_translateY(-4px)]"
              style={{
                boxShadow: [
                  "4px 5px 0 #DCE7FF",
                  "8px 10px 0 #C6D9FF",
                  "12px 15px 0 #AEC8FA",
                  "16px 20px 0 #93B4F5",
                  "26px 34px 52px rgba(8, 38, 128, 0.56)",
                ].join(", "),
              }}
            >
              <div className="relative w-full h-full rounded-[14px] overflow-hidden bg-white">
                <img
                  src="/eternal-draft-ig-qr.svg"
                  alt="Scan QR code to follow @eternal_draft on Instagram"
                  className="w-full h-full object-contain block"
                />
                {/* Center Instagram Badge (safe under ECC level H 30% recovery) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[22%] h-[22%] rounded-[9px] bg-white p-[3px] shadow-[0_2px_8px_rgba(27,124,246,0.3)] flex items-center justify-center"
                >
                  <div className="w-full h-full rounded-[6px] bg-gradient-to-br from-[#19A2F7] to-[#2B6BF6] text-white flex items-center justify-center">
                    <IgGlyph className="w-[66%] h-[66%]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Small Upper-Right Floating 3D Badge */}
            <FloatingIgTile
              className="right-1 sm:right-2 -top-2 md:-top-5 z-30 transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:translate-x-1"
              sizeClass="w-11 h-11 sm:w-12 sm:h-12 rounded-[14px]"
              iconClass="w-5 h-5 sm:w-6 sm:h-6"
              transformStyle="perspective(680px) rotateZ(12deg) rotateY(-18deg) rotateX(12deg)"
            />

            {/* Peeking Lower-Right Floating 3D Badge */}
            <FloatingIgTile
              className="-right-1 sm:right-0 bottom-1 md:bottom-0 z-10 hidden sm:block transition-transform duration-500 ease-out group-hover:translate-y-1 group-hover:translate-x-1"
              sizeClass="w-14 h-14 rounded-[16px]"
              iconClass="w-7 h-7"
              transformStyle="perspective(680px) rotateZ(-18deg) rotateY(-16deg) rotateX(8deg)"
            />
          </div>
        </a>

        {/* Minimal Action Caption Below Poster */}
        <div className="relative z-10 mt-9 flex justify-center">
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] hover:bg-white/[0.12] backdrop-blur-md text-[11px] font-medium text-zinc-200 transition"
          >
            <span>Scan QR or tap to follow @eternal_draft</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#58BEFA]" />
          </a>
        </div>
      </div>
    </section>
  );
};
