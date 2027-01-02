"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Play,
  Plus,
  Search,
  Star,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import {
  AnimationScope,
  computeCaptionMotion,
  getAnimationName,
  STUDIO_ANIMATIONS,
} from "@/lib/captionAnimationMath";
import {
  BUILTIN_SFX_LIBRARY,
  getAllSfxItems,
  getClipWaveformBars,
  hydrateCustomSfx,
  importCustomSfxFile,
  playSfxPreview,
  SFX_FOLDERS,
  SfxItemMeta,
} from "@/lib/sfxEngine";

interface StudioContextDrawerProps {
  mode: "animations" | "sounds";
  animationPreset: string;
  animationScope: AnimationScope;
  animationStyle: "smooth" | "impact";
  animationSpeed: number;
  onSelectAnimation: (scope: AnimationScope, id: string) => void;
  onAddSfxClip: (item: SfxItemMeta, color: string) => void;
  onCloseSounds: () => void;
}

/**
 * Live mini-preview card that executes the exact shared `computeCaptionMotion` math
 * on hover (and loops gently on the currently active preset!).
 */
const AnimationPreviewCard: React.FC<{
  id: string;
  name: string;
  perLetter?: boolean;
  selected: boolean;
  mode: "smooth" | "impact";
  speed: number;
  onSelect: () => void;
}> = ({ id, name, perLetter, selected, mode, speed, onSelect }) => {
  const [hovered, setHovered] = useState(false);
  const [progress, setProgress] = useState(1);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const animate = hovered || selected;
    if (!animate) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setProgress(1);
      return;
    }
    const start = performance.now();
    const cycleMs = 1550;
    const tick = (now: number) => {
      const elapsed = (now - start) % cycleMs;
      const p = Math.min(1, elapsed / 680);
      setProgress(p);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [hovered, selected]);

  const word = "Animation";
  const chars = word.split("");
  const gMotion = perLetter
    ? null
    : computeCaptionMotion({ presetId: id, progress, speed, mode });

  return (
    <button
      type="button"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onSelect}
      className={`rounded-lg border p-2 text-center cursor-pointer transition flex flex-col gap-1.5 ${
        selected
          ? "border-[#3B82F6] bg-[#1A2236] ring-1 ring-[#3B82F6]/40"
          : "border-white/[0.06] bg-[#171A24] hover:border-white/20"
      }`}
    >
      <div className="h-14 rounded-md bg-[#0D0F15] flex items-center justify-center px-1 overflow-hidden">
        {perLetter ? (
          <span className="text-xs font-bold text-white tracking-tight inline-flex">
            {chars.map((ch, i) => {
              const cm = computeCaptionMotion({
                presetId: id,
                progress,
                charIndex: i,
                charCount: chars.length,
                speed,
                mode,
              });
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    opacity: cm.opacity,
                    transform: `translate(${(cm.translateX * 0.25).toFixed(1)}px, ${(cm.translateY * 0.25).toFixed(1)}px) scale(${cm.scale.toFixed(2)}) rotate(${cm.rotateDeg.toFixed(1)}deg) skewX(${cm.skewX.toFixed(1)}deg)`,
                    filter: cm.blurPx > 0.4 ? `blur(${(cm.blurPx * 0.3).toFixed(1)}px)` : undefined,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        ) : (
          <span
            className="text-xs font-bold text-white tracking-tight inline-block"
            style={{
              opacity: gMotion!.opacity,
              transform: `translate(${(gMotion!.translateX * 0.25).toFixed(1)}px, ${(gMotion!.translateY * 0.25).toFixed(1)}px) scale(${gMotion!.scale.toFixed(2)}) rotate(${gMotion!.rotateDeg.toFixed(1)}deg) skewX(${gMotion!.skewX.toFixed(1)}deg)`,
              filter: gMotion!.blurPx > 0.4 ? `blur(${(gMotion!.blurPx * 0.3).toFixed(1)}px)` : undefined,
              clipPath:
                gMotion!.clipProgress < 0.99
                  ? `inset(0 ${((1 - gMotion!.clipProgress) * 100).toFixed(0)}% 0 0)`
                  : undefined,
            }}
          >
            {word}
          </span>
        )}
      </div>
      <span className="text-[10.5px] font-medium text-zinc-300 truncate">{name}</span>
    </button>
  );
};

export const StudioContextDrawer: React.FC<StudioContextDrawerProps> = ({
  mode,
  animationPreset,
  animationScope,
  animationStyle,
  animationSpeed,
  onSelectAnimation,
  onAddSfxClip,
  onCloseSounds,
}) => {
  const sfxUploadRef = useRef<HTMLInputElement | null>(null);
  const lastHoverPlayRef = useRef<number>(0);

  const [scopeTab, setScopeTab] = useState<AnimationScope>(animationScope);
  const [animSearch, setAnimSearch] = useState("");

  const [sfxSearch, setSfxSearch] = useState("");
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [previewSound, setPreviewSound] = useState<SfxItemMeta | null>(null);
  const [sfxVersion, setSfxVersion] = useState(0);
  const [favSfxIds, setFavSfxIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("eternaldraft:fav-sfx");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    hydrateCustomSfx().then(() => setSfxVersion((v) => v + 1));
  }, []);

  const toggleFav = (id: string) => {
    setFavSfxIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem("eternaldraft:fav-sfx", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const allSfx = useMemo(() => {
    void sfxVersion;
    return getAllSfxItems();
  }, [sfxVersion]);

  const filteredAnims = useMemo(() => {
    const q = animSearch.trim().toLowerCase();
    return STUDIO_ANIMATIONS.filter((a) => {
      if (q) return a.name.toLowerCase().includes(q) || a.group.toLowerCase().includes(q);
      return a.scope === scopeTab;
    });
  }, [scopeTab, animSearch]);

  const animGroups = useMemo(() => {
    const map = new Map<string, typeof filteredAnims>();
    for (const a of filteredAnims) {
      const arr = map.get(a.group) ?? [];
      arr.push(a);
      map.set(a.group, arr);
    }
    return Array.from(map.entries());
  }, [filteredAnims]);

  const filteredSfxItems = useMemo(() => {
    const q = sfxSearch.trim().toLowerCase();
    if (q) {
      return allSfx.filter(
        (it) => it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q)
      );
    }
    if (!openFolderId) return [];
    if (openFolderId === "favourites") {
      return allSfx.filter((it) => favSfxIds.includes(it.id) || it.isCustom);
    }
    return allSfx.filter((it) => it.category === openFolderId);
  }, [sfxSearch, openFolderId, favSfxIds, allSfx]);

  const handleImportSfx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const item = await importCustomSfxFile(file);
      setSfxVersion((v) => v + 1);
      setPreviewSound(item);
      setOpenFolderId("favourites");
      void playSfxPreview(item, 0.75);
      onAddSfxClip(item, "#2563EB");
    } catch {
      // ignore corrupt file
    }
  };

  const triggerHoverPreview = (item: SfxItemMeta) => {
    setPreviewSound(item);
    const now = performance.now();
    if (now - lastHoverPlayRef.current > 240) {
      lastHoverPlayRef.current = now;
      void playSfxPreview(item, 0.55);
    }
  };

  if (mode === "sounds") {
    const currentFolder = SFX_FOLDERS.find((f) => f.id === openFolderId) ?? null;
    const showList = Boolean(openFolderId || sfxSearch.trim());
    const previewBars = previewSound ? getClipWaveformBars(previewSound.seed, 28) : [];

    return (
      <aside className="w-full h-full bg-[#11131A] flex flex-col overflow-hidden">
        <div className="h-10 px-3 border-b border-white/[0.07] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13px] font-semibold text-white">Sounds</span>
            <span className="text-[11px] font-mono text-zinc-500">
              {allSfx.length || BUILTIN_SFX_LIBRARY.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseSounds}
            title="Close Sounds and return to Animations"
            aria-label="Close Sounds"
            className="w-6 h-6 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-2.5 pb-1.5 space-y-2.5 shrink-0">
          {/* Dashed Audio Preview Card with Dotted Midpoint Line (Matches Reference 1:1) */}
          <div className="rounded-xl border border-dashed border-white/[0.15] bg-[#131620] p-3 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => previewSound && void playSfxPreview(previewSound, 0.78)}
                className="w-9 h-9 rounded-full bg-[#1C2E52] hover:bg-[#2563EB] border border-[#3B82F6]/40 text-[#60A5FA] hover:text-white flex items-center justify-center shrink-0 transition"
                title="Play preview"
              >
                <Play className="w-4 h-4 fill-current ml-0.5" strokeWidth={1.75} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-white truncate">
                  {previewSound ? previewSound.name : "Pick a sound"}
                </div>
                <div className="text-[10px] text-zinc-400 truncate">
                  {previewSound
                    ? `${previewSound.duration}s · Hover to preview`
                    : "Hover or tap a name to hear it"}
                </div>
              </div>
            </div>
            {previewSound ? (
              <div className="flex items-center gap-[2px] h-3.5 px-1">
                {previewBars.map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}%` }}
                    className="flex-1 rounded-full bg-[#38BDF8]/85"
                  />
                ))}
              </div>
            ) : (
              <div className="w-full border-b border-dashed border-white/[0.16]" />
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
              <input
                value={sfxSearch}
                onChange={(e) => setSfxSearch(e.target.value)}
                placeholder="Search"
                className="w-full h-8 rounded-lg border border-white/[0.08] bg-[#171A24] pl-8 pr-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <button
              type="button"
              onClick={() => sfxUploadRef.current?.click()}
              className="h-8 px-2.5 rounded-lg border border-white/[0.08] bg-[#171A24] hover:bg-[#1E2230] text-[11px] font-medium text-zinc-200 flex items-center gap-1 shrink-0 transition"
            >
              <Upload className="w-3 h-3" strokeWidth={1.75} />
              <span>Import</span>
            </button>
            <input
              ref={sfxUploadRef}
              type="file"
              accept=".mp3,.wav,.ogg,.m4a,.aac,audio/*"
              onChange={handleImportSfx}
              className="hidden"
            />
          </div>
        </div>

        {/* Folder Grid (3D macOS Hover Pop-Up with 3 Fanned Sound-Wave Cards) or Drill-Down List */}
        <div className="flex-1 min-h-0 overflow-y-auto px-2.5 pt-3 pb-3">
          {!showList ? (
            <div className="grid grid-cols-2 gap-x-2.5 gap-y-3">
              {SFX_FOLDERS.map((folder) => {
                const count =
                  folder.id === "favourites"
                    ? allSfx.filter((it) => favSfxIds.includes(it.id) || it.isCustom).length
                    : allSfx.filter((it) => it.category === folder.id).length;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setOpenFolderId(folder.id)}
                    className="group relative z-0 hover:z-30 focus-visible:z-30 flex flex-col items-start text-left pt-2.5 transition-transform duration-200 active:scale-[0.97] overflow-visible focus:outline-none"
                    style={{ perspective: "520px" }}
                  >
                    {/* Raised Top-Left 3D Tab Lip (Darker Back Shell) */}
                    <div
                      style={{
                        background: folder.gradient,
                        filter: "brightness(0.76) saturate(1.12)",
                      }}
                      className="absolute top-0 left-2 w-[40%] h-4 rounded-t-lg transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-0.5"
                    />

                    {/* Folder Inner Back Shell (visible inside cavity when front flap opens) */}
                    <div
                      style={{
                        background: folder.gradient,
                        filter: "brightness(0.72) saturate(1.15)",
                      }}
                      className="absolute inset-x-0 top-2.5 bottom-0 rounded-2xl transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:top-2 shadow-[0_10px_22px_rgba(0,0,0,0.45)]"
                    />

                    {/* 3 Fanned Mini Sound-Wave Cards Popping Out On Hover */}
                    <div className="pointer-events-none absolute inset-x-0 top-2.5 flex items-end justify-center h-[58px] overflow-visible z-10">
                      {/* Left Card (Dark Obsidian Slate) */}
                      <div
                        className="absolute bottom-1 left-[7%] w-[39%] h-[50px] rounded-md border border-white/75 bg-[#121624] shadow-[0_6px_14px_rgba(0,0,0,0.5)] flex items-center justify-center gap-[2px] px-1.5 opacity-0 translate-y-4 scale-90 rotate-0 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:opacity-100 group-hover:-translate-y-6 group-hover:scale-100 group-hover:-rotate-[12deg]"
                      >
                        {[24, 48, 30, 56, 40, 32, 22].map((h, i) => (
                          <span
                            key={i}
                            style={{ height: `${h}%` }}
                            className="w-[2px] rounded-full bg-white/85"
                          />
                        ))}
                      </div>

                      {/* Right Card (Deep Vivid Purple) */}
                      <div
                        className="absolute bottom-1 right-[7%] w-[39%] h-[50px] rounded-md border border-white/75 bg-[#4C1D95] shadow-[0_6px_14px_rgba(0,0,0,0.5)] flex items-center justify-center gap-[2px] px-1.5 opacity-0 translate-y-4 scale-90 rotate-0 transition-all duration-300 delay-[40ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:opacity-100 group-hover:-translate-y-6 group-hover:scale-100 group-hover:rotate-[13deg]"
                      >
                        {[22, 68, 42, 78, 30, 46, 20].map((h, i) => (
                          <span
                            key={i}
                            style={{ height: `${h}%` }}
                            className="w-[2px] rounded-full bg-white/90"
                          />
                        ))}
                      </div>

                      {/* Center Card (Royal Blue) */}
                      <div
                        className="relative z-10 w-[41%] h-[52px] mb-1 rounded-md border border-white/85 bg-[#1E3A8A] shadow-[0_8px_18px_rgba(0,0,0,0.55)] flex items-center justify-center gap-[2px] px-1.5 opacity-0 translate-y-5 scale-90 transition-all duration-300 delay-[20ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:opacity-100 group-hover:-translate-y-6 group-hover:scale-100"
                      >
                        {[72, 86, 22, 42, 26, 30, 26, 22].map((h, i) => (
                          <span
                            key={i}
                            style={{ height: `${h}%` }}
                            className="w-[2px] rounded-full bg-white/95"
                          />
                        ))}
                      </div>
                    </div>

                    {/* Glossy 3D Front Folder Flap (Tilts Open Forward on Hover!) */}
                    <div
                      style={{
                        background: folder.gradient,
                        color: folder.textColor,
                        transformOrigin: "bottom center",
                        boxShadow:
                          "inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -6px 14px rgba(0,0,0,0.16), 0 8px 18px rgba(0,0,0,0.38)",
                      }}
                      className="relative z-20 w-full h-[82px] rounded-2xl p-3 flex flex-col justify-end overflow-hidden transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] group-hover:[transform:rotateX(-24deg)_translateY(3px)]"
                    >
                      {/* Subtle curved top glass highlight */}
                      <div
                        className="absolute inset-x-0 top-0 h-9 pointer-events-none"
                        style={{
                          background:
                            "linear-gradient(155deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 62%)",
                        }}
                      />
                      <div className="relative z-10 text-[12px] font-bold leading-tight truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.16)]">
                        {folder.name}
                      </div>
                      <div className="relative z-10 text-[9.5px] opacity-85 font-medium mt-0.5">
                        {count} {count === 1 ? "sound" : "sounds"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {openFolderId && !sfxSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setOpenFolderId(null)}
                  className="w-full h-7 px-2 rounded-md bg-[#171A24] hover:bg-[#1E2230] text-[11px] font-medium text-zinc-300 flex items-center gap-1.5 transition"
                >
                  <ArrowLeft className="w-3 h-3" strokeWidth={1.75} />
                  <span>All Folders</span>
                  <span className="text-zinc-500">·</span>
                  <span className="text-white font-semibold truncate">
                    {currentFolder?.name} ({filteredSfxItems.length})
                  </span>
                </button>
              )}

              {filteredSfxItems.length === 0 ? (
                <p className="text-[11px] text-zinc-500 py-8 text-center">No sounds found.</p>
              ) : (
                <div className="space-y-1">
                  {filteredSfxItems.map((item) => {
                    const folderMeta = SFX_FOLDERS.find((f) => f.id === item.category);
                    const clipColor = folderMeta?.clipColor ?? "#2563EB";
                    const isFav = favSfxIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        draggable
                        onMouseEnter={() => triggerHoverPreview(item)}
                        onClick={() => {
                          setPreviewSound(item);
                          void playSfxPreview(item, 0.78);
                        }}
                        className="group rounded-lg border border-white/[0.06] bg-[#171A24] hover:border-white/[0.16] px-2 py-2 flex items-center gap-2 cursor-pointer transition"
                      >
                        <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: clipColor }} strokeWidth={1.75} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-white truncate">
                            {item.name}
                          </div>
                          <div className="text-[9px] font-mono text-zinc-500">
                            {item.duration}s{item.isCustom ? " · Imported" : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFav(item.id);
                          }}
                          aria-label="Toggle favourite"
                          className={`p-1 rounded hover:bg-white/10 transition ${
                            isFav ? "text-amber-400" : "text-zinc-500 hover:text-zinc-200"
                          }`}
                        >
                          <Star className={`w-3 h-3 ${isFav ? "fill-current" : ""}`} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddSfxClip(item, clipColor);
                          }}
                          title="Add to SFX timeline at playhead"
                          className="w-6 h-6 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 transition"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-full h-full bg-[#11131A] flex flex-col overflow-hidden">
      <div className="h-10 px-3 border-b border-white/[0.07] flex items-center justify-between shrink-0">
        <span className="text-[13px] font-semibold text-white">Animations</span>
        <span className="text-[11px] font-medium text-[#60A5FA] truncate">
          {getAnimationName(animationPreset)}
        </span>
      </div>

      <div className="p-2.5 space-y-2 shrink-0 border-b border-white/[0.06]">
        {/* Line | Word Switch */}
        <div className="grid grid-cols-2 rounded-lg border border-white/[0.06] bg-[#171A24] p-0.5 gap-0.5">
          {(["line", "word"] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScopeTab(sc)}
              className={`h-7 rounded-md text-xs font-medium capitalize transition ${
                scopeTab === sc
                  ? "bg-[#2563EB] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {sc === "line" ? "Line" : "Word"}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
          <input
            value={animSearch}
            onChange={(e) => setAnimSearch(e.target.value)}
            placeholder={`Search ${STUDIO_ANIMATIONS.length} animations`}
            className="w-full h-8 rounded-lg border border-white/[0.07] bg-[#171A24] pl-8 pr-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
        {animGroups.map(([groupTitle, items]) => (
          <div key={groupTitle} className="space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500 px-0.5">
              {groupTitle} ({items.length})
            </div>
            <div className="grid grid-cols-2 gap-2">
              {items.map((anim) => (
                <AnimationPreviewCard
                  key={anim.id}
                  id={anim.id}
                  name={anim.name}
                  perLetter={anim.perLetter}
                  selected={animationPreset === anim.id}
                  mode={animationStyle}
                  speed={animationSpeed}
                  onSelect={() => onSelectAnimation(anim.scope, anim.id)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
};
