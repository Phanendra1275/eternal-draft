"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Maximize2, Minimize2, Heart, RotateCcw, Search, ShieldCheck } from "lucide-react";
import {
  CREATOR_FONTS,
  DISPLAY_FONTS,
  SCRIPT_FONTS,
  SERIF_FONTS,
  TELUGU_FONTS,
  getFontCssStack,
  isTeluguFont,
  loadGoogleFont,
} from "@/lib/fonts";
import { MediaTransform, StyleConfig } from "@/lib/types";
import { FluxoPreviewGlyph } from "@/components/templates/FluxoPreviewCard";
import { PromoPreviewGlyph } from "@/templates/promo/PromoPreviewGlyph";
import {
  CRIMSON_HERO_META,
  CrimsonHeroPreviewGlyph,
} from "@/templates/CrimsonHeroTemplate";
import {
  MOTION_ORBIT_META,
  MotionOrbitPreviewGlyph,
} from "@/templates/MotionOrbitTemplate";
import { FLUXO_TEMPLATES } from "@/templates/fluxo/types";
import { PROMO_TEMPLATES } from "@/templates/promo/types";
import { TXTFX_PRESETS } from "@/templates/txtfx/types";
import {
  SafeZonePlatform,
  evaluateSafeZoneOverlap,
} from "@/components/editor/SafeZoneOverlay";

export type { MediaTransform };

interface StudioInspectorProps {
  railTab: "media" | "text" | "autotrim" | "silence";
  styleConfig: StyleConfig;
  mediaTransform: MediaTransform;
  safeZone?: boolean;
  safeZonePlatform?: SafeZonePlatform;
  forcedSubTab?: "templates" | "text";
  hideSubTabs?: boolean;
  onUpdateTransform: (patch: Partial<MediaTransform>) => void;
  onResetTransform: () => void;
  onApplyTemplate: (preset: Partial<StyleConfig>) => void;
  onUpdateStyle: (patch: Partial<StyleConfig>) => void;
}

function sliderFillStyle(val: number, min: number, max: number): React.CSSProperties {
  const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
  return {
    background: `linear-gradient(to right, var(--accent-emerald) 0%, var(--accent-emerald) ${pct}%, var(--slider-track) ${pct}%, var(--slider-track) 100%)`,
  };
}

