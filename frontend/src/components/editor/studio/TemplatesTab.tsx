"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Crown,
  Flame,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import {
  deleteStylePreset,
  loadSavedPresets,
  saveStylePreset,
} from "@/lib/captionUtils";
import { loadGoogleFont, preloadAllStudioFonts } from "@/lib/fonts";
import {
  getSamsaamTemplate,
  MultiLineTemplateDef,
  resolveSamsaamId,
  SAMSAAM_TEMPLATES,
} from "@/lib/samsaamTemplates";
import { SavedStylePreset, StyleConfig } from "@/lib/types";
import {
  CRIMSON_HERO_META,
  CrimsonHeroPreviewGlyph,
} from "@/templates/CrimsonHeroTemplate";
import {
  MOTION_ORBIT_META,
  MotionOrbitPreviewGlyph,
} from "@/templates/MotionOrbitTemplate";
import { FluxoPreviewGlyph } from "@/components/templates/FluxoPreviewCard";
import { FLUXO_TEMPLATES } from "@/templates/fluxo/types";
import { PromoPreviewGlyph } from "@/templates/promo/PromoPreviewGlyph";
import { PROMO_TEMPLATES } from "@/templates/promo/types";
import { TXTFX_PRESETS } from "@/templates/txtfx/types";
import { MultiLinePreviewCard } from "@/components/editor/MultiLineTemplateRenderer";

// Map Speed UI (0..100, default 50) <-> animationSpeed multiplier (0.55 slow -> 2.22 fast)
export function speedUiToMultiplier(pct: number): number {
  const clamped = Math.max(0, Math.min(100, pct));
  const durMult = 1.8 - (clamped / 100) * 1.35; // 1.8 -> 0.45
  return Number((1 / durMult).toFixed(2));
}

