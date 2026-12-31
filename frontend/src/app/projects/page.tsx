"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clock, Flag, Loader2, Trash2, UploadCloud, X } from "lucide-react";
import { ApiError, deleteProject, fetchUsage, listProjects } from "@/lib/api";
import { idbDeleteMedia } from "@/lib/mediaStore";
import {
  PROJECT_RETENTION_DAYS,
  deleteProjectSnapshot,
  formatRetentionCountdown,
  listProjectSnapshots,
  mergeProjectSummaries,
} from "@/lib/projectVault";
import { ProjectSummary } from "@/lib/types";
import { useUser } from "@/lib/supabase/useUser";
import { UploadDropzone } from "@/components/landing/UploadDropzone";
import { useLockedNotice } from "@/components/LockedBetaToast";
import { WorkspaceFeedbackModal } from "@/components/WorkspaceFeedbackModal";
import { WorkspaceAvatarMenu } from "@/components/WorkspaceAvatarMenu";
import { ThemeToggle } from "@/components/ThemeToggle";

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return "ready";
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return "ready";
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(parsed).toLocaleDateString();
}

export default function ProjectsPage() {
  const user = useUser();
  const activeUserId = user?.id ?? null;
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(true);
  const [usage, setUsage] = useState<{ minutesUsed: number; minutesLimit: number }>({
    minutesUsed: 0,
    minutesLimit: 2,
  });
  const [uploadOpen, setUploadOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const serverIdsRef = useRef<Set<string>>(new Set());
  const { notifyLocked, toastNode } = useLockedNotice();

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Clear previous account's items immediately on mount/account switch.
    setProjects([]);
    serverIdsRef.current.clear();
    setLoadError(null);
    setLoadingProjects(true);
    setLoadingUsage(true);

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
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingUsage(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        setDeleteTarget(null);
        setDeleteError(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, isDeleting]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    const targetId = deleteTarget.projectId;
    try {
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
      setProjects((prev) => prev.filter((item) => item.projectId !== targetId));
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete project");
    } finally {
      setIsDeleting(false);
    }
  };

  const totalSec = projects.reduce((sum, p) => sum + (p.duration || 0), 0);
  const remainingMin = Math.max(0, Math.round(usage.minutesLimit - usage.minutesUsed));

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100 flex flex-col">
      {/* Top Header Bar (Fixed) */}
      <header className="fixed top-0 inset-x-0 z-40 h-14 border-b border-slate-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#08090A]/90 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 font-bold text-sm tracking-tight">
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-sm dark:shadow-none"
            />
            <span>
              eternal<span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
            </span>
            <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-md border border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400 leading-none">
              BETA
            </span>
          </Link>
          <span className="hidden sm:inline font-mono-label text-[10px] tracking-[0.14em] text-slate-500 dark:text-zinc-500 uppercase pl-2 border-l border-slate-200 dark:border-white/10">
            PROJECTS
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => notifyLocked("Creator Affiliate Program")}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] text-xs font-medium text-slate-700 dark:text-zinc-300 transition"
          >
            Affiliate
          </button>
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition"
            title="Feedback"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
          <WorkspaceAvatarMenu onLockedClick={notifyLocked} />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 pt-24 pb-10 space-y-10">
        {/* Hero Upload + 2x2 Stats Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Large Upload Card */}
          <div
            onClick={() => setUploadOpen(true)}
            className="projects-upload-card lg:col-span-7 cursor-pointer rounded-2xl border border-dashed border-slate-300 dark:border-white/15 hover:border-[#0284C7] dark:hover:border-[#49B0EA]/60 p-7 sm:p-8 flex flex-col justify-between min-h-[250px] transition shadow-xs dark:shadow-none"
          >
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 rounded-xl bg-sky-600/12 border border-sky-600/25 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/30 dark:text-[#49B0EA] flex items-center justify-center">
                <UploadCloud className="w-5 h-5" />
              </div>
              <Link
                href="/pricing"
                onClick={(e) => e.stopPropagation()}
                className="text-xs text-slate-500 dark:text-zinc-400 hover:text-[#0369A1] dark:hover:text-[#49B0EA] font-medium transition"
              >
                Free plan · Explore plans →
              </Link>
            </div>

            <div className="mt-8 space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-900 dark:text-white">
                Drop your media,{" "}
                <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">
                  start generating.
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                Video or audio. Captions and Auto Trim inside.
              </p>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setUploadOpen(true);
                }}
                className="px-5 py-2.5 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] font-bold text-xs transition shadow-sm"
              >
                + New project
              </button>
            </div>
          </div>

          {/* Right 2x2 Stats Grid */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 flex flex-col justify-between shadow-xs dark:shadow-none">
              <span className="font-mono-label text-[10px] tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                PROJECTS ON DEVICE
              </span>
              {loadingProjects ? (
                <div className="h-7 w-12 mt-6 rounded-md skeleton-shimmer" />
              ) : (
                <span className="text-xl font-bold text-slate-900 dark:text-white mt-6">{projects.length}</span>
              )}
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 flex flex-col justify-between shadow-xs dark:shadow-none">
              <span className="font-mono-label text-[10px] tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                FOOTAGE IN REEL
              </span>
              {loadingProjects ? (
                <div className="h-7 w-16 mt-6 rounded-md skeleton-shimmer" />
              ) : (
                <span className="text-xl font-bold text-slate-900 dark:text-white mt-6 font-mono">
                  {formatDuration(totalSec)}
                </span>
              )}
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 flex flex-col justify-between shadow-xs dark:shadow-none">
              <span className="font-mono-label text-[10px] tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                CAPTION TIME LEFT
              </span>
              {loadingUsage ? (
                <div className="h-7 w-20 mt-6 rounded-md skeleton-shimmer" />
              ) : (
                <span className="text-xl font-bold text-slate-900 dark:text-white mt-6">{remainingMin} min</span>
              )}
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 flex flex-col justify-between shadow-xs dark:shadow-none">
              <span className="font-mono-label text-[10px] tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase">
                YOUR PLAN
              </span>
              <span className="text-xl font-bold text-slate-700 dark:text-zinc-300 mt-6">Free</span>
            </div>
          </div>
        </div>

        {/* YOUR PROJECTS Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <span className="font-mono-label text-[11px] tracking-[0.14em] text-slate-600 dark:text-zinc-400 uppercase">
                YOUR PROJECTS
              </span>
              <span className="hidden sm:inline font-mono-label text-[9px] tracking-[0.12em] text-slate-500 dark:text-zinc-500 uppercase px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315]">
                RECENTLY OPENED
              </span>
            </div>
            <span className="font-mono-label text-[11px] tracking-[0.14em] text-slate-500 dark:text-zinc-500 uppercase">
              {loadingProjects ? (
                <span className="inline-block h-3.5 w-20 rounded skeleton-shimmer align-middle" />
              ) : (
                `${projects.length} ${projects.length === 1 ? "PROJECT" : "PROJECTS"}`
              )}
            </span>
          </div>

          {loadingProjects ? (
            <div
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4"
              aria-busy="true"
              aria-label="Loading projects"
            >
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="relative aspect-[9/14] rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] overflow-hidden p-3.5 flex flex-col justify-between"
                >
                  <div className="absolute inset-0 skeleton-shimmer opacity-70" />
                  <div className="relative z-10 h-4 w-14 rounded bg-slate-200/80 dark:bg-white/[0.08]" />
                  <div className="relative z-10 space-y-2">
                    <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-white/[0.1]" />
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-3 w-10 rounded bg-slate-200/80 dark:bg-white/[0.07]" />
                      <div className="h-3 w-8 rounded bg-slate-200/80 dark:bg-white/[0.07]" />
                      <div className="h-3 w-10 rounded bg-slate-200/80 dark:bg-white/[0.07]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-2xl border border-red-600/30 bg-red-500/10 py-14 px-6 text-center text-xs text-red-700 dark:border-red-500/30 dark:text-red-300"
            >
              Couldn&apos;t load your projects: {loadError}
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.06] bg-white/70 dark:bg-[#111315]/50 py-14 text-center text-xs text-slate-600 dark:text-zinc-500">
              No projects yet. Click <span className="text-[#0369A1] dark:text-[#49B0EA] font-semibold">+ New project</span> to upload your first video or audio.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {projects.map((p) => {
                const retention = formatRetentionCountdown(p.expiresAt, p.createdAt, nowMs);
                const retentionClass =
                  retention.tone === "urgent"
                    ? "bg-red-950/85 border-red-400/50 text-red-200"
                    : retention.tone === "soon"
                      ? "bg-amber-950/80 border-amber-400/40 text-amber-200"
                      : "bg-black/65 border-white/15 text-sky-200";
                return (
                <div
                  key={p.projectId}
                  className="group relative aspect-[9/14] rounded-2xl border border-slate-200 dark:border-white/10 hover:border-[#0284C7] dark:hover:border-[#49B0EA]/60 bg-slate-900 dark:bg-black overflow-hidden transition shadow-sm hover:shadow-md dark:shadow-none"
                >
                  <Link
                    href={p.status === "ready" ? `/editor/${p.projectId}` : "#"}
                    className="absolute inset-0 z-10 p-3.5 flex flex-col justify-end"
                  >
                    {p.thumbnailUrl ? (
                      <>
                        <img
                          src={p.thumbnailUrl}
                          alt={p.title}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/20 pointer-events-none" />
                      </>
                    ) : (
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(73,176,234,0.22),transparent_65%)]" />
                    )}
                    <div className="absolute top-3 left-3 right-11 z-10 flex flex-col items-start gap-1.5">
                      <div className="px-2 py-0.5 rounded bg-black/65 backdrop-blur-sm border border-white/15 text-[9px] font-mono-label uppercase text-white">
                        {p.language}
                      </div>
                      <div
                        title={`Auto-deletes after ${PROJECT_RETENTION_DAYS} days`}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded backdrop-blur-sm border text-[9px] font-mono tabular-nums ${retentionClass}`}
                      >
                        <Clock className="w-2.5 h-2.5 shrink-0" />
                        {retention.label}
                      </div>
                    </div>
                    <div className="relative z-10 space-y-1.5">
                      <div className="text-xs font-bold text-white truncate drop-shadow">
                        {p.title}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-200">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-zinc-300" />
                          {formatDuration(p.duration)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm text-white font-mono text-[9px]">
                          {p.aspectRatio || (p.mediaType === "audio" ? "1:1" : "9:16")}
                        </span>
                        <span className="text-[9px] text-zinc-300 truncate">
                          {p.status === "ready"
                            ? formatRelativeTime(p.updatedAt || p.createdAt)
                            : p.status}
                        </span>
                      </div>
                    </div>
                  </Link>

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
                    className="absolute top-2.5 right-2.5 z-20 w-7 h-7 rounded-lg bg-black/70 hover:bg-red-500/90 border border-white/15 hover:border-red-400/60 backdrop-blur-sm text-zinc-200 hover:text-white flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Footer Disclaimer */}
      <footer className="max-w-6xl w-full mx-auto px-6 py-6 text-center text-[11px] text-slate-500 dark:text-zinc-600">
        Projects are automatically saved to your account and backed up in this browser for{" "}
        {PROJECT_RETENTION_DAYS} days with a live countdown timer. Once expired, projects and
        temporary media are automatically removed — export anything you want to keep.
      </footer>

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-2xl">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="absolute -top-11 right-0 w-9 h-9 rounded-full bg-white dark:bg-[#111315] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>
            <UploadDropzone />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!isDeleting) {
              setDeleteTarget(null);
              setDeleteError(null);
            }
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-6 shadow-2xl space-y-5"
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
              <span className="font-semibold text-slate-900 dark:text-white">&ldquo;{deleteTarget.title}&rdquo;</span>{" "}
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
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#16191C] hover:bg-slate-200/80 dark:hover:bg-white/10 text-xs font-medium text-slate-700 dark:text-zinc-300 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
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
      <WorkspaceFeedbackModal
        open={feedbackOpen}
        contextLabel="Projects Dashboard"
        onClose={() => setFeedbackOpen(false)}
      />
      {toastNode}
    </div>
  );
}
