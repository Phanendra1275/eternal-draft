"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Info,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  autoEmphasizeWords,
  buildCaptionSegments,
  CaptionSegment,
  closeShortGaps,
  generateImportantLineKeys,
  parseSrtOrVtt,
  rebuildWordsFromSettings,
  removePunctuationFromWords,
  splitSegmentIntoLines,
} from "@/lib/captionUtils";
import { CAPTION_LANGUAGE_OPTIONS, TARGET_TRANSLATION_LANGUAGES } from "@/lib/languages";
import {
  CaptionSettingsConfig,
  DEFAULT_CAPTION_SETTINGS,
  WordItem,
} from "@/lib/types";

export type CaptionCenterTab = "captions" | "settings" | "lines" | "translate";

interface CaptionControlCenterProps {
  words: WordItem[];
  captionSettings: CaptionSettingsConfig;
  hiddenLineKeys: string[];
  importantLineKeys: string[];
  selectedSegmentKey: string | null;
  currentTime: number;
  wordsPerLine: number;
  isTranslating: boolean;
  translateError: string | null;
  onSelectSegment: (key: string, startSec: number) => void;
  onUpdateWordsWithUndo: (nextWords: WordItem[]) => void;
  onUpdateCaptionSettings: (next: CaptionSettingsConfig) => void;
  onToggleHideLine: (segKey: string) => void;
  onSetImportantKeys: (keys: string[]) => void;
  onAddLine: () => void;
  onSplitSegment: (seg: CaptionSegment) => void;
  onTranslateCaptions: (targetLanguage: string) => Promise<void>;
}

const TRANSLATE_OPTIONS = [
  "English",
  "Telugu",
  "Telugish",
  "Hindi",
  "Hinglish",
  "Tamil",
  "Tanglish",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Spanish",
  "French",
  "German",
  "Japanese",
];

// Keep linter happy about existing language catalog import consistency
void CAPTION_LANGUAGE_OPTIONS;
void TARGET_TRANSLATION_LANGUAGES;

