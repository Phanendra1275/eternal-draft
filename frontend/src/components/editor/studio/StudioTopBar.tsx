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
  saveStatus,
  isSaving,
  savedNotice,
  canUndo,
  canRedo,
  onTitleChange,
  onTitleBlur,
  onUndo,
  onRedo,
  onLockedClick,
}) => {
  return (
    <header className="h-[46px] border-b border-white/[0.06] bg-[#0B0D12] px-3 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left: Bordered Home square + editable project filename */}
      <div className="flex items-center gap-2.5 min-w-0">
        <Link
          href="/projects"
          title="Back to Projects"
          className="w-8 h-8 rounded-lg bg-[#141720] hover:bg-[#1C212E] border border-white/[0.07] text-zinc-400 hover:text-white flex items-center justify-center transition shrink-0"
        >
          <Home className="w-[15px] h-[15px]" strokeWidth={1.75} />
        </Link>

        <input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          onBlur={onTitleBlur}
          aria-label="Project filename"
          className="bg-transparent text-[13.5px] font-semibold text-white hover:bg-white/[0.04] focus:outline-none focus:bg-white/[0.06] rounded-md px-1.5 py-1 truncate max-w-[200px] sm:max-w-[320px] md:max-w-[420px]"
        />

        {(isSaving || saveStatus === "saving" || savedNotice) && (
          <span className="hidden sm:inline-flex items-center text-[10px] text-zinc-500 shrink-0">
            {isSaving || saveStatus === "saving" ? (
              <Loader2 className="w-3 h-3 animate-spin text-[#3B82F6]" strokeWidth={1.75} />
            ) : (
              <Check className="w-3 h-3 text-emerald-400" strokeWidth={2} />
            )}
          </span>
        )}
      </div>

      {/* Right: Undo/Redo + Public Beta Free pill + Avatar dropdown pill */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="w-7 h-7 rounded-md hover:bg-white/[0.07] disabled:opacity-30 text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <Undo2 className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="w-7 h-7 rounded-md hover:bg-white/[0.07] disabled:opacity-30 text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <Redo2 className="w-[14px] h-[14px]" strokeWidth={1.75} />
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-[#121620] border border-white/[0.09] text-[11.5px] font-medium px-3 py-1 rounded-full whitespace-nowrap">
          <Sparkles className="w-3 h-3 text-[#60A5FA] shrink-0" strokeWidth={1.75} />
          <span className="text-zinc-300">Public Beta</span>
          <span className="text-zinc-600">·</span>
          <span className="text-[#60A5FA] font-semibold">All Pro Free</span>
        </div>

        <div className="bg-[#121620] border border-white/[0.08] rounded-full p-0.5 pr-1 flex items-center">
          <WorkspaceAvatarMenu onLockedClick={onLockedClick} />
        </div>
      </div>
    </header>
  );
};
