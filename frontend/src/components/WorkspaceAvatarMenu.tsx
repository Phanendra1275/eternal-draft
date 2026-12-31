"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CreditCard, FileText, FolderKanban, History, LogOut, Moon, Shield, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { fetchAdminAccess } from "@/lib/api";
import { clearInMemoryMedia } from "@/lib/mediaStore";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";

interface WorkspaceAvatarMenuProps {
  onLockedClick?: (feature: string) => void;
}

export const WorkspaceAvatarMenu: React.FC<WorkspaceAvatarMenuProps> = () => {
  const [open, setOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const adminCheckedForRef = useRef<string | null>(null);
  const { theme, setTheme } = useTheme();
  const user = useUser();
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsAdmin(false);
    if (!open || !user?.id) return;
    if (adminCheckedForRef.current === user.id) return;
    adminCheckedForRef.current = user.id;
    fetchAdminAccess()
      .then((res) => setIsAdmin(Boolean(res.isAdmin)))
      .catch(() => setIsAdmin(false));
  }, [open, user?.id]);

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
    clearInMemoryMedia();
    setIsAdmin(false);
    adminCheckedForRef.current = null;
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
        className="w-8 h-8 rounded-full bg-sky-600/12 hover:bg-sky-600/20 border border-sky-600/30 text-[#0369A1] dark:bg-[#49B0EA]/20 dark:hover:bg-[#49B0EA]/30 dark:border-[#49B0EA]/40 dark:text-[#87D2FA] text-xs font-bold flex items-center justify-center transition cursor-pointer"
      >
        {(user?.email?.[0] ?? "E").toUpperCase()}
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-56 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] shadow-xl dark:shadow-2xl overflow-hidden py-1.5">
          <div className="px-3.5 py-2 border-b border-slate-200/80 dark:border-white/[0.06]">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate" title={user?.email}>
              {user?.email ?? "Eternal Draft"}
            </div>
            <div className="text-[10px] font-mono text-[#0369A1] dark:text-[#49B0EA]">
              Free plan · Public Beta
            </div>
          </div>

          <div className="px-3 py-2 border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Theme</span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#08090A] p-0.5">
              <button
                type="button"
                onClick={() => setTheme("light")}
                aria-label="Light theme"
                className={`px-2 py-1 rounded-md text-[10px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                  theme === "light"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Sun className="w-3 h-3" />
                Light
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                aria-label="Dark theme"
                className={`px-2 py-1 rounded-md text-[10px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                  theme === "dark"
                    ? "bg-[#16191C] text-white shadow-sm"
                    : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Moon className="w-3 h-3" />
                Dark
              </button>
            </div>
          </div>

          <Link
            href="/projects"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <FolderKanban className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            Projects Dashboard
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              Admin Panel
            </Link>
          )}
          <Link
            href="/changelog"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <History className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            Version log
          </Link>
          <Link
            href="/terms"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            Terms of Service
          </Link>
          <Link
            href="/privacy"
            onClick={() => setOpen(false)}
            className="px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            Privacy Policy
          </Link>
          <Link
            href="/pricing"
            onClick={() => setOpen(false)}
            className="w-full px-3.5 py-2 text-xs font-medium text-[#0369A1] dark:text-[#49B0EA] hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition border-t border-slate-200/80 dark:border-white/[0.06] mt-1 pt-2"
          >
            <CreditCard className="w-3.5 h-3.5 shrink-0" />
            <span>Plans &amp; Upgrade</span>
          </Link>
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );
};