export const CaptionControlCenter: React.FC<CaptionControlCenterProps> = ({
  words,
  captionSettings,
  hiddenLineKeys,
  importantLineKeys,
  selectedSegmentKey,
  currentTime,
  wordsPerLine,
  isTranslating,
  translateError,
  onSelectSegment,
  onUpdateWordsWithUndo,
  onUpdateCaptionSettings,
  onToggleHideLine,
  onSetImportantKeys,
  onAddLine,
  onSplitSegment,
  onTranslateCaptions,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<CaptionCenterTab>("captions");
  const [searchOpen, setSearchOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [matchCursor, setMatchCursor] = useState(0);

  const [viewMode, setViewMode] = useState<"full" | "important">("full");
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [draftWordText, setDraftWordText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const [pendingSettings, setPendingSettings] = useState<CaptionSettingsConfig>({
    ...DEFAULT_CAPTION_SETTINGS,
    ...captionSettings,
  });
  const [translateTarget, setTranslateTarget] = useState("English");
  const [extraLineCount, setExtraLineCount] = useState(0);

  const segments = useMemo(
    () =>
      buildCaptionSegments(words, {
        captionSettings,
        fallbackWordsPerLine: wordsPerLine,
        includeCut: true,
      }),
    [words, captionSettings, wordsPerLine]
  );

  const hiddenSet = useMemo(() => new Set(hiddenLineKeys), [hiddenLineKeys]);
  const importantSet = useMemo(() => new Set(importantLineKeys), [importantLineKeys]);

  const activeSegment = useMemo(() => {
    if (selectedSegmentKey) {
      const found = segments.find((s) => s.key === selectedSegmentKey);
      if (found) return found;
    }
    const byTime = segments.find((s) => currentTime >= s.start && currentTime < s.end + 0.15);
    return byTime ?? segments[0] ?? null;
  }, [segments, selectedSegmentKey, currentTime]);

  const visibleSegments = useMemo(
    () =>
      viewMode === "important"
        ? segments.filter((s) => importantSet.has(s.key))
        : segments,
    [segments, viewMode, importantSet]
  );

  // Find matches in words
  const findMatches = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return [];
    return words.filter((w) => w.text.toLowerCase().includes(q));
  }, [words, findQuery]);

  const hasLengthChanges =
    pendingSettings.wordsPerCaption !== captionSettings.wordsPerCaption ||
    pendingSettings.maxCharsPerLine !== captionSettings.maxCharsPerLine ||
    pendingSettings.maxLines !== captionSettings.maxLines;

  const handleReplaceOne = () => {
    if (!findQuery.trim() || !findMatches.length) return;
    const idx = matchCursor % findMatches.length;
    const target = findMatches[idx];
    const re = new RegExp(findQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const nextWords = words.map((w) =>
      w.id === target.id ? { ...w, text: w.text.replace(re, replaceQuery) } : w
    );
    onUpdateWordsWithUndo(nextWords);
    setMatchCursor((c) => c + 1);
  };

  const handleReplaceAll = () => {
    if (!findQuery.trim() || !findMatches.length) return;
    const re = new RegExp(findQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const nextWords = words.map((w) =>
      w.text.toLowerCase().includes(findQuery.trim().toLowerCase())
        ? { ...w, text: w.text.replace(re, replaceQuery) }
        : w
    );
    onUpdateWordsWithUndo(nextWords);
    setMatchCursor(0);
  };

  const handleJumpMatch = (dir: -1 | 1) => {
    if (!findMatches.length) return;
    const nextIdx = (matchCursor + dir + findMatches.length) % findMatches.length;
    setMatchCursor(nextIdx);
    const target = findMatches[nextIdx];
    const seg = segments.find((s) => s.words.some((w) => w.id === target.id));
    if (seg) onSelectSegment(seg.key, target.start);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseSrtOrVtt(text);
      if (!parsed.length) {
        setImportError("No timed caption cues found in that .srt / .vtt file.");
        return;
      }
      onUpdateWordsWithUndo(parsed);
    } catch {
      setImportError("Could not read caption file.");
    }
  };

  const toggleWordEmphasis = (wordId: string) => {
    const next = words.map((w) =>
      w.id === wordId ? { ...w, emphasized: !w.emphasized } : w
    );
    onUpdateWordsWithUndo(next);
  };

  const commitWordEdit = (wordId: string) => {
    const trimmed = draftWordText.trim();
    if (trimmed) {
      onUpdateWordsWithUndo(
        words.map((w) => (w.id === wordId ? { ...w, text: trimmed } : w))
      );
    }
    setEditingWordId(null);
  };

  const handleRebuildFromTimings = () => {
    const rebuilt = rebuildWordsFromSettings(words, pendingSettings);
    const withEmph = pendingSettings.autoEmphasize ? autoEmphasizeWords(rebuilt) : rebuilt;
    const withGaps = pendingSettings.closeGaps ? closeShortGaps(withEmph, 0.5) : withEmph;
    onUpdateCaptionSettings(pendingSettings);
    onUpdateWordsWithUndo(withGaps);
  };

  const moveWordLine = (seg: CaptionSegment, wordId: string, dir: -1 | 1) => {
    const currentRows = splitSegmentIntoLines(seg.words, {
      maxCharsPerLine: captionSettings.maxCharsPerLine,
      maxLines: Math.max(2, captionSettings.maxLines + extraLineCount),
    });
    const maxRowIdx = Math.min(2, Math.max(1, currentRows.length - 1 + (dir === 1 ? 1 : 0)));

    const wordLineMap = new Map<string, number>();
    currentRows.forEach((row, rIdx) => {
      row.forEach((w) => wordLineMap.set(w.id, rIdx));
    });
    const cur = wordLineMap.get(wordId) ?? 0;
    const targetRow = Math.max(0, Math.min(maxRowIdx, cur + dir));
    wordLineMap.set(wordId, targetRow);

    const next = words.map((w) =>
      wordLineMap.has(w.id) ? { ...w, lineIndex: wordLineMap.get(w.id) } : w
    );
    onUpdateWordsWithUndo(next);
  };

  const resetSegmentLayout = (seg: CaptionSegment) => {
    const segIds = new Set(seg.words.map((w) => w.id));
    onUpdateWordsWithUndo(
      words.map((w) => (segIds.has(w.id) ? { ...w, lineIndex: undefined } : w))
    );
    setExtraLineCount(0);
  };

  return (
    <aside className="w-full h-full bg-[#0F1218] flex flex-col overflow-hidden">
      {/* Top 5-Tab Bar: evenly spaced across row with divider + Search icon */}
      <div className="h-[44px] px-3.5 border-b border-white/[0.08] flex items-center gap-2 shrink-0 overflow-hidden">
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2 pr-2">
          {(
            [
              { id: "captions", label: "Captions" },
              { id: "settings", label: "Caption Settings" },
              { id: "lines", label: "Words on each line" },
              { id: "translate", label: "Translate" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-1 text-[11px] min-[1500px]:text-[12.5px] whitespace-nowrap transition shrink-0 ${
                  active
                    ? "text-white font-semibold"
                    : "text-zinc-300/80 hover:text-white font-medium"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="w-px h-4 bg-white/[0.1] shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setSearchOpen((o) => !o)}
          title="Find & replace in captions"
          aria-label="Find and replace"
          className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition ${
            searchOpen
              ? "bg-[#2563EB] text-white shadow-[0_0_12px_rgba(37,99,235,0.5)]"
              : "text-[#3B82F6] hover:bg-white/[0.06]"
          }`}
        >
          <Search className="w-[14px] h-[14px]" strokeWidth={2} />
        </button>
      </div>

      {/* Collapsible Find & Replace Drawer */}
      {searchOpen && (
        <div className="p-2 border-b border-white/[0.07] bg-[#131620] space-y-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <input
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                setMatchCursor(0);
              }}
              placeholder="Find in captions..."
              className="flex-1 min-w-0 h-8 rounded-md border border-white/[0.08] bg-[#171A24] px-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
            />
            {findMatches.length > 0 && (
              <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                {(matchCursor % findMatches.length) + 1}/{findMatches.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleJumpMatch(-1)}
              className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center"
              title="Previous match"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleJumpMatch(1)}
              className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center"
              title="Next match"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center"
              title="Close search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              placeholder="Replace with..."
              className="flex-1 min-w-0 h-8 rounded-md border border-white/[0.08] bg-[#171A24] px-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
            />
            <button
              type="button"
              onClick={handleReplaceOne}
              disabled={!findMatches.length}
              className="h-7 px-2.5 rounded bg-[#1E293B] hover:bg-[#2563EB] disabled:opacity-40 text-xs font-medium text-white shrink-0 transition"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={handleReplaceAll}
              disabled={!findMatches.length}
              className="h-7 px-2.5 rounded bg-[#171A24] hover:bg-[#23283A] disabled:opacity-40 border border-white/[0.08] text-xs font-medium text-zinc-200 shrink-0 transition"
            >
              Replace All
            </button>
          </div>
        </div>
      )}

      {/* Hidden SRT/VTT File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.vtt,text/plain"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {/* TAB 1: Captions */}
        {activeTab === "captions" && (
          <>
            {/* Segmented Switch: Full vs Important Captions */}
            <div className="grid grid-cols-2 rounded-lg bg-[#171A24] p-0.5 gap-0.5 border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setViewMode("full")}
                className={`h-8 rounded-md text-xs font-medium transition ${
                  viewMode === "full"
                    ? "bg-[#2563EB] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Full Captions
              </button>
              <button
                type="button"
                onClick={() => setViewMode("important")}
                className={`h-8 rounded-md text-xs font-medium transition ${
                  viewMode === "important"
                    ? "bg-[#2563EB] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Important Captions
              </button>
            </div>

            {viewMode === "full" ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-8 rounded-md border border-white/[0.06] bg-[#171A24] hover:bg-[#1E2230] text-xs text-zinc-300 flex items-center justify-center gap-2 transition"
              >
                <FileText className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                <span>Import Captions</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSetImportantKeys(generateImportantLineKeys(segments))}
                className="w-full h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-medium text-white flex items-center justify-center gap-2 transition"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Generate Important Captions</span>
              </button>
            )}

            {importError && (
              <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-2 text-[10px] text-red-300">
                {importError}
              </div>
            )}

            {visibleSegments.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-[11px] text-zinc-400">
                  {viewMode === "important"
                    ? "No standout moments yet — press Generate, or add one yourself"
                    : "No caption lines yet. Import an .srt/.vtt or add a line."}
                </p>
                <button
                  type="button"
                  onClick={onAddLine}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.1] bg-[#12151E] hover:bg-[#1A1F2E] text-[11px] font-medium text-zinc-200 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add line
                </button>
              </div>
            ) : (
              <div className="border-y border-white/[0.05] overflow-hidden divide-y divide-white/[0.05] -mx-3">
                {visibleSegments.map((seg) => {
                  const isActive = activeSegment?.key === seg.key;
                  const isHidden = hiddenSet.has(seg.key);
                  return (
                    <div
                      key={seg.key}
                      onClick={() => onSelectSegment(seg.key, seg.start)}
                      className={`group relative px-3 py-1.5 flex items-center gap-2.5 cursor-pointer transition ${
                        isActive
                          ? "bg-[#111A2E]"
                          : "bg-transparent hover:bg-white/[0.03]"
                      } ${isHidden ? "opacity-40" : ""}`}
                    >
                      {/* Glowing 3px blue left accent bar on active line */}
                      {isActive && (
                        <span className="absolute left-0 inset-y-0 w-[3px] bg-[#2563EB] shadow-[0_0_10px_#2563EB]" />
                      )}

                      {/* Circular Number Badge */}
                      <span
                        className={`w-[22px] h-[22px] rounded-full text-[10.5px] font-mono flex items-center justify-center shrink-0 tabular-nums border transition ${
                          isActive
                            ? "bg-[#2563EB] border-[#3B82F6] text-white font-bold shadow-[0_0_10px_rgba(37,99,235,0.5)]"
                            : "bg-[#141822] border-white/[0.1] text-zinc-400"
                        }`}
                      >
                        {seg.index}
                      </span>

                      {/* Dense Inline Word Chips */}
                      <div className="flex-1 min-w-0 flex flex-wrap gap-x-1 gap-y-0.5 items-center leading-tight">
                        {seg.words.map((w) => {
                          const isEditing = editingWordId === w.id;
                          const matchesSearch =
                            Boolean(findQuery.trim()) &&
                            w.text.toLowerCase().includes(findQuery.trim().toLowerCase());

                          if (isEditing) {
                            return (
                              <input
                                key={w.id}
                                autoFocus
                                value={draftWordText}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => setDraftWordText(e.target.value)}
                                onBlur={() => commitWordEdit(w.id)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") commitWordEdit(w.id);
                                  if (e.key === "Escape") setEditingWordId(null);
                                }}
                                className="px-1.5 py-0.5 rounded bg-[#0B0D12] border border-[#38BDF8] text-[12px] text-white w-24 focus:outline-none"
                              />
                            );
                          }

                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectSegment(seg.key, w.start);
                                toggleWordEmphasis(w.id);
                              }}
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingWordId(w.id);
                                setDraftWordText(w.text);
                              }}
                              title="Click to toggle Emphasis · Double-click to edit"
                              className={`text-[12px] font-medium transition ${
                                w.isCut
                                  ? "line-through text-zinc-500 px-1 rounded bg-red-500/10"
                                  : matchesSearch
                                    ? "bg-amber-500/25 border border-amber-400/70 text-amber-200 px-1.5 py-0.5 rounded-[5px]"
                                    : w.emphasized
                                      ? "bg-[#162749] border border-[#3B82F6]/45 text-[#DBEAFE] px-1.5 py-[1px] rounded-[5px]"
                                      : "text-zinc-100 hover:bg-white/[0.06] px-1 py-[1px] rounded-[4px]"
                              }`}
                            >
                              {w.text}
                            </button>
                          );
                        })}
                      </div>

                      {/* Right Action Icons: Layers + Eye/Split + 6-dot Grip */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveTab("lines");
                            onSelectSegment(seg.key, seg.start);
                          }}
                          title="Arrange words on lines"
                          className="w-6 h-6 rounded-full hover:bg-white/[0.08] text-zinc-500 hover:text-zinc-200 flex items-center justify-center transition"
                        >
                          <Layers className="w-[13px] h-[13px]" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleHideLine(seg.key);
                          }}
                          title={isHidden ? "Show line" : "Hide line"}
                          className={`w-5 h-5 rounded hover:bg-white/10 items-center justify-center transition ${
                            isHidden ? "flex text-amber-400" : "hidden group-hover:flex text-zinc-500 hover:text-white"
                          }`}
                        >
                          {isHidden ? <EyeOff className="w-3 h-3" strokeWidth={1.75} /> : <Eye className="w-3 h-3" strokeWidth={1.75} />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSplitSegment(seg);
                          }}
                          title="Split caption line"
                          className="w-5 h-5 rounded hover:bg-white/10 hidden group-hover:flex text-zinc-500 hover:text-white items-center justify-center transition"
                        >
                          <Scissors className="w-3 h-3" strokeWidth={1.75} />
                        </button>
                        <span
                          className="w-4 h-5 flex items-center justify-center text-zinc-600 cursor-grab"
                          title="Drag handle"
                        >
                          <GripVertical className="w-3 h-3" strokeWidth={1.75} />
                        </span>
                      </div>
                    </div>
                  );
                })}
                <div className="p-2">
                  <button
                    type="button"
                    onClick={onAddLine}
                    className="w-full h-8 rounded-lg border border-dashed border-white/[0.1] hover:border-[#2563EB]/60 text-[11px] text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 transition"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Add line
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: Caption Settings */}
        {activeTab === "settings" && (
          <div className="rounded-xl border border-white/[0.08] bg-[#12151E] p-3.5 space-y-4">
            <div>
              <h3 className="text-[13px] font-bold text-white">Caption Settings</h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                How long each caption is and how many lines it shows.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400">
                CAPTION LENGTH
              </div>
              {(
                [
                  { label: "Words", key: "wordsPerCaption" as const, min: 1, max: 16 },
                  { label: "Characters / line", key: "maxCharsPerLine" as const, min: 8, max: 42 },
                  { label: "Lines", key: "maxLines" as const, min: 1, max: 3 },
                ] as const
              ).map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-2">
                  <span className="text-[12px] text-zinc-200">{row.label}</span>
                  <div className="flex items-center rounded-lg border border-white/[0.1] bg-[#0B0D12] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setPendingSettings((s) => ({
                          ...s,
                          [row.key]: Math.max(row.min, s[row.key] - 1),
                        }))
                      }
                      className="w-7 h-7 hover:bg-white/[0.08] text-zinc-300 flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-8 text-center text-[11px] font-mono font-semibold text-white tabular-nums">
                      {pendingSettings[row.key]}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingSettings((s) => ({
                          ...s,
                          [row.key]: Math.min(row.max, s[row.key] + 1),
                        }))
                      }
                      className="w-7 h-7 hover:bg-white/[0.08] text-zinc-300 flex items-center justify-center"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
              <p className="text-[10px] text-zinc-500 leading-snug flex items-start gap-1.5">
                <Info className="w-3 h-3 shrink-0 mt-0.5 text-zinc-400" strokeWidth={1.75} />
                <span>Rebuilds every caption from the word timings; manual text edits are replaced.</span>
              </p>
              <button
                type="button"
                onClick={handleRebuildFromTimings}
                disabled={!hasLengthChanges}
                className={`w-full h-9 rounded-lg text-xs font-medium transition ${
                  hasLengthChanges
                    ? "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                    : "bg-[#171A24] text-zinc-500 border border-white/[0.06] cursor-default"
                }`}
              >
                {hasLengthChanges ? "Rebuild captions" : "No changes"}
              </button>
            </div>

            <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[12px] font-semibold text-white">Auto emphasize</div>
                  <div className="text-[10px] text-zinc-400">
                    Marks the important words; your own marks always win.
                  </div>
                </div>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={pendingSettings.autoEmphasize}
                  onClick={() => {
                    const next = { ...pendingSettings, autoEmphasize: !pendingSettings.autoEmphasize };
                    setPendingSettings(next);
                    onUpdateCaptionSettings(next);
                  }}
                  className={`mt-0.5 w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition ${
                    pendingSettings.autoEmphasize
                      ? "bg-[#2563EB] border-[#3B82F6] text-white"
                      : "bg-[#171A24] border-white/20 text-transparent"
                  }`}
                >
                  <Check className="w-3 h-3" strokeWidth={2.5} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => onUpdateWordsWithUndo(autoEmphasizeWords(words))}
                className="w-full h-9 rounded-lg border border-white/[0.08] bg-[#171A24] hover:bg-[#1E2230] text-[11px] font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Regenerate from current captions
              </button>
            </div>

            <div className="pt-3 border-t border-white/[0.07] space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500 mb-1">
                ACTIONS
              </div>
              <button
                type="button"
                onClick={() => onUpdateWordsWithUndo(removePunctuationFromWords(words))}
                className="w-full h-8 px-2.5 rounded-lg hover:bg-white/[0.06] text-[11.5px] text-zinc-200 flex items-center gap-2 transition"
              >
                <Ban className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                Remove punctuation
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateWordsWithUndo(words.map((w) => ({ ...w, emphasized: false })))
                }
                className="w-full h-8 px-2.5 rounded-lg hover:bg-white/[0.06] text-[11.5px] text-zinc-200 flex items-center gap-2 transition"
              >
                <Ban className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                Remove emphasis
              </button>
              <button
                type="button"
                onClick={onAddLine}
                className="w-full h-8 px-2.5 rounded-lg hover:bg-white/[0.06] text-[11.5px] text-zinc-200 flex items-center gap-2 transition"
              >
                <Plus className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                Add line
              </button>
            </div>

            <div className="pt-3 border-t border-white/[0.07] space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500">
                TIMING
              </div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[12px] font-medium text-zinc-200">Close gaps</div>
                  <div className="text-[10px] text-zinc-500">
                    Extends short gaps &lt; 0.5s between lines
                  </div>
                </div>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={pendingSettings.closeGaps}
                  onClick={() => {
                    const checked = !pendingSettings.closeGaps;
                    const next = { ...pendingSettings, closeGaps: checked };
                    setPendingSettings(next);
                    onUpdateCaptionSettings(next);
                    if (checked) onUpdateWordsWithUndo(closeShortGaps(words, 0.5));
                  }}
                  className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition ${
                    pendingSettings.closeGaps
                      ? "bg-[#2563EB] border-[#3B82F6] text-white"
                      : "bg-[#171A24] border-white/20 text-transparent"
                  }`}
                >
                  <Check className="w-3 h-3" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Words on each line */}
        {activeTab === "lines" && (
          <div className="rounded-xl border border-white/[0.08] bg-[#12151E] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-bold text-white">Words on each line</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Choose which words sit on each line of the selected caption.
                </p>
              </div>
              {activeSegment && (
                <span className="px-1.5 py-0.5 rounded bg-[#2563EB]/20 text-[#38BDF8] text-[10px] font-mono font-semibold shrink-0">
                  #{activeSegment.index}
                </span>
              )}
            </div>

            {!activeSegment ? (
              <p className="text-[11px] text-zinc-500 py-4 text-center">
                Select a caption line first to arrange its words.
              </p>
            ) : (
              (() => {
                const rows = splitSegmentIntoLines(activeSegment.words, {
                  maxCharsPerLine: captionSettings.maxCharsPerLine,
                  maxLines: Math.max(2, captionSettings.maxLines + extraLineCount),
                });
                return (
                  <div className="space-y-2">
                    {rows.map((rowWords, rIdx) => (
                      <div
                        key={rIdx}
                        className="rounded-lg border border-white/[0.07] bg-[#0B0D12] p-2.5 flex items-center gap-2"
                      >
                        <span className="text-[10px] font-mono text-zinc-400 w-11 shrink-0">
                          Line {rIdx + 1}
                        </span>
                        {rIdx > 0 && rowWords[0] && (
                          <button
                            type="button"
                            onClick={() => moveWordLine(activeSegment, rowWords[0].id, -1)}
                            title="Move first word up a line"
                            className="w-6 h-6 rounded-full border border-[#2563EB]/50 bg-[#13203A] hover:bg-[#2563EB] text-[#93C5FD] hover:text-white flex items-center justify-center shrink-0 transition"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                        )}
                        <div className="flex-1 flex flex-wrap gap-1 min-w-0">
                          {rowWords.length === 0 ? (
                            <span className="text-[10px] italic text-zinc-600">Empty line</span>
                          ) : (
                            rowWords.map((w) => (
                              <button
                                key={w.id}
                                type="button"
                                onClick={() =>
                                  moveWordLine(
                                    activeSegment,
                                    w.id,
                                    rIdx < Math.min(2, rows.length) - 1 ? 1 : -1
                                  )
                                }
                                title="Click to move word to adjacent line"
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                                  w.emphasized
                                    ? "bg-[#1D3566] border-[#3B82F6] text-[#93C5FD]"
                                    : "bg-white/[0.07] border-white/[0.1] text-white hover:border-[#38BDF8]"
                                }`}
                              >
                                {w.text}
                              </button>
                            ))
                          )}
                        </div>
                        {rIdx < 2 && rowWords.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              moveWordLine(
                                activeSegment,
                                rowWords[rowWords.length - 1].id,
                                1
                              )
                            }
                            title="Move last word down a line"
                            className="w-6 h-6 rounded-full border border-[#2563EB]/50 bg-[#13203A] hover:bg-[#2563EB] text-[#93C5FD] hover:text-white flex items-center justify-center shrink-0 transition"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}

                    {rows.length < 3 && (
                      <button
                        type="button"
                        onClick={() => setExtraLineCount((c) => Math.min(2, c + 1))}
                        className="w-full h-8 rounded-lg border border-dashed border-white/[0.12] hover:border-[#38BDF8]/60 text-[11px] text-zinc-400 hover:text-white flex items-center justify-center gap-1 transition"
                      >
                        <Plus className="w-3 h-3" />
                        Add line {rows.length + 1}
                      </button>
                    )}

                    <p className="text-[10px] text-zinc-500 leading-relaxed pt-1">
                      Use the arrows to move a word to the line above or below, or tap any word pill to shift it.
                    </p>
                    <button
                      type="button"
                      onClick={() => resetSegmentLayout(activeSegment)}
                      className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 hover:text-white transition"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset to template layout
                    </button>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* TAB 4: Translate */}
        {activeTab === "translate" && (
          <div className="rounded-xl border border-white/[0.08] bg-[#12151E] p-3.5 space-y-3.5">
            <div>
              <h3 className="text-[13px] font-bold text-white">Translate</h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Translate every caption into another language; timings are kept.
              </p>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="text-[12px] text-zinc-200 shrink-0">Translate to</label>
              <select
                value={translateTarget}
                onChange={(e) => setTranslateTarget(e.target.value)}
                className="flex-1 max-w-[180px] h-9 rounded-lg border border-white/[0.12] bg-[#0B0D12] px-2.5 text-[12px] text-white focus:outline-none focus:border-[#2563EB]"
              >
                {TRANSLATE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            {translateError && (
              <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-2 text-[10px] text-red-300">
                {translateError}
              </div>
            )}

            <button
              type="button"
              disabled={isTranslating}
              onClick={() => onTranslateCaptions(translateTarget)}
              className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-[12px] font-semibold text-white flex items-center justify-center gap-2 transition shadow-[0_0_16px_rgba(37,99,235,0.35)]"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isTranslating ? "animate-spin" : ""}`} strokeWidth={1.75} />
              <span>{isTranslating ? "Translating..." : "Translate captions"}</span>
            </button>

            <p className="text-[10px] text-zinc-500 leading-relaxed">
              Timings are kept. Replaces the current captions — export a copy first to keep the original.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