const StudioInspectorInner: React.FC<StudioInspectorProps> = ({
  railTab,
  styleConfig,
  mediaTransform,
  safeZone = false,
  safeZonePlatform = "instagram",
  forcedSubTab,
  hideSubTabs = false,
  onUpdateTransform,
  onResetTransform,
  onApplyTemplate,
  onUpdateStyle,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<"templates" | "text">("templates");
  const subTab = forcedSubTab ?? internalSubTab;
  const setSubTab = setInternalSubTab;
  const [applyScope, setApplyScope] = useState<"all" | "selected">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [presetCategory, setPresetCategory] = useState<
    "all" | "motion" | "promo" | "signature" | "txtfx"
  >("all");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [fontMenuOpen, setFontMenuOpen] = useState(false);
  const [fontFilter, setFontFilter] = useState<"all" | "telugu" | "display" | "script">("all");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("eternaldraft:favorite-templates");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setFavoriteIds(parsed.filter((x) => typeof x === "string"));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleFavorite = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("eternaldraft:favorite-templates", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const showCrimsonHero = useMemo(() => {
    if (presetCategory !== "all" && presetCategory !== "motion") return false;
    if (favoritesOnly && !favoriteIds.includes(CRIMSON_HERO_META.id)) return false;
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      CRIMSON_HERO_META.name.toLowerCase().includes(q) ||
      CRIMSON_HERO_META.category.toLowerCase().includes(q) ||
      "crimson hero lockup red gradient".includes(q)
    );
  }, [searchQuery, presetCategory, favoritesOnly, favoriteIds]);

  const showMotionOrbit = useMemo(() => {
    if (presetCategory !== "all" && presetCategory !== "motion") return false;
    if (favoritesOnly && !favoriteIds.includes(MOTION_ORBIT_META.id)) return false;
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      MOTION_ORBIT_META.name.toLowerCase().includes(q) ||
      MOTION_ORBIT_META.category.toLowerCase().includes(q) ||
      "motion orbit".includes(q)
    );
  }, [searchQuery, presetCategory, favoritesOnly, favoriteIds]);

  const filteredPromo = useMemo(() => {
    if (presetCategory !== "all" && presetCategory !== "promo") return [];
    const q = searchQuery.trim().toLowerCase();
    return PROMO_TEMPLATES.filter((t) => {
      if (favoritesOnly && !favoriteIds.includes(t.id)) return false;
      return !q || t.name.toLowerCase().includes(q);
    });
  }, [searchQuery, presetCategory, favoritesOnly, favoriteIds]);

  const filteredFluxo = useMemo(() => {
    if (presetCategory !== "all" && presetCategory !== "signature") return [];
    const q = searchQuery.trim().toLowerCase();
    return FLUXO_TEMPLATES.filter((t) => {
      if (favoritesOnly && !favoriteIds.includes(t.id)) return false;
      return !q || t.name.toLowerCase().includes(q);
    });
  }, [searchQuery, presetCategory, favoritesOnly, favoriteIds]);

  const filteredTxtfx = useMemo(() => {
    if (presetCategory !== "all" && presetCategory !== "txtfx") return [];
    const q = searchQuery.trim().toLowerCase();
    return TXTFX_PRESETS.filter((t) => {
      if (favoritesOnly && !favoriteIds.includes(t.id)) return false;
      return !q || t.name.toLowerCase().includes(q) || t.tagline.toLowerCase().includes(q);
    });
  }, [searchQuery, presetCategory, favoritesOnly, favoriteIds]);

  const totalMatchingTemplates =
    (showCrimsonHero ? 1 : 0) +
    (showMotionOrbit ? 1 : 0) +
    filteredPromo.length +
    filteredFluxo.length +
    filteredTxtfx.length;

  // MEDIA -> Transform Panel (Full Transform + 4-Edge Crop + Quick Fit)
  if (railTab === "media") {
    const sliders = [
      { label: "SCALE", val: mediaTransform.scale, min: 10, max: 300, unit: "%", key: "scale" as const },
      { label: "WIDTH", val: mediaTransform.width, min: 10, max: 300, unit: "%", key: "width" as const },
      { label: "HEIGHT", val: mediaTransform.height, min: 10, max: 300, unit: "%", key: "height" as const },
      { label: "X POSITION", val: mediaTransform.x, min: -1000, max: 1000, unit: "", key: "x" as const },
      { label: "Y POSITION", val: mediaTransform.y, min: -1000, max: 1000, unit: "", key: "y" as const },
      { label: "ROTATE", val: mediaTransform.rotate, min: -180, max: 180, unit: "°", key: "rotate" as const },
      { label: "OPACITY", val: mediaTransform.opacity, min: 0, max: 100, unit: "%", key: "opacity" as const },
    ];
    const cropSliders = [
      { label: "TOP", val: mediaTransform.cropTop ?? 0, key: "cropTop" as const },
      { label: "RIGHT", val: mediaTransform.cropRight ?? 0, key: "cropRight" as const },
      { label: "BOTTOM", val: mediaTransform.cropBottom ?? 0, key: "cropBottom" as const },
      { label: "LEFT", val: mediaTransform.cropLeft ?? 0, key: "cropLeft" as const },
    ];
    return (
      <div className="h-full flex flex-col bg-[#F8FAFC] dark:bg-[#0C0E10] overflow-y-auto p-4 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.06]">
          <span className="text-sm font-bold text-slate-900 dark:text-white">Transform</span>
          <button
            type="button"
            onClick={onResetTransform}
            className="text-xs text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-zinc-500 leading-relaxed">
          The frame stays fixed — the media moves inside it. Drag the video in the preview, corner dots scale it.
        </p>

        {/* Primary Transform Sliders */}
        <div className="space-y-4">
          {sliders.map((s) => (
            <div key={s.key} className="space-y-1.5">
              <div className="flex items-center justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">{s.label}</span>
                <span className="text-slate-900 dark:text-zinc-200 tabular-nums">
                  {Math.round(s.val)}
                  {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                value={s.val}
                onChange={(e) => onUpdateTransform({ [s.key]: Number(e.target.value) })}
                style={sliderFillStyle(s.val, s.min, s.max)}
                className="studio-slider"
              />
            </div>
          ))}
        </div>

        {/* CROP Section (4 Independent Edge Sliders) */}
        <div className="pt-4 border-t border-slate-200 dark:border-white/[0.06] space-y-3.5">
          <div className="font-mono-label text-[10px] tracking-[0.14em] text-slate-500 dark:text-zinc-500 uppercase">
            CROP
          </div>
          <div className="space-y-3">
            {cropSliders.map((c) => (
              <div key={c.key} className="space-y-1.5">
                <div className="flex items-center justify-between font-mono-label text-[10px] tracking-[0.1em]">
                  <span className="text-slate-600 dark:text-zinc-400">{c.label}</span>
                  <span className="text-slate-900 dark:text-zinc-200 tabular-nums">{Math.round(c.val)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={c.val}
                  onChange={(e) => onUpdateTransform({ [c.key]: Number(e.target.value) })}
                  style={sliderFillStyle(c.val, 0, 50)}
                  className="studio-slider"
                />
              </div>
            ))}
          </div>
        </div>

        {/* QUICK FIT Section */}
        <div className="pt-4 border-t border-slate-200 dark:border-white/[0.06] space-y-2.5 pb-2">
          <div className="font-mono-label text-[10px] tracking-[0.14em] text-slate-500 dark:text-zinc-500 uppercase">
            QUICK FIT
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateTransform({
                  fitMode: "contain",
                  scale: 100,
                  width: 100,
                  height: 100,
                  x: 0,
                  y: 0,
                  rotate: 0,
                  cropTop: 0,
                  cropRight: 0,
                  cropBottom: 0,
                  cropLeft: 0,
                })
              }
              className={`h-9 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                (mediaTransform.fitMode ?? "contain") === "contain"
                  ? "border-[#0284C7]/60 bg-sky-600/10 text-[#0369A1] dark:border-[#49B0EA]/60 dark:bg-[#49B0EA]/10 dark:text-[#49B0EA]"
                  : "border-slate-200 bg-white hover:bg-slate-100 text-slate-700 dark:border-white/10 dark:bg-[#111315] dark:hover:bg-[#16191C] dark:text-zinc-200"
              }`}
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Fit frame
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateTransform({
                  fitMode: "cover",
                  scale: 100,
                  width: 100,
                  height: 100,
                  x: 0,
                  y: 0,
                  rotate: 0,
                  cropTop: 0,
                  cropRight: 0,
                  cropBottom: 0,
                  cropLeft: 0,
                })
              }
              className={`h-9 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                mediaTransform.fitMode === "cover"
                  ? "border-[#0284C7]/60 bg-sky-600/10 text-[#0369A1] dark:border-[#49B0EA]/60 dark:bg-[#49B0EA]/10 dark:text-[#49B0EA]"
                  : "border-slate-200 bg-white hover:bg-slate-100 text-slate-700 dark:border-white/10 dark:bg-[#111315] dark:hover:bg-[#16191C] dark:text-zinc-200"
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Fill frame
            </button>
          </div>
        </div>
      </div>
    );
  }

  // TEXT / AUTO-TRIM / SILENCE -> Templates & Text Sub-Tabs (Screenshots 4, 5 & 6)
  return (
    <div className="h-full flex flex-col bg-[#F8FAFC] dark:bg-[#0C0E10] overflow-hidden">
      {/* Sub-Tabs */}
      {!hideSubTabs && (
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
        {(["templates", "text"] as const).map((tab) => {
          const active = subTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setSubTab(tab)}
              className={`h-11 text-xs font-semibold capitalize border-b-2 transition ${
                active
                  ? "border-[#0284C7] text-slate-900 dark:border-[#49B0EA] dark:text-white"
                  : "border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200"
              }`}
            >
              {tab === "templates" ? "Templates" : "Text"}
            </button>
          );
        })}
      </div>
      )}

      {subTab === "templates" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Scope Row */}
          <div className="px-3 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-white/[0.06] shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-label text-[10px] tracking-[0.12em] text-slate-500 dark:text-zinc-500">
                APPLY TO
              </span>
              <div className="flex rounded-lg bg-slate-100 dark:bg-[#08090A] border border-slate-200 dark:border-white/10 p-0.5">
                {(["all", "selected"] as const).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setApplyScope(scope)}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-semibold capitalize transition ${
                      applyScope === scope
                        ? "bg-sky-600/15 text-[#0369A1] dark:bg-[#49B0EA]/20 dark:text-[#49B0EA]"
                        : "text-slate-500 hover:text-slate-900 dark:text-zinc-500 dark:hover:text-zinc-200"
                    }`}
                  >
                    {scope}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPresetsOpen((o) => !o)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:border-slate-300 dark:hover:border-white/25 text-[10px] text-slate-700 dark:text-zinc-200 flex items-center gap-1 transition"
              >
                <span>
                  {presetCategory === "all"
                    ? "Presets"
                    : presetCategory === "motion"
                      ? "Motion"
                      : presetCategory === "promo"
                        ? "Pro Hook"
                        : presetCategory === "signature"
                          ? "Signature"
                          : "TXTFX"}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-500 dark:text-zinc-400" />
              </button>
              {presetsOpen && (
                <div className="absolute right-0 top-8 z-30 w-40 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] shadow-xl dark:shadow-2xl p-1 space-y-0.5">
                  {(
                    [
                      { id: "all", label: "All Templates" },
                      { id: "motion", label: "Creator Motion" },
                      { id: "promo", label: "Pro Hook Titles" },
                      { id: "signature", label: "Signature" },
                      { id: "txtfx", label: "TXTFX" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setPresetCategory(opt.id);
                        setPresetsOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition ${
                        presetCategory === opt.id
                          ? "bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] font-semibold"
                          : "text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {presetCategory === opt.id && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {applyScope === "selected" && (
            <div className="px-4 py-1.5 border-b border-slate-200 dark:border-white/[0.06] bg-sky-600/[0.07] dark:bg-[#49B0EA]/[0.06] text-[10px] text-[#0369A1] dark:text-[#87D2FA]">
              Caption styles apply to the active caption track globally.
            </div>
          )}

          {/* Preset Grid — Creator Motion (Motion Orbit) + 10 Pro Hook + 20 Signature + 22 TXTFX Templates */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-4 sm:space-y-5">
            {totalMatchingTemplates === 0 && (
              <div className="py-10 text-center space-y-2">
                <p className="text-xs text-slate-600 dark:text-zinc-400">
                  {favoritesOnly
                    ? "No favorite templates yet."
                    : "No templates match your search."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFavoritesOnly(false);
                    setPresetCategory("all");
                    setSearchQuery("");
                  }}
                  className="text-[11px] text-[#0369A1] dark:text-[#49B0EA] hover:underline"
                >
                  Show all templates
                </button>
              </div>
            )}
            {(showCrimsonHero || showMotionOrbit) && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono-label tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                  <span>{CRIMSON_HERO_META.category}</span>
                  <span className="text-[#0369A1] dark:text-[#49B0EA]">NEW</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {showCrimsonHero && (
                    <div className="group relative text-left space-y-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => toggleFavorite(e, CRIMSON_HERO_META.id)}
                        aria-label="Toggle favorite"
                        className={`absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-black/70 border border-white/15 flex items-center justify-center transition ${
                          favoriteIds.includes(CRIMSON_HERO_META.id)
                            ? "opacity-100 text-[#49B0EA]"
                            : "opacity-0 group-hover:opacity-100 text-zinc-300 hover:text-white"
                        }`}
                      >
                        <Heart
                          className={`w-3 h-3 ${
                            favoriteIds.includes(CRIMSON_HERO_META.id) ? "fill-current" : ""
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          loadGoogleFont("Poppins");
                          loadGoogleFont("Plus Jakarta Sans");
                          onApplyTemplate({
                            templateId: CRIMSON_HERO_META.id,
                            fontFamily: CRIMSON_HERO_META.fontFamily,
                            fontSize: CRIMSON_HERO_META.defaultFontSize,
                            textColor: CRIMSON_HERO_META.textColor,
                            highlightColor: CRIMSON_HERO_META.highlightColor,
                            textTransform: CRIMSON_HERO_META.textTransform,
                            wordsPerLine: CRIMSON_HERO_META.wordsPerLine,
                            xPosition: CRIMSON_HERO_META.defaultXPosition,
                            yPosition: CRIMSON_HERO_META.defaultYPosition,
                            bgColor: "transparent",
                            bgOpacity: 0,
                            animationSpeed: CRIMSON_HERO_META.defaultSpeed,
                            intensity: CRIMSON_HERO_META.defaultIntensity,
                            glowIntensity: CRIMSON_HERO_META.defaultGlow,
                          });
                        }}
                        className="w-full text-left space-y-1.5"
                      >
                        <div
                          className={`aspect-[16/10] rounded-xl border bg-gradient-to-br from-[#140709] via-[#09090B] to-[#1A0507] overflow-hidden flex items-center justify-center transition ${
                            styleConfig.templateId === CRIMSON_HERO_META.id
                              ? "border-[#0284C7] ring-1 ring-[#0284C7]/50 dark:border-[#49B0EA] dark:ring-[#49B0EA]/50"
                              : "border-slate-900/15 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/25"
                          }`}
                        >
                          <CrimsonHeroPreviewGlyph compact />
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className="flex items-center gap-1.5 text-slate-800 dark:text-zinc-200 truncate">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                styleConfig.templateId === CRIMSON_HERO_META.id
                                  ? "bg-[#0284C7] dark:bg-[#49B0EA]"
                                  : "bg-[#E50914]"
                              }`}
                            />
                            <span className="truncate font-medium">{CRIMSON_HERO_META.name}</span>
                          </span>
                          <span className="font-mono-label text-[8px] text-[#E50914] shrink-0 font-bold">
                            HERO
                          </span>
                        </div>
                      </button>
                    </div>
                  )}
                  {showMotionOrbit && (
                  <div className="group relative text-left space-y-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(e, MOTION_ORBIT_META.id)}
                      aria-label="Toggle favorite"
                      className={`absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-black/70 border border-white/15 flex items-center justify-center transition ${
                        favoriteIds.includes(MOTION_ORBIT_META.id)
                          ? "opacity-100 text-[#49B0EA]"
                          : "opacity-0 group-hover:opacity-100 text-zinc-300 hover:text-white"
                      }`}
                    >
                      <Heart
                        className={`w-3 h-3 ${
                          favoriteIds.includes(MOTION_ORBIT_META.id) ? "fill-current" : ""
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        loadGoogleFont("Fredoka");
                        loadGoogleFont("Anton");
                        loadGoogleFont("Yellowtail");
                        onApplyTemplate({
                          templateId: MOTION_ORBIT_META.id,
                          fontFamily: MOTION_ORBIT_META.fontFamily,
                          textColor: MOTION_ORBIT_META.textColor,
                          highlightColor: MOTION_ORBIT_META.highlightColor,
                          textTransform: MOTION_ORBIT_META.textTransform,
                          wordsPerLine: MOTION_ORBIT_META.wordsPerLine,
                          bgColor: "transparent",
                          bgOpacity: 0,
                          animationSpeed: MOTION_ORBIT_META.defaultSpeed,
                          intensity: MOTION_ORBIT_META.defaultIntensity,
                          glowIntensity: MOTION_ORBIT_META.defaultGlow,
                        });
                      }}
                      className="w-full text-left space-y-1.5"
                    >
                      <div
                        className={`aspect-[16/10] rounded-xl border bg-gradient-to-br from-[#0F0C1F] via-[#09090B] to-[#1A0E1B] overflow-hidden flex items-center justify-center transition ${
                          styleConfig.templateId === MOTION_ORBIT_META.id
                            ? "border-[#0284C7] ring-1 ring-[#0284C7]/50 dark:border-[#49B0EA] dark:ring-[#49B0EA]/50"
                            : "border-slate-900/15 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/25"
                        }`}
                      >
                        <MotionOrbitPreviewGlyph compact />
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="flex items-center gap-1.5 text-slate-800 dark:text-zinc-200 truncate">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              styleConfig.templateId === MOTION_ORBIT_META.id
                                ? "bg-[#0284C7] dark:bg-[#49B0EA]"
                                : "bg-[#65A30D] dark:bg-[#A3E635]"
                            }`}
                          />
                          <span className="truncate font-medium">{MOTION_ORBIT_META.name}</span>
                        </span>
                        <span className="font-mono-label text-[8px] text-[#4D7C0F] dark:text-[#A3E635] shrink-0 font-bold">
                          3-BEAT
                        </span>
                      </div>
                    </button>
                  </div>
                  )}
                </div>
              </div>
            )}

            {filteredPromo.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono-label tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                  <span>Pro Hook Titles</span>
                  <span>{filteredPromo.length} / {PROMO_TEMPLATES.length}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {filteredPromo.map((tpl) => {
                    const selected = styleConfig.templateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className="group relative text-left space-y-1.5 min-w-0"
                    >
                      <button
                        type="button"
                        onClick={(e) => toggleFavorite(e, tpl.id)}
                        aria-label={`Favorite ${tpl.name}`}
                        className={`absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-black/70 border border-white/15 flex items-center justify-center transition ${
                          favoriteIds.includes(tpl.id)
                            ? "opacity-100 text-[#49B0EA]"
                            : "opacity-0 group-hover:opacity-100 text-zinc-300 hover:text-white"
                        }`}
                      >
                        <Heart className={`w-2.5 h-2.5 ${favoriteIds.includes(tpl.id) ? "fill-current" : ""}`} />
                      </button>
                      <button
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
                            wordsPerLine: tpl.wordsPerLine,
                            bgColor: "transparent",
                            bgOpacity: 0,
                            glowIntensity: tpl.defaultGlow,
                          });
                        }}
                        className="w-full text-left space-y-1.5"
                      >
                        <div
                          className={`promo-shine-card aspect-[16/9] rounded-xl border bg-black px-2 py-2 flex items-center justify-center overflow-hidden transition ${
                            selected
                              ? "border-[#0284C7] ring-1 ring-[#0284C7]/50 dark:border-[#49B0EA] dark:ring-[#49B0EA]/50"
                              : "border-slate-900/15 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/25"
                          }`}
                        >
                          <PromoPreviewGlyph tpl={tpl} compact />
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-800 dark:text-zinc-200 truncate">
                          {selected && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7] dark:bg-[#49B0EA] shrink-0" />
                          )}
                          <span className="truncate">{tpl.name}</span>
                        </div>
                      </button>
                    </div>
                  );
                  })}
                </div>
              </div>
            )}

            {filteredFluxo.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono-label tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                  <span>Signature Templates</span>
                  <span>{filteredFluxo.length} / {FLUXO_TEMPLATES.length}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {filteredFluxo.map((tpl) => {
                    const selected = styleConfig.templateId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        className="group relative text-left space-y-1.5 min-w-0"
                      >
                        <button
                          type="button"
                          onClick={(e) => toggleFavorite(e, tpl.id)}
                          aria-label={`Favorite ${tpl.name}`}
                          className={`absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-black/70 border border-white/15 flex items-center justify-center transition ${
                            favoriteIds.includes(tpl.id)
                              ? "opacity-100 text-[#49B0EA]"
                              : "opacity-0 group-hover:opacity-100 text-zinc-300 hover:text-white"
                          }`}
                        >
                          <Heart className={`w-2.5 h-2.5 ${favoriteIds.includes(tpl.id) ? "fill-current" : ""}`} />
                        </button>
                        <button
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
                              wordsPerLine: tpl.wordsPerLine,
                              bgColor: "transparent",
                              bgOpacity: 0,
                              glowIntensity: tpl.defaultGlow,
                            });
                          }}
                          className="w-full text-left space-y-1.5"
                        >
                          <div
                            style={{ background: tpl.cardGlow }}
                            className={`aspect-[9/12] rounded-xl border p-2 flex flex-col justify-between overflow-hidden transition ${
                              selected
                                ? "border-[#0284C7] ring-1 ring-[#0284C7]/50 dark:border-[#49B0EA] dark:ring-[#49B0EA]/50"
                                : "border-slate-900/15 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/25"
                            }`}
                          >
                            <div className="grid grid-cols-3 gap-0.5">
                              <div className="h-[2px] rounded-full bg-white/75" />
                              <div className="h-[2px] rounded-full bg-white/20" />
                              <div className="h-[2px] rounded-full bg-white/20" />
                            </div>
                            <div className="my-auto flex items-center justify-center overflow-hidden">
                              <FluxoPreviewGlyph tpl={tpl} compact />
                            </div>
                            <div className="h-1" />
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="flex items-center gap-1 text-slate-800 dark:text-zinc-200 truncate">
                              {selected && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7] dark:bg-[#49B0EA] shrink-0" />
                              )}
                              <span className="truncate">{tpl.name}</span>
                            </span>
                            {tpl.isNew && (
                              <span className="font-mono-label text-[8px] text-[#0369A1] dark:text-[#49B0EA] shrink-0 font-bold">
                                NEW
                              </span>
                            )}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredTxtfx.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[10px] font-mono-label tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                <span>TXTFX Templates</span>
                <span>{filteredTxtfx.length} / {TXTFX_PRESETS.length}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
              {/* All 22 TXTFX Presets with pure black GIF previews */}
              {filteredTxtfx.map((tpl) => {
                const selected = styleConfig.templateId === tpl.id;
                const isFav = favoriteIds.includes(tpl.id);
                return (
                  <div
                    key={tpl.id}
                    className="group relative text-left space-y-1.5 min-w-0"
                  >
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(e, tpl.id)}
                      aria-label={`Favorite ${tpl.name}`}
                      className={`absolute top-1 right-1 z-10 w-5 h-5 rounded-full bg-black/70 border border-white/15 flex items-center justify-center transition ${
                        isFav
                          ? "opacity-100 text-[#49B0EA]"
                          : "opacity-0 group-hover:opacity-100 text-zinc-300 hover:text-white"
                      }`}
                    >
                      <Heart className={`w-2.5 h-2.5 ${isFav ? "fill-current" : ""}`} />
                    </button>
                    <button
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
                      className="w-full text-left space-y-1.5"
                    >
                      <div
                        className={`aspect-[16/10] rounded-xl border bg-black overflow-hidden flex items-center justify-center transition ${
                          selected
                            ? "border-[#0284C7] ring-1 ring-[#0284C7]/50 dark:border-[#49B0EA] dark:ring-[#49B0EA]/40"
                            : "border-slate-900/15 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/25"
                        }`}
                      >
                        <img
                          src={tpl.gifUrl}
                          alt={tpl.name}
                          className="w-full h-full object-contain"
                          loading="lazy"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-700 dark:text-zinc-300 truncate">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            selected ? "bg-[#0284C7] dark:bg-[#49B0EA]" : "bg-[#0284C7]/40 dark:bg-[#49B0EA]/40"
                          }`}
                        />
                        <span className="truncate">{tpl.name}</span>
                      </div>
                    </button>
                  </div>
                );
              })}
              </div>
            </div>
            )}
          </div>

          {/* Bottom Search Bar */}
          <div className="p-2 sm:p-3 border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-2 shrink-0 bg-[#ECEFF4] dark:bg-[#08090A]">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-white dark:bg-[#111315] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#0284C7] dark:focus:border-[#49B0EA]"
              />
            </div>
            <button
              type="button"
              onClick={() => setFavoritesOnly((f) => !f)}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition ${
                favoritesOnly
                  ? "border-[#0284C7] bg-sky-600/12 text-[#0369A1] dark:border-[#49B0EA] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                  : "border-slate-200 bg-white text-slate-500 hover:text-slate-900 dark:border-white/10 dark:bg-[#111315] dark:text-zinc-400 dark:hover:text-white"
              }`}
              title="Favorites"
            >
              <Heart className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* TEXT SUB-TAB */
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/[0.06]">
            <div className="flex items-center gap-1.5">
              <span className="font-mono-label text-[10px] tracking-[0.12em] text-slate-500 dark:text-zinc-500">
                APPLY TO
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/20 dark:text-[#49B0EA] text-[10px] font-semibold">
                All
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => {
                  const snap = evaluateSafeZoneOverlap(
                    safeZonePlatform,
                    styleConfig.yPosition,
                    styleConfig.fontSize
                  );
                  onUpdateStyle({
                    yPosition: snap.recommendedY,
                    fontSize: snap.recommendedFontSize,
                  });
                }}
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border flex items-center gap-1 transition ${
                  safeZone &&
                  evaluateSafeZoneOverlap(
                    safeZonePlatform,
                    styleConfig.yPosition,
                    styleConfig.fontSize
                  ).anyOverlap
                    ? "border-amber-600/50 bg-amber-500/12 text-amber-800 hover:bg-amber-500/20 dark:border-amber-400/60 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                    : "border-sky-600/35 bg-sky-600/10 text-[#0369A1] hover:bg-sky-600/20 dark:border-[#49B0EA]/35 dark:bg-[#49B0EA]/10 dark:text-[#49B0EA] dark:hover:bg-[#49B0EA]/20"
                }`}
                title="Snap captions inside the platform safe zone"
              >
                <ShieldCheck className="w-3 h-3" />
                Snap to Safe Zone
              </button>
              <button
                type="button"
                onClick={() => onUpdateStyle({ fontSize: 48, yPosition: 62 })}
                className="text-[11px] text-[#0369A1] dark:text-[#49B0EA] hover:underline flex items-center gap-1"
              >
                <Maximize2 className="w-3 h-3" />
                Auto-fit
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateStyle({
                    fontSize: 48,
                    xPosition: 0,
                    yPosition: 68,
                    animationSpeed: 1,
                    intensity: 1,
                    glowIntensity: 16,
                    wordsPerLine: 3,
                  })
                }
                className="text-[11px] text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="space-y-1.5 relative">
            <label className="font-mono-label text-[10px] tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
              FONT
            </label>
            <button
              type="button"
              onClick={() => setFontMenuOpen((v) => !v)}
              className="w-full h-10 rounded-lg bg-white dark:bg-[#111315] border border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 px-3 text-xs text-slate-900 dark:text-zinc-100 flex items-center justify-between transition focus:outline-none focus:border-[#0284C7] dark:focus:border-[#49B0EA]"
            >
              <span
                className="truncate flex items-center gap-2"
                style={{ fontFamily: getFontCssStack(styleConfig.fontFamily) }}
              >
                <span>{styleConfig.fontFamily}</span>
                {isTeluguFont(styleConfig.fontFamily) && (
                  <span className="text-slate-500 dark:text-zinc-400 text-[13px]">నమస్కారం</span>
                )}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0 transition-transform ${fontMenuOpen ? "rotate-180" : ""}`} />
            </button>

            {fontMenuOpen && (
              <div className="absolute left-0 right-0 top-[62px] z-30 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111315] shadow-2xl overflow-hidden">
                <div className="p-2 border-b border-slate-200 dark:border-white/[0.08] flex flex-wrap gap-1 bg-slate-50 dark:bg-[#0C0E10]">
                  {(
                    [
                      { id: "all", label: "All Fonts" },
                      { id: "telugu", label: "Telugu (తెలుగు)" },
                      { id: "display", label: "Display" },
                      { id: "script", label: "Script" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setFontFilter(pill.id)}
                      className={`px-2 py-1 rounded-md text-[10px] font-semibold transition ${
                        fontFilter === pill.id
                          ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F]"
                          : "bg-slate-200/70 text-slate-600 hover:text-slate-900 dark:bg-white/[0.05] dark:text-zinc-400 dark:hover:text-white"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
                  {(fontFilter === "telugu"
                    ? TELUGU_FONTS.map((f) => f.name)
                    : fontFilter === "display"
                      ? [...TELUGU_FONTS.filter((f) => f.category === "display").map((f) => f.name), ...DISPLAY_FONTS]
                      : fontFilter === "script"
                        ? [...TELUGU_FONTS.filter((f) => f.category === "script").map((f) => f.name), ...SCRIPT_FONTS, ...SERIF_FONTS]
                        : CREATOR_FONTS
                  ).map((f) => {
                    const selected = styleConfig.fontFamily === f;
                    const telugu = isTeluguFont(f);
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          loadGoogleFont(f);
                          onUpdateStyle({ fontFamily: f });
                          setFontMenuOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition ${
                          selected
                            ? "bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]"
                            : "text-slate-800 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {selected && <Check className="w-3 h-3 shrink-0" />}
                          <span
                            className="text-xs truncate"
                            style={{ fontFamily: getFontCssStack(f) }}
                          >
                            {f}
                          </span>
                        </div>
                        {telugu && (
                          <span
                            className="text-[13px] text-slate-600 dark:text-zinc-300 shrink-0 leading-normal"
                            style={{ fontFamily: getFontCssStack(f) }}
                          >
                            నమస్కారం
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Sliders */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">SIZE</span>
                <span className="text-slate-900 dark:text-zinc-200">{styleConfig.fontSize}PX</span>
              </div>
              <input
                type="range"
                min={24}
                max={84}
                value={styleConfig.fontSize}
                onChange={(e) => onUpdateStyle({ fontSize: Number(e.target.value) })}
                style={sliderFillStyle(styleConfig.fontSize, 24, 84)}
                className="studio-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">QUICK POSITION</span>
                <span className="text-slate-500 dark:text-zinc-500">1-CLICK</span>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#08090A] p-0.5">
                {(
                  [
                    { label: "Top", y: 18 },
                    { label: "Middle", y: 50 },
                    { label: "Bottom", y: 74 },
                  ] as const
                ).map((preset) => {
                  const active = Math.abs(styleConfig.yPosition - preset.y) <= 3;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onUpdateStyle({ yPosition: preset.y, xPosition: 0 })}
                      className={`py-1.5 rounded-md text-[11px] font-semibold transition ${
                        active
                          ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F]"
                          : "text-slate-600 hover:text-slate-900 hover:bg-white/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/5"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">X POSITION</span>
                <span className="text-slate-900 dark:text-zinc-200">{Math.round(styleConfig.xPosition ?? 0)}%</span>
              </div>
              <input
                type="range"
                min={-35}
                max={35}
                value={Math.round(styleConfig.xPosition ?? 0)}
                onChange={(e) => onUpdateStyle({ xPosition: Number(e.target.value) })}
                style={sliderFillStyle(Math.round(styleConfig.xPosition ?? 0), -35, 35)}
                className="studio-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">Y POSITION</span>
                <span className="text-slate-900 dark:text-zinc-200">{Math.round(styleConfig.yPosition)}%</span>
              </div>
              <input
                type="range"
                min={8}
                max={92}
                value={Math.round(styleConfig.yPosition)}
                onChange={(e) => onUpdateStyle({ yPosition: Number(e.target.value) })}
                style={sliderFillStyle(Math.round(styleConfig.yPosition), 8, 92)}
                className="studio-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">WORDS / LINE</span>
                <span className="text-slate-900 dark:text-zinc-200">{styleConfig.wordsPerLine}</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={styleConfig.wordsPerLine}
                onChange={(e) => onUpdateStyle({ wordsPerLine: Number(e.target.value) })}
                style={sliderFillStyle(styleConfig.wordsPerLine, 1, 5)}
                className="studio-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">SHINE / ANIM SPEED</span>
                <span className="text-slate-900 dark:text-zinc-200">
                  {(styleConfig.animationSpeed ?? 1).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={200}
                value={Math.round((styleConfig.animationSpeed ?? 1) * 100)}
                onChange={(e) =>
                  onUpdateStyle({ animationSpeed: Number(e.target.value) / 100 })
                }
                style={sliderFillStyle(Math.round((styleConfig.animationSpeed ?? 1) * 100), 40, 200)}
                className="studio-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">INTENSITY</span>
                <span className="text-slate-900 dark:text-zinc-200">
                  {(styleConfig.intensity ?? 1).toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                value={Math.round((styleConfig.intensity ?? 1) * 10)}
                onChange={(e) => onUpdateStyle({ intensity: Number(e.target.value) / 10 })}
                style={sliderFillStyle(Math.round((styleConfig.intensity ?? 1) * 10), 0, 20)}
                className="studio-slider"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-label text-[10px] tracking-[0.1em]">
                <span className="text-slate-600 dark:text-zinc-400">GLOW RADIUS</span>
                <span className="text-slate-900 dark:text-zinc-200">{styleConfig.glowIntensity ?? 16}PX</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={styleConfig.glowIntensity ?? 16}
                onChange={(e) => onUpdateStyle({ glowIntensity: Number(e.target.value) })}
                style={sliderFillStyle(styleConfig.glowIntensity ?? 16, 0, 40)}
                className="studio-slider"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="font-mono-label text-[10px] text-slate-600 dark:text-zinc-400">PRIMARY</label>
                <input
                  type="color"
                  value={styleConfig.textColor}
                  onChange={(e) => onUpdateStyle({ textColor: e.target.value })}
                  className="w-full h-9 rounded-lg bg-white dark:bg-[#111315] border border-slate-200 dark:border-white/10 cursor-pointer p-1"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono-label text-[10px] text-slate-600 dark:text-zinc-400">HIGHLIGHT</label>
                <input
                  type="color"
                  value={styleConfig.highlightColor}
                  onChange={(e) => onUpdateStyle({ highlightColor: e.target.value })}
                  className="w-full h-9 rounded-lg bg-white dark:bg-[#111315] border border-slate-200 dark:border-white/10 cursor-pointer p-1"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const StudioInspector = React.memo(StudioInspectorInner);
