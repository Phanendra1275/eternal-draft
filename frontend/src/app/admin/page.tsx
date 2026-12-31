"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  IndianRupee,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";
import {
  ApiError,
  fetchAdminOverview,
  purgeExpiredProjectsAdmin,
  resetAdminRateLimitStats,
  updateAdminDailyLimits,
  updateAdminRateLimitRule,
} from "@/lib/api";
import {
  AdminDailyLimitsPayload,
  AdminOverviewResponse,
  AdminRateLimitRule,
} from "@/lib/types";
import { AdminBarChart, ChartDatum } from "@/components/admin/AdminBarChart";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WorkspaceAvatarMenu } from "@/components/WorkspaceAvatarMenu";

type DailyMetric = "projects" | "users" | "minutes" | "exports";
type RevenuePeriod = "daily" | "weekly" | "monthly";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount >= 100 || Number.isInteger(amount) ? 0 : 2,
  }).format(amount || 0);
}

function formatUptime(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function statusPillClass(status: "healthy" | "degraded" | "down"): string {
  if (status === "healthy") {
    return "border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400";
  }
  if (status === "degraded") {
    return "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300";
  }
  return "border-red-600/30 bg-red-500/10 text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300";
}

function progressBarPercent(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

export default function AdminPanelPage() {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string; status?: number } | null>(null);

  const [dailyMetric, setDailyMetric] = useState<DailyMetric>("projects");
  const [revenuePeriod, setRevenuePeriod] = useState<RevenuePeriod>("daily");

  // Editable Daily Limits draft
  const [limitsDraft, setLimitsDraft] = useState<AdminDailyLimitsPayload | null>(null);
  const [savingLimits, setSavingLimits] = useState(false);
  const [limitsNotice, setLimitsNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Editable Rate Limit rules draft
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, { maxRequests: number; windowSeconds: number; enabled: boolean }>>({});
  const [savingRuleKey, setSavingRuleKey] = useState<string | null>(null);
  const [savedRuleKey, setSavedRuleKey] = useState<string | null>(null);
  const [ruleError, setRuleError] = useState<string | null>(null);

  const [purging, setPurging] = useState(false);
  const [purgeMsg, setPurgeMsg] = useState<string | null>(null);

  const syncDraftsFromData = useCallback((overview: AdminOverviewResponse) => {
    setLimitsDraft({
      freeDailyProjectsLimit: overview.dailyLimits.freeDailyProjectsLimit,
      freeDailyMinutesLimit: overview.dailyLimits.freeDailyMinutesLimit,
      freeDailyExportsLimit: overview.dailyLimits.freeDailyExportsLimit,
      subDailyProjectsLimit: overview.dailyLimits.subDailyProjectsLimit,
      subDailyMinutesLimit: overview.dailyLimits.subDailyMinutesLimit,
      subDailyExportsLimit: overview.dailyLimits.subDailyExportsLimit,
      enforceDailyLimits: overview.dailyLimits.enforceDailyLimits,
    });
    const drafts: Record<string, { maxRequests: number; windowSeconds: number; enabled: boolean }> = {};
    for (const r of overview.rateLimitRules) {
      drafts[r.ruleKey] = {
        maxRequests: r.maxRequests,
        windowSeconds: r.windowSeconds,
        enabled: r.enabled,
      };
    }
    setRuleDrafts(drafts);
  }, []);

  const loadOverview = useCallback(
    async (days: number, silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminOverview(days);
        setData(res);
        syncDraftsFromData(res);
      } catch (err: unknown) {
        if (err instanceof ApiError) {
          setError({ message: err.message, code: err.code, status: err.status });
        } else {
          setError({
            message: err instanceof Error ? err.message : "Failed to load admin overview",
          });
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [syncDraftsFromData]
  );

  useEffect(() => {
    void loadOverview(rangeDays, data !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeDays]);

  const dailyChartData: ChartDatum[] = useMemo(() => {
    if (!data) return [];
    return data.dailyAnalytics.map((d) => {
      const lbl = d.date.slice(5);
      if (dailyMetric === "users") {
        return { label: lbl, sublabel: d.date, a: d.freeUsers, b: d.subscriptionUsers };
      }
      if (dailyMetric === "minutes") {
        return { label: lbl, sublabel: d.date, a: d.freeMinutes, b: d.subscriptionMinutes };
      }
      if (dailyMetric === "exports") {
        return { label: lbl, sublabel: d.date, a: d.freeExports, b: d.subscriptionExports };
      }
      return { label: lbl, sublabel: d.date, a: d.freeProjects, b: d.subscriptionProjects };
    });
  }, [data, dailyMetric]);

  const dailyTotals = useMemo(() => {
    if (!data) return { free: 0, sub: 0 };
    return data.dailyAnalytics.reduce(
      (acc, d) => {
        if (dailyMetric === "users") {
          return { free: acc.free + d.freeUsers, sub: acc.sub + d.subscriptionUsers };
        }
        if (dailyMetric === "minutes") {
          return { free: acc.free + d.freeMinutes, sub: acc.sub + d.subscriptionMinutes };
        }
        if (dailyMetric === "exports") {
          return { free: acc.free + d.freeExports, sub: acc.sub + d.subscriptionExports };
        }
        return { free: acc.free + d.freeProjects, sub: acc.sub + d.subscriptionProjects };
      },
      { free: 0, sub: 0 }
    );
  }, [data, dailyMetric]);

  const revenueChartData: ChartDatum[] = useMemo(() => {
    if (!data) return [];
    const series =
      revenuePeriod === "weekly"
        ? data.revenue.weekly
        : revenuePeriod === "monthly"
          ? data.revenue.monthly
          : data.revenue.daily;
    return series.map((p) => ({
      label: p.label,
      sublabel: p.date || p.weekStart || p.month || p.label,
      a: p.oneTimeInr,
      b: p.subscriptionInr,
      extra: `${p.orders} ${p.orders === 1 ? "order" : "orders"}`,
    }));
  }, [data, revenuePeriod]);

  const handleSaveLimits = async () => {
    if (!limitsDraft || savingLimits) return;
    setSavingLimits(true);
    setLimitsNotice(null);
    try {
      const updated = await updateAdminDailyLimits(limitsDraft);
      setData((prev) =>
        prev
          ? {
              ...prev,
              dailyLimits: {
                ...prev.dailyLimits,
                freeDailyProjectsLimit: updated.freeDailyProjectsLimit,
                freeDailyMinutesLimit: updated.freeDailyMinutesLimit,
                freeDailyExportsLimit: updated.freeDailyExportsLimit,
                subDailyProjectsLimit: updated.subDailyProjectsLimit,
                subDailyMinutesLimit: updated.subDailyMinutesLimit,
                subDailyExportsLimit: updated.subDailyExportsLimit,
                enforceDailyLimits: updated.enforceDailyLimits,
                updatedAt: updated.updatedAt,
                updatedBy: updated.updatedBy,
              },
            }
          : prev
      );
      setLimitsNotice({ type: "ok", text: "Daily usage limits saved" });
      window.setTimeout(() => setLimitsNotice(null), 2600);
    } catch (err) {
      setLimitsNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Could not save limits",
      });
    } finally {
      setSavingLimits(false);
    }
  };

  const handleSaveRule = async (rule: AdminRateLimitRule) => {
    const draft = ruleDrafts[rule.ruleKey];
    if (!draft) return;
    setSavingRuleKey(rule.ruleKey);
    setRuleError(null);
    try {
      const updated = await updateAdminRateLimitRule(rule.ruleKey, draft);
      setData((prev) =>
        prev
          ? {
              ...prev,
              rateLimitRules: prev.rateLimitRules.map((item) =>
                item.ruleKey === rule.ruleKey ? { ...item, ...updated } : item
              ),
            }
          : prev
      );
      setSavedRuleKey(rule.ruleKey);
      window.setTimeout(() => setSavedRuleKey((cur) => (cur === rule.ruleKey ? null : cur)), 2000);
    } catch (err) {
      setRuleError(err instanceof Error ? err.message : "Failed to save rate limit rule");
    } finally {
      setSavingRuleKey(null);
    }
  };

  const handleResetStats = async () => {
    setRuleError(null);
    try {
      await resetAdminRateLimitStats();
      await loadOverview(rangeDays, true);
    } catch (err) {
      setRuleError(err instanceof Error ? err.message : "Failed to reset counters");
    }
  };

  const handlePurgeExpired = async () => {
    setPurging(true);
    setPurgeMsg(null);
    try {
      const res = await purgeExpiredProjectsAdmin();
      setPurgeMsg(`Purged ${res.purgedCount} expired ${res.purgedCount === 1 ? "project" : "projects"}.`);
      await loadOverview(rangeDays, true);
    } catch (err) {
      setPurgeMsg(err instanceof Error ? err.message : "Purge failed");
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100 flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 h-14 border-b border-slate-200/90 dark:border-white/[0.08] bg-white/90 dark:bg-[#08090A]/90 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/projects"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition shrink-0"
            title="Back to Projects"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <Link href="/" className="flex items-center gap-2 font-bold text-sm tracking-tight shrink-0">
            <img
              src="/eternal-draft-icon.png"
              alt="Eternal Draft"
              className="w-5 h-5 rounded-[5px] object-cover shrink-0 shadow-xs dark:shadow-none"
            />
            <span className="hidden sm:inline">
              eternal<span className="text-[#0369A1] dark:text-[#49B0EA]">Draft</span>
            </span>
          </Link>
          <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-md border border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
            <Shield className="w-2.5 h-2.5" />
            ADMIN
          </span>
        </div>

        <div className="flex items-center gap-2">
          {data && (
            <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#111315] p-0.5">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRangeDays(d)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition cursor-pointer ${
                    rangeDays === d
                      ? "bg-white dark:bg-[#1B1F23] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => void loadOverview(rangeDays, true)}
            disabled={loading || refreshing}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] hover:bg-slate-100 dark:hover:bg-[#16191C] text-xs font-medium text-slate-700 dark:text-zinc-300 inline-flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
            title="Refresh metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#0369A1] dark:text-[#49B0EA]" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <ThemeToggle />
          <WorkspaceAvatarMenu />
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        {loading ? (
          <div className="space-y-5 animate-pulse" aria-busy="true">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-28 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] skeleton-shimmer" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="h-72 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] skeleton-shimmer" />
              <div className="h-72 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] skeleton-shimmer" />
            </div>
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto mt-14 rounded-2xl border border-red-500/30 bg-white dark:bg-[#111315] p-7 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                {error.code === "ADMIN_NOT_CONFIGURED"
                  ? "Admin access is not configured"
                  : error.status === 403
                    ? "Admin access required"
                    : "Could not load Admin Panel"}
              </h1>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                {error.message}
              </p>
            </div>
            {error.code === "ADMIN_NOT_CONFIGURED" && (
              <div className="text-left rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] p-3.5 text-[11px] font-mono text-slate-700 dark:text-zinc-300 space-y-1">
                <div className="text-slate-500 dark:text-zinc-500">Add to backend/.env (and Render Env Vars):</div>
                <div className="text-[#0369A1] dark:text-[#49B0EA]">ADMIN_EMAILS=you@yourdomain.com</div>
              </div>
            )}
            <div className="flex items-center justify-center gap-2 pt-1">
              <Link
                href="/projects"
                className="px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#16191C] text-xs font-semibold text-slate-800 dark:text-zinc-200 hover:bg-slate-200 dark:hover:bg-white/10 transition"
              >
                Back to Projects
              </Link>
              <button
                type="button"
                onClick={() => void loadOverview(rangeDays)}
                className="px-4 py-2 rounded-full bg-[#0369A1] dark:bg-[#49B0EA] text-white dark:text-[#05080F] text-xs font-bold hover:opacity-90 transition cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        ) : data ? (
          <>
            {/* Top Heading + Mobile Range */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500">
                  OPERATIONS &amp; ANALYTICS
                </div>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-white mt-0.5">
                  Admin Panel
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex sm:hidden items-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-0.5">
                  {([7, 14, 30] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setRangeDays(d)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition ${
                        rangeDays === d
                          ? "bg-slate-900 text-white dark:bg-[#49B0EA] dark:text-[#05080F]"
                          : "text-slate-500 dark:text-zinc-400"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
                <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">
                  Updated {new Date(data.generatedAt).toLocaleTimeString()}
                </span>
              </div>
            </div>

            {/* Row 1: KPI Bento Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Users */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 shadow-xs dark:shadow-none flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-slate-500 dark:text-zinc-500">
                    TOTAL USERS
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-sky-600/10 border border-sky-600/20 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/30 dark:text-[#49B0EA] flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <div>
                  <div className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {data.users.total.toLocaleString()}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-zinc-300">
                      Free: {data.users.free}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/25 text-[#0369A1] dark:text-[#49B0EA]">
                      Sub: {data.users.subscription}
                    </span>
                    {data.users.oneTimePaid > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                        1x: {data.users.oneTimePaid}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Active Users */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 shadow-xs dark:shadow-none flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-slate-500 dark:text-zinc-500">
                    ACTIVE TODAY (UTC)
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                </div>
                <div>
                  <div className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {data.users.activeToday.toLocaleString()}
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
                    {data.users.activeLast7d} active in last 7 days
                  </div>
                </div>
              </div>

              {/* Revenue */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 shadow-xs dark:shadow-none flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-slate-500 dark:text-zinc-500">
                    REVENUE (30D / MRR)
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <IndianRupee className="w-4 h-4" />
                  </div>
                </div>
                <div>
                  <div className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatInr(data.revenue.summary.monthInr)}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                    <span>Today: {formatInr(data.revenue.summary.todayInr)}</span>
                    <span>·</span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      MRR: {formatInr(data.revenue.summary.estimatedMrrInr)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Health Summary */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 shadow-xs dark:shadow-none flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-slate-500 dark:text-zinc-500">
                    SYSTEM &amp; DATABASE
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border font-mono-label text-[9px] font-bold uppercase ${statusPillClass(
                      data.databaseHealth.status === "down" || data.systemHealth.status === "down"
                        ? "down"
                        : data.databaseHealth.status === "degraded" ||
                            data.systemHealth.status === "degraded"
                          ? "degraded"
                          : "healthy"
                    )}`}
                  >
                    {data.databaseHealth.status === "healthy" && data.systemHealth.status === "healthy"
                      ? "Healthy"
                      : "Attention"}
                  </span>
                </div>
                <div>
                  <div className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {data.databaseHealth.pingMs}
                    <span className="text-base font-medium text-slate-500 dark:text-zinc-400 ml-1">ms</span>
                  </div>
                  <div className="mt-2 text-[11px] font-mono text-slate-500 dark:text-zinc-400 tabular-nums">
                    DB: {data.databaseHealth.dialect} · Up: {formatUptime(data.systemHealth.uptimeSeconds)}
                  </div>
                </div>
              </div>
            </section>

            {/* Row 2: Daily Analytics (Free vs Subscription Plan) */}
            <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 shadow-xs dark:shadow-none space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500">
                    DAILY ANALYTICS · LAST {data.rangeDays} DAYS
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    Free Plan vs Subscription Plan
                  </h2>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#08090A] p-0.5">
                  {(
                    [
                      ["projects", "Projects"],
                      ["users", "Users"],
                      ["minutes", "Minutes"],
                      ["exports", "Exports"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDailyMetric(key)}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                        dailyMetric === key
                          ? "bg-white dark:bg-[#16191C] text-slate-900 dark:text-white shadow-xs"
                          : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <AdminBarChart
                data={dailyChartData}
                mode="grouped"
                labelA="Free Plan"
                labelB="Subscription Plan"
                colorAClass="bg-slate-400 dark:bg-zinc-500"
                colorBClass="bg-[#0369A1] dark:bg-[#49B0EA]"
                formatValue={(v) =>
                  dailyMetric === "minutes" ? `${v.toFixed(1)}m` : String(Math.round(v))
                }
              />

              <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                  <span className="text-slate-600 dark:text-zinc-300">
                    Free total:{" "}
                    <strong className="text-slate-900 dark:text-white">
                      {dailyMetric === "minutes" ? `${dailyTotals.free.toFixed(1)}m` : dailyTotals.free}
                    </strong>
                  </span>
                  <span className="text-slate-600 dark:text-zinc-300">
                    Subscription total:{" "}
                    <strong className="text-[#0369A1] dark:text-[#49B0EA]">
                      {dailyMetric === "minutes" ? `${dailyTotals.sub.toFixed(1)}m` : dailyTotals.sub}
                    </strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {Object.entries(data.users.planBreakdown).map(([plan, count]) => (
                    <span
                      key={plan}
                      className="px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] text-[10px] font-mono text-slate-600 dark:text-zinc-300"
                    >
                      {plan}: {count}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Row 3: Revenue Analytics (Daily / Weekly / Monthly) */}
            <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 shadow-xs dark:shadow-none space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500">
                    REVENUE ANALYTICS · {data.revenue.currency}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    Daily, Weekly &amp; Monthly Revenue
                  </h2>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#08090A] p-0.5">
                  {(
                    [
                      ["daily", "Daily"],
                      ["weekly", "Weekly"],
                      ["monthly", "Monthly"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRevenuePeriod(key)}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                        revenuePeriod === key
                          ? "bg-white dark:bg-[#16191C] text-slate-900 dark:text-white shadow-xs"
                          : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Revenue Summary Strip */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  ["TODAY", formatInr(data.revenue.summary.todayInr)],
                  ["7 DAYS", formatInr(data.revenue.summary.weekInr)],
                  ["30 DAYS", formatInr(data.revenue.summary.monthInr)],
                  ["ALL-TIME", formatInr(data.revenue.summary.allTimeInr)],
                  ["EST. MRR", formatInr(data.revenue.summary.estimatedMrrInr)],
                  ["AVG ORDER", formatInr(data.revenue.summary.avgOrderValueInr)],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] p-3"
                  >
                    <div className="font-mono-label text-[9px] tracking-[0.1em] text-slate-500 dark:text-zinc-500">
                      {label}
                    </div>
                    <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              <AdminBarChart
                data={revenueChartData}
                mode="stacked"
                labelA="One-Time / Add-on"
                labelB="Subscription"
                colorAClass="bg-emerald-500 dark:bg-emerald-400"
                colorBClass="bg-[#0369A1] dark:bg-[#49B0EA]"
                formatValue={(v) => formatInr(v)}
                emptyText="No paid orders recorded yet in this timeframe"
              />

              {/* Breakdown by Plan + Recent Orders */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-slate-200/80 dark:border-white/[0.06]">
                <div className="lg:col-span-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-slate-500 dark:text-zinc-500">
                      BY PLAN
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">
                      {data.revenue.summary.paidOrders} paid · {data.revenue.summary.pendingOrders} pending · {data.revenue.summary.failedOrders} failed
                    </span>
                  </div>
                  {data.revenue.byPlan.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-zinc-500 py-4">
                      No paid plan revenue recorded yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.revenue.byPlan.map((p) => {
                        const pct = progressBarPercent(
                          p.revenueInr,
                          Math.max(1, data.revenue.summary.allTimeInr)
                        );
                        return (
                          <div key={p.planId} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800 dark:text-zinc-200">
                                {p.planName}{" "}
                                <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">
                                  ({p.orders})
                                </span>
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                                {formatInr(p.revenueInr)}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0369A1] dark:bg-[#49B0EA]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 space-y-2.5">
                  <div className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-slate-500 dark:text-zinc-500">
                    RECENT ORDERS
                  </div>
                  {data.revenue.recentOrders.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-zinc-500 py-4">
                      No billing orders yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/[0.06]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-[#08090A] text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                          <tr>
                            <th className="py-2 px-3">Order</th>
                            <th className="py-2 px-3">Plan</th>
                            <th className="py-2 px-3">Mode</th>
                            <th className="py-2 px-3">Amount</th>
                            <th className="py-2 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                          {data.revenue.recentOrders.map((o) => (
                            <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                              <td className="py-2 px-3 font-mono text-[10px] text-slate-500 dark:text-zinc-400">
                                {o.id}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-800 dark:text-zinc-200">
                                {o.planName}
                              </td>
                              <td className="py-2 px-3 text-[11px] text-slate-600 dark:text-zinc-400 capitalize">
                                {o.purchaseMode} · {o.billingCycle}
                              </td>
                              <td className="py-2 px-3 font-mono font-semibold tabular-nums">
                                {formatInr(o.amountInr)}
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono uppercase border ${
                                    o.status === "paid" || o.status === "captured"
                                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                      : o.status === "failed"
                                        ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400"
                                        : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                  }`}
                                >
                                  {o.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Row 4: Daily Usage Limits (Free User & Subscription User) */}
            {limitsDraft && (
              <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 shadow-xs dark:shadow-none space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500">
                      USAGE CONTROLS · RESETS 00:00 UTC
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      Daily Usage Limits
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={limitsDraft.enforceDailyLimits}
                        onChange={(e) =>
                          setLimitsDraft((prev) =>
                            prev ? { ...prev, enforceDailyLimits: e.target.checked } : prev
                          )
                        }
                        className="accent-[#0369A1] dark:accent-[#49B0EA] w-4 h-4 rounded"
                      />
                      Enforce daily caps
                    </label>
                    <button
                      type="button"
                      onClick={handleSaveLimits}
                      disabled={savingLimits}
                      className="px-4 py-2 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#0EA5E9] dark:text-[#05080F] text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-60 cursor-pointer"
                    >
                      {savingLimits ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Save Limits
                    </button>
                  </div>
                </div>

                {limitsNotice && (
                  <div
                    className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
                      limitsNotice.type === "ok"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                    }`}
                  >
                    {limitsNotice.text}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Free User Card */}
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#08090A] p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          Free User Daily Limit
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Applied per free account each UTC day
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-zinc-300">
                        {data.dailyLimits.todayUsage.freeUsersAtCap} at cap
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                          Projects / day
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={limitsDraft.freeDailyProjectsLimit}
                          onChange={(e) =>
                            setLimitsDraft((p) =>
                              p ? { ...p, freeDailyProjectsLimit: Math.max(1, Number(e.target.value) || 1) } : p
                            )
                          }
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#111315] text-sm font-mono tabular-nums focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                        />
                        <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
                          Today: {data.dailyLimits.todayUsage.freeProjects}
                        </div>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                          Minutes / day
                        </span>
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={limitsDraft.freeDailyMinutesLimit}
                          onChange={(e) =>
                            setLimitsDraft((p) =>
                              p ? { ...p, freeDailyMinutesLimit: Math.max(0.5, Number(e.target.value) || 0.5) } : p
                            )
                          }
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#111315] text-sm font-mono tabular-nums focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                        />
                        <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
                          Today: {data.dailyLimits.todayUsage.freeMinutes}m
                        </div>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                          Exports / day
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={limitsDraft.freeDailyExportsLimit}
                          onChange={(e) =>
                            setLimitsDraft((p) =>
                              p ? { ...p, freeDailyExportsLimit: Math.max(1, Number(e.target.value) || 1) } : p
                            )
                          }
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#111315] text-sm font-mono tabular-nums focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                        />
                        <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
                          Today: {data.dailyLimits.todayUsage.freeExports}
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Subscription User Card */}
                  <div className="rounded-xl border border-sky-500/25 dark:border-[#49B0EA]/25 bg-sky-50/40 dark:bg-[#49B0EA]/[0.04] p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          Subscription User Daily Limit
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Applied to active paid &amp; subscription accounts
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sky-500/15 text-[#0369A1] dark:text-[#49B0EA]">
                        {data.dailyLimits.todayUsage.subscriptionUsersAtCap} at cap
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                          Projects / day
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={limitsDraft.subDailyProjectsLimit}
                          onChange={(e) =>
                            setLimitsDraft((p) =>
                              p ? { ...p, subDailyProjectsLimit: Math.max(1, Number(e.target.value) || 1) } : p
                            )
                          }
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#111315] text-sm font-mono tabular-nums focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                        />
                        <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
                          Today: {data.dailyLimits.todayUsage.subscriptionProjects}
                        </div>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                          Minutes / day
                        </span>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={limitsDraft.subDailyMinutesLimit}
                          onChange={(e) =>
                            setLimitsDraft((p) =>
                              p ? { ...p, subDailyMinutesLimit: Math.max(1, Number(e.target.value) || 1) } : p
                            )
                          }
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#111315] text-sm font-mono tabular-nums focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                        />
                        <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
                          Today: {data.dailyLimits.todayUsage.subscriptionMinutes}m
                        </div>
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                          Exports / day
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={limitsDraft.subDailyExportsLimit}
                          onChange={(e) =>
                            setLimitsDraft((p) =>
                              p ? { ...p, subDailyExportsLimit: Math.max(1, Number(e.target.value) || 1) } : p
                            )
                          }
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#111315] text-sm font-mono tabular-nums focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                        />
                        <div className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
                          Today: {data.dailyLimits.todayUsage.subscriptionExports}
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Row 5: Rate Limiting Rules */}
            <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 shadow-xs dark:shadow-none space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500">
                    TRAFFIC PROTECTION
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-[#0369A1] dark:text-[#49B0EA]" />
                    Rate Limiting Rules
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleResetStats}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#08090A] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs font-medium text-slate-700 dark:text-zinc-300 inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset counters
                </button>
              </div>

              {ruleError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
                  {ruleError}
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/[0.06]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#08090A] text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-500">
                    <tr>
                      <th className="py-2.5 px-3.5">Rule</th>
                      <th className="py-2.5 px-3">Enabled</th>
                      <th className="py-2.5 px-3">Max Req</th>
                      <th className="py-2.5 px-3">Window (s)</th>
                      <th className="py-2.5 px-3">Active</th>
                      <th className="py-2.5 px-3">Blocked</th>
                      <th className="py-2.5 px-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                    {data.rateLimitRules.map((rule) => {
                      const draft = ruleDrafts[rule.ruleKey] || {
                        maxRequests: rule.maxRequests,
                        windowSeconds: rule.windowSeconds,
                        enabled: rule.enabled,
                      };
                      const isSavingThis = savingRuleKey === rule.ruleKey;
                      const isSavedThis = savedRuleKey === rule.ruleKey;
                      return (
                        <tr key={rule.ruleKey} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-3 px-3.5 min-w-[180px]">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {rule.label}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-zinc-500 mt-0.5">
                              {rule.description}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="checkbox"
                              checked={draft.enabled}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [rule.ruleKey]: { ...draft, enabled: e.target.checked },
                                }))
                              }
                              aria-label={`Enable ${rule.label}`}
                              className="accent-[#0369A1] dark:accent-[#49B0EA] w-4 h-4 rounded cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min={1}
                              max={100000}
                              value={draft.maxRequests}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [rule.ruleKey]: {
                                    ...draft,
                                    maxRequests: Math.max(1, Number(e.target.value) || 1),
                                  },
                                }))
                              }
                              className="w-20 h-8 px-2 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#08090A] font-mono tabular-nums text-xs focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min={1}
                              max={86400}
                              value={draft.windowSeconds}
                              onChange={(e) =>
                                setRuleDrafts((prev) => ({
                                  ...prev,
                                  [rule.ruleKey]: {
                                    ...draft,
                                    windowSeconds: Math.max(1, Number(e.target.value) || 1),
                                  },
                                }))
                              }
                              className="w-20 h-8 px-2 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#08090A] font-mono tabular-nums text-xs focus:outline-none focus:border-[#0369A1] dark:focus:border-[#49B0EA]"
                            />
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                            {rule.activeClients}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums">
                            <span
                              className={
                                rule.blockedCount > 0
                                  ? "text-red-600 dark:text-red-400 font-semibold"
                                  : "text-slate-500 dark:text-zinc-500"
                              }
                            >
                              {rule.blockedCount}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => void handleSaveRule(rule)}
                              disabled={isSavingThis}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16191C] hover:border-[#0369A1] dark:hover:border-[#49B0EA] text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                            >
                              {isSavingThis ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : isSavedThis ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Save className="w-3 h-3" />
                              )}
                              {isSavedThis ? "Saved" : "Save"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Row 6: System Health & Database Health */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-8">
              {/* System Health */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 shadow-xs dark:shadow-none space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500">
                      INFRASTRUCTURE
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
                      <Server className="w-4 h-4 text-[#0369A1] dark:text-[#49B0EA]" />
                      System Health
                    </h2>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border font-mono-label text-[9px] font-bold uppercase ${statusPillClass(
                      data.systemHealth.status
                    )}`}
                  >
                    {data.systemHealth.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] p-3">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">UPTIME</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white mt-1">
                      {formatUptime(data.systemHealth.uptimeSeconds)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] p-3">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">RUNTIME</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white mt-1 truncate">
                      Py {data.systemHealth.pythonVersion} · {data.systemHealth.cpuCores}c
                    </div>
                  </div>
                </div>

                {/* RAM Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300">
                      <Cpu className="w-3.5 h-3.5" />
                      Memory (RAM)
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                      {data.systemHealth.memory.usedMb} / {data.systemHealth.memory.totalMb} MB (
                      {data.systemHealth.memory.percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        data.systemHealth.memory.percent > 85
                          ? "bg-red-500"
                          : data.systemHealth.memory.percent > 70
                            ? "bg-amber-500"
                            : "bg-[#0369A1] dark:bg-[#49B0EA]"
                      }`}
                      style={{ width: `${Math.min(100, data.systemHealth.memory.percent)}%` }}
                    />
                  </div>
                </div>

                {/* Disk Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300">
                      <HardDrive className="w-3.5 h-3.5" />
                      Disk Storage
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                      {data.systemHealth.disk.usedGb} / {data.systemHealth.disk.totalGb} GB (
                      {data.systemHealth.disk.percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        data.systemHealth.disk.percent > 85
                          ? "bg-red-500"
                          : data.systemHealth.disk.percent > 70
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                      style={{ width: `${Math.min(100, data.systemHealth.disk.percent)}%` }}
                    />
                  </div>
                </div>

                {/* Storage folders */}
                <div className="grid grid-cols-3 gap-2.5 text-[11px] font-mono">
                  {(
                    [
                      ["Uploads", data.systemHealth.storage.uploads],
                      ["Exports", data.systemHealth.storage.exports],
                      ["Temp", data.systemHealth.storage.temp],
                    ] as const
                  ).map(([label, st]) => (
                    <div
                      key={label}
                      className="rounded-lg border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] px-2.5 py-2"
                    >
                      <div className="text-[9px] uppercase text-slate-500 dark:text-zinc-500">
                        {label}
                      </div>
                      <div className="text-slate-900 dark:text-white font-semibold mt-0.5">
                        {st.sizeMb} MB
                      </div>
                      <div className="text-[9px] text-slate-500 dark:text-zinc-500">
                        {st.files} files
                      </div>
                    </div>
                  ))}
                </div>

                {/* Service Flags */}
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200/80 dark:border-white/[0.06]">
                  {[
                    ["FFmpeg", data.systemHealth.ffmpegAvailable],
                    ["Supabase Auth", data.systemHealth.services.supabaseAuth],
                    ["Razorpay", data.systemHealth.services.razorpay],
                    ["Webhook", data.systemHealth.services.razorpayWebhook],
                    ["Gemini", data.systemHealth.services.gemini],
                    ["Groq", data.systemHealth.services.groq],
                    ["OpenAI", data.systemHealth.services.openai],
                  ].map(([name, ok]) => (
                    <span
                      key={String(name)}
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${
                        ok
                          ? "border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-slate-200 bg-slate-100 text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-500"
                      }`}
                    >
                      {ok ? "●" : "○"} {name}
                    </span>
                  ))}
                  <span className="px-2 py-0.5 rounded-full border border-sky-500/25 bg-sky-500/10 text-[#0369A1] dark:text-[#49B0EA] text-[10px] font-mono">
                    Retention: {data.systemHealth.projectRetentionDays}d
                  </span>
                </div>
              </div>

              {/* Database Health */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 shadow-xs dark:shadow-none space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono-label text-[10px] tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-500">
                      PERSISTENCE
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#0369A1] dark:text-[#49B0EA]" />
                      Database Health
                    </h2>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border font-mono-label text-[9px] font-bold uppercase ${statusPillClass(
                      data.databaseHealth.status
                    )}`}
                  >
                    {data.databaseHealth.status}
                  </span>
                </div>

                {data.databaseHealth.ephemeralWarning && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 flex items-start gap-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      Running on local SQLite. On Render Free, container restarts wipe local disk — point{" "}
                      <span className="font-mono font-semibold">DATABASE_URL</span> to PostgreSQL (e.g. Supabase) for durable production storage.
                    </div>
                  </div>
                )}

                {data.databaseHealth.error && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 font-mono">
                    {data.databaseHealth.error}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] p-3">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">DIALECT</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white mt-1 uppercase">
                      {data.databaseHealth.dialect}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] p-3">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">LATENCY</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                      {data.databaseHealth.pingMs} ms
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] p-3">
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-500">SIZE</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                      {data.databaseHealth.sizeMb !== null
                        ? `${data.databaseHealth.sizeMb} MB`
                        : "Managed"}
                    </div>
                  </div>
                </div>

                {/* Table Row Counts */}
                <div className="space-y-2">
                  <div className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-slate-500 dark:text-zinc-500">
                    TABLE ROW COUNTS
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(data.databaseHealth.tables).map(([tbl, count]) => (
                      <div
                        key={tbl}
                        className="rounded-lg border border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#08090A] px-2.5 py-2"
                      >
                        <div className="text-[9px] font-mono text-slate-500 dark:text-zinc-500 truncate" title={tbl}>
                          {tbl}
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {count.toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Expired project cleanup */}
                <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-600 dark:text-zinc-400">
                    Expired projects pending purge:{" "}
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {data.databaseHealth.expiredProjectsPendingPurge}
                    </span>
                    {purgeMsg && (
                      <span className="ml-2 text-emerald-700 dark:text-emerald-400 font-medium">
                        {purgeMsg}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handlePurgeExpired}
                    disabled={purging}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16191C] hover:border-red-500/50 text-[11px] font-semibold text-slate-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    {purging ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    Purge expired
                  </button>
                </div>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
