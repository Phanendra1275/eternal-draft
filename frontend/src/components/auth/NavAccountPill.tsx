"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useUser } from "@/lib/supabase/useUser";

/** Minimal capsule navbar action pill: "Sign In" for guests, avatar + "Studio" when signed in. */
export const NavAccountPill: React.FC = () => {
  const user = useUser();

  if (!user) {
    return (
      <Link
        href="/login"
        className="group h-9 sm:h-10 px-2.5 sm:px-5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#2A2D30] dark:hover:bg-[#35393E] border border-slate-200/80 dark:border-white/[0.08] text-[12px] sm:text-[13px] font-semibold text-[#0F172B] dark:text-white inline-flex items-center gap-1 sm:gap-1.5 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] whitespace-nowrap shrink-0"
      >
        <span>Sign In</span>
        <ArrowUpRight className="w-3.5 h-3.5 text-[#0284C7] dark:text-zinc-300 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[1.5px] group-hover:-translate-y-[1.5px]" />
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
      className="group h-9 sm:h-10 pl-1 sm:pl-1.5 pr-2.5 sm:pr-4 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#2A2D30] dark:hover:bg-[#35393E] border border-slate-200/80 dark:border-white/[0.08] text-[12px] sm:text-[13px] font-semibold text-[#0F172B] dark:text-white inline-flex items-center gap-1.5 sm:gap-2 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] whitespace-nowrap shrink-0"
      title="Open Studio"
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={user.email ?? "Account"}
          className="w-7 h-7 rounded-full object-cover shrink-0 transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <span className="w-7 h-7 rounded-full bg-[#0F172B] text-white dark:bg-[#EAEAEA] dark:text-[#0F172B] text-[11px] font-bold flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
          {(user.email?.[0] ?? "E").toUpperCase()}
        </span>
      )}
      <span className="hidden min-[400px]:inline">Studio</span>
      <ArrowUpRight className="w-3.5 h-3.5 text-[#0284C7] dark:text-zinc-300 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[1.5px] group-hover:-translate-y-[1.5px]" />
    </Link>
  );
};
