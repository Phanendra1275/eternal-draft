"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AudioWaveform,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Layers,
  LayoutTemplate,
  RotateCcw,
  ScanFace,
  Search,
  SlidersHorizontal,
  Trash2,
  Type,
  Upload,
  Volume2,
  Wand2,
  Waves,
} from "lucide-react";
import {
  CustomFontMeta,
  deleteCustomFont,
  hydrateCustomFonts,
  saveCustomFont,
} from "@/lib/customFonts";
import {
  DISPLAY_FONTS,
  loadGoogleFont,
  SCRIPT_FONTS,
  SERIF_FONTS,
  TELUGU_FONTS,
} from "@/lib/fonts";
import {
  getMergedSamsaamSlot,
  getSamsaamTemplate,
} from "@/lib/samsaamTemplates";
import {
  AudioEffectsConfig,
  CaptionLayerKey,
  LayerStyleOverride,
  StyleConfig,
} from "@/lib/types";
import { TemplatesTab } from "@/components/editor/studio/TemplatesTab";
import {
  getStudioTemplate,
  mergeLayerStyle,
} from "@/templates/studio/types";

export type InspectorTabId = "templates" | "settings" | "face" | "fonts" | "effects";

const BUNDLED_LATIN_FONTS = [
  ...DISPLAY_FONTS,
  ...SCRIPT_FONTS,
  ...SERIF_FONTS,
];

const FONT_WEIGHT_OPTIONS = [
  { value: 400, label: "Regular" },
  { value: 500, label: "Medium" },
  { value: 600, label: "SemiBold" },
  { value: 700, label: "Bold" },
  { value: 800, label: "ExtraBold" },
  { value: 900, label: "Black" },
];

const AUDIO_FX_LIST: Array<{ key: keyof AudioEffectsConfig; label: string; desc: string }> = [
  { key: "audioClean", label: "Audio Clean", desc: "One-tap broadcast voice polish" },
  { key: "denoise", label: "Denoise", desc: "Reduce hiss, AC & room noise" },
  { key: "dereverb", label: "De-reverb", desc: "Tighten echoey room reflections" },
  { key: "enhanceSpeech", label: "Enhance Speech", desc: "Clarity & presence boost" },
  { key: "deesser", label: "De-esser", desc: "Soften harsh S/SH sibilance" },
  { key: "dehum", label: "De-hum", desc: "Remove 50/60Hz mic buzz" },
  { key: "loudness", label: "Loudness", desc: "Normalize to -14 LUFS Reels target" },
];

interface StudioRightInspectorProps {
  styleConfig: StyleConfig;
  selectedTemplateRangeLabel?: string | null;
  isAnalyzingFace?: boolean;
  onReanalyzeFace?: () => void;
  onClearSelectedRange?: () => void;
  onUpdateStyle: (patch: Partial<StyleConfig>) => void;
  onApplyTemplate: (patch: Partial<StyleConfig>) => void;
  onOpenExport: () => void;
}