export function multiplierToSpeedUi(speed?: number): number {
  if (!speed || !Number.isFinite(speed)) return 50;
  const durMult = 1 / Math.max(0.45, Math.min(2.25, speed));
  const pct = ((1.8 - durMult) / 1.35) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

interface TemplateCardItemProps {
  tpl: MultiLineTemplateDef;
  selected: boolean;
  styleConfig: StyleConfig;
  onSelect: () => void;
  onUpdateStyle: (patch: Partial<StyleConfig>) => void;
  onResetTemplate: () => void;
  onCustomize: () => void;
}

const TemplateCardItem: React.FC<TemplateCardItemProps> = ({
  tpl,
  selected,
  styleConfig,
  onSelect,
  onUpdateStyle,
  onResetTemplate,
  onCustomize,
}) => {
  const [hovered, setHovered] = useState(false);
  // Start collapsed to match the compact reference card (1-click expands ANIMATION & EFFECTS)
  const [animOpen, setAnimOpen] = useState(false);
  const [fxOpen, setFxOpen] = useState(false);

  const animStyle = styleConfig.animationStyle ?? tpl.defaultAnimationStyle ?? "impact";
  const closeGapOn = styleConfig.closeGap !== false;
  const fxMode = styleConfig.fxMode ?? "premium";
  const speedUi = multiplierToSpeedUi(styleConfig.animationSpeed ?? tpl.defaultAnimationSpeed);

  const rimGradient = selected
    ? "rgba(59,130,246,0.52)"
    : hovered
      ? "linear-gradient(155deg, rgba(255,255,255,0.95) 0%, rgba(191,219,254,0.48) 18%, rgba(59,130,246,0.36) 42%, rgba(255,255,255,0.12) 100%)"
      : "linear-gradient(155deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.28) 14%, rgba(59,130,246,0.2) 34%, rgba(255,255,255,0.08) 65%, rgba(255,255,255,0.06) 100%)";

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: rimGradient,
        boxShadow: selected ? "0 0 22px rgba(37,99,235,0.16)" : undefined,
      }}
      className="relative rounded-[18px] p-[1px] transition-all"
    >
      <div
        className={`rounded-[17px] p-3 ${
          selected ? "bg-[#10131C]" : "bg-[#101218]"
        }`}
      >
        <button type="button" onClick={onSelect} className="w-full text-left space-y-2.5 cursor-pointer">
          {/* Card Top Header Row */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-white tracking-[-0.01em] truncate">{tpl.name}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {!tpl.isProFx && !tpl.isCreatorFx && !(tpl.isNew && tpl.usageLabel === "NEW") && (
                <span className="bg-[#24160F] border border-[#EA580C]/35 text-[#FB923C] text-[10.5px] font-semibold px-2 py-[2px] rounded-full inline-flex items-center gap-1 tabular-nums">
                  <Flame className="w-3 h-3" strokeWidth={2} />
                  {tpl.usageLabel}
                </span>
              )}
              {tpl.isBeta && (
                <span className="border border-[#3B82F6]/60 bg-[#1E3A8A]/35 text-[#93C5FD] text-[9.5px] font-bold px-2 py-[2px] rounded-full">
                  BETA
                </span>
              )}
              {tpl.isNew && (
                <span className="bg-[#1D4ED8] text-white text-[10px] font-bold px-2 py-[2px] rounded-full">
                  NEW
                </span>
              )}
              {tpl.isProFx && (
                <span className="bg-[#2A1F0D] border border-[#F59E0B]/40 text-[#FBBF24] text-[10px] font-bold px-2 py-[2px] rounded-full inline-flex items-center gap-1">
                  <Crown className="w-2.5 h-2.5" strokeWidth={2} />
                  Pro FX
                </span>
              )}
              {tpl.isCreatorFx && (
                <span className="bg-white/[0.06] border border-white/20 text-zinc-200 text-[10px] font-bold px-2 py-[2px] rounded-full inline-flex items-center gap-1">
                  <Crown className="w-2.5 h-2.5" strokeWidth={2} />
                  Creator
                </span>
              )}
              {selected && (
                <span className="w-[22px] h-[22px] rounded-full bg-zinc-200 text-[#0B0D12] flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                </span>
              )}
            </div>
          </div>

          {/* Live Dark Stage Preview Box (h-[112px]) */}
          <MultiLinePreviewCard
            tpl={tpl}
            selected={selected}
            hovered={hovered}
            animationStyle={selected ? animStyle : tpl.defaultAnimationStyle}
            speedPct={selected ? speedUi : 50}
            fxMode={selected ? fxMode : "premium"}
          />
        </button>

        {/* Expanded Inline Card Tuner (Active Template — Clean Open Spacing matching reference) */}
        {selected && (
          <div className="mt-3.5 space-y-3">
            {/* 1. ANIMATION Collapsible Section */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setAnimOpen((o) => !o)}
                className="w-full flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-200 hover:text-white transition cursor-pointer"
              >
                {animOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-400" strokeWidth={2} />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400" strokeWidth={2} />
                )}
                <span>ANIMATION</span>
              </button>

              {animOpen && (
                <div className="space-y-3 pt-0.5">
                  {/* Smooth | Impact Segmented Pill */}
                  <div className="bg-[#0B0D13] border border-white/[0.08] rounded-full p-1 grid grid-cols-2 gap-1">
                    {(["smooth", "impact"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onUpdateStyle({ animationStyle: m })}
                        className={`py-1.5 text-xs rounded-full capitalize transition ${
                          animStyle === m
                            ? "bg-[#2563EB] text-white font-semibold"
                            : "text-zinc-400 hover:text-white font-medium"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  {/* Close Gap On | Off */}
                  <div className="text-center">
                    <div className="text-[11.5px] text-zinc-400 mb-1.5">Close Gap</div>
                    <div className="w-[190px] mx-auto bg-[#0B0D13] border border-white/[0.08] rounded-full p-1 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateStyle({ closeGap: true })}
                        className={`py-1 text-xs rounded-full transition ${
                          closeGapOn
                            ? "bg-[#2563EB] text-white font-semibold"
                            : "text-zinc-400 hover:text-white font-medium"
                        }`}
                      >
                        On
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateStyle({ closeGap: false })}
                        className={`py-1 text-xs rounded-full transition ${
                          !closeGapOn
                            ? "bg-[#2563EB] text-white font-semibold"
                            : "text-zinc-400 hover:text-white font-medium"
                        }`}
                      >
                        Off
                      </button>
                    </div>
                  </div>

                  {/* Speed Split-Track Slider (Blue left fill + vertical blue thumb + white right bar with blue end-dot) */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-300 w-12 shrink-0">Speed</span>
                    <div className="relative flex-1 h-6 flex items-center">
                      <div className="w-full h-2 rounded-full bg-white flex items-center relative">
                        <div
                          style={{ width: `${speedUi}%` }}
                          className="h-2 bg-[#3B82F6] rounded-l-full"
                        />
                        <div
                          style={{ left: `${speedUi}%` }}
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1 h-5 bg-[#3B82F6] rounded-full shadow-[0_0_8px_rgba(59,130,246,0.75)] pointer-events-none"
                        />
                        <span className="absolute right-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#3B82F6] pointer-events-none" />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={speedUi}
                        onChange={(e) => {
                          const pct = Number(e.target.value);
                          onUpdateStyle({ animationSpeed: speedUiToMultiplier(pct) });
                        }}
                        aria-label="Animation speed"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </div>
                    <div className="w-14 h-8 rounded-full bg-[#0B0D13] border border-white/10 text-white text-xs font-medium flex items-center justify-center tabular-nums shrink-0">
                      {speedUi}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 2. EFFECTS Collapsible Section + Reset */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setFxOpen((o) => !o)}
                  className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-200 hover:text-white transition cursor-pointer"
                >
                  {fxOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400" strokeWidth={2} />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" strokeWidth={2} />
                  )}
                  <span>EFFECTS</span>
                </button>
                <button
                  type="button"
                  onClick={onResetTemplate}
                  title="Reset template to defaults"
                  className="w-6 h-6 rounded-md hover:bg-white/[0.07] text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.85} />
                </button>
              </div>

              {fxOpen && (
                <div>
                  <div className="bg-[#0B0D13] border border-white/[0.08] rounded-full p-1 grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateStyle({ fxMode: "light" })}
                      className={`py-1.5 text-[11.5px] rounded-full transition ${
                        fxMode === "light"
                          ? "bg-[#2563EB] text-white font-semibold"
                          : "text-zinc-400 hover:text-white font-medium"
                      }`}
                    >
                      Light Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStyle({ fxMode: "premium" })}
                      className={`py-1.5 text-[11.5px] rounded-full inline-flex items-center justify-center gap-1 transition ${
                        fxMode === "premium"
                          ? "bg-[#2563EB] text-white font-semibold"
                          : "text-zinc-400 hover:text-white font-medium"
                      }`}
                    >
                      <Crown className="w-3 h-3" strokeWidth={2} />
                      <span>Premium Mode</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed mt-2">
                    The template exactly as designed. Both Light Mode and Premium Mode FX are unlocked free during Public Beta.
                  </p>
                </div>
              )}
            </div>

            {/* 3. Customize > Action Row */}
            <div className="pt-1.5 flex items-center justify-between text-[11.5px]">
              <span className="text-zinc-400">Fonts, colours, effects, position</span>
              <button
                type="button"
                onClick={onCustomize}
                className="text-[#3B82F6] hover:text-[#60A5FA] font-semibold inline-flex items-center gap-0.5 transition cursor-pointer"
              >
                <span>Customize</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface TemplatesTabProps {
  styleConfig: StyleConfig;
  selectedTemplateRangeLabel?: string | null;
  onClearSelectedRange?: () => void;
  onUpdateStyle: (patch: Partial<StyleConfig>) => void;
  onApplyTemplate: (patch: Partial<StyleConfig>) => void;
  onCustomizeTemplate: () => void;
}

export const TemplatesTab: React.FC<TemplatesTabProps> = ({
  styleConfig,
  selectedTemplateRangeLabel,
  onClearSelectedRange,
  onUpdateStyle,
  onApplyTemplate,
  onCustomizeTemplate,
}) => {
  const [tplSearch, setTplSearch] = useState("");
  const [savedPresets, setSavedPresets] = useState<SavedStylePreset[]>(() => loadSavedPresets());
  const [presetSavedFlash, setPresetSavedFlash] = useState(false);

  useEffect(() => {
    preloadAllStudioFonts();
  }, []);

  const resolvedActiveId = resolveSamsaamId(styleConfig.templateId) ?? styleConfig.templateId;
  const activeSamsaam = getSamsaamTemplate(styleConfig.templateId);

  const handleSavePreset = () => {
    const label = `${activeSamsaam?.name || styleConfig.templateId.toUpperCase()} Custom ${savedPresets.length + 1}`;
    const next = saveStylePreset(label, styleConfig);
    setSavedPresets(next);
    setPresetSavedFlash(true);
    window.setTimeout(() => setPresetSavedFlash(false), 1500);
  };

  const applySamsaamTemplate = (tpl: MultiLineTemplateDef) => {
    loadGoogleFont(tpl.layers.line1.fontFamily || "Plus Jakarta Sans");
    loadGoogleFont(tpl.layers.line2.fontFamily || "Archivo Black");
    loadGoogleFont(tpl.layers.line3.fontFamily || "Plus Jakarta Sans");
    onApplyTemplate({
      templateId: tpl.id,
      fontFamily: tpl.defaultFontFamily,
      fontSize: tpl.defaultFontSize,
      textColor: tpl.textColor,
      highlightColor: tpl.highlightColor,
      textTransform: tpl.textTransform,
      xPosition: tpl.defaultXPosition,
      yPosition: tpl.defaultYPosition,
      animationStyle: tpl.defaultAnimationStyle,
      animationSpeed: tpl.defaultAnimationSpeed,
      glowIntensity: tpl.defaultGlow,
      fxMode: styleConfig.fxMode ?? "premium",
      closeGap: styleConfig.closeGap ?? true,
      layers: {
        line1: { ...tpl.layers.line1 },
        line2: { ...tpl.layers.line2 },
        line3: { ...tpl.layers.line3 },
      },
    });
  };

  const qTpl = tplSearch.trim().toLowerCase();
  const filteredSamsaam = useMemo(
    () =>
      SAMSAAM_TEMPLATES.filter(
        (t) =>
          !qTpl ||
          t.name.toLowerCase().includes(qTpl) ||
          t.tagline.toLowerCase().includes(qTpl)
      ),
    [qTpl]
  );
  const filteredPromoTpls = useMemo(
    () => PROMO_TEMPLATES.filter((t) => !qTpl || t.name.toLowerCase().includes(qTpl)),
    [qTpl]
  );
  const filteredFluxoTpls = useMemo(
    () => FLUXO_TEMPLATES.filter((t) => !qTpl || t.name.toLowerCase().includes(qTpl)),
    [qTpl]
  );
  const filteredTxtfxTpls = useMemo(
    () =>
      TXTFX_PRESETS.filter(
        (t) =>
          !qTpl ||
          t.name.toLowerCase().includes(qTpl) ||
          t.tagline.toLowerCase().includes(qTpl)
      ),
    [qTpl]
  );

  return (
    <>
      {selectedTemplateRangeLabel && (
        <div className="rounded-lg border border-[#3B82F6]/45 bg-[#2563EB]/15 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10.5px]">
          <span className="text-[#93C5FD] truncate">
            Applying to <strong className="text-white">{selectedTemplateRangeLabel}</strong>
          </span>
          {onClearSelectedRange && (
            <button
              type="button"
              onClick={onClearSelectedRange}
              className="text-zinc-300 hover:text-white underline shrink-0"
            >
              Whole video
            </button>
          )}
        </div>
      )}

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={tplSearch}
          onChange={(e) => setTplSearch(e.target.value)}
          placeholder="Search templates"
          className="w-full h-9 rounded-lg border border-white/[0.09] bg-[#12151E] pl-8 pr-3 text-[12px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2563EB]"
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400">
          PRESETS ({filteredSamsaam.length})
        </span>
        <button
          type="button"
          onClick={handleSavePreset}
          className="h-7 px-2.5 rounded-lg border border-white/[0.1] bg-[#12151E] hover:bg-[#1B2130] text-[10.5px] font-medium text-zinc-200 flex items-center gap-1.5 transition"
        >
          {presetSavedFlash ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <Bookmark className="w-3 h-3" />
          )}
          <span>{presetSavedFlash ? "Saved!" : "Save preset"}</span>
        </button>
      </div>

      {/* User Saved Presets */}
      {savedPresets.length > 0 && !qTpl && (
        <div className="space-y-1.5">
          <div className="text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#38BDF8]">
            YOUR SAVED ({savedPresets.length})
          </div>
          {savedPresets.map((p) => (
            <div
              key={p.id}
              className="rounded-lg border border-[#2563EB]/30 bg-[#121A2D] px-2.5 py-2 flex items-center justify-between gap-2"
            >
              <button
                type="button"
                onClick={() => onApplyTemplate(p.styleConfig)}
                className="text-left min-w-0 flex-1 text-[11px] font-semibold text-white truncate"
              >
                {p.name}
              </button>
              <button
                type="button"
                onClick={() => setSavedPresets(deleteStylePreset(p.id))}
                className="text-zinc-500 hover:text-red-400 p-0.5"
                title="Delete preset"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ALL 46 Multi-Line Studio Templates (100% Unlocked Free in Public Beta!) */}
      <div className="space-y-3">
        {filteredSamsaam.map((tpl) => (
          <TemplateCardItem
            key={tpl.id}
            tpl={tpl}
            selected={resolvedActiveId === tpl.id}
            styleConfig={styleConfig}
            onSelect={() => applySamsaamTemplate(tpl)}
            onUpdateStyle={onUpdateStyle}
            onResetTemplate={() => applySamsaamTemplate(tpl)}
            onCustomize={onCustomizeTemplate}
          />
        ))}
      </div>

      {/* Creator Motion (Crimson Hero + Motion Orbit) */}
      {(!qTpl || "crimson hero".includes(qTpl) || "motion orbit".includes(qTpl)) && (
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500">
            CREATOR MOTION
          </div>
          <div className="grid grid-cols-2 gap-2">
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
                });
              }}
              className={`rounded-xl border overflow-hidden text-left transition ${
                styleConfig.templateId === CRIMSON_HERO_META.id
                  ? "border-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                  : "border-white/[0.08] bg-[#12151E] hover:border-white/[0.2]"
              }`}
            >
              <div className="aspect-[16/10] bg-gradient-to-br from-[#140709] via-[#09090B] to-[#1A0507] flex items-center justify-center">
                <CrimsonHeroPreviewGlyph compact />
              </div>
              <div className="px-2 py-1 text-[10px] font-medium text-zinc-200 truncate">
                {CRIMSON_HERO_META.name}
              </div>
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
                });
              }}
              className={`rounded-xl border overflow-hidden text-left transition ${
                styleConfig.templateId === MOTION_ORBIT_META.id
                  ? "border-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                  : "border-white/[0.08] bg-[#12151E] hover:border-white/[0.2]"
              }`}
            >
              <div className="aspect-[16/10] bg-gradient-to-br from-[#0F0C1F] via-[#09090B] to-[#1A0E1B] flex items-center justify-center">
                <MotionOrbitPreviewGlyph compact />
              </div>
              <div className="px-2 py-1 text-[10px] font-medium text-zinc-200 truncate">
                {MOTION_ORBIT_META.name}
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Pro Hook Titles */}
      {filteredPromoTpls.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500">
            PRO HOOK ({filteredPromoTpls.length})
          </div>
          <div className="grid grid-cols-2 gap-2">
            {filteredPromoTpls.map((tpl) => (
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
                    wordsPerLine: tpl.wordsPerLine,
                    bgColor: "transparent",
                    bgOpacity: 0,
                  });
                }}
                className={`rounded-xl border overflow-hidden text-left transition ${
                  styleConfig.templateId === tpl.id
                    ? "border-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                    : "border-white/[0.08] bg-[#12151E] hover:border-white/[0.2]"
                }`}
              >
                <div className="aspect-[16/10] bg-black px-1.5 flex items-center justify-center overflow-hidden">
                  <PromoPreviewGlyph tpl={tpl} compact />
                </div>
                <div className="px-2 py-1 text-[10px] text-zinc-300 truncate">{tpl.name}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Signature Templates */}
      {filteredFluxoTpls.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500">
            SIGNATURE ({filteredFluxoTpls.length})
          </div>
          <div className="grid grid-cols-2 gap-2">
            {filteredFluxoTpls.map((tpl) => (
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
                    wordsPerLine: tpl.wordsPerLine,
                    bgColor: "transparent",
                    bgOpacity: 0,
                  });
                }}
                className={`rounded-xl border overflow-hidden text-left transition ${
                  styleConfig.templateId === tpl.id
                    ? "border-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                    : "border-white/[0.08] bg-[#12151E] hover:border-white/[0.2]"
                }`}
              >
                <div
                  style={{ background: tpl.cardGlow }}
                  className="aspect-[16/10] p-1.5 flex items-center justify-center overflow-hidden"
                >
                  <FluxoPreviewGlyph tpl={tpl} compact />
                </div>
                <div className="px-2 py-1 text-[10px] text-zinc-300 truncate">{tpl.name}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 22 TXTFX Presets */}
      {filteredTxtfxTpls.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500">
            TXTFX PACK ({filteredTxtfxTpls.length})
          </div>
          <div className="grid grid-cols-2 gap-2">
            {filteredTxtfxTpls.map((tpl) => (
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
                className={`rounded-xl border overflow-hidden text-left transition ${
                  styleConfig.templateId === tpl.id
                    ? "border-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                    : "border-white/[0.08] bg-[#12151E] hover:border-white/[0.2]"
                }`}
              >
                <div className="aspect-[16/10] bg-black flex items-center justify-center overflow-hidden">
                  <img
                    src={tpl.gifUrl}
                    alt={tpl.name}
                    className="w-full h-full object-contain"
                    loading="lazy"
                  />
                </div>
                <div className="px-2 py-1 text-[10px] text-zinc-300 truncate">{tpl.name}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
