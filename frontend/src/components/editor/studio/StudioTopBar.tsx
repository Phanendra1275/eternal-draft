"use client";

import React from "react";
import Link from "next/link";
import {
  Check,
  Home,
  Loader2,
  Redo2,
  Sparkles,
  Undo2,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WorkspaceAvatarMenu } from "@/components/WorkspaceAvatarMenu";
import { AspectRatio } from "@/lib/types";

interface StudioTopBarProps {
  title: string;
  aspectRatio: AspectRatio;
  saveStatus: "idle" | "saving" | "saved" | "offline";
  isSaving: boolean;
  savedNotice: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onTitleChange: (title: string) => void;
  onTitleBlur: () => void;
  onAspectChange: (ratio: AspectRatio) => void;
  onUndo: () => void;
  onRedo: () => void;
  onLockedClick?: (feature: string) => void;
}

export const StudioTopBar: React.FC<StudioTopBarProps> = ({
  title,
  aspectRatio,
  saveStatus,
  isSaving,
  savedNotice,
  canUndo,
  canRedo,
  onTitleChange,
  onTitleBlur,
  onAspectChange,
  onUndo,
  onRedo,
  onLockedClick,
}) => {
  return (
    <header className="h-12 border-b border-white/[0.07] bg-[#0B0D12] px-3 sm:px-4 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left: Home + Editable filename + Save dot */}
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href="/projects"
          title="Back to Projects"
          className="w-8 h-8 rounded-lg hover:bg-white/[0.06] text-zinc-400 hover:text-white flex items-center justify-center transition shrink-0"
        >
          <Home className="w-4 h-4" />
        </Link>

        <img
          src="/eternal-draft-icon.png"
          alt="eternalDraft"
          className="w-5 h-5 rounded-[5px] object-cover shrink-0 hidden sm:block"
        />

        <div className="flex items-center gap-2 min-w-0">
          <input
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            onBlur={onTitleBlur}
            aria-label="Project filename"
            className="bg-transparent text-[13px] font-semibold text-white/95 focus:outline-none focus:bg-white/[0.06] rounded px-1.5 py-0.5 truncate max-w-[160px] sm:max-w-[260px] md:max-w-[340px]"
          />
          <span
            className="hidden md:inline-flex items-center gap-1 text-[10px] font-medium shrink-0"
            title="Project sync status"
          >
            {isSaving || saveStatus === "saving" ? (
              <Loader2 className="w-3 h-3 animate-spin text-[#38BDF8]" />
            ) : savedNotice || saveStatus === "saved" ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : null}
            <span
              className={
                saveStatus === "offline"
                  ? "text-amber-400"
                  : saveStatus === "saving"
                    ? "text-[#38BDF8]"
                    : "text-zinc-500"
              }
            >
              {saveStatus === "saving"
                ? "Saving"
                : saveStatus === "offline"
                  ? "Local"
                  : "Saved"}
            </span>
          </span>
        </div>
      </div>

      {/* Right: Undo / Redo + Ratio + Public Beta Free Pill + Theme + Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-0.5 mr-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="w-7 h-7 rounded-md hover:bg-white/[0.06] disabled:opacity-30 text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="w-7 h-7 rounded-md hover:bg-white/[0.06] disabled:opacity-30 text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <select
          value={aspectRatio}
          onChange={(e) => onAspectChange(e.target.value as AspectRatio)}
          aria-label="Canvas aspect ratio"
          className="hidden sm:block h-7 px-2.5 rounded-full border border-white/[0.09] bg-[#12151E] text-[11px] font-mono text-zinc-200 focus:outline-none focus:border-[#2563EB]"
        >
          <option value="9:16">9:16</option>
          <option value="original">Original</option>
          <option value="4:5">4:5</option>
          <option value="1:1">1:1</option>
          <option value="16:9">16:9</option>
        </select>

        {/* Public Beta Free Pill (zero paywall pricing!) */}
        <div className="hidden lg:inline-flex items-center gap-1.5 h-7 px-3 rounded-full border border-[#2563EB]/40 bg-[#121A2D] text-[11px] font-medium whitespace-nowrap">
          <Sparkles className="w-3 h-3 text-[#38BDF8] shrink-0" />
          <span className="text-zinc-200">Public Beta</span>
          <span className="text-zinc-500">·</span>
          <span className="text-[#38BDF8] font-semibold">All Pro Features Free</span>
        </div>

        <div className="lg:hidden inline-flex items-center gap-1 h-7 px-2.5 rounded-full border border-[#2563EB]/40 bg-[#121A2D] text-[10px] font-semibold text-[#38BDF8]">
          <span>PUBLIC BETA · FREE</span>
        </div>

        <ThemeToggle size="sm" />
        <WorkspaceAvatarMenu onLockedClick={onLockedClick} />
      </div>
    </header>
  );
};
