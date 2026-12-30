"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

interface ThemeToggleProps {
  className?: string;
  size?: "sm" | "md" | "circle";
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = "", size = "md" }) => {
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? theme === "dark" : true;
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  const boxSize =
    size === "circle"
      ? "w-9 h-9 rounded-full"
      : size === "sm"
        ? "w-7 h-7 rounded-lg"
        : "w-8 h-8 rounded-lg";
  const surfaceClass =
    size === "circle"
      ? "border border-slate-200/90 dark:border-white/[0.14] bg-white/80 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white"
      : "border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white";
  const iconSize = size === "circle" ? "w-4 h-4" : "w-3.5 h-3.5";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`${boxSize} ${surfaceClass} inline-flex items-center justify-center transition cursor-pointer shrink-0 ${className}`}
    >
      {mounted ? (
        isDark ? (
          <Sun className={size === "circle" ? `${iconSize} text-zinc-200` : `${iconSize} text-amber-300`} />
        ) : (
          <Moon className={`${iconSize} text-slate-700`} />
        )
      ) : (
        <Sun className={`${iconSize} opacity-0`} aria-hidden="true" />
      )}
    </button>
  );
};
