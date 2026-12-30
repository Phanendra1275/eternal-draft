"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useUser } from "@/lib/supabase/useUser";

/** Marketing navbar: "Sign in" for guests, avatar shortcut to the studio when signed in. */
export const NavAccountPill: React.FC = () => {
  const user = useUser();

  if (!user) {
    return (
      <Link
        href="/login"
        className="hidden sm:inline-flex px-3 py-2 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition"
      >
        Sign in
      </Link>
    );
  }

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null;

  return (
    <Link
      href="/projects"
      className="hidden sm:inline-flex items-center gap-2 h-9 rounded-full border border-slate-200/90 dark:border-white/[0.14] bg-white/80 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.08] pl-1 pr-2.5 transition shrink-0"
      title="Studio Projects"
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={user.email ?? "Account"}
          className="w-7 h-7 rounded-full object-cover shrink-0"
        />
      ) : (
        <span className="w-7 h-7 rounded-full bg-sky-600/15 text-[#0369A1] dark:bg-[#49B0EA]/20 dark:text-[#87D2FA] text-[11px] font-bold flex items-center justify-center shrink-0">
          {(user.email?.[0] ?? "E").toUpperCase()}
        </span>
      )}
      <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
    </Link>
  );
};
