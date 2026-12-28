"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

interface ThemeToggleProps {
  className?: string;
  size?: "sm" | "md";
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = "", size = "md" }) => {
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? theme === "dark" : true;
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  const boxSize = size === "sm" ? "w-7 h-7 rounded-lg" : "w-8 h-8 rounded-lg";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`${boxSize} border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center transition cursor-pointer shrink-0 ${className}`}
    >
      {mounted ? (
        isDark ? (
          <Sun className="w-3.5 h-3.5 text-amber-300" />
        ) : (
          <Moon className="w-3.5 h-3.5 text-slate-700" />
        )
      ) : (
        <Sun className="w-3.5 h-3.5 opacity-0" aria-hidden="true" />
      )}
    </button>
  );
};
