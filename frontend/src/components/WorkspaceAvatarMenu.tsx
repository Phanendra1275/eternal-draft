"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileText, FolderKanban, History, Lock, LogOut, ShieldCheck } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";

interface WorkspaceAvatarMenuProps {
  onLockedClick?: (feature: string) => void;
}

export const WorkspaceAvatarMenu: React.FC<WorkspaceAvatarMenuProps> = ({
  onLockedClick,
}) => {
  const [open, setOpen] = useState(false);
  const user = useUser();
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleSignOut = async () => {
    // "local" ends this browser's session only, not the user's other devices
    await getSupabaseBrowserClient()?.auth.signOut({ scope: "local" });
    window.location.assign("/");
  };

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Workspace menu"
        className="w-8 h-8 rounded-full bg-[#49B0EA]/20 hover:bg-[#49B0EA]/30 border border-[#49B0EA]/40 text-[#87D2FA] text-xs font-bold flex items-center justify-center transition"
      >
        {(user?.email?.[0] ?? "E").toUpperCase()}
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-56 rounded-xl border border-white/10 bg-[#111315] shadow-2xl overflow-hidden py-1.5">
          <div className="px-3.5 py-2 border-b border-white/[0.06]">
            <div className="text-xs font-bold text-white truncate" title={user?.email}>
              {user?.email ?? "Eternal Draft"}
            </div>
            <div className="text-[10px] font-mono text-[#49B0EA]">Free plan · Public Beta</div>
          </div>

          <Link
            href="/projects"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <FolderKanban className="w-3.5 h-3.5 text-zinc-400" />
            Projects Dashboard
          </Link>
          <Link
            href="/changelog"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <History className="w-3.5 h-3.5 text-zinc-400" />
            Version log
          </Link>
          <Link
            href="/terms"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <FileText className="w-3.5 h-3.5 text-zinc-400" />
            Terms of Service
          </Link>
          <Link
            href="/privacy"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            Privacy Policy
          </Link>
          {onLockedClick && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onLockedClick("Pricing");
              }}
              className="w-full px-3.5 py-2 text-xs text-zinc-400 hover:bg-white/[0.06] flex items-center justify-between transition border-t border-white/[0.06] mt-1 pt-2"
            >
              <span>Upgrade plan</span>
              <Lock className="w-3 h-3 text-zinc-500" />
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5 transition"
            >
              <LogOut className="w-3.5 h-3.5 text-zinc-400" />
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
};
