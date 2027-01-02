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

/**
 * Unified glossy 3D macOS Sounds folder card with smooth hover pop-up animation:
 * 3 fanned waveform mini-cards peek tightly out of the folder pocket while the
 * front flap hinges forward in 3D perspective. Uses inline styles driven by
 * React hover/focus state so transforms stay crisp across every browser.
 */
const SfxFolderCard: React.FC<{
  folder: (typeof SFX_FOLDERS)[number];
  count: number;
  onOpen: () => void;
}> = ({ folder, count, onOpen }) => {
  const [hovered, setHovered] = useState(false);
  const isLight = folder.textColor !== "#FFFFFF";
  const springEase = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  const flapEase = "cubic-bezier(0.34, 1.35, 0.64, 1)";

  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      aria-label={`${folder.name}, ${count} ${count === 1 ? "sound" : "sounds"}`}
      className="relative w-full aspect-[1.16/1] text-left focus:outline-none overflow-visible transition-transform duration-150 active:scale-[0.97] cursor-pointer"
      style={{ zIndex: hovered ? 30 : 1 }}
    >
      {/* Inset Rounded Top-Left Tab Lip + Inner Pocket Back Plate (Matches Reference 1:1) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-[6%] w-[39%] h-[18px] rounded-t-[9px]"
        style={{
          background: folder.backColor,
          transition: `transform 260ms ${flapEase}`,
          transform: hovered ? "translate3d(0, -1px, 0)" : "translate3d(0, 0, 0)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[9px] bottom-0 rounded-[14px]"
        style={{
          background: folder.backColor,
          filter: isLight ? "brightness(0.95)" : "brightness(0.84)",
          boxShadow: hovered
            ? "0 12px 24px rgba(0,0,0,0.52)"
            : "0 8px 16px rgba(0,0,0,0.38)",
          transition: `box-shadow 260ms ease, transform 260ms ${flapEase}`,
          transform: hovered ? "translate3d(0, -1px, 0)" : "translate3d(0, 0, 0)",
        }}
      />

      {/* 3 Fanned Audio-Waveform Mini Cards (seated tightly inside the pocket!) */}
      <div className="pointer-events-none absolute inset-x-0 top-[12px] h-[56px] overflow-visible z-10">
        {/* Left Card — Obsidian Slate */}
        <div
          className="absolute bottom-[6px] left-[7%] w-[38%] h-[46px] rounded-[7px] border border-white/85 bg-[#0B101D] shadow-[0_6px_14px_rgba(0,0,0,0.52)] flex items-center justify-center gap-[2px] px-1.5"
          style={{
            opacity: hovered ? 1 : 0,
            transform: hovered
              ? "translate3d(-2px, -21px, 0) scale(1) rotate(-13deg)"
              : "translate3d(6px, 14px, 0) scale(0.82) rotate(0deg)",
            transition: `transform 300ms ${springEase} 0ms, opacity 200ms ease`,
            willChange: "transform, opacity",
          }}
        >
          {[14, 24, 18, 30, 22, 16, 22, 14, 18].map((h, i) => (
            <span
              key={i}
              style={{ height: `${h}%` }}
              className="w-[1.8px] rounded-full bg-white/90"
            />
          ))}
        </div>

        {/* Right Card — Deep Royal Violet */}
        <div
          className="absolute bottom-[6px] right-[7%] w-[38%] h-[46px] rounded-[7px] border border-white/85 bg-[#4C1D95] shadow-[0_6px_14px_rgba(0,0,0,0.52)] flex items-center justify-center gap-[2px] px-1.5"
          style={{
            opacity: hovered ? 1 : 0,
            transform: hovered
              ? "translate3d(2px, -21px, 0) scale(1) rotate(13deg)"
              : "translate3d(-6px, 14px, 0) scale(0.82) rotate(0deg)",
            transition: `transform 310ms ${springEase} 40ms, opacity 200ms ease`,
            willChange: "transform, opacity",
          }}
        >
          {[18, 64, 34, 82, 28, 50, 22, 16].map((h, i) => (
            <span
              key={i}
              style={{ height: `${h}%` }}
              className="w-[1.8px] rounded-full bg-white/92"
            />
          ))}
        </div>

        {/* Center Card — Deep Royal Blue (Twin Tall Waveform Spikes!) */}
        <div
          className="absolute bottom-[8px] left-[29%] z-10 w-[42%] h-[50px] rounded-[7px] border border-white/95 bg-[#16347A] shadow-[0_8px_18px_rgba(0,0,0,0.58)] flex items-center justify-center gap-[2px] px-1.5"
          style={{
            opacity: hovered ? 1 : 0,
            transform: hovered
              ? "translate3d(0, -23px, 0) scale(1) rotate(0deg)"
              : "translate3d(0, 16px, 0) scale(0.82) rotate(0deg)",
            transition: `transform 320ms ${springEase} 20ms, opacity 200ms ease`,
            willChange: "transform, opacity",
          }}
        >
          {[78, 86, 18, 36, 20, 24, 20, 18].map((h, i) => (
            <span
              key={i}
              style={{ height: `${h}%` }}
              className="w-[2px] rounded-full bg-white"
            />
          ))}
        </div>
      </div>

      {/* 3D Perspective Wrapper (inner div avoids Chromium button 3D flattening) */}
      <div
        className="absolute inset-x-0 top-[9px] bottom-0 z-20 pointer-events-none"
        style={{ perspective: "460px" }}
      >
        <div
          className="relative w-full h-full rounded-[14px] px-3 pb-2.5 pt-2 flex flex-col justify-end overflow-hidden"
          style={{
            background: folder.gradient,
            color: folder.textColor,
            transformOrigin: "bottom center",
            transform: hovered
              ? "rotateX(-24deg) translate3d(0, 2px, 0)"
              : "rotateX(0deg) translate3d(0, 0, 0)",
            transition: `transform 290ms ${flapEase}`,
            willChange: "transform",
            boxShadow: isLight
              ? "inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -6px 14px rgba(0,0,0,0.06)"
              : "inset 0 1px 0 rgba(255,255,255,0.34), inset 0 -8px 16px rgba(0,0,0,0.14)",
          }}
        >
          {/* Smooth top-right satin glass highlight */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: isLight
                ? "linear-gradient(215deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0) 55%)"
                : "linear-gradient(215deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 58%)",
            }}
          />
          <div
            className={`relative z-10 text-[12.5px] font-bold leading-tight tracking-[-0.01em] truncate ${
              isLight ? "" : "drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)]"
            }`}
          >
            {folder.name}
          </div>
          <div className="relative z-10 text-[10.5px] opacity-85 font-medium mt-[2px]">
            {count} {count === 1 ? "sound" : "sounds"}
          </div>
        </div>
      </div>
    </button>
  );
};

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
        <div className="h-[44px] px-3.5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13.5px] font-semibold text-white tracking-[-0.01em]">Sounds</span>
            <span className="text-[12px] font-medium text-zinc-400 tabular-nums">
              {allSfx.length || BUILTIN_SFX_LIBRARY.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseSounds}
            title="Close Sounds and return to Animations"
            aria-label="Close Sounds"
            className="w-7 h-7 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-3 pt-3 pb-3 space-y-2.5 border-b border-white/[0.08] shrink-0">
          {/* Audio Preview Card — solid hairline border, hollow play triangle & dotted bar */}
          <div className="rounded-[18px] border border-white/[0.10] bg-[#0F1218] px-3.5 py-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => previewSound && void playSfxPreview(previewSound, 0.78)}
                className="w-10 h-10 rounded-full bg-[#16305E] hover:bg-[#1E40AF] border border-[#3B82F6]/30 text-[#3B82F6] hover:text-white flex items-center justify-center shrink-0 transition"
                title="Play preview"
              >
                <Play className="w-4 h-4 ml-0.5" strokeWidth={1.85} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-white leading-tight truncate">
                  {previewSound ? previewSound.name : "Pick a sound"}
                </div>
                <div className="text-[11px] text-zinc-400 leading-snug mt-0.5 truncate">
                  {previewSound
                    ? `${previewSound.duration}s · Hover to preview`
                    : "Hover or tap a name to hear it"}
                </div>
              </div>
            </div>
            {previewSound ? (
              <div className="flex items-center gap-[2px] h-3 px-0.5">
                {previewBars.map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}%` }}
                    className="flex-1 rounded-full bg-[#38BDF8]/85"
                  />
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-[3px] px-0.5 h-2.5" aria-hidden="true">
                {Array.from({ length: 30 }).map((_, i) => (
                  <span key={i} className="w-[3px] h-[2px] rounded-full bg-white/[0.22]" />
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
              <input
                value={sfxSearch}
                onChange={(e) => setSfxSearch(e.target.value)}
                placeholder="Search"
                className="w-full h-9 rounded-[11px] border border-white/[0.10] bg-[#0F1218] pl-8 pr-2.5 text-[12px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <button
              type="button"
              onClick={() => sfxUploadRef.current?.click()}
              className="h-9 px-3 rounded-[11px] border border-white/[0.10] bg-[#13161E] hover:bg-[#1B202C] text-[12px] font-semibold text-white flex items-center gap-1.5 shrink-0 transition"
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={1.85} />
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

        {/* Folder Grid (Exact 2-col chunky proportions + 3D hover pop-up cards) or Drill-Down List */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-4 pb-4">
          {!showList ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
              {SFX_FOLDERS.map((folder) => {
                const count =
                  folder.id === "favourites"
                    ? allSfx.filter((it) => favSfxIds.includes(it.id) || it.isCustom).length
                    : allSfx.filter((it) => it.category === folder.id).length;
                return (
                  <SfxFolderCard
                    key={folder.id}
                    folder={folder}
                    count={count}
                    onOpen={() => setOpenFolderId(folder.id)}
                  />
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
      <div className="h-[44px] px-3.5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
        <span className="text-[13.5px] font-semibold text-white tracking-[-0.01em]">Animations</span>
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
