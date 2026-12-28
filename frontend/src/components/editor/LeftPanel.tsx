"use client";

import React, { useState } from "react";
import {
  FileText,
  LayoutTemplate,
  Palette,
  RotateCcw,
  Scissors,
  Type,
  VolumeX,
} from "lucide-react";
import { CREATOR_FONTS, loadGoogleFont } from "@/lib/fonts";
import { SilenceItem, StyleConfig, WordItem } from "@/lib/types";
import { TXTFX_PRESETS } from "@/templates/txtfx/types";

export type EditorTab = "transcript" | "templates" | "style" | "autotrim";

interface LeftPanelProps {
  words: WordItem[];
  silences: SilenceItem[];
  styleConfig: StyleConfig;
  currentTime: number;
  applyAutoTrim: boolean;
  onSeek: (timeSeconds: number) => void;
  onUpdateWordText: (wordId: string, newText: string) => void;
  onToggleWordCut: (wordId: string) => void;
  onToggleSilenceCut: (silenceId: string) => void;
  onApplyTemplate: (preset: Partial<StyleConfig>) => void;
  onUpdateStyle: (patch: Partial<StyleConfig>) => void;
  onToggleAutoTrim: (val: boolean) => void;
  onRestoreAllCuts: () => void;
}

function formatSavedTime(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds * 10) / 10);
  if (rounded >= 60) {
    const m = Math.floor(rounded / 60);
    const s = Math.round(rounded % 60);
    return `${m}m ${s}s`;
  }
  return `${rounded.toFixed(1)}s`;
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
  words,
  silences,
  styleConfig,
  currentTime,
  applyAutoTrim,
  onSeek,
  onUpdateWordText,
  onToggleWordCut,
  onToggleSilenceCut,
  onApplyTemplate,
  onUpdateStyle,
  onToggleAutoTrim,
  onRestoreAllCuts,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>("transcript");
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");

  const fillerWords = words.filter((w) => w.isFiller || w.cutReason === "filler");
  const repeatWords = words.filter((w) => w.cutReason === "repeat");
  const totalSavedSeconds =
    silences
      .filter((s) => s.isCut)
      .reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0) +
    words
      .filter((w) => w.isCut)
      .reduce((sum, w) => sum + Math.max(0, w.end - w.start), 0);

  const commitEdit = (wordId: string) => {
    const trimmed = draftText.trim();
    if (trimmed) {
      onUpdateWordText(wordId, trimmed);
    }
    setEditingWordId(null);
  };

  return (
    <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 border-r border-slate-200 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#111315] flex flex-col h-full overflow-hidden">
      {/* Tab Bar */}
      <div className="grid grid-cols-4 border-b border-slate-200 dark:border-white/[0.08] bg-[#ECEFF4] dark:bg-[#08090A]/80 p-1.5 gap-1">
        {(
          [
            { id: "transcript", label: "Transcript", icon: FileText },
            { id: "templates", label: "Templates", icon: LayoutTemplate },
            { id: "style", label: "Style", icon: Type },
            { id: "autotrim", label: "Auto-Trim", icon: Scissors },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition ${
                active
                  ? "bg-white text-[#0369A1] dark:bg-[#16191C] dark:text-[#49B0EA] shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-white/5"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "transcript" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-zinc-400">
              <span>Click word to seek • Double-click to edit</span>
              <span className="font-mono text-slate-500 dark:text-zinc-500">{words.length} words</span>
            </div>

            <div className="flex flex-wrap gap-1.5 leading-relaxed">
              {words.map((word) => {
                const isActive = currentTime >= word.start && currentTime <= word.end;
                const isEditing = editingWordId === word.id;

                if (isEditing) {
                  return (
                    <input
                      key={word.id}
                      autoFocus
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      onBlur={() => commitEdit(word.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitEdit(word.id);
                        if (e.key === "Escape") setEditingWordId(null);
                      }}
                      className="px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-[#0284C7] dark:border-amber-400 text-sm text-slate-900 dark:text-white focus:outline-none w-28"
                    />
                  );
                }

                return (
                  <span
                    key={word.id}
                    onClick={() => onSeek(word.start)}
                    onDoubleClick={() => {
                      setEditingWordId(word.id);
                      setDraftText(word.text);
                    }}
                    title={`${word.start.toFixed(2)}s - ${word.end.toFixed(2)}s${
                      word.originalText !== word.text ? ` (${word.originalText})` : ""
                    }`}
                    className={`group relative inline-flex items-center gap-1 px-2 py-1 rounded-lg text-sm cursor-pointer select-none transition ${
                      word.isCut
                        ? "bg-red-500/10 text-slate-400 dark:text-zinc-500 line-through border border-red-500/30 dark:border-red-500/25"
                        : isActive
                          ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] font-bold shadow-sm shadow-sky-600/20 dark:shadow-[#49B0EA]/25"
                          : "bg-white text-slate-800 hover:bg-slate-100 border border-slate-200 dark:bg-[#08090A] dark:text-zinc-200 dark:hover:bg-[#16191C] dark:border-white/[0.08]"
                    }`}
                  >
                    <span>{word.text}</span>
                    {word.isCut && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWordCut(word.id);
                        }}
                        className="ml-0.5 text-[10px] text-[#0369A1] hover:text-[#075985] dark:text-sky-400 dark:hover:text-sky-300 no-underline"
                        title="Restore word"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "templates" && (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  TXTFX CEP Pack (22 Presets)
                </span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-500">TXTFX Motion Engine</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {TXTFX_PRESETS.map((tpl) => {
                  const selected = styleConfig.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        loadGoogleFont(tpl.fontFamily);
                        if (tpl.secondaryFont) loadGoogleFont(tpl.secondaryFont);
                        onApplyTemplate({
                          templateId: tpl.id,
                          fontFamily: tpl.fontFamily,
                          textColor: tpl.textColor,
                          highlightColor: tpl.highlightColor,
                          textTransform: tpl.textTransform,
                          wordsPerLine: 3,
                          bgColor: "transparent",
                          bgOpacity: 0,
                          animationSpeed: tpl.defaultSpeed,
                          intensity: tpl.defaultIntensity,
                          glowIntensity: tpl.defaultGlow,
                        });
                      }}
                      className={`rounded-xl border p-2 text-left transition flex flex-col justify-between ${
                        selected
                          ? "border-[#0284C7] bg-sky-600/10 dark:border-amber-400 dark:bg-amber-400/10"
                          : "border-slate-200 bg-white hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
                      }`}
                    >
                      <div className="w-full h-14 rounded-lg overflow-hidden bg-black mb-2 border border-slate-900/15 dark:border-zinc-800/80">
                        <img
                          src={tpl.gifUrl}
                          alt={tpl.name}
                          className="w-full h-full object-contain"
                          loading="lazy"
                        />
                      </div>
                      <div className="text-[11px] font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {tpl.name}
                      </div>
                      <div className="text-[9px] text-slate-500 dark:text-zinc-500 line-clamp-1">{tpl.tagline}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === "style" && (
          <div className="space-y-4">
            {/* Font Family */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">Font Family (50+ Creator Fonts)</label>
              <select
                value={styleConfig.fontFamily}
                onChange={(e) => {
                  loadGoogleFont(e.target.value);
                  onUpdateStyle({ fontFamily: e.target.value });
                }}
                className="w-full h-9 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-3 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
              >
                {CREATOR_FONTS.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </div>

            {/* Font Size & Words Per Line */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-zinc-400">Size</span>
                  <span className="font-mono text-slate-900 dark:text-zinc-200">{styleConfig.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={84}
                  value={styleConfig.fontSize}
                  onChange={(e) => onUpdateStyle({ fontSize: Number(e.target.value) })}
                  className="w-full accent-[#0284C7] dark:accent-amber-400"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-zinc-400">Words / Line</span>
                  <span className="font-mono text-slate-900 dark:text-zinc-200">{styleConfig.wordsPerLine}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={styleConfig.wordsPerLine}
                  onChange={(e) => onUpdateStyle({ wordsPerLine: Number(e.target.value) })}
                  className="w-full accent-[#0284C7] dark:accent-amber-400"
                />
              </div>
            </div>

            {/* Vertical Y Position */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 dark:text-zinc-400">Vertical Position (Y-Offset)</span>
                <span className="font-mono text-slate-900 dark:text-zinc-200">{styleConfig.yPosition}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={90}
                value={styleConfig.yPosition}
                onChange={(e) => onUpdateStyle({ yPosition: Number(e.target.value) })}
                className="w-full accent-[#0284C7] dark:accent-amber-400"
              />
            </div>

            {/* Colors */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-600 dark:text-zinc-400 block">Primary</label>
                <input
                  type="color"
                  value={styleConfig.textColor}
                  onChange={(e) => onUpdateStyle({ textColor: e.target.value })}
                  className="w-full h-9 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 cursor-pointer p-1"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-600 dark:text-zinc-400 block">Highlight</label>
                <input
                  type="color"
                  value={styleConfig.highlightColor}
                  onChange={(e) => onUpdateStyle({ highlightColor: e.target.value })}
                  className="w-full h-9 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 cursor-pointer p-1"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-600 dark:text-zinc-400 block">Box Bg</label>
                <input
                  type="color"
                  value={
                    styleConfig.bgColor === "transparent" ? "#09090B" : styleConfig.bgColor
                  }
                  onChange={(e) =>
                    onUpdateStyle({
                      bgColor: e.target.value,
                      bgOpacity: styleConfig.bgOpacity === 0 ? 0.75 : styleConfig.bgOpacity,
                    })
                  }
                  className="w-full h-9 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 cursor-pointer p-1"
                />
              </div>
            </div>

            {/* Box Opacity, Stroke, Shadow */}
            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-zinc-400">Background Box Opacity</span>
                  <span className="font-mono text-slate-900 dark:text-zinc-200">
                    {Math.round(styleConfig.bgOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(styleConfig.bgOpacity * 100)}
                  onChange={(e) =>
                    onUpdateStyle({
                      bgOpacity: Number(e.target.value) / 100,
                      bgColor:
                        styleConfig.bgColor === "transparent" ? "#09090B" : styleConfig.bgColor,
                    })
                  }
                  className="w-full accent-[#0284C7] dark:accent-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-zinc-400">Stroke</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">{styleConfig.strokeWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    value={styleConfig.strokeWidth}
                    onChange={(e) => onUpdateStyle({ strokeWidth: Number(e.target.value) })}
                    className="w-full accent-[#0284C7] dark:accent-amber-400"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-zinc-400">Shadow Blur</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">{styleConfig.shadowBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    value={styleConfig.shadowBlur}
                    onChange={(e) => onUpdateStyle({ shadowBlur: Number(e.target.value) })}
                    className="w-full accent-[#0284C7] dark:accent-amber-400"
                  />
                </div>
              </div>
            </div>

            {/* TXTFX Motion & Glow Controls */}
            <div className="rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-950/60 p-3 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                TXTFX Motion Controls
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-zinc-400">Animation Speed</span>
                  <span className="font-mono text-slate-900 dark:text-zinc-200">
                    {(styleConfig.animationSpeed ?? 1).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={250}
                  value={Math.round((styleConfig.animationSpeed ?? 1) * 100)}
                  onChange={(e) =>
                    onUpdateStyle({ animationSpeed: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[#0284C7] dark:accent-amber-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-zinc-400">Intensity</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">
                      {(styleConfig.intensity ?? 1).toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={Math.round((styleConfig.intensity ?? 1) * 10)}
                    onChange={(e) =>
                      onUpdateStyle({ intensity: Number(e.target.value) / 10 })
                    }
                    className="w-full accent-[#0284C7] dark:accent-amber-400"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-zinc-400">Glow Radius</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">
                      {styleConfig.glowIntensity ?? 16}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={styleConfig.glowIntensity ?? 16}
                    onChange={(e) =>
                      onUpdateStyle({ glowIntensity: Number(e.target.value) })
                    }
                    className="w-full accent-[#0284C7] dark:accent-amber-400"
                  />
                </div>
              </div>
            </div>

            {/* Text Transform */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#0369A1] dark:text-amber-400" />
                Case Transform
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["uppercase", "lowercase", "none"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onUpdateStyle({ textTransform: t })}
                    className={`py-1.5 rounded-lg text-xs font-medium border capitalize transition ${
                      styleConfig.textTransform === t
                        ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-amber-400 dark:bg-amber-400/15 dark:text-amber-300"
                        : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    {t === "none" ? "Original" : t}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "autotrim" && (
          <div className="space-y-4">
            {/* Summary Banner */}
            <div className="rounded-xl border border-sky-600/30 bg-sky-600/10 dark:border-sky-500/30 dark:bg-sky-500/10 p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#0369A1] dark:text-sky-300 font-semibold">
                  Time Saved
                </div>
                <div className="text-xl font-mono font-bold text-[#0369A1] dark:text-sky-400">
                  Saved {formatSavedTime(totalSavedSeconds)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleAutoTrim(!applyAutoTrim)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  applyAutoTrim
                    ? "bg-[#0369A1] text-white dark:bg-sky-400 dark:text-zinc-950"
                    : "bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                {applyAutoTrim ? "Active" : "Bypassed"}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600 dark:text-zinc-400">
                Toggle any segment to Restore or Cut
              </span>
              <button
                type="button"
                onClick={onRestoreAllCuts}
                className="text-[11px] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Restore All
              </button>
            </div>

            {/* Silences (>0.4s) */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-zinc-300 flex items-center justify-between">
                <span>Silences (&gt;0.4s)</span>
                <span className="text-[11px] text-slate-500 dark:text-zinc-500">{silences.length}</span>
              </div>
              {silences.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-zinc-500 italic">No long silences detected.</div>
              ) : (
                silences.map((s) => (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      s.isCut
                        ? "border-red-500/35 bg-red-500/10"
                        : "border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSeek(s.start)}
                      className="flex items-center gap-2 text-left"
                    >
                      <VolumeX className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                      <div>
                        <div className="font-mono text-slate-800 dark:text-zinc-200">
                          {s.start.toFixed(2)}s → {s.end.toFixed(2)}s
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-500">
                          {(s.end - s.start).toFixed(2)}s pause
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSilenceCut(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        s.isCut
                          ? "bg-red-500/15 text-red-700 hover:bg-red-500/25 dark:bg-red-500/20 dark:text-red-300 dark:hover:bg-red-500/30"
                          : "bg-sky-600/15 text-[#0369A1] hover:bg-sky-600/25 dark:bg-sky-500/20 dark:text-sky-300 dark:hover:bg-sky-500/30"
                      }`}
                    >
                      {s.isCut ? "Restore" : "Cut"}
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Filler Words */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-zinc-300 flex items-center justify-between">
                <span>Filler Words</span>
                <span className="text-[11px] text-slate-500 dark:text-zinc-500">{fillerWords.length}</span>
              </div>
              {fillerWords.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-zinc-500 italic">No filler words detected.</div>
              ) : (
                fillerWords.map((w) => (
                  <div
                    key={w.id}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      w.isCut
                        ? "border-amber-500/35 bg-amber-500/10"
                        : "border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSeek(w.start)}
                      className="text-left"
                    >
                      <span className={`font-semibold ${w.isCut ? "line-through text-slate-500 dark:text-zinc-400" : "text-slate-800 dark:text-zinc-200"}`}>
                        &ldquo;{w.text}&rdquo;
                      </span>
                      <span className="ml-2 text-[10px] font-mono text-slate-500 dark:text-zinc-500">
                        {w.start.toFixed(2)}s
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWordCut(w.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        w.isCut
                          ? "bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                          : "bg-sky-600/15 text-[#0369A1] dark:bg-sky-500/20 dark:text-sky-300"
                      }`}
                    >
                      {w.isCut ? "Restore" : "Cut"}
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Repeated Takes */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-zinc-300 flex items-center justify-between">
                <span>Repeated Takes</span>
                <span className="text-[11px] text-slate-500 dark:text-zinc-500">{repeatWords.length}</span>
              </div>
              {repeatWords.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-zinc-500 italic">No repeated takes detected.</div>
              ) : (
                repeatWords.map((w) => (
                  <div
                    key={w.id}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      w.isCut
                        ? "border-purple-500/35 bg-purple-500/10"
                        : "border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSeek(w.start)}
                      className="text-left"
                    >
                      <span className={`font-semibold ${w.isCut ? "line-through text-slate-500 dark:text-zinc-400" : "text-slate-800 dark:text-zinc-200"}`}>
                        {w.text}
                      </span>
                      <span className="ml-2 text-[10px] font-mono text-slate-500 dark:text-zinc-500">
                        {w.start.toFixed(2)}s
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWordCut(w.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        w.isCut
                          ? "bg-purple-500/15 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300"
                          : "bg-sky-600/15 text-[#0369A1] dark:bg-sky-500/20 dark:text-sky-300"
                      }`}
                    >
                      {w.isCut ? "Restore" : "Cut"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
