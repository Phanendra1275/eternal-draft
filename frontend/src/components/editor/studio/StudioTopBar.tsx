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
    <header className="h-[44px] border-b border-white/[0.07] bg-[#0D0F14] px-3 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left: 28x28 Home icon button + 1px divider + inline editable project title */}
      <div className="flex items-center gap-2 min-w-0">
        <Link
          href="/projects"
          title="Back to Projects"
          className="w-7 h-7 rounded-md hover:bg-white/[0.07] text-[#9CA3AF] hover:text-white flex items-center justify-center transition shrink-0"
        >
          <Home className="w-4 h-4" strokeWidth={1.75} />
        </Link>

        <span className="w-px h-4 bg-white/[0.1] shrink-0" aria-hidden="true" />

        <input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          onBlur={onTitleBlur}
          aria-label="Project filename"
          className="bg-transparent text-[13px] font-medium text-zinc-100 hover:bg-white/[0.04] focus:outline-none focus:bg-white/[0.06] rounded px-2 py-1 truncate max-w-[180px] sm:max-w-[280px] md:max-w-[360px]"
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

      {/* Right: Undo2 / Redo2 + Sparkles Public Beta Free pill + Avatar Menu */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="w-7 h-7 rounded-md hover:bg-white/[0.07] disabled:opacity-30 text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="w-7 h-7 rounded-md hover:bg-white/[0.07] disabled:opacity-30 text-zinc-300 hover:text-white flex items-center justify-center transition"
          >
            <Redo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <select
          value={aspectRatio}
          onChange={(e) => onAspectChange(e.target.value as AspectRatio)}
          aria-label="Aspect ratio"
          className="hidden md:block h-7 px-2 rounded-full bg-[#161923] border border-white/10 text-[11px] font-mono text-zinc-300 focus:outline-none focus:border-[#2563EB]"
        >
          <option value="9:16">9:16</option>
          <option value="original">Orig</option>
          <option value="4:5">4:5</option>
          <option value="1:1">1:1</option>
          <option value="16:9">16:9</option>
        </select>

        <div className="inline-flex items-center gap-1.5 bg-[#161923] border border-white/10 text-[11.5px] text-zinc-200 px-3 py-1 rounded-full whitespace-nowrap">
          <Sparkles className="w-3 h-3 text-[#60A5FA] shrink-0" strokeWidth={1.75} />
          <span>Public Beta · Free</span>
        </div>

        <WorkspaceAvatarMenu onLockedClick={onLockedClick} />
      </div>
    </header>
  );
};
