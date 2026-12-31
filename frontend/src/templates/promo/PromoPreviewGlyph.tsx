"use client";

import React from "react";
import { PromoTemplateMeta } from "@/templates/promo/types";

const FONT_INTER = `"Inter", "Plus Jakarta Sans", sans-serif`;
const FONT_ARCHIVO = `"Archivo Black", "Montserrat", sans-serif`;
const FONT_ANTON = `"Anton", "Bebas Neue", sans-serif`;
const FONT_PLAYFAIR = `"Playfair Display", Georgia, serif`;
const FONT_SCRIPT = `"Pinyon Script", "Great Vibes", cursive`;
const FONT_JAKARTA = `"Plus Jakarta Sans", "Inter", sans-serif`;

const grad = (g: string, ds: string): React.CSSProperties => ({
  backgroundImage: g,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
  filter: ds,
});

export const PromoPreviewGlyph: React.FC<{ tpl: PromoTemplateMeta; compact?: boolean }> = ({
  tpl,
  compact = false,
}) => {
  const s = compact ? 0.64 : 1.05;

  switch (tpl.id) {
    case "pr-short-form":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 12 * s }} className="italic font-bold text-white -mb-0.5">
            The mistake in
          </span>
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: 21 * s,
              ...grad("linear-gradient(180deg,#FEF08A,#FACC15)", "drop-shadow(0 0 8px rgba(250,204,21,0.3))"),
            }}
            className="italic whitespace-nowrap"
          >
            SHORT FORM
          </span>
        </div>
      );

    case "pr-viral-edit":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 11.5 * s }} className="italic font-bold text-white -mb-0.5">
            The key to
          </span>
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: 21 * s,
              ...grad("linear-gradient(90deg,#3B82F6,#C084FC,#4F46E5)", "drop-shadow(0 0 8px rgba(139,92,246,0.34))"),
            }}
            className="italic whitespace-nowrap"
          >
            VIRAL EDIT
          </span>
        </div>
      );

    case "pr-retention":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 8.5 * s }} className="font-semibold text-zinc-100 -mb-1 z-10">
            The secret of
          </span>
          <span
            style={{
              fontFamily: FONT_PLAYFAIR,
              fontSize: 28 * s,
              ...grad("linear-gradient(180deg,#F87171,#DC2626,#991B1B)", "drop-shadow(0 0 8px rgba(220,38,38,0.32))"),
            }}
            className="italic font-bold whitespace-nowrap"
          >
            Retention
          </span>
        </div>
      );

    case "pr-attention":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 11.5 * s }} className="italic font-bold text-white -mb-0.5">
            The key to
          </span>
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: 20 * s,
              ...grad("linear-gradient(180deg,#DCFCE7,#4ADE80,#16A34A)", "drop-shadow(0 0 8px rgba(74,222,128,0.3))"),
            }}
            className="italic whitespace-nowrap"
          >
            ATTENTION
          </span>
        </div>
      );

    case "pr-glowing-text":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_JAKARTA, fontSize: 12.5 * s }} className="font-bold text-white -mb-2 z-10">
            Trending
          </span>
          <span
            style={{
              fontFamily: FONT_SCRIPT,
              fontSize: 30 * s,
              ...grad("linear-gradient(90deg,#FEF9C3,#FDBA74,#EA580C)", "drop-shadow(0 0 8px rgba(251,146,60,0.34))"),
            }}
            className="whitespace-nowrap"
          >
            Glowing Text
          </span>
        </div>
      );

    case "pr-nonstop-feeling":
      return (
        <div className="flex flex-col items-center leading-none">
          <div className="flex items-center gap-1">
            <span style={{ fontFamily: FONT_INTER, fontSize: 9.5 * s }} className="italic font-extrabold text-white">
              NONSTOP
            </span>
            <span style={{ fontSize: 7.5 * s }} className="text-emerald-400">
              ◆◆◆
            </span>
          </div>
          <span
            style={{
              fontFamily: FONT_ANTON,
              fontSize: 31 * s,
              ...grad("linear-gradient(180deg,#FFFFFF,#6EE7B7,#10B981)", "drop-shadow(0 0 8px rgba(52,211,153,0.28))"),
            }}
            className="leading-[0.88]"
          >
            FEELING
          </span>
        </div>
      );

    case "pr-transitions":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 10.5 * s }} className="italic font-bold text-white -mb-0.5">
            The problem with
          </span>
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: 18 * s,
              ...grad("linear-gradient(180deg,#E0E7FF,#A5B4FC,#7C3AED)", "drop-shadow(0 0 8px rgba(129,140,248,0.32))"),
            }}
            className="italic text-center leading-tight max-w-full"
          >
            TRANSITIONS
          </span>
        </div>
      );

    case "pr-success":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_INTER, fontSize: 10.5 * s }} className="self-start font-semibold text-white">
            The problem with
          </span>
          <span
            style={{
              fontFamily: FONT_ARCHIVO,
              fontSize: 22 * s,
              ...grad("linear-gradient(180deg,#FEF9C3,#FACC15,#CA8A04)", "drop-shadow(0 0 8px rgba(250,204,21,0.28))"),
            }}
            className="italic whitespace-nowrap"
          >
            SUCCESS
          </span>
        </div>
      );

    case "pr-infinite":
      return (
        <span
          style={{
            fontFamily: FONT_JAKARTA,
            fontSize: 12 * s,
            ...grad("linear-gradient(90deg,#EC4899,#A855F7,#3B82F6)", "drop-shadow(0 0 8px rgba(168,85,247,0.3))"),
          }}
          className="font-extrabold text-center leading-tight tracking-tight max-w-full"
        >
          One thought. Infinite Possibilities
        </span>
      );

    case "pr-preset-ice":
      return (
        <div className="flex flex-col items-center leading-none">
          <span style={{ fontFamily: FONT_JAKARTA, fontSize: 12.5 * s }} className="font-bold text-white -mb-0.5">
            Trending Text
          </span>
          <span
            style={{
              fontFamily: FONT_PLAYFAIR,
              fontSize: 27 * s,
              ...grad("linear-gradient(180deg,#F0F9FF,#7DD3FC,#0284C7)", "drop-shadow(0 0 8px rgba(56,189,248,0.32))"),
            }}
            className="font-black"
          >
            Preset
          </span>
        </div>
      );
  }
};
