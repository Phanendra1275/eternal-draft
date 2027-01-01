"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { PhoneMockupPlayer } from "@/components/landing/PhoneMockupPlayer";
import type { SeoPreviewMode } from "@/components/seo/types";

interface SeoPhonePreviewProps {
  modes: SeoPreviewMode[];
  ariaLabel: string;
}

export const SeoPhonePreview: React.FC<SeoPhonePreviewProps> = ({ modes, ariaLabel }) => {
  const [modeIdx, setModeIdx] = useState(0);
  const [wordIdx, setWordIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  const activeMode = modes[modeIdx] || modes[0];
  const intervalMs = activeMode.intervalMs ?? 720;

  useEffect(() => {
    setWordIdx(0);
  }, [modeIdx]);

  useEffect(() => {
    if (!playing || activeMode.words.length <= 1) return;
    const timer = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % activeMode.words.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [playing, activeMode.id, activeMode.words.length, intervalMs]);

  const activeWord = activeMode.words[wordIdx % activeMode.words.length] || "";

  return (
    <div className="flex flex-col items-center gap-4" aria-label={ariaLabel}>
      {modes.length > 1 && (
        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-1 shadow-xs dark:shadow-none">
          {modes.map((mode, idx) => {
            const selected = idx === modeIdx;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setModeIdx(idx)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selected
                    ? "bg-[#0284C7] text-white dark:bg-[#38BDF8] dark:text-[#05080F]"
                    : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                {mode.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause caption preview" : "Play caption preview"}
            className="ml-0.5 inline-flex items-center justify-center w-7 h-7 rounded-full border border-slate-200 dark:border-white/10 text-slate-600 hover:text-[#0284C7] dark:text-zinc-400 dark:hover:text-[#38BDF8] transition-colors"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      <PhoneMockupPlayer
        activeWord={activeWord}
        wordKey={`${activeMode.id}-${wordIdx}`}
        languageBadge={activeMode.badge}
        captionFontFamily={activeMode.fontFamily}
        captionClassName={activeMode.textClassName}
      />

      <p className="font-mono-label text-[11px] text-center text-slate-500 dark:text-zinc-400 max-w-[320px]">
        {activeMode.captionNote}
      </p>
    </div>
  );
};
