"use client";

import React from "react";
import { FluxoTemplateMeta } from "@/templates/fluxo/types";

const FONT_INTER = `"Inter", "Plus Jakarta Sans", sans-serif`;
const FONT_ANTON = `"Anton", "Impact", sans-serif`;
const FONT_BEBAS = `"Bebas Neue", "Anton", sans-serif`;
const FONT_MONTSERRAT = `"Montserrat", "Inter", sans-serif`;
const FONT_ARCHIVO = `"Archivo Black", "Syne", sans-serif`;
const FONT_CAVEAT = `"Caveat", cursive`;
const FONT_SCRIPT = `"Pinyon Script", "Great Vibes", cursive`;

export const FluxoPreviewGlyph: React.FC<{ tpl: FluxoTemplateMeta; compact?: boolean }> = ({
  tpl,
  compact = false,
}) => {
  const s = compact ? 0.72 : 1;

  switch (tpl.id) {
    case "fc-lyrical-pop":
      return (
        <div
          style={{ fontFamily: FONT_INTER, fontSize: 18 * s }}
          className="text-left leading-[1.08] font-medium text-white"
        >
          <div>zaroorat</div>
          <div className="whitespace-pre">hi  nahi</div>
          <div>hai.</div>
        </div>
      );
    case "fc-center-script":
      return (
        <div className="flex items-center justify-center gap-1 leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 10 * s }} className="font-bold text-white -translate-y-1.5">
            tum ek
          </span>
          <span
            style={{
              fontFamily: FONT_CAVEAT,
              fontSize: 27 * s,
              textShadow: "0 0 8px rgba(239,35,60,0.42)",
            }}
            className="font-bold text-[#EF233C] -rotate-3"
          >
            video
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 10 * s }} className="font-bold text-white translate-y-2">
            banao
          </span>
        </div>
      );
    case "fc-script-lessons":
      return (
        <div className="flex flex-col items-start leading-none">
          <span style={{ fontFamily: FONT_SCRIPT, fontSize: 30 * s }} className="text-white -mb-2.5 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">
            Are
          </span>
          <span style={{ fontFamily: FONT_BEBAS, fontSize: 16 * s }} className="text-[#EF233C] tracking-wide pl-2">
            THE REAL LESSONS
          </span>
        </div>
      );
    case "fc-hand-wiggle":
      return (
        <div style={{ fontFamily: FONT_CAVEAT, fontSize: 15 * s }} className="font-bold text-white text-center leading-tight max-w-full">
          salpie algorithm views
        </div>
      );
    case "fc-hand-underline":
      return (
        <div style={{ fontFamily: FONT_CAVEAT, fontSize: 14 * s }} className="font-bold text-white text-center leading-tight max-w-full">
          salpie{" "}
          <span className="relative inline-block">
            algorithm
            <svg viewBox="0 0 100 12" className="w-full h-2.5 -mt-1">
              <path d="M2 8 Q 50 2, 98 7" stroke="#EF4444" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
          </span>{" "}
          views
        </div>
      );
    case "fc-red-signature":
      return (
        <div className="relative flex items-center justify-center max-w-full">
          <span style={{ fontFamily: FONT_ANTON, fontSize: 15 * s }} className="text-[#DC2626] text-center leading-tight">
            BUT YOU NEED TO
          </span>
          <span
            style={{
              fontFamily: FONT_SCRIPT,
              fontSize: 20 * s,
              textShadow: "0 0 8px rgba(255,255,255,0.4)",
            }}
            className="absolute text-white translate-y-2 -rotate-3 whitespace-nowrap"
          >
            Love Hard
          </span>
        </div>
      );
    case "fc-glow-caps":
      return (
        <div
          style={{
            fontFamily: FONT_MONTSERRAT,
            fontSize: 15 * s,
            textShadow: "0 0 9px rgba(255,255,255,0.36)",
          }}
          className="text-center font-extrabold tracking-wider text-white leading-[1.05]"
        >
          WHAT DO
          <br />
          YOU ALL
        </div>
      );
    case "fc-italic-glow":
      return (
        <div
          style={{
            fontFamily: FONT_INTER,
            fontSize: 19 * s,
            textShadow: "0 0 9px rgba(255,255,255,0.38)",
          }}
          className="font-extrabold italic text-white whitespace-nowrap"
        >
          has enough
        </div>
      );
    case "fc-mint-pop":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 10 * s }} className="self-start font-extrabold text-white -mb-0.5">
            apne
          </span>
          <span style={{ fontFamily: FONT_ANTON, fontSize: 30 * s }} className="text-[#22C55E] leading-[0.88]">
            school
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 10 * s }} className="self-end font-extrabold text-white -mt-0.5">
            me
          </span>
        </div>
      );
    case "fc-paper-tags":
      return (
        <div className="flex items-center justify-center gap-0.5 text-white font-extrabold" style={{ fontSize: 11 * s }}>
          <span className="px-1.5 py-0.5 bg-[#A05A38] -rotate-3 rounded-[2px] shadow">i&apos;m</span>
          <span className="px-1.5 py-0.5 bg-[#7C4426] rotate-2 rounded-[2px] shadow">back</span>
          <span className="px-1.5 py-0.5 bg-[#9A5B37] -rotate-2 rounded-[2px] shadow">with</span>
        </div>
      );
    case "fc-ekdam":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 8 * s }} className="italic font-semibold text-white">
            So
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 17 * s }} className="font-extrabold italic text-[#F97316]">
            Incredibly
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 8 * s }} className="italic font-semibold text-white">
            Good
          </span>
        </div>
      );
    case "fc-kinetic-stack":
      return (
        <div style={{ fontFamily: FONT_ANTON, fontSize: 22 * s }} className="flex flex-col items-center leading-[0.88]">
          <span className="text-white">PURE</span>
          <span className="text-[#D9F936]">KINETIC</span>
          <span className="text-white">ENERGY</span>
        </div>
      );
    case "fc-trio-lockup":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_CAVEAT, fontSize: 12 * s }} className="text-white -mb-0.5">
            just
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 15 * s }} className="font-black text-white tracking-tight">
            Unbelievable
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 6.5 * s }} className="text-zinc-300 tracking-[0.35em] mt-0.5">
            RIGHT
          </span>
        </div>
      );
    case "fc-neon-script":
      return (
        <div className="relative flex flex-col items-center leading-none">
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: 20 * s,
              textShadow: "0 0 8px rgba(57,255,20,0.38)",
            }}
            className="text-[#39FF14]"
          >
            glowing
          </span>
          <span style={{ fontFamily: FONT_SCRIPT, fontSize: 16 * s }} className="text-white -mt-2 drop-shadow">
            vibes
          </span>
        </div>
      );
    case "fc-zyada":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 9 * s }} className="font-extrabold text-white tracking-wider">
            KEEP IT
          </span>
          <span style={{ fontFamily: FONT_ARCHIVO, fontSize: 13 * s }} className="text-[#22C55E] tracking-tight mt-0.5">
            HYPER CLEAN
          </span>
        </div>
      );
    case "fc-magazine":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_SCRIPT, fontSize: 11 * s }} className="self-end text-white -mb-0.5">
            And THEN
          </span>
          <span style={{ fontFamily: FONT_MONTSERRAT, fontSize: 15 * s }} className="font-black italic text-white">
            EVERYTHING
          </span>
          <span style={{ fontFamily: FONT_SCRIPT, fontSize: 9 * s }} className="self-end text-white/90">
            just made sense
          </span>
        </div>
      );
    case "fc-felt-forever":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 9 * s }} className="font-extrabold italic text-white">
            felt
          </span>
          <span style={{ fontFamily: FONT_SCRIPT, fontSize: 30 * s }} className="text-white -my-1.5 drop-shadow-[0_0_12px_rgba(255,255,255,0.6)]">
            Forever
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 9 * s }} className="font-extrabold text-white">
            in a moment
          </span>
        </div>
      );
    case "fc-editorial-justify":
      return (
        <div style={{ fontFamily: FONT_INTER, fontSize: 8 * s }} className="w-full px-1 text-white">
          <div className="flex justify-between font-medium">
            <span>All</span>
            <span>the</span>
            <span>content</span>
          </div>
          <div className="font-bold tracking-wider mt-0.5 text-center">CREATORS OUT THERE.</div>
        </div>
      );
    case "fc-back-green":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 8.5 * s }} className="self-start font-semibold text-white">
            i&apos;m
          </span>
          <span style={{ fontFamily: FONT_ARCHIVO, fontSize: 20 * s }} className="text-[#22C55E] leading-[0.9]">
            BACK
          </span>
          <span style={{ fontFamily: FONT_INTER, fontSize: 8.5 * s }} className="self-end font-semibold text-white">
            with
          </span>
        </div>
      );
    case "fc-yellow-signature":
      return (
        <div className="relative flex items-center justify-center max-w-full">
          <span style={{ fontFamily: FONT_ANTON, fontSize: 19 * s }} className="text-[#FDE047] text-center leading-tight">
            I&apos;M BACK
          </span>
          <span
            style={{
              fontFamily: FONT_CAVEAT,
              fontSize: 24 * s,
              textShadow: "0 0 8px rgba(239,35,60,0.38)",
            }}
            className="absolute font-bold text-[#EF233C] -rotate-6 translate-y-2.5"
          >
            With
          </span>
        </div>
      );
  }
};
