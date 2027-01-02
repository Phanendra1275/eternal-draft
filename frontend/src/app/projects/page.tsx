"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckSquare,
  ChevronDown,
  Loader2,
  LogOut,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, deleteProject, fetchUsage, listProjects } from "@/lib/api";
import { clearInMemoryMedia, idbDeleteMedia } from "@/lib/mediaStore";
import { editorHref } from "@/lib/navigation";
import {
  PROJECT_RETENTION_DAYS,
  deleteProjectSnapshot,
  formatRetentionCountdown,
  listProjectSnapshots,
  mergeProjectSummaries,
} from "@/lib/projectVault";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import { ProjectSummary } from "@/lib/types";
import { UploadDropzone } from "@/components/landing/UploadDropzone";
import { useLockedNotice } from "@/components/LockedBetaToast";
import { WorkspaceFeedbackModal } from "@/components/WorkspaceFeedbackModal";
import { WorkspaceAvatarMenu } from "@/components/WorkspaceAvatarMenu";
import { ThemeToggle } from "@/components/ThemeToggle";

type SortMode = "newest" | "oldest" | "longest" | "name";

const SORT_LABELS: Record<SortMode, string> = {
  newest: "Newest",
  oldest: "Oldest",
  longest: "Longest",
  name: "Name A–Z",
};

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function formatExpiryDate(expiresAt?: string | null, createdAt?: string | null): string | null {
  let ms = expiresAt ? Date.parse(expiresAt) : NaN;
  if (Number.isNaN(ms) && createdAt) {
    const base = Date.parse(createdAt);
    if (!Number.isNaN(base)) {
      ms = base + PROJECT_RETENTION_DAYS * 86_400_000;
    }
  }
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatLanguageLabel(lang?: string | null): string {
  if (!lang) return "Auto";
  const lower = lang.toLowerCase();
  if (lower === "auto") return "Auto detect";
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/* ── Custom geometric studio icons (replaces generic AI-slop glyphs) ── */
const IconPadlock: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="8" cy="10.5" r="0.9" fill="currentColor" />
  </svg>
);

const IconReelDeck: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <rect x="2" y="4.5" width="12" height="9" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <path d="M4.2 2.5h7.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M6.8 7.5 10 9l-3.2 1.5V7.5Z" fill="currentColor" />
  </svg>
);

const IconSplitFrame: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <rect x="2" y="3" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 1.5v13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M4.5 6.5h1.5M10 9.5h1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const IconPassCard: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <rect x="2" y="3.5" width="12" height="9" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <path d="M2 6.8h12" stroke="currentColor" strokeWidth="1.5" />
    <path d="M5 10h2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const IconReleasePulse: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M2 8.5h2.7l1.8-4 2.6 7 1.9-3h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconStudioCreator: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <circle cx="8" cy="5.5" r="2.4" stroke="currentColor" strokeWidth="1.5" />
    <path d="M3.2 13.2a4.8 4.8 0 0 1 9.6 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const IconHelpRing: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
    <path d="M6.4 6.3a1.7 1.7 0 0 1 3.3.5c0 1.1-1.7 1.3-1.7 2.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="8" cy="11.4" r="0.85" fill="currentColor" />
  </svg>
);

const IconMeterArc: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M3.1 11.4a5.6 5.6 0 1 1 9.8 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M8 9.2 10.7 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="8" cy="9.6" r="1.05" fill="currentColor" />
  </svg>
);