export const StudioRightInspector: React.FC<StudioRightInspectorProps> = ({
  styleConfig,
  selectedTemplateRangeLabel = null,
  isAnalyzingFace = false,
  onReanalyzeFace,
  onClearSelectedRange,
  onUpdateStyle,
  onApplyTemplate,
  onOpenExport,
}) => {
  const fontUploadRef = useRef<HTMLInputElement | null>(null);
  const inspectorBodyRef = useRef<HTMLDivElement | null>(null);
  const tabRowRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Record<InspectorTabId, HTMLButtonElement | null>>({
    templates: null,
    settings: null,
    face: null,
    fonts: null,
    effects: null,
  });
  const [activeTab, setActiveTab] = useState<InspectorTabId>("templates");
  const [orbLeftPx, setOrbLeftPx] = useState<number>(42);

  useEffect(() => {
    const syncOrb = () => {
      const btn = tabBtnRefs.current[activeTab];
      const row = tabRowRef.current;
      if (!btn || !row) return;
      const rRect = row.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      setOrbLeftPx(bRect.left - rRect.left + bRect.width / 2);
    };
    syncOrb();
    window.addEventListener("resize", syncOrb);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncOrb) : null;
    if (ro && tabRowRef.current) ro.observe(tabRowRef.current);
    return () => {
      window.removeEventListener("resize", syncOrb);
      ro?.disconnect();
    };
  }, [activeTab]);

  // Settings tab state
  const [selectedLayer, setSelectedLayer] = useState<CaptionLayerKey>("all");
  const [openSection, setOpenSection] = useState<"typography" | "spacing" | "effects" | "colors" | "motion" | null>("typography");

  // Fonts tab state
  const [fontSearch, setFontSearch] = useState("");
  const [customFonts, setCustomFonts] = useState<CustomFontMeta[]>([]);
  const [fontUploadError, setFontUploadError] = useState<string | null>(null);
  const [fontUploading, setFontUploading] = useState(false);

  useEffect(() => {
    hydrateCustomFonts().then((list) => setCustomFonts(list));
  }, []);

  const currentSamsaamTpl = getSamsaamTemplate(styleConfig.templateId);
  const currentStudioTpl = getStudioTemplate(styleConfig.templateId);

  const handleCustomizeTemplate = () => {
    if (currentSamsaamTpl) {
      loadGoogleFont(currentSamsaamTpl.layers.line1.fontFamily || "Plus Jakarta Sans");
      loadGoogleFont(currentSamsaamTpl.layers.line2.fontFamily || "Archivo Black");
      loadGoogleFont(currentSamsaamTpl.layers.line3.fontFamily || "Plus Jakarta Sans");
      // Ensure LAYERS reflects the template's exact per-line defaults if not overridden yet
      onUpdateStyle({
        layers: {
          line1: { ...currentSamsaamTpl.layers.line1, ...(styleConfig.layers?.line1 ?? {}) },
          line2: { ...currentSamsaamTpl.layers.line2, ...(styleConfig.layers?.line2 ?? {}) },
          line3: { ...currentSamsaamTpl.layers.line3, ...(styleConfig.layers?.line3 ?? {}) },
        },
      });
    }
    setSelectedLayer("all");
    setOpenSection("typography");
    setActiveTab("settings");
    window.requestAnimationFrame(() => {
      inspectorBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFontUploading(true);
    setFontUploadError(null);
    try {
      const meta = await saveCustomFont(file);
      setCustomFonts((prev) => [meta, ...prev.filter((f) => f.id !== meta.id)]);
      applyLayerPatch({ fontFamily: meta.family });
    } catch (err) {
      setFontUploadError(err instanceof Error ? err.message : "Failed to load font");
    } finally {
      setFontUploading(false);
    }
  };

  const handleDeleteCustomFont = async (id: string) => {
    await deleteCustomFont(id);
    setCustomFonts((prev) => prev.filter((f) => f.id !== id));
  };

  // Layer helper: read or update either All lines or a specific line1/line2/line3
  const readActiveLayer = () => {
    if (selectedLayer === "all") {
      return {
        fontFamily: styleConfig.fontFamily || "Archivo Black",
        fontWeight: styleConfig.fontWeight ?? (styleConfig.bold === false ? 500 : 800),
        fontSize: styleConfig.fontSize || 92,
        textColor: styleConfig.textColor || "#FFFFFF",
        highlightColor: styleConfig.highlightColor || "#FFE135",
        bgColor: styleConfig.bgColor || "#000000",
        bgOpacity: styleConfig.bgOpacity ?? 0,
        italic: Boolean(styleConfig.italic),
        underline: Boolean(styleConfig.underline),
        uppercase: styleConfig.textTransform === "uppercase",
        align: styleConfig.align ?? "center",
        lineHeight: styleConfig.lineHeight ?? 1.08,
        wordSpacing: styleConfig.wordSpacing ?? 0,
        letterSpacing: styleConfig.letterSpacing ?? 0,
        glowColor: styleConfig.glowColor ?? styleConfig.highlightColor ?? "#FFE135",
        glowOpacity: styleConfig.glowOpacity ?? 0.35,
        glowSpread: styleConfig.glowSpread ?? styleConfig.glowIntensity ?? 14,
        shadowColor: styleConfig.shadowColor ?? "#000000",
        shadowLength: styleConfig.shadowLength ?? 4,
        shadowSoftness: styleConfig.shadowSoftness ?? styleConfig.shadowBlur ?? 12,
        shadowOpacity: styleConfig.shadowOpacity ?? 0.78,
        shineEnabled: Boolean(styleConfig.shineEnabled),
        shineIntensity: styleConfig.shineIntensity ?? 0.5,
      };
    }
    if (currentSamsaamTpl) {
      return getMergedSamsaamSlot(currentSamsaamTpl, styleConfig, selectedLayer);
    }
    return mergeLayerStyle(currentStudioTpl, styleConfig, selectedLayer);
  };

  const applyLayerPatch = (patch: Partial<LayerStyleOverride>) => {
    if (patch.fontFamily) loadGoogleFont(patch.fontFamily);
    if (selectedLayer === "all") {
      const stylePatch: Partial<StyleConfig> = {};
      if (patch.fontFamily !== undefined) stylePatch.fontFamily = patch.fontFamily;
      if (patch.fontWeight !== undefined) stylePatch.fontWeight = patch.fontWeight;
      if (patch.fontSize !== undefined) stylePatch.fontSize = patch.fontSize;
      if (patch.textColor !== undefined) stylePatch.textColor = patch.textColor;
      if (patch.highlightColor !== undefined) stylePatch.highlightColor = patch.highlightColor;
      if (patch.bgColor !== undefined) stylePatch.bgColor = patch.bgColor;
      if (patch.bgOpacity !== undefined) stylePatch.bgOpacity = patch.bgOpacity;
      if (patch.italic !== undefined) stylePatch.italic = patch.italic;
      if (patch.underline !== undefined) stylePatch.underline = patch.underline;
      if (patch.uppercase !== undefined) stylePatch.textTransform = patch.uppercase ? "uppercase" : "none";
      if (patch.align !== undefined) stylePatch.align = patch.align;
      if (patch.lineHeight !== undefined) stylePatch.lineHeight = patch.lineHeight;
      if (patch.wordSpacing !== undefined) stylePatch.wordSpacing = patch.wordSpacing;
      if (patch.letterSpacing !== undefined) stylePatch.letterSpacing = patch.letterSpacing;
      if (patch.glowColor !== undefined) stylePatch.glowColor = patch.glowColor;
      if (patch.glowOpacity !== undefined) stylePatch.glowOpacity = patch.glowOpacity;
      if (patch.glowSpread !== undefined) {
        stylePatch.glowSpread = patch.glowSpread;
        stylePatch.glowIntensity = patch.glowSpread;
      }
      if (patch.shadowColor !== undefined) stylePatch.shadowColor = patch.shadowColor;
      if (patch.shadowLength !== undefined) stylePatch.shadowLength = patch.shadowLength;
      if (patch.shadowSoftness !== undefined) {
        stylePatch.shadowSoftness = patch.shadowSoftness;
        stylePatch.shadowBlur = patch.shadowSoftness;
      }
      if (patch.shadowOpacity !== undefined) stylePatch.shadowOpacity = patch.shadowOpacity;
      if (patch.shineEnabled !== undefined) stylePatch.shineEnabled = patch.shineEnabled;
      if (patch.shineIntensity !== undefined) stylePatch.shineIntensity = patch.shineIntensity;
      onUpdateStyle(stylePatch);
      return;
    }
    const existing = styleConfig.layers?.[selectedLayer] ?? {};
    onUpdateStyle({
      layers: {
        ...(styleConfig.layers ?? {}),
        [selectedLayer]: { ...existing, ...patch },
      },
    });
  };

  const layerState = readActiveLayer();
  const l1Summary = currentSamsaamTpl
    ? getMergedSamsaamSlot(currentSamsaamTpl, styleConfig, "line1")
    : mergeLayerStyle(currentStudioTpl, styleConfig, "line1");
  const l2Summary = currentSamsaamTpl
    ? getMergedSamsaamSlot(currentSamsaamTpl, styleConfig, "line2")
    : mergeLayerStyle(currentStudioTpl, styleConfig, "line2");
  const l3Summary = currentSamsaamTpl
    ? getMergedSamsaamSlot(currentSamsaamTpl, styleConfig, "line3")
    : mergeLayerStyle(currentStudioTpl, styleConfig, "line3");

  // Snap Grid Coordinates (0..100 X and Y mapped to editor xPosition -35..35, yPosition 12..88)
  const displayX = Math.max(0, Math.min(100, Math.round(50 + ((styleConfig.xPosition ?? 0) / 35) * 35)));
  const displayY = Math.max(0, Math.min(100, Math.round(styleConfig.yPosition ?? 80)));

  const setGridSnap = (col: 0 | 1 | 2, row: 0 | 1 | 2) => {
    const xPct = col === 0 ? -24 : col === 1 ? 0 : 24;
    const yPct = row === 0 ? 18 : row === 1 ? 50 : 82;
    onUpdateStyle({ xPosition: xPct, yPosition: yPct });
  };

  const qFont = fontSearch.trim().toLowerCase();
  const filteredCustomFonts = customFonts.filter((f) => !qFont || f.family.toLowerCase().includes(qFont));
  const filteredBundledLatin = BUNDLED_LATIN_FONTS.filter((f) => !qFont || f.toLowerCase().includes(qFont));
  const filteredTelugu = TELUGU_FONTS.filter((f) => !qFont || f.name.toLowerCase().includes(qFont));

  const audioFx = styleConfig.audioEffects ?? {};
  const toggleAudioFx = (key: keyof AudioEffectsConfig) => {
    onUpdateStyle({ audioEffects: { ...audioFx, [key]: !audioFx[key] } });
  };

  const resetCurrentTemplate = () => {
    if (currentSamsaamTpl) {
      onApplyTemplate({
        templateId: currentSamsaamTpl.id,
        fontFamily: currentSamsaamTpl.defaultFontFamily,
        fontSize: currentSamsaamTpl.defaultFontSize,
        textColor: currentSamsaamTpl.textColor,
        highlightColor: currentSamsaamTpl.highlightColor,
        textTransform: currentSamsaamTpl.textTransform,
        xPosition: currentSamsaamTpl.defaultXPosition,
        yPosition: currentSamsaamTpl.defaultYPosition,
        animationStyle: currentSamsaamTpl.defaultAnimationStyle,
        animationSpeed: currentSamsaamTpl.defaultAnimationSpeed,
        glowIntensity: currentSamsaamTpl.defaultGlow,
        layers: {
          line1: { ...currentSamsaamTpl.layers.line1 },
          line2: { ...currentSamsaamTpl.layers.line2 },
          line3: { ...currentSamsaamTpl.layers.line3 },
        },
      });
    } else if (currentStudioTpl) {
      onApplyTemplate({
        templateId: currentStudioTpl.id,
        fontFamily: currentStudioTpl.defaultFontFamily,
        fontSize: currentStudioTpl.defaultFontSize,
        textColor: currentStudioTpl.textColor,
        highlightColor: currentStudioTpl.highlightColor,
        textTransform: currentStudioTpl.textTransform,
        xPosition: currentStudioTpl.defaultXPosition,
        yPosition: currentStudioTpl.defaultYPosition,
        animationSpeed: currentStudioTpl.defaultAnimationSpeed,
        glowIntensity: currentStudioTpl.defaultGlow,
        layers: { ...currentStudioTpl.defaultLayers },
      });
    } else {
      onUpdateStyle({
        layers: undefined,
        italic: false,
        underline: false,
        align: "center",
        letterSpacing: 0,
        wordSpacing: 0,
        lineHeight: 1.1,
        glowOpacity: 0.35,
        shadowOpacity: 0.78,
        shineEnabled: false,
      });
    }
  };

  return (
    <aside className="w-full h-full bg-[#0E1016] flex flex-col overflow-hidden">
      {/* Arched Pill Mode Header with Overlapping Glowing Royal-Blue Circle Badge (No Bottom Divider) */}
      <div className="px-3 pt-[24px] pb-2.5 bg-[#0E1016] shrink-0 relative">
        <div
          ref={tabRowRef}
          className="relative rounded-[28px] border border-white/[0.11] bg-[#141720] pt-[24px] pb-[10px] px-3.5"
        >
          {(() => {
            const icons = {
              templates: LayoutTemplate,
              settings: SlidersHorizontal,
              face: ScanFace,
              fonts: Type,
              effects: AudioWaveform,
            } as const;
            const ActiveIcon = icons[activeTab];
            return (
              <span
                style={{ left: `${orbLeftPx}px` }}
                className="absolute -top-[19px] -translate-x-1/2 w-[38px] h-[38px] rounded-full bg-gradient-to-b from-[#60A5FA] via-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_4px_24px_rgba(59,130,246,0.85)] ring-[3px] ring-[#0E1016] transition-all duration-200 pointer-events-none"
              >
                <ActiveIcon className="w-[17px] h-[17px]" strokeWidth={1.85} />
              </span>
            );
          })()}
          <div className="flex items-center justify-between gap-1">
            {(
              [
                { id: "templates" as const, label: "Templates" },
                { id: "settings" as const, label: "Settings" },
                { id: "face" as const, label: "Face Tracking" },
                { id: "fonts" as const, label: "Fonts" },
                { id: "effects" as const, label: "Effects" },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabBtnRefs.current[tab.id] = el;
                  }}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`text-[10.5px] leading-none py-0.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? "text-[#60A5FA] font-semibold"
                      : "text-zinc-300/80 hover:text-white font-medium"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div ref={inspectorBodyRef} className="flex-1 min-h-0 overflow-y-auto px-3 pt-1 pb-3 space-y-3">
        {/* TAB 1: TEMPLATES (46 Multi-Line Creator Templates + Inline Tuner + Legacy Packs) */}
        {activeTab === "templates" && (
          <TemplatesTab
            styleConfig={styleConfig}
            selectedTemplateRangeLabel={selectedTemplateRangeLabel}
            onClearSelectedRange={onClearSelectedRange}
            onUpdateStyle={onUpdateStyle}
            onApplyTemplate={onApplyTemplate}
            onCustomizeTemplate={handleCustomizeTemplate}
          />
        )}

        {/* TAB 2: SETTINGS (Per-Line LAYERS, 9-Point Snap Grid, Typography, Spacing, Effects, Colors, Motion) */}
        {activeTab === "settings" && (
          <div className="space-y-3.5">
            {/* LAYERS Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400">
                <Layers className="w-3 h-3" />
                <span>LAYERS</span>
              </div>
              <p className="text-[10.5px] text-zinc-500">Pick a line or part to change only that.</p>
              <div className="space-y-1">
                {(
                  [
                    { id: "all" as const, label: "All lines", swatch: "#FFFFFF", meta: "Custom" },
                    { id: "line1" as const, label: "Line 1", swatch: l1Summary.textColor, meta: `${l1Summary.fontFamily} Â· ${l1Summary.fontSize}` },
                    { id: "line2" as const, label: "Line 2", swatch: l2Summary.textColor, meta: `${l2Summary.fontFamily} Â· ${l2Summary.fontSize}` },
                    { id: "line3" as const, label: "Line 3", swatch: l3Summary.textColor, meta: `${l3Summary.fontFamily} Â· ${l3Summary.fontSize}` },
                  ] as const
                ).map((row) => {
                  const active = selectedLayer === row.id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => setSelectedLayer(row.id)}
                      className={`w-full px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 text-xs transition ${
                        active
                          ? "border-[#2563EB] bg-[#142038] text-white"
                          : "border-white/[0.06] bg-[#171A24] text-zinc-300 hover:border-white/[0.15]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: row.swatch }}
                          className="w-3 h-3 rounded-[3px] border border-white/20 shrink-0"
                        />
                        <span className="text-[11.5px] font-semibold">{row.label}</span>
                      </span>
                      <span
                        className={`text-[10px] font-mono truncate ${
                          active ? "text-[#60A5FA]" : "text-zinc-500"
                        }`}
                      >
                        {row.meta}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* POSITION: Exact w-[132px] h-[132px] 3x3 9-Point Snap Grid + X/Y */}
            <div className="pt-2.5 border-t border-white/[0.07] space-y-2.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400">
                POSITION
              </div>
              <div className="w-[132px] h-[132px] mx-auto grid grid-cols-3 gap-2 p-2.5 bg-[#171A24] rounded-xl border border-white/[0.06]">
                {[0, 1, 2].map((row) =>
                  [0, 1, 2].map((col) => {
                    const targetX = col === 0 ? -24 : col === 1 ? 0 : 24;
                    const targetY = row === 0 ? 18 : row === 1 ? 50 : 82;
                    const active =
                      Math.abs((styleConfig.xPosition ?? 0) - targetX) <= 8 &&
                      Math.abs((styleConfig.yPosition ?? 80) - targetY) <= 10;
                    return (
                      <button
                        key={`${row}-${col}`}
                        type="button"
                        onClick={() => setGridSnap(col as 0 | 1 | 2, row as 0 | 1 | 2)}
                        aria-label={`Snap position row ${row + 1} col ${col + 1}`}
                        className={`rounded-lg border flex items-center justify-center transition ${
                          active
                            ? "border-[#3B82F6] bg-[#1E3A8A]/70 shadow-[0_0_10px_rgba(59,130,246,0.35)]"
                            : "border-white/[0.08] bg-[#11131A] hover:border-white/[0.22]"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            active ? "bg-[#60A5FA]" : "bg-zinc-600"
                          }`}
                        />
                      </button>
                    );
                  })
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 rounded-lg border border-white/[0.09] bg-[#12151E] px-2.5 h-8">
                  <span className="text-[10px] font-mono text-zinc-500">X</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={displayX}
                    onChange={(e) => {
                      const v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                      onUpdateStyle({ xPosition: Math.round(((v - 50) / 35) * 35) });
                    }}
                    className="w-full bg-transparent text-[11px] font-mono text-white text-center focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-white/[0.09] bg-[#12151E] px-2.5 h-8">
                  <span className="text-[10px] font-mono text-zinc-500">Y</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={displayY}
                    onChange={(e) => {
                      const v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                      onUpdateStyle({ yPosition: v });
                    }}
                    className="w-full bg-transparent text-[11px] font-mono text-white text-center focus:outline-none"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => onUpdateStyle({ xPosition: 0, yPosition: 80 })}
                className="w-full h-8 rounded-lg border border-white/[0.08] bg-[#12151E] hover:bg-[#1A1F2E] text-[11px] text-zinc-300 flex items-center justify-center gap-1.5 transition"
              >
                <RotateCcw className="w-3 h-3" />
                Reset position
              </button>
            </div>

            {/* Expandable Accordion: TYPOGRAPHY */}
            <AccordionSection
              title="TYPOGRAPHY"
              open={openSection === "typography"}
              onToggle={() => setOpenSection(openSection === "typography" ? null : "typography")}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">Family</span>
                  <select
                    value={layerState.fontFamily}
                    onChange={(e) => applyLayerPatch({ fontFamily: e.target.value })}
                    className="w-[170px] h-8 rounded-lg border border-white/[0.1] bg-[#0B0D12] px-2 text-[11px] text-white focus:outline-none focus:border-[#2563EB]"
                  >
                    {customFonts.length > 0 && (
                      <optgroup label="Your Uploaded Fonts">
                        {customFonts.map((f) => (
                          <option key={f.id} value={f.family}>
                            {f.family}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Bundled">
                      {BUNDLED_LATIN_FONTS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Telugu Google Fonts">
                      {TELUGU_FONTS.map((f) => (
                        <option key={f.name} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">Face</span>
                  <select
                    value={layerState.fontWeight}
                    onChange={(e) => applyLayerPatch({ fontWeight: Number(e.target.value) })}
                    className="w-[170px] h-8 rounded-lg border border-white/[0.1] bg-[#0B0D12] px-2 text-[11px] text-white focus:outline-none focus:border-[#2563EB]"
                  >
                    {FONT_WEIGHT_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">Font Size</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={20}
                      max={150}
                      value={layerState.fontSize}
                      onChange={(e) => applyLayerPatch({ fontSize: Number(e.target.value) })}
                      className="w-24 accent-[#2563EB]"
                    />
                    <span className="w-12 h-7 rounded-md border border-white/[0.1] bg-[#0B0D12] text-[10.5px] font-mono text-white flex items-center justify-center">
                      {layerState.fontSize} px
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">Style</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => applyLayerPatch({ fontWeight: layerState.fontWeight >= 700 ? 400 : 800 })}
                      className={`w-8 h-7 rounded border text-[11px] font-bold transition ${
                        layerState.fontWeight >= 700
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-white/[0.1] bg-[#0B0D12] text-zinc-300"
                      }`}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => applyLayerPatch({ italic: !layerState.italic })}
                      className={`w-8 h-7 rounded border text-[11px] italic transition ${
                        layerState.italic
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-white/[0.1] bg-[#0B0D12] text-zinc-300"
                      }`}
                    >
                      I
                    </button>
                    <button
                      type="button"
                      onClick={() => applyLayerPatch({ underline: !layerState.underline })}
                      className={`w-8 h-7 rounded border text-[11px] underline transition ${
                        layerState.underline
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-white/[0.1] bg-[#0B0D12] text-zinc-300"
                      }`}
                    >
                      U
                    </button>
                    <button
                      type="button"
                      onClick={() => applyLayerPatch({ uppercase: !layerState.uppercase })}
                      className={`w-8 h-7 rounded border text-[10px] font-semibold transition ${
                        layerState.uppercase
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-white/[0.1] bg-[#0B0D12] text-zinc-300"
                      }`}
                    >
                      Aa
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">Align</span>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: "left" as const, icon: AlignLeft },
                        { id: "center" as const, icon: AlignCenter },
                        { id: "right" as const, icon: AlignRight },
                      ] as const
                    ).map((al) => {
                      const Icon = al.icon;
                      return (
                        <button
                          key={al.id}
                          type="button"
                          onClick={() => applyLayerPatch({ align: al.id })}
                          className={`w-8 h-7 rounded border flex items-center justify-center transition ${
                            layerState.align === al.id
                              ? "border-[#2563EB] bg-[#2563EB] text-white"
                              : "border-white/[0.1] bg-[#0B0D12] text-zinc-300"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </AccordionSection>

            {/* Expandable Accordion: SPACING */}
            <AccordionSection
              title="SPACING"
              open={openSection === "spacing"}
              onToggle={() => setOpenSection(openSection === "spacing" ? null : "spacing")}
            >
              <SliderRow
                label="Line spacing"
                value={Math.round((layerState.lineHeight ?? 1.08) * 100)}
                min={75}
                max={180}
                unit="%"
                onChange={(v) => applyLayerPatch({ lineHeight: v / 100 })}
              />
              <SliderRow
                label="Word spacing"
                value={layerState.wordSpacing ?? 0}
                min={-10}
                max={40}
                unit="px"
                onChange={(v) => applyLayerPatch({ wordSpacing: v })}
              />
              <SliderRow
                label="Letter tracking"
                value={layerState.letterSpacing ?? 0}
                min={-8}
                max={20}
                unit="px"
                onChange={(v) => applyLayerPatch({ letterSpacing: v })}
              />
            </AccordionSection>

            {/* Expandable Accordion: EFFECTS (Glow, Shadow, Shine) */}
            <AccordionSection
              title="EFFECTS"
              open={openSection === "effects"}
              onToggle={() => setOpenSection(openSection === "effects" ? null : "effects")}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-zinc-300">Glow color</span>
                  <input
                    type="color"
                    value={layerState.glowColor || "#FFE135"}
                    onChange={(e) => applyLayerPatch({ glowColor: e.target.value })}
                    className="w-8 h-6 rounded border border-white/15 bg-transparent cursor-pointer"
                  />
                </div>
                <SliderRow
                  label="Glow opacity"
                  value={Math.round((layerState.glowOpacity ?? 0.35) * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => applyLayerPatch({ glowOpacity: v / 100 })}
                />
                <SliderRow
                  label="Glow spread"
                  value={layerState.glowSpread ?? 14}
                  min={0}
                  max={48}
                  unit="px"
                  onChange={(v) => applyLayerPatch({ glowSpread: v })}
                />
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between">
                  <span className="text-[11px] font-medium text-zinc-300">Shadow color</span>
                  <input
                    type="color"
                    value={layerState.shadowColor || "#000000"}
                    onChange={(e) => applyLayerPatch({ shadowColor: e.target.value })}
                    className="w-8 h-6 rounded border border-white/15 bg-transparent cursor-pointer"
                  />
                </div>
                <SliderRow
                  label="Shadow length"
                  value={layerState.shadowLength ?? 4}
                  min={0}
                  max={24}
                  unit="px"
                  onChange={(v) => applyLayerPatch({ shadowLength: v })}
                />
                <SliderRow
                  label="Shadow softness"
                  value={layerState.shadowSoftness ?? 12}
                  min={0}
                  max={36}
                  unit="px"
                  onChange={(v) => applyLayerPatch({ shadowSoftness: v })}
                />
                <SliderRow
                  label="Shadow opacity"
                  value={Math.round((layerState.shadowOpacity ?? 0.78) * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => applyLayerPatch({ shadowOpacity: v / 100 })}
                />
                <label className="pt-2 border-t border-white/[0.06] flex items-center justify-between cursor-pointer">
                  <span className="text-[11px] text-zinc-300">Shine sweep</span>
                  <input
                    type="checkbox"
                    checked={Boolean(layerState.shineEnabled)}
                    onChange={(e) => applyLayerPatch({ shineEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[#2563EB]"
                  />
                </label>
              </div>
            </AccordionSection>

            {/* Expandable Accordion: COLORS */}
            <AccordionSection
              title="COLORS"
              open={openSection === "colors"}
              onToggle={() => setOpenSection(openSection === "colors" ? null : "colors")}
            >
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-center">
                  <span className="text-[10px] text-zinc-400 block">Primary</span>
                  <input
                    type="color"
                    value={layerState.textColor}
                    onChange={(e) => applyLayerPatch({ textColor: e.target.value })}
                    className="w-full h-8 rounded border border-white/15 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="space-y-1 text-center">
                  <span className="text-[10px] text-zinc-400 block">Emphasis</span>
                  <input
                    type="color"
                    value={layerState.highlightColor}
                    onChange={(e) => applyLayerPatch({ highlightColor: e.target.value })}
                    className="w-full h-8 rounded border border-white/15 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="space-y-1 text-center">
                  <span className="text-[10px] text-zinc-400 block">Pill Bg</span>
                  <input
                    type="color"
                    value={layerState.bgColor === "transparent" ? "#0B0D12" : layerState.bgColor}
                    onChange={(e) =>
                      applyLayerPatch({
                        bgColor: e.target.value,
                        bgOpacity: (layerState.bgOpacity ?? 0) === 0 ? 0.72 : layerState.bgOpacity,
                      })
                    }
                    className="w-full h-8 rounded border border-white/15 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
              <SliderRow
                label="Pill opacity"
                value={Math.round((layerState.bgOpacity ?? 0) * 100)}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => applyLayerPatch({ bgOpacity: v / 100 })}
              />
            </AccordionSection>

            {/* Expandable Accordion: WORD MOTION */}
            <AccordionSection
              title="WORD MOTION"
              open={openSection === "motion"}
              onToggle={() => setOpenSection(openSection === "motion" ? null : "motion")}
            >
              <SliderRow
                label="Word pop intensity"
                value={styleConfig.wordMotion ?? 40}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => onUpdateStyle({ wordMotion: v })}
              />
            </AccordionSection>

            <button
              type="button"
              onClick={resetCurrentTemplate}
              className="w-full h-9 rounded-lg border border-white/[0.08] bg-[#12151E] hover:bg-[#1A1F2E] text-[11.5px] font-medium text-zinc-300 flex items-center justify-center gap-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset template
            </button>
          </div>
        )}

        {/* TAB 3: FACE TRACKING */}
        {activeTab === "face" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#12151E] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ScanFace className="w-4 h-4 text-[#38BDF8]" />
                  <div>
                    <div className="text-[12.5px] font-semibold text-white">Face Lock</div>
                    <div className="text-[10px] text-zinc-400">
                      Auto-centers subject horizontally in 9:16 crop
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAudioFx("faceLock")}
                  className={`w-10 h-5 rounded-full relative transition ${
                    audioFx.faceLock ? "bg-[#2563EB]" : "bg-zinc-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition ${
                      audioFx.faceLock ? "left-5" : "left-0.5"
                    }`}
                  />
                </button>
              </div>
              <p className="text-[10.5px] text-zinc-400 leading-relaxed">
                {audioFx.faceLock
                  ? isAnalyzingFace
                    ? "Analyzing speaker horizontal framing across clip..."
                    : `Locked Â· ${styleConfig.faceTrackKeyframes?.length || 0} framing keyframes active for preview & MP4 export.`
                  : "Uses Chromium FaceDetector API (with smart skin-tone fallback) to keep off-center speakers locked inside vertical frames."}
              </p>
              {audioFx.faceLock && onReanalyzeFace && (
                <button
                  type="button"
                  disabled={isAnalyzingFace}
                  onClick={onReanalyzeFace}
                  className="w-full h-8 rounded-lg border border-white/[0.1] bg-[#171A24] hover:bg-[#1E2230] disabled:opacity-50 text-[11px] font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition"
                >
                  <RotateCcw className={`w-3 h-3 ${isAnalyzingFace ? "animate-spin" : ""}`} strokeWidth={1.75} />
                  <span>{isAnalyzingFace ? "Analyzing..." : "Re-analyze speaker"}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: FONTS (Custom TTF/OTF/WOFF2 Upload + IndexedDB + Bundled + Telugu) */}
        {activeTab === "fonts" && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder="Search fonts"
                  className="w-full h-8 rounded-lg border border-white/[0.09] bg-[#12151E] pl-8 pr-2 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <button
                type="button"
                disabled={fontUploading}
                onClick={() => fontUploadRef.current?.click()}
                className="h-8 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-[11px] font-semibold text-white flex items-center gap-1 shrink-0 transition"
              >
                <Upload className="w-3 h-3" />
                {fontUploading ? "..." : "Upload"}
              </button>
              <input
                ref={fontUploadRef}
                type="file"
                accept=".ttf,.otf,.woff2,.woff"
                onChange={handleFontUpload}
                className="hidden"
              />
            </div>

            {fontUploadError && (
              <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[10px] text-red-300">
                {fontUploadError}
              </div>
            )}

            {/* YOUR FONTS */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#38BDF8]">
                YOUR FONTS ({filteredCustomFonts.length})
              </div>
              {filteredCustomFonts.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/[0.1] p-3 text-[10.5px] text-zinc-500 text-center">
                  Upload .ttf, .otf, or .woff2 fonts to use in preview &amp; MP4 exports.
                </div>
              ) : (
                filteredCustomFonts.map((f) => {
                  const active = layerState.fontFamily === f.family;
                  return (
                    <div
                      key={f.id}
                      className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 transition ${
                        active
                          ? "border-[#3B82F6]/60 bg-[#1E3A8A]/60 text-[#60A5FA]"
                          : "border-white/[0.06] bg-[#171A24] hover:border-white/[0.18]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => applyLayerPatch({ fontFamily: f.family })}
                        style={{ fontFamily: `"${f.family}", sans-serif` }}
                        className={`text-left min-w-0 flex-1 text-[13px] truncate ${active ? "text-[#60A5FA]" : "text-white"}`}
                      >
                        {f.family}
                      </button>
                      {active && <Check className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />}
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomFont(f.id)}
                        className="text-zinc-500 hover:text-red-400 p-1"
                        title="Remove font"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* BUNDLED */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400">
                BUNDLED
              </div>
              <div className="space-y-1">
                {filteredBundledLatin.map((font) => {
                  const active = layerState.fontFamily === font;
                  return (
                    <button
                      key={font}
                      type="button"
                      onClick={() => {
                        loadGoogleFont(font);
                        applyLayerPatch({ fontFamily: font });
                      }}
                      style={{ fontFamily: `"${font}", sans-serif` }}
                      className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between transition ${
                        active
                          ? "border-[#3B82F6]/60 bg-[#1E3A8A]/60 text-[#60A5FA]"
                          : "border-white/[0.06] bg-[#171A24] text-zinc-200 hover:border-white/[0.18]"
                      }`}
                    >
                      <span className="text-[13px]">{font}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#60A5FA]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TELUGU GOOGLE FONTS */}
            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400">
                TELUGU GOOGLE FONTS ({filteredTelugu.length})
              </div>
              <div className="space-y-1">
                {filteredTelugu.map((font) => {
                  const active = layerState.fontFamily === font.name;
                  return (
                    <button
                      key={font.name}
                      type="button"
                      onClick={() => {
                        loadGoogleFont(font.name);
                        applyLayerPatch({ fontFamily: font.name });
                      }}
                      style={{ fontFamily: font.cssVar ? `var(${font.cssVar}), "${font.name}", sans-serif` : `"${font.name}", sans-serif` }}
                      className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between transition ${
                        active
                          ? "border-[#3B82F6]/60 bg-[#1E3A8A]/60 text-[#60A5FA]"
                          : "border-white/[0.06] bg-[#171A24] text-zinc-200 hover:border-white/[0.18]"
                      }`}
                    >
                      <span className="text-[13px]">{font.name}</span>
                      <span className={`text-[9px] font-mono uppercase ${active ? "text-[#60A5FA]" : "text-zinc-500"}`}>à°¤à±†à°²à±à°—à±</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: EFFECTS (Face Lock + Audio Effects Checklist) */}
        {activeTab === "effects" && (
          <div className="space-y-3">
            {/* Face Lock Row */}
            <div className="rounded-xl border border-white/[0.08] bg-[#12151E] px-3 py-2.5 flex items-center justify-between">
              <span className="flex items-center gap-2.5 text-[12px] font-medium text-white">
                <ScanFace className="w-4 h-4 text-zinc-300" />
                Face Lock
              </span>
              <button
                type="button"
                onClick={() => toggleAudioFx("faceLock")}
                className={`w-9 h-5 rounded-full relative transition ${
                  audioFx.faceLock ? "bg-[#2563EB]" : "bg-white/[0.15]"
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition ${
                    audioFx.faceLock ? "left-4" : "left-0.5"
                  }`}
                />
              </button>
            </div>

            {/* Audio Effects Checklist */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-400 px-0.5">
                AUDIO EFFECTS
              </div>
              <div className="space-y-1">
                {AUDIO_FX_LIST.map((fx) => {
                  const checked = Boolean(audioFx[fx.key]);
                  return (
                    <label
                      key={fx.key}
                      className={`rounded-lg px-3 py-2.5 flex items-center gap-2.5 text-xs cursor-pointer transition border ${
                        checked
                          ? "border-[#3B82F6]/50 bg-[#1E3A8A]/35"
                          : "border-white/[0.05] bg-[#151822] hover:border-white/[0.12]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAudioFx(fx.key)}
                        className="w-3.5 h-3.5 accent-[#2563EB] shrink-0"
                      />
                      {fx.key === "audioClean" ? (
                        <Wand2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      ) : fx.key === "loudness" ? (
                        <Volume2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      ) : (
                        <Waves className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-medium text-zinc-100">{fx.label}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
              <p className="text-[9.5px] text-zinc-500 px-0.5 pt-1">
                Live WebAudio 7-stage DSP active on preview &amp; OfflineAudioContext export.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Docked Bottom Export Bar */}
      <div className="px-3 py-2.5 border-t border-white/[0.07] bg-[#0E1016] shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold h-[42px] rounded-[14px] w-full flex items-center justify-center gap-2 transition cursor-pointer shadow-[0_4px_20px_rgba(37,99,235,0.42)]"
        >
          <Download className="w-[15px] h-[15px]" strokeWidth={1.85} />
          <span>Export</span>
        </button>
      </div>
    </aside>
  );
};

const AccordionSection: React.FC<{
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, open, onToggle, children }) => (
  <div className="border-t border-white/[0.07] pt-2">
    <button
      type="button"
      onClick={onToggle}
      className="w-full py-1 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-300 hover:text-white transition"
    >
      {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
      <span>{title}</span>
    </button>
    {open && <div className="pt-2.5 pb-1 space-y-2">{children}</div>}
  </div>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="flex items-center justify-between gap-2">
    <span className="text-[11px] text-zinc-400 truncate">{label}</span>
    <div className="flex items-center gap-2 shrink-0">
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-24 accent-[#2563EB]"
      />
      <span className="w-11 text-right text-[10px] font-mono text-zinc-200 tabular-nums">
        {value}
        {unit}
      </span>
    </div>
  </div>
);
