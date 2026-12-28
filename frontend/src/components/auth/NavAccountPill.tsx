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

  return (
    <Link
      href="/projects"
      className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] pl-1 pr-2 py-1 transition"
      title="Studio Projects"
    >
      <span className="w-6 h-6 rounded-full bg-sky-600/15 text-[#0369A1] dark:bg-[#49B0EA]/20 dark:text-[#49B0EA] text-[10px] font-bold flex items-center justify-center">
        {(user.email?.[0] ?? "E").toUpperCase()}
      </span>
      <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
    </Link>
  );
};
