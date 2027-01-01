"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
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
  getAnimationName,
  STUDIO_ANIMATIONS,
} from "@/lib/studioAnimations";
import {
  playSfxPreview,
  registerCustomSfxFile,
  SFX_FOLDERS,
  SFX_LIBRARY,
  SfxItemMeta,
} from "@/lib/studioSfx";

interface StudioContextDrawerProps {
  mode: "animations" | "sounds";
  lineAnimationId: string;
  wordAnimationId: string;
  onSelectAnimation: (scope: AnimationScope, id: string) => void;
  onAddSfxClip: (item: SfxItemMeta, track: 1 | 2, color: string) => void;
  onCloseSounds: () => void;
}

export const StudioContextDrawer: React.FC<StudioContextDrawerProps> = ({
  mode,
  lineAnimationId,
  wordAnimationId,
  onSelectAnimation,
  onAddSfxClip,
  onCloseSounds,
}) => {
  const sfxUploadRef = useRef<HTMLInputElement | null>(null);
  const [animScope, setAnimScope] = useState<AnimationScope>("word");
  const [animSearch, setAnimSearch] = useState("");
  const [hoveredAnimId, setHoveredAnimId] = useState<string | null>(null);

  const [sfxSearch, setSfxSearch] = useState("");
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [favSfxIds, setFavSfxIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("eternaldraft:fav-sfx");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [previewSound, setPreviewSound] = useState<SfxItemMeta | null>(null);
  const [, bumpTick] = useState(0);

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

  const filteredAnims = useMemo(() => {
    const q = animSearch.trim().toLowerCase();
    return STUDIO_ANIMATIONS.filter((a) => {
      if (q) return a.name.toLowerCase().includes(q) || a.group.toLowerCase().includes(q);
      return a.scope === animScope;
    });
  }, [animScope, animSearch]);

  const animGroups = useMemo(() => {
    const map = new Map<string, typeof filteredAnims>();
    for (const a of filteredAnims) {
      const arr = map.get(a.group) ?? [];
      arr.push(a);
      map.set(a.group, arr);
    }
    return Array.from(map.entries());
  }, [filteredAnims]);

  const activeAnimId = animScope === "line" ? lineAnimationId : wordAnimationId;

  const filteredSfxItems = useMemo(() => {
    const q = sfxSearch.trim().toLowerCase();
    if (q) {
      return SFX_LIBRARY.filter(
        (it) => it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q)
      );
    }
    if (!openFolderId) return [];
    if (openFolderId === "favourites") {
      return SFX_LIBRARY.filter((it) => favSfxIds.includes(it.id) || it.category === "favourites");
    }
    return SFX_LIBRARY.filter((it) => it.category === openFolderId);
  }, [sfxSearch, openFolderId, favSfxIds]);

  const handleImportSfx = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const item = registerCustomSfxFile(file);
    setPreviewSound(item);
    playSfxPreview(item);
    setOpenFolderId("favourites");
    bumpTick((t) => t + 1);
  };

  if (mode === "sounds") {
    const currentFolder = SFX_FOLDERS.find((f) => f.id === openFolderId) ?? null;
    const showList = Boolean(openFolderId || sfxSearch.trim());

    return (
      <aside className="w-full xl:w-[260px] shrink-0 h-full border-r border-white/[0.07] bg-[#0F1219] flex flex-col overflow-hidden">
        <div className="h-11 px-3 border-b border-white/[0.07] bg-[#0B0D12] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {openFolderId && !sfxSearch.trim() && (
              <button
                type="button"
                onClick={() => setOpenFolderId(null)}
                className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-[13px] font-bold text-white">
              {currentFolder && !sfxSearch.trim() ? currentFolder.name : "Sounds"}
            </span>
            <span className="text-[11px] font-mono text-zinc-500">{SFX_LIBRARY.length}</span>
          </div>
          <button
            type="button"
            onClick={onCloseSounds}
            title="Switch back to Animations"
            className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-2.5 space-y-2.5 shrink-0 border-b border-white/[0.06]">
          {/* Preview Bar */}
          <div className="rounded-xl border border-white/[0.08] bg-[#12151E] p-2.5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => previewSound && playSfxPreview(previewSound)}
              className="w-8 h-8 rounded-full bg-[#1E3A8A] hover:bg-[#2563EB] text-[#93C5FD] hover:text-white flex items-center justify-center shrink-0 transition"
              title="Preview sound"
            >
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-white truncate">
                {previewSound ? previewSound.name : "Pick a sound"}
              </div>
              <div className="text-[9px] text-zinc-400 truncate">
                {previewSound
                  ? `${previewSound.duration}s · Click + to place on timeline`
                  : "Hover or tap a name to hear it"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3 h-3 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={sfxSearch}
                onChange={(e) => setSfxSearch(e.target.value)}
                placeholder="Search"
                className="w-full h-8 rounded-lg border border-white/[0.09] bg-[#0B0D12] pl-7 pr-2 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <button
              type="button"
              onClick={() => sfxUploadRef.current?.click()}
              className="h-8 px-2.5 rounded-lg border border-white/[0.1] bg-[#151924] hover:bg-[#1E2536] text-[11px] font-medium text-zinc-200 flex items-center gap-1 shrink-0 transition"
            >
              <Upload className="w-3 h-3" />
              Import
            </button>
            <input
              ref={sfxUploadRef}
              type="file"
              accept="audio/*"
              onChange={handleImportSfx}
              className="hidden"
            />
          </div>
        </div>

        {/* Folder Grid or Item List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
          {!showList ? (
            <div className="grid grid-cols-2 gap-2.5">
              {SFX_FOLDERS.map((folder) => {
                const count =
                  folder.id === "favourites"
                    ? favSfxIds.length
                    : SFX_LIBRARY.filter((it) => it.category === folder.id).length;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setOpenFolderId(folder.id)}
                    className="group relative text-left pt-2 transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    {/* Folder Tab */}
                    <div
                      style={{ backgroundColor: folder.tabColor }}
                      className="w-11 h-2.5 rounded-t-md ml-0.5 opacity-95"
                    />
                    {/* Folder Body */}
                    <div
                      style={{ background: folder.gradient, color: folder.textColor }}
                      className="h-[68px] rounded-b-xl rounded-tr-xl px-2.5 pb-2 flex flex-col justify-end shadow-lg"
                    >
                      <div className="text-[11px] font-bold leading-tight truncate">
                        {folder.name}
                      </div>
                      <div className="text-[9px] opacity-85 font-medium">
                        {count} {count === 1 ? "sound" : "sounds"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredSfxItems.length === 0 ? (
                <p className="text-[11px] text-zinc-500 py-8 text-center">No sounds found.</p>
              ) : (
                filteredSfxItems.map((item) => {
                  const folderMeta = SFX_FOLDERS.find((f) => f.id === item.category);
                  const clipColor = folderMeta?.clipColor ?? "#2563EB";
                  const isFav = favSfxIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => {
                        setPreviewSound(item);
                      }}
                      onClick={() => {
                        setPreviewSound(item);
                        playSfxPreview(item);
                      }}
                      className="group rounded-lg border border-white/[0.06] bg-[#12151E] hover:border-white/[0.16] px-2.5 py-2 flex items-center gap-2 cursor-pointer transition"
                    >
                      <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: clipColor }} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[9px] font-mono text-zinc-500">
                          {item.duration}s
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFav(item.id);
                        }}
                        className={`p-1 rounded hover:bg-white/10 transition ${
                          isFav ? "text-amber-400" : "text-zinc-500 hover:text-zinc-200"
                        }`}
                        title="Favourite"
                      >
                        <Star className={`w-3 h-3 ${isFav ? "fill-current" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddSfxClip(item, 1, clipColor);
                        }}
                        className="h-5 px-1.5 rounded bg-[#2563EB] hover:bg-[#1D4ED8] text-[9px] font-bold text-white flex items-center gap-0.5 shrink-0"
                        title="Add to SFX 1 at playhead"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        S1
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-full xl:w-[260px] shrink-0 h-full border-r border-white/[0.07] bg-[#0F1219] flex flex-col overflow-hidden">
      <div className="h-11 px-3 border-b border-white/[0.07] bg-[#0B0D12] flex items-center justify-between shrink-0">
        <span className="text-[13px] font-bold text-white">Animations</span>
        <span className="text-[11px] font-semibold text-[#38BDF8] truncate">
          {getAnimationName(activeAnimId)}
        </span>
      </div>

      <div className="p-2.5 space-y-2.5 shrink-0 border-b border-white/[0.06]">
        {/* Line | Word Switch */}
        <div className="grid grid-cols-2 rounded-lg border border-white/[0.08] bg-[#12151E] p-0.5 gap-0.5">
          {(["line", "word"] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setAnimScope(sc)}
              className={`h-8 rounded-md text-[11px] font-semibold capitalize transition ${
                animScope === sc
                  ? "bg-[#2563EB] text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {sc === "line" ? "Line" : "Word"}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3 h-3 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={animSearch}
            onChange={(e) => setAnimSearch(e.target.value)}
            placeholder={`Search ${STUDIO_ANIMATIONS.length} animations`}
            className="w-full h-8 rounded-lg border border-white/[0.09] bg-[#0B0D12] pl-7 pr-2.5 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
        {animGroups.map(([groupTitle, items]) => (
          <div key={groupTitle} className="space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-500 px-0.5">
              {groupTitle}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {items.map((anim) => {
                const selected =
                  anim.scope === "line"
                    ? lineAnimationId === anim.id
                    : wordAnimationId === anim.id;
                const isHov = hoveredAnimId === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onMouseEnter={() => setHoveredAnimId(anim.id)}
                    onMouseLeave={() => setHoveredAnimId(null)}
                    onClick={() => onSelectAnimation(anim.scope, anim.id)}
                    className={`rounded-xl border overflow-hidden text-center transition flex flex-col ${
                      selected
                        ? "border-white/55 bg-[#192030] ring-1 ring-[#38BDF8]/60"
                        : "border-white/[0.08] bg-[#12151E] hover:border-white/[0.22]"
                    }`}
                  >
                    <div className="h-[58px] bg-[#07080B] flex items-center justify-center px-1 overflow-hidden">
                      <span
                        className={`text-[12px] font-extrabold text-white tracking-tight transition-all duration-300 ${
                          isHov
                            ? anim.id.includes("drop")
                              ? "translate-y-1.5 scale-105"
                              : anim.id.includes("rise")
                                ? "-translate-y-1.5"
                                : anim.id.includes("flip") || anim.id.includes("tilt")
                                  ? "-rotate-6 scale-105"
                                  : anim.id.includes("pop") || anim.id.includes("punch") || anim.id.includes("bounce")
                                    ? "scale-125 text-[#38BDF8]"
                                    : anim.id.includes("glow") || anim.id.includes("flash")
                                      ? "drop-shadow-[0_0_8px_rgba(56,189,248,0.9)]"
                                      : "scale-110"
                            : ""
                        }`}
                      >
                        Animation
                      </span>
                    </div>
                    <div className="py-1.5 px-1 text-[10px] font-medium text-zinc-300 truncate border-t border-white/[0.05]">
                      {anim.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
};