const IconHouseMinimal: React.FC<{ className?: string }> = ({ className = "w-3.5 h-3.5" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M2.5 7.4 8 2.8l5.5 4.6v5.1a1.3 1.3 0 0 1-1.3 1.3H3.8a1.3 1.3 0 0 1-1.3-1.3V7.4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M6.5 13.8V9.6h3v4.2" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

const IconUploadTray: React.FC<{ className?: string }> = ({ className = "w-[18px] h-[18px]" }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path d="M10 13V4.5m0 0L6.6 7.9M10 4.5l3.4 3.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3.5 12.8v1.9a2.1 2.1 0 0 0 2.1 2.1h8.8a2.1 2.1 0 0 0 2.1-2.1v-1.9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

const IconPlayManual: React.FC<{ className?: string }> = ({ className = "w-[18px] h-[18px]" }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <rect x="3" y="3.5" width="14" height="13" rx="2.6" stroke="currentColor" strokeWidth="1.65" />
    <path d="M3.5 6.8h13" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.6" />
    <path d="M8.6 9.5 12.8 11.7l-4.2 2.2V9.5Z" fill="currentColor" />
  </svg>
);

const IconPartnerRibbon: React.FC<{ className?: string }> = ({ className = "w-[18px] h-[18px]" }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <circle cx="10" cy="8" r="4.2" stroke="currentColor" strokeWidth="1.65" />
    <path d="M7.4 11.7 6.2 17l3.8-2 3.8 2-1.2-5.3" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="10" cy="8" r="1.4" fill="currentColor" />
  </svg>
);

const IconWaveGlyph: React.FC<{ className?: string }> = ({ className = "w-3 h-3" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 5v3l2 1.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconCutBlade: React.FC<{ className?: string }> = ({ className = "w-3 h-3" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <circle cx="4.5" cy="11.5" r="1.8" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="11.5" cy="11.5" r="1.8" stroke="currentColor" strokeWidth="1.4" />
    <path d="M5.8 10.2 11.5 3.2M10.2 10.2 4.5 3.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const IconDualScript: React.FC<{ className?: string }> = ({ className = "w-3 h-3" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <text
      x="8"
      y="11"
      textAnchor="middle"
      fontSize="9.5"
      fontWeight="700"
      fill="currentColor"
      fontFamily="sans-serif"
    >
      అ
    </text>
  </svg>
);

const IconDiskPlatter: React.FC<{ className?: string }> = ({ className = "w-3 h-3" }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <ellipse cx="8" cy="5.2" rx="4.8" ry="2.1" stroke="currentColor" strokeWidth="1.4" />
    <path d="M3.2 5.2v5.6c0 1.2 2.1 2.1 4.8 2.1s4.8-.9 4.8-2.1V5.2" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

const UsageRing: React.FC<{
  pct: number;
  color: string;
  title: string;
  icon: React.ReactNode;
}> = ({ pct, color, title, icon }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const r = 12;
  const c = 2 * Math.PI * r;
  const dashOffset = c - (clamped / 100) * c;
  return (
    <div
      className="group relative flex flex-col items-center gap-1 cursor-default"
      title={title}
    >
      <div className="relative w-[30px] h-[30px] flex items-center justify-center">
        <svg viewBox="0 0 30 30" className="w-[30px] h-[30px] -rotate-90" aria-hidden="true">
          <circle
            cx="15"
            cy="15"
            r={r}
            fill="none"
            className="stroke-slate-200/90 dark:stroke-white/10"
            strokeWidth="2.2"
          />
          <circle
            cx="15"
            cy="15"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center" style={{ color }}>
          {icon}
        </span>
      </div>
      <span className="text-[9.5px] font-medium text-slate-500 dark:text-zinc-400 tabular-nums leading-none">
        {clamped}%
      </span>
      <div className="pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141720] px-2.5 py-1.5 text-[11px] text-slate-800 dark:text-zinc-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity z-50">
        {title}
      </div>
    </div>
  );
};

export default function ProjectsPage() {
  const user = useUser();
  const activeUserId = user?.id ?? null;

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [usage, setUsage] = useState<{
    minutesUsed: number;
    minutesLimit: number;
    autoTrimUsed?: number;
    autoTrimLimit?: number;
  }>({
    minutesUsed: 0,
    minutesLimit: 2,
  });

  // Search, sort & batch select controls
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [sortOpen, setSortOpen] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals & drag state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [batchDeleteConfirm, setBatchDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const serverIdsRef = useRef<Set<string>>(new Set());
  const sortWrapRef = useRef<HTMLDivElement | null>(null);
  const usageWrapRef = useRef<HTMLDivElement | null>(null);
  const { notifyLocked, toastNode } = useLockedNotice();

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setProjects([]);
    serverIdsRef.current.clear();
    setLoadError(null);
    setLoadingProjects(true);

    Promise.allSettled([
      listProjects(),
      activeUserId ? listProjectSnapshots(activeUserId) : Promise.resolve([]),
    ])
      .then(([serverRes, localRes]) => {
        if (cancelled) return;
        const localItems = localRes.status === "fulfilled" ? localRes.value : [];
        if (serverRes.status === "fulfilled") {
          serverIdsRef.current = new Set(serverRes.value.map((item) => item.projectId));
          setProjects(mergeProjectSummaries(serverRes.value, localItems));
        } else if (localItems.length > 0) {
          serverIdsRef.current = new Set();
          setProjects(mergeProjectSummaries([], localItems));
        } else {
          const reason = serverRes.reason;
          setLoadError(reason instanceof Error ? reason.message : "Failed to load projects");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });

    fetchUsage()
      .then((u) => {
        if (!cancelled) setUsage(u);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (sortWrapRef.current && !sortWrapRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
      if (usageWrapRef.current && !usageWrapRef.current.contains(e.target as Node)) {
        setUsageOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSortOpen(false);
        setUsageOpen(false);
        if (!isDeleting) {
          setDeleteTarget(null);
          setBatchDeleteConfirm(false);
          setDeleteError(null);
        }
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isDeleting]);

  const removeProjectsByIds = async (ids: string[]) => {
    for (const targetId of ids) {
      if (serverIdsRef.current.has(targetId)) {
        try {
          await deleteProject(targetId);
        } catch (err) {
          const missingOnServer =
            err instanceof ApiError && (err.status === 404 || err.status === 410);
          if (!missingOnServer) throw err;
        }
        serverIdsRef.current.delete(targetId);
      } else {
        await deleteProject(targetId).catch(() => {});
      }
      await Promise.allSettled([
        deleteProjectSnapshot(targetId, activeUserId),
        idbDeleteMedia(targetId),
      ]);
    }
    const idSet = new Set(ids);
    setProjects((prev) => prev.filter((item) => !idSet.has(item.projectId)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await removeProjectsByIds([deleteTarget.projectId]);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete project");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmBatchDelete = async () => {
    if (selectedIds.size === 0 || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await removeProjectsByIds(Array.from(selectedIds));
      setBatchDeleteConfirm(false);
      setSelectMode(false);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete selected projects");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSignOut = async () => {
    clearInMemoryMedia();
    await getSupabaseBrowserClient()?.auth.signOut({ scope: "local" });
    window.location.assign("/");
  };

  const toggleSelect = (projectId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.language ?? "").toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (sortMode === "name") return a.title.localeCompare(b.title);
      if (sortMode === "longest") return (b.duration || 0) - (a.duration || 0);
      const aTs = Date.parse(a.updatedAt || a.createdAt || "") || 0;
      const bTs = Date.parse(b.updatedAt || b.createdAt || "") || 0;
      return sortMode === "oldest" ? aTs - bTs : bTs - aTs;
    });
  }, [projects, searchQuery, sortMode]);

  const latestReady = useMemo(
    () => projects.find((p) => p.status === "ready") ?? null,
    [projects]
  );

  const totalSec = projects.reduce((sum, p) => sum + (p.duration || 0), 0);
  const minutesLimit = Math.max(0.1, usage.minutesLimit || 2);
  const captionPct = Math.min(100, ((usage.minutesUsed || 0) / minutesLimit) * 100);
  const autoTrimLimit = Math.max(1, usage.autoTrimLimit || 10);
  const autoTrimPct = Math.min(100, ((usage.autoTrimUsed || 0) / autoTrimLimit) * 100);
  const projectsPct = Math.min(100, projects.length * 10);
  const storagePct = Math.min(100, (totalSec / 3600) * 100);

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#0B0C10] text-slate-900 dark:text-zinc-100 flex flex-col">
      {/* Top Floating Pill Navigation Bar (Exact Reference Geometry) */}
      <header className="sticky top-0 z-40 h-16 bg-[#F5F7FB]/88 dark:bg-[#0B0C10]/88 backdrop-blur-xl px-4 sm:px-7 flex items-center justify-between gap-4">
        {/* Left Brand */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <img
            src="/eternal-draft-icon.png"
            alt="Eternal Draft"
            className="w-6 h-6 rounded-[6px] object-cover shrink-0 shadow-sm"
          />
          <span className="text-[17px] font-bold tracking-[-0.025em] text-slate-900 dark:text-white">
            eternal<span className="text-[#0284C7] dark:text-[#60A5FA]">Draft</span>
          </span>
        </Link>

        {/* Center Floating Capsule Nav (soft icy blue tint in light mode matching reference) */}
        <nav
          aria-label="Workspace navigation"
          className="hidden lg:flex items-center gap-0.5 rounded-full border border-blue-200/65 dark:border-white/[0.08] bg-[#E8F0FE]/92 dark:bg-[#12141C]/92 px-1.5 py-1.5 shadow-[0_6px_22px_rgba(37,99,235,0.08)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.45)]"
        >
          <Link
            href="/projects"
            className="h-8 px-3.5 rounded-full bg-[#2563EB] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-[0_0_18px_rgba(37,99,235,0.45)] transition"
          >
            <IconReelDeck className="w-3.5 h-3.5" />
            <span>Projects</span>
          </Link>

          {latestReady ? (
            <Link
              href={editorHref(latestReady.projectId)}
              className="h-8 px-3 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 transition"
            >
              <IconSplitFrame className="w-3.5 h-3.5" />
              <span>Editor</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="h-8 px-3 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <IconSplitFrame className="w-3.5 h-3.5" />
              <span>Editor</span>
            </button>
          )}

          <Link
            href="/pricing"
            className="h-8 px-3 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 transition"
          >
            <IconPassCard className="w-3.5 h-3.5" />
            <span>Plans</span>
          </Link>

          <Link
            href="/changelog"
            className="h-8 px-3 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 transition"
          >
            <IconReleasePulse className="w-3.5 h-3.5" />
            <span>Updates</span>
          </Link>

          <button
            type="button"
            onClick={() => notifyLocked("Creators")}
            aria-disabled="true"
            title="Creators is locked during Public Beta"
            className="h-8 px-3 rounded-full text-[12.5px] font-medium text-slate-500/80 dark:text-zinc-400/80 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.04] inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <IconStudioCreator className="w-3.5 h-3.5 opacity-80" />
            <span>Creators</span>
            <IconPadlock className="w-3 h-3 opacity-65" />
          </button>

          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="h-8 px-3 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <IconHelpRing className="w-3.5 h-3.5" />
            <span>Help</span>
          </button>

          <span className="w-px h-4 bg-slate-200 dark:bg-white/[0.1] mx-1" aria-hidden="true" />

          {/* Usage Dropdown */}
          <div ref={usageWrapRef} className="relative">
            <button
              type="button"
              onClick={() => setUsageOpen((o) => !o)}
              className="h-8 px-3 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <IconMeterArc className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
              <span>Usage</span>
              <ChevronDown className="w-3 h-3 opacity-75" strokeWidth={2} />
            </button>
            {usageOpen && (
              <div className="absolute right-0 top-10 z-50 w-60 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12151E] p-3.5 shadow-2xl space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">Public Beta</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    All Pro Free
                  </span>
                </div>
                <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-zinc-400 pt-1 border-t border-slate-200/80 dark:border-white/[0.07]">
                  <div className="flex justify-between">
                    <span>Caption minutes</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">
                      {(usage.minutesUsed || 0).toFixed(1)} / {usage.minutesLimit}m
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Projects stored</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">{projects.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Total footage</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">{formatDuration(totalSec)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Media retention</span>
                    <span className="font-mono text-slate-900 dark:text-zinc-200">{PROJECT_RETENTION_DAYS} days</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.05] transition"
          >
            <IconHouseMinimal className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
          <ThemeToggle />
          <WorkspaceAvatarMenu onLockedClick={notifyLocked} />
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="hidden sm:flex w-8 h-8 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.08] text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white items-center justify-center transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
        </div>
      </header>

      {/* Left-Edge Docked Vertical USAGE Rail (Exact Reference Element) */}
      <aside
        aria-label="Usage metrics"
        className="hidden xl:flex fixed left-0 top-[44%] -translate-y-1/2 z-30 flex-col items-center gap-3.5 rounded-r-2xl border border-l-0 border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#11131A]/95 backdrop-blur-md py-3.5 px-2 shadow-[4px_0_24px_rgba(15,23,42,0.06)] dark:shadow-[4px_0_24px_rgba(0,0,0,0.45)]"
      >
        <span className="text-[8.5px] font-semibold tracking-[0.14em] text-slate-500 dark:text-zinc-400 uppercase">
          USAGE
        </span>
        <UsageRing
          pct={captionPct}
          color="#38BDF8"
          title={`Caption time: ${(usage.minutesUsed || 0).toFixed(1)} / ${usage.minutesLimit} min (${Math.round(captionPct)}%)`}
          icon={<IconWaveGlyph className="w-3 h-3" />}
        />
        <UsageRing
          pct={autoTrimPct}
          color="#F59E0B"
          title={`Auto Trim used: ${usage.autoTrimUsed || 0} / ${autoTrimLimit} (${Math.round(autoTrimPct)}%)`}
          icon={<IconCutBlade className="w-3 h-3" />}
        />
        <UsageRing
          pct={projectsPct}
          color="#A855F7"
          title={`Projects on device: ${projects.length}`}
          icon={<IconDualScript className="w-3 h-3" />}
        />
        <UsageRing
          pct={storagePct}
          color="#F43F5E"
          title={`Footage stored: ${formatDuration(totalSec)}`}
          icon={<IconDiskPlatter className="w-3 h-3" />}
        />
      </aside>

      {/* Main Centered Content Area */}
      <main className="flex-1 w-full max-w-[1060px] mx-auto px-5 sm:px-6 pt-5 pb-20 space-y-5">
        {/* Top-Right Search / Sort / Select Row */}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {selectMode && selectedIds.size > 0 && (
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setBatchDeleteConfirm(true);
              }}
              className="h-9 px-3.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer mr-auto"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span>Delete ({selectedIds.size})</span>
            </button>
          )}

          <div className="relative w-full sm:w-[235px]">
            <Search
              className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.85}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects..."
              className="w-full h-9 rounded-full border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#11131A] pl-9 pr-3.5 text-[12px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div ref={sortWrapRef} className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((o) => !o)}
              className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#11131A] hover:bg-slate-50 dark:hover:bg-[#181B25] text-[12px] font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-2 transition cursor-pointer"
            >
              <span>{SORT_LABELS[sortMode]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.85} />
            </button>
            {sortOpen && (
              <div className="absolute right-0 top-10 z-40 w-36 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141720] py-1 shadow-xl">
                {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setSortMode(mode);
                      setSortOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-[12px] flex items-center justify-between transition cursor-pointer ${
                      sortMode === mode
                        ? "text-[#2563EB] dark:text-[#60A5FA] font-semibold bg-blue-500/10"
                        : "text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <span>{SORT_LABELS[mode]}</span>
                    {sortMode === mode && <Check className="w-3 h-3" strokeWidth={2.5} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectMode((m) => !m);
              setSelectedIds(new Set());
            }}
            className={`h-9 px-3.5 rounded-full border text-[12px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
              selectMode
                ? "border-[#3B82F6] bg-[#2563EB] text-white"
                : "border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#11131A] hover:bg-slate-50 dark:hover:bg-[#181B25] text-slate-700 dark:text-zinc-200"
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" strokeWidth={1.85} />
            <span>{selectMode ? "Done" : "Select"}</span>
          </button>
        </div>

        {/* Full-Width Dashed Hero Upload Dropzone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setUploadOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setUploadOpen(true);
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            setUploadOpen(true);
          }}
          className={`w-full h-[218px] rounded-[16px] border border-dashed flex flex-col items-center justify-center text-center gap-2 px-6 cursor-pointer transition ${
            dragOver
              ? "border-[#3B82F6] bg-[#2563EB]/10"
              : "border-slate-300/90 dark:border-white/[0.15] hover:border-[#3B82F6]/65 bg-white/70 dark:bg-[#101218] hover:bg-white dark:hover:bg-[#131722]"
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-blue-100/80 dark:bg-[#162749] border border-blue-200/90 dark:border-[#3B82F6]/30 text-[#2563EB] dark:text-[#3B82F6] flex items-center justify-center mb-1">
            <IconUploadTray className="w-[18px] h-[18px]" />
          </div>
          <h1 className="text-[14.5px] font-semibold text-slate-900 dark:text-white tracking-[-0.01em]">
            Upload a video
          </h1>
          <p className="text-[11.5px] text-slate-500 dark:text-zinc-400">
            Drag &amp; drop, or click anywhere{" "}
            <span className="text-slate-300 dark:text-zinc-600 mx-1">|</span>
            MP4, MOV, WebM, AVI or Audio · up to 2 GB
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-500">
            Public Beta · All Pro templates, 98 SFX &amp; exports free · {projects.length}{" "}
            {projects.length === 1 ? "project" : "projects"} on device
          </p>
        </div>

        {/* 2-Column Locked Feature Cards (Bespoke Studio Icons + Public Beta Lock Pills) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => notifyLocked("Tutorial")}
            aria-disabled="true"
            title="Tutorial is locked during Public Beta"
            className="w-full rounded-[14px] border border-emerald-200/80 hover:border-emerald-300 dark:border-emerald-500/20 dark:hover:border-emerald-400/35 bg-[linear-gradient(108deg,rgba(16,185,129,0.16)_0%,rgba(209,250,229,0.42)_44%,#FFFFFF_100%)] dark:bg-[linear-gradient(108deg,rgba(16,185,129,0.18)_0%,rgba(16,185,129,0.05)_48%,rgba(17,19,25,0.96)_100%)] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition cursor-pointer group shadow-[0_2px_10px_rgba(16,185,129,0.05)] dark:shadow-none"
          >
            <div className="flex items-center gap-3 min-w-0 opacity-90">
              <span className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(16,185,129,0.3)]">
                <IconPlayManual className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                  Tutorial
                </div>
                <div className="text-[11.5px] text-emerald-900/65 dark:text-emerald-100/65 truncate">
                  How to use Eternal Draft
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-emerald-600/20 bg-white/80 dark:border-emerald-400/25 dark:bg-emerald-500/10 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 shrink-0">
              <IconPadlock className="w-3 h-3" />
              <span>Locked</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => notifyLocked("Creator Program")}
            aria-disabled="true"
            title="Creator Program is locked during Public Beta"
            className="w-full rounded-[14px] border border-violet-200/80 hover:border-violet-300 dark:border-violet-500/20 dark:hover:border-violet-400/35 bg-[linear-gradient(108deg,rgba(139,92,246,0.16)_0%,rgba(237,233,254,0.46)_44%,#FFFFFF_100%)] dark:bg-[linear-gradient(108deg,rgba(139,92,246,0.20)_0%,rgba(139,92,246,0.05)_48%,rgba(17,19,25,0.96)_100%)] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition cursor-pointer group shadow-[0_2px_10px_rgba(139,92,246,0.05)] dark:shadow-none"
          >
            <div className="flex items-center gap-3 min-w-0 opacity-90">
              <span className="w-9 h-9 rounded-xl bg-violet-500 text-white flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(139,92,246,0.3)]">
                <IconPartnerRibbon className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                  Creator Program
                </div>
                <div className="text-[11.5px] text-violet-900/65 dark:text-violet-100/65 truncate">
                  47 Pro templates &amp; Telugu caption workflows
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-violet-600/20 bg-white/80 dark:border-violet-400/25 dark:bg-violet-500/10 text-[10px] font-semibold text-violet-800 dark:text-violet-300 shrink-0">
              <IconPadlock className="w-3 h-3" />
              <span>Locked</span>
            </span>
          </button>
        </div>

        {/* RECENT Projects Section */}
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-zinc-400">
              RECENT
            </h2>
            {!loadingProjects && searchQuery.trim() && (
              <span className="text-[11px] text-slate-500 dark:text-zinc-500">
                {filteredProjects.length} match{filteredProjects.length === 1 ? "" : "es"}
              </span>
            )}
          </div>

          {loadingProjects ? (
            <div
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
              aria-busy="true"
              aria-label="Loading projects"
            >
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="rounded-[12px] border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12141B] overflow-hidden">
                    <div className="aspect-[16/10] skeleton-shimmer" />
                    <div className="p-3 space-y-1.5">
                      <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
                      <div className="h-3 w-1/3 rounded skeleton-shimmer" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-2xl border border-red-600/30 bg-red-500/10 py-12 px-6 text-center text-xs text-red-700 dark:border-red-500/30 dark:text-red-300"
            >
              Couldn&apos;t load your projects: {loadError}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#101218] py-12 text-center text-xs text-slate-600 dark:text-zinc-400">
              {searchQuery.trim()
                ? "No projects match your search."
                : "No projects yet. Click Upload a video above to create your first project."}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredProjects.map((p) => {
                const retention = formatRetentionCountdown(p.expiresAt, p.createdAt, nowMs);
                const expiryDate = formatExpiryDate(p.expiresAt, p.createdAt);
                const isSelected = selectedIds.has(p.projectId);
                const footTone =
                  retention.tone === "urgent"
                    ? "text-red-600 dark:text-red-400"
                    : retention.tone === "soon"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-slate-500 dark:text-zinc-500";

                const cardInner = (
                  <div
                    className={`rounded-[12px] border overflow-hidden transition bg-white dark:bg-[#12141B] ${
                      isSelected
                        ? "border-[#3B82F6] ring-2 ring-[#3B82F6]/35"
                        : "border-slate-200 dark:border-white/[0.08] group-hover:border-[#3B82F6]/55"
                    }`}
                  >
                    <div className="relative aspect-[16/10] bg-slate-900 dark:bg-[#0D0F15] overflow-hidden">
                      {p.thumbnailUrl ? (
                        <img
                          src={p.thumbnailUrl}
                          alt={p.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full bg-[radial-gradient(circle_at_50%_38%,rgba(59,130,246,0.32),rgba(15,23,42,0.95)_70%)] flex items-center justify-center">
                          <svg viewBox="0 0 64 28" fill="none" className="w-16 h-7 text-sky-300/60" aria-hidden="true">
                            {[4, 12, 20, 28, 36, 44, 52, 60].map((x, idx) => {
                              const heights = [6, 14, 22, 12, 24, 16, 10, 6];
                              const h = heights[idx];
                              return (
                                <rect
                                  key={x}
                                  x={x - 1.5}
                                  y={(28 - h) / 2}
                                  width="3"
                                  height={h}
                                  rx="1.5"
                                  fill="currentColor"
                                />
                              );
                            })}
                          </svg>
                        </div>
                      )}

                      {/* Bottom-left duration badge */}
                      <span className="absolute left-2 bottom-2 px-1.5 py-[2px] rounded-[5px] bg-black/80 text-white text-[10px] font-semibold tabular-nums">
                        {formatDuration(p.duration)}
                      </span>

                      {p.status !== "ready" && (
                        <span className="absolute left-2 top-2 px-2 py-0.5 rounded-full bg-amber-500/90 text-black text-[9.5px] font-bold uppercase">
                          {p.status}
                        </span>
                      )}

                      {selectMode && (
                        <span
                          className={`absolute right-2 top-2 w-5 h-5 rounded-md border flex items-center justify-center transition ${
                            isSelected
                              ? "bg-[#2563EB] border-[#3B82F6] text-white"
                              : "bg-black/60 border-white/40 text-transparent"
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                      )}
                    </div>

                    <div className="px-3 py-2.5">
                      <div className="text-[12.5px] font-semibold text-slate-900 dark:text-white truncate">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                        {formatLanguageLabel(p.language)}
                      </div>
                    </div>
                  </div>
                );

                return (
                  <div key={p.projectId} className="group relative flex flex-col">
                    {selectMode ? (
                      <button
                        type="button"
                        onClick={() => toggleSelect(p.projectId)}
                        className="w-full text-left cursor-pointer"
                      >
                        {cardInner}
                      </button>
                    ) : (
                      <Link
                        href={p.status === "ready" ? editorHref(p.projectId) : "#"}
                        className="block"
                      >
                        {cardInner}
                      </Link>
                    )}

                    {!selectMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDeleteError(null);
                          setDeleteTarget(p);
                        }}
                        title="Delete project"
                        aria-label={`Delete ${p.title}`}
                        className="absolute top-2 right-2 z-20 w-7 h-7 rounded-lg bg-black/75 hover:bg-red-500 border border-white/15 hover:border-red-400/60 backdrop-blur-sm text-zinc-200 hover:text-white flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </button>
                    )}

                    <p className={`text-[10px] leading-snug mt-1.5 px-0.5 ${footTone}`}>
                      {expiryDate
                        ? `Public Beta: media stored until ${expiryDate} (${retention.label}). Your captions are kept.`
                        : `Public Beta: backed up in this browser for ${PROJECT_RETENTION_DAYS} days.`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="absolute -top-11 right-0 w-9 h-9 rounded-full bg-white dark:bg-[#11131A] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shadow-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <UploadDropzone />
          </div>
        </div>
      )}

      {/* Single Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!isDeleting) {
              setDeleteTarget(null);
              setDeleteError(null);
            }
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12141C] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-600/25 text-red-600 dark:bg-red-500/15 dark:border-red-500/30 dark:text-red-400 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Delete project?</h2>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                    This action cannot be undone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
                className="w-7 h-7 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-center disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
              Permanently remove{" "}
              <span className="font-semibold text-slate-900 dark:text-white">
                &ldquo;{deleteTarget.title}&rdquo;
              </span>{" "}
              along with its uploaded media, cover thumbnail, and saved captions.
            </p>

            {deleteError && (
              <div className="rounded-lg border border-red-600/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-700 dark:border-red-500/30 dark:text-red-300">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#181B24] hover:bg-slate-200/80 dark:hover:bg-white/10 text-xs font-medium text-slate-700 dark:text-zinc-300 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Confirmation Modal */}
      {batchDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!isDeleting) {
              setBatchDeleteConfirm(false);
              setDeleteError(null);
            }
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#12141C] p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Delete {selectedIds.size} project{selectedIds.size === 1 ? "" : "s"}?
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                This permanently removes the selected projects, thumbnails, and saved captions.
              </p>
            </div>

            {deleteError && (
              <div className="rounded-lg border border-red-600/30 bg-red-500/10 px-3 py-2 text-[11px] text-red-700 dark:border-red-500/30 dark:text-red-300">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setBatchDeleteConfirm(false);
                  setDeleteError(null);
                }}
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#181B24] text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmBatchDelete}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete all
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <WorkspaceFeedbackModal
        open={feedbackOpen}
        contextLabel="Projects Dashboard"
        onClose={() => setFeedbackOpen(false)}
      />
      {toastNode}
    </div>
  );
}
