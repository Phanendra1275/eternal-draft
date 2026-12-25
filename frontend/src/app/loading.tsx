import React from "react";

export default function AppLoading() {
  return (
    <div className="min-h-screen bg-[#08090A] text-zinc-100 flex flex-col items-center justify-center gap-5 px-6">
      <div className="flex items-center gap-2.5">
        <div className="relative">
          <img
            src="/eternal-draft-icon.png"
            alt="Eternal Draft"
            className="w-8 h-8 rounded-[8px] object-cover"
          />
          <span className="absolute -inset-1 rounded-[11px] border border-[#49B0EA]/35 animate-ping [animation-duration:2s]" />
        </div>
        <span className="text-base font-bold tracking-tight">
          <span className="text-white">eternal</span>
          <span className="text-[#49B0EA]">Draft</span>
        </span>
      </div>

      <div className="w-48 h-[3px] rounded-full bg-white/[0.08] loading-bar-indeterminate" />
      <p className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-zinc-500">
        Loading workspace...
      </p>
    </div>
  );
}
