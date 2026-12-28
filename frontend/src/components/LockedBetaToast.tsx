"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";

export function useLockedNotice() {
  const [message, setMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notifyLocked = useCallback((feature: string) => {
    setMessage(`${feature} is locked during Public Beta.`);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setMessage(null), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const toastNode = message ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] inline-flex items-center gap-2 rounded-full border border-sky-600/30 dark:border-[#49B0EA]/35 bg-white/95 dark:bg-[#111315]/95 backdrop-blur-xl px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-white shadow-[0_12px_36px_rgba(15,23,42,0.16)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.65)]"
    >
      <Lock className="w-3.5 h-3.5 text-[#0369A1] dark:text-[#49B0EA] shrink-0" />
      <span>{message}</span>
    </div>
  ) : null;

  return { notifyLocked, toastNode };
}
