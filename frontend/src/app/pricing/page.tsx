"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Scissors,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { MarketingNavbar } from "@/components/MarketingNavbar";
import { Footer } from "@/components/Footer";
import { PricingPromoBar } from "@/components/PricingPromoBar";
import { InstagramPromoPoster } from "@/components/landing/InstagramPromoPoster";
import {
  ApiError,
  cancelBillingSubscription,
  createBillingCheckout,
  fetchBillingPlans,
  fetchBillingStatus,
  verifyBillingPayment,
} from "@/lib/api";
import { loadRazorpayScript } from "@/lib/razorpay";
import { useUser } from "@/lib/supabase/useUser";
import {
  BillingCatalogResponse,
  BillingCycle,
  BillingStatusResponse,
  PlanId,
  PurchaseMode,
} from "@/lib/types";

interface TierDisplay {
  id: PlanId;
  name: string;
  tagline: string;
  description: string;
  monthlyInr: number;
  yearlyInr: number;
  onceInr: number | null;
  features: string[];
  popular?: boolean;
  supportsOnce?: boolean;
  headingClass: string;
}

const FALLBACK_ENTRY_TIERS: TierDisplay[] = [
  {
    id: "free",
    name: "Free",
    tagline: "try it, no card, no clock.",
    description: "Sign in and start captioning. Your minutes never expire.",
    monthlyInr: 0,
    yearlyInr: 0,
    onceInr: 0,
    features: [
      "2 caption minutes — yours forever",
      "Every caption template & animation",
      "2 Auto Trim minutes",
      "18 language presets · 82 fonts",
      "720p exports (watermarked)",
    ],
    headingClass: "text-slate-900 dark:text-white",
  },
  {
    id: "feel_it",
    name: "Feel It",
    tagline: "taste everything, once.",
    description: "The full experience for less than a chai. Once per account.",
    monthlyInr: 0,
    yearlyInr: 0,
    onceInr: 9,
    features: [
      "3 caption minutes",
      "3 watermark-free exports",
      "1080p HD",
      "1 device / session",
      "Email support",
    ],
    headingClass: "text-[#0369A1] dark:text-[#49B0EA]",
  },
  {
    id: "week_pass",
    name: "Week Pass",
    tagline: "one project, one week.",
    description: "Pay once. No auto-renew, no mandate.",
    monthlyInr: 0,
    yearlyInr: 0,
    onceInr: 49,
    features: [
      "15 caption minutes",
      "SRT export",
      "Clean 1080p exports",
      "1 device / session",
      "Email support",
    ],
    headingClass: "text-cyan-700 dark:text-cyan-300",
  },
];

const FALLBACK_RECURRING_TIERS: TierDisplay[] = [
  {
    id: "editor",
    name: "Editor",
    tagline: "No lock-in — cancel anytime",
    description: "Everything a weekly creator needs",
    monthlyInr: 149,
    yearlyInr: 1490,
    onceInr: 149,
    popular: true,
    supportsOnce: true,
    features: [
      "90 caption minutes / month",
      "30 Auto Trim minutes",
      "Clean 1080p · 60fps exports",
      "10 custom fonts",
      "SRT export",
      "2 devices / sessions",
      "Email support",
    ],
    headingClass: "text-[#0369A1] dark:text-[#49B0EA]",
  },
  {
    id: "editor_pro",
    name: "Editor Pro",
    tagline: "No lock-in — cancel anytime",
    description: "Built for long-form volume",
    monthlyInr: 299,
    yearlyInr: 2990,
    onceInr: 299,
    supportsOnce: true,
    features: [
      "4 hours of captions / month",
      "90 Auto Trim minutes",
      "4K + 2K export",
      "20 custom fonts",
      "SRT export",
      "3 devices / sessions",
      "First access to new features",
      "Priority support chat",
    ],
    headingClass: "text-violet-700 dark:text-violet-400",
  },
  {
    id: "editor_max",
    name: "Editor MAX",
    tagline: "No lock-in — cancel anytime",
    description: "The whole studio, one seat price",
    monthlyInr: 599,
    yearlyInr: 5990,
    onceInr: null,
    supportsOnce: false,
    features: [
      "10 hours of captions / month",
      "220 Auto Trim minutes",
      "4K · 60fps export",
      "40 custom fonts",
      "SRT export",
      "5 devices / sessions",
      "First access to new features",
      "Priority support chat",
    ],
    headingClass: "text-amber-700 dark:text-amber-400",
  },
];

const PLAN_LABELS: Record<string, string> = {
  free: "Free",
  feel_it: "Feel It",
  week_pass: "Week Pass",
  editor: "Editor",
  editor_pro: "Editor Pro",
  editor_max: "Editor MAX",
  autotrim_120: "Auto Trim +120 min",
};

const PLAN_ENV_KEYS: Record<string, string> = {
  editor: "EDITOR",
  editor_pro: "PRO",
  editor_max: "MAX",
};

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

interface PendingSetupModal {
  planId: PlanId;
  planName: string;
  amountInr: number;
  purchaseMode: PurchaseMode;
  billingCycle: BillingCycle;
  reason: string;
  needsPlanId?: boolean;
}

export default function PricingPage() {
  const router = useRouter();
  const user = useUser();

  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [catalog, setCatalog] = useState<BillingCatalogResponse | null>(null);
  const [billingStatus, setBillingStatus] = useState<BillingStatusResponse | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [setupModal, setSetupModal] = useState<PendingSetupModal | null>(null);

  const loadCatalog = useCallback(() => {
    fetchBillingPlans()
      .then((res) => setCatalog(res))
      .catch(() => {
        // Keep local fallback ladder rendered if backend is temporarily offline
      });
  }, []);

  const loadStatus = useCallback(() => {
    if (!user) {
      setBillingStatus(null);
      return;
    }
    fetchBillingStatus()
      .then((res) => setBillingStatus(res))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!setupModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSetupModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setupModal]);

  const entryTiers = useMemo<TierDisplay[]>(() => {
    if (!catalog) return FALLBACK_ENTRY_TIERS;
    const byId = new Map(catalog.plans.map((p) => [p.id, p]));
    return FALLBACK_ENTRY_TIERS.map((fb) => {
      const remote = byId.get(fb.id);
      if (!remote) return fb;
      return {
        ...fb,
        name: remote.name,
        tagline: remote.tagline || fb.tagline,
        description: remote.description || fb.description,
        onceInr: remote.onceInr,
        features: remote.features.length ? remote.features : fb.features,
      };
    });
  }, [catalog]);

  const recurringTiers = useMemo<TierDisplay[]>(() => {
    if (!catalog) return FALLBACK_RECURRING_TIERS;
    const byId = new Map(catalog.plans.map((p) => [p.id, p]));
    return FALLBACK_RECURRING_TIERS.map((fb) => {
      const remote = byId.get(fb.id);
      if (!remote) return fb;
      return {
        ...fb,
        name: remote.name,
        description: remote.description || fb.description,
        monthlyInr: remote.monthlyInr,
        yearlyInr: remote.yearlyInr,
        onceInr: remote.onceInr,
        supportsOnce: remote.supportsOnce,
        features: remote.features.length ? remote.features : fb.features,
      };
    });
  }, [catalog]);

  const addonPrice = useMemo(() => {
    const addon = catalog?.plans.find((p) => p.id === "autotrim_120");
    return addon?.onceInr ?? 29;
  }, [catalog]);

  const handleCheckout = async (
    planId: Exclude<PlanId, "free">,
    purchaseMode: PurchaseMode,
    billingCycle: BillingCycle,
    displayName: string,
    amountInr: number
  ) => {
    setBanner(null);
    if (!user) {
      router.push("/login?next=/pricing");
      return;
    }

    const actionKey = `${planId}:${purchaseMode}:${billingCycle}`;
    setBusyKey(actionKey);

    try {
      const session = await createBillingCheckout({
        planId,
        purchaseMode,
        billingCycle,
      });

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setBanner({
          kind: "error",
          text: "Could not load Razorpay Checkout script. Check your internet connection or ad blocker.",
        });
        return;
      }

      const checkoutKey = session.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
      if (!checkoutKey) {
        setBanner({
          kind: "error",
          text: "Razorpay public key ID is missing. Set NEXT_PUBLIC_RAZORPAY_KEY_ID or backend RAZORPAY_KEY_ID.",
        });
        return;
      }

      const isDark = document.documentElement.classList.contains("dark");
      const rzp = new window.Razorpay({
        key: checkoutKey,
        amount: session.mode === "order" ? session.amountPaise : undefined,
        currency: session.mode === "order" ? session.currency : undefined,
        name: "eternalDraft",
        description: session.description,
        order_id: session.mode === "order" ? session.razorpayOrderId : undefined,
        subscription_id:
          session.mode === "subscription" ? session.razorpaySubscriptionId : undefined,
        prefill: session.prefillEmail ? { email: session.prefillEmail } : undefined,
        theme: { color: isDark ? "#49B0EA" : "#0369A1" },
        handler: async (resp) => {
          try {
            const updated = await verifyBillingPayment({
              orderRecordId: session.orderRecordId,
              razorpayOrderId: resp.razorpay_order_id ?? session.razorpayOrderId,
              razorpaySubscriptionId:
                resp.razorpay_subscription_id ?? session.razorpaySubscriptionId,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setBillingStatus(updated);
            setBanner({
              kind: "success",
              text: `${displayName} activated! Your updated minutes and limits are ready in the studio.`,
            });
          } catch (err) {
            setBanner({
              kind: "error",
              text:
                err instanceof Error
                  ? err.message
                  : "Payment succeeded, but verification is still pending. Please refresh in a moment.",
            });
          } finally {
            setBusyKey(null);
          }
        },
        modal: {
          ondismiss: () => setBusyKey(null),
        },
      });

      rzp.on("payment.failed", (evt) => {
        setBusyKey(null);
        setBanner({
          kind: "error",
          text: evt?.error?.description || "Payment was not completed. No charges were made.",
        });
      });

      rzp.open();
    } catch (err) {
      setBusyKey(null);
      if (err instanceof ApiError) {
        if (err.code === "RAZORPAY_NOT_CONFIGURED") {
          setSetupModal({
            planId,
            planName: displayName,
            amountInr,
            purchaseMode,
            billingCycle,
            reason: err.message,
          });
          return;
        }
        if (err.code === "RAZORPAY_PLAN_NOT_CONFIGURED") {
          setSetupModal({
            planId,
            planName: displayName,
            amountInr,
            purchaseMode,
            billingCycle,
            reason: err.message,
            needsPlanId: true,
          });
          return;
        }
        setBanner({ kind: "error", text: err.message });
        return;
      }
      setSetupModal({
        planId,
        planName: displayName,
        amountInr,
        purchaseMode,
        billingCycle,
        reason:
          "The billing backend is currently unreachable. Start the FastAPI server and configure Razorpay keys in backend/.env to enable live checkout.",
      });
    }
  };

  const handleCancelSubscription = async () => {
    setCancelling(true);
    setBanner(null);
    try {
      const updated = await cancelBillingSubscription();
      setBillingStatus(updated);
      setBanner({
        kind: "success",
        text: "Auto-renew cancelled. Your plan stays active until the end of the current paid period.",
      });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not cancel subscription.",
      });
    } finally {
      setCancelling(false);
    }
  };

  const freeTier = entryTiers[0];
  const feelItTier = entryTiers[1];
  const weekPassTier = entryTiers[2];

  const isRecurringLoading = (id: PlanId, mode: PurchaseMode) =>
    busyKey === `${id}:${mode}:${cycle}`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F9] dark:bg-[#08090A] text-slate-900 dark:text-zinc-100">
      <MarketingNavbar active="pricing" />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-28 sm:pt-32 pb-12">
        {/* Header Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-[-0.045em] leading-none text-slate-900 dark:text-white">
            Plans<span className="text-[#0369A1] dark:text-[#49B0EA]">.</span>
          </h1>
          <div className="md:text-right space-y-1.5">
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-zinc-400 leading-snug">
              Choose a plan that fits how you create.
              <br />
              Cancel anytime.
            </p>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0369A1] dark:text-[#49B0EA] hover:underline underline-offset-4"
            >
              <span>Start free — 2 caption minutes, yours forever</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Status / Feedback Banner */}
        {banner && (
          <div
            role="status"
            className={`mb-6 rounded-2xl border px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3 ${
              banner.kind === "success"
                ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/35 dark:text-emerald-300"
                : "border-red-600/30 bg-red-500/10 text-red-800 dark:border-red-500/35 dark:text-red-300"
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.kind === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <X className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Account Usage Summary */}
        {user && billingStatus && (
          <div className="mb-6 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs dark:shadow-none">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono-label text-[10px] uppercase tracking-[0.12em] text-slate-500 dark:text-zinc-500">
                  CURRENT PLAN
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]">
                  {PLAN_LABELS[billingStatus.planId] ?? billingStatus.planId}
                </span>
                {billingStatus.subscriptionStatus === "active" && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
                    Auto-renew on
                  </span>
                )}
                {billingStatus.subscriptionStatus === "cancelled" && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300">
                    Ends at cycle end
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-400 font-mono tabular-nums">
                Captions: {billingStatus.minutesUsed.toFixed(1)} /{" "}
                {billingStatus.minutesLimit.toFixed(0)} min · Auto Trim:{" "}
                {billingStatus.autoTrimUsed.toFixed(1)} /{" "}
                {(billingStatus.autoTrimLimit + billingStatus.autoTrimBonus).toFixed(0)} min
                {billingStatus.autoTrimBonus > 0
                  ? ` (incl. +${billingStatus.autoTrimBonus.toFixed(0)} bonus)`
                  : ""}
              </p>
            </div>

            {billingStatus.subscriptionStatus === "active" && (
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelSubscription}
                className="h-9 px-4 rounded-full border border-slate-300 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/5 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition disabled:opacity-60 shrink-0 cursor-pointer"
              >
                {cancelling ? "Cancelling..." : "Cancel auto-renew"}
              </button>
            )}
          </div>
        )}

        {/* Stacked One-Time & Entry Cards */}
        <div className="space-y-4 mb-12">
          {/* Card 1: Free */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs dark:shadow-none">
            <div className="space-y-3 min-w-0">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {freeTier.name}{" "}
                  <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">
                    — {freeTier.tagline}
                  </span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
                  {freeTier.description}
                </p>
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700 dark:text-zinc-300">
                {freeTier.features.map((feat) => (
                  <li key={feat} className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  ₹0
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-500">forever</span>
              </div>
              <Link
                href="/projects"
                className="h-10 px-5 rounded-full border border-slate-300 dark:border-white/15 bg-white dark:bg-[#16191C] hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-slate-900 dark:text-white inline-flex items-center justify-center transition whitespace-nowrap"
              >
                Open the app
              </Link>
            </div>
          </div>

          {/* Card 2: Feel It (Highlighted) */}
          <div className="rounded-2xl border border-[#0284C7]/40 dark:border-[#49B0EA]/40 bg-sky-50/90 dark:bg-[#49B0EA]/[0.09] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_12px_32px_rgba(3,105,161,0.08)] dark:shadow-[0_14px_38px_rgba(73,176,234,0.08)]">
            <div className="space-y-3 min-w-0">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[#0369A1] dark:text-[#87D2FA]">
                  {feelItTier.name}{" "}
                  <span className="font-serif-italic font-normal text-[#0369A1] dark:text-[#49B0EA]">
                    — {feelItTier.tagline}
                  </span>
                </h2>
                <p className="text-xs text-slate-700 dark:text-zinc-300 mt-1">
                  {feelItTier.description}
                </p>
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-800 dark:text-zinc-200">
                {feelItTier.features.map((feat) => (
                  <li key={feat} className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {formatInr(feelItTier.onceInr ?? 9)}
                </span>
                <span className="text-xs text-slate-600 dark:text-zinc-400">once</span>
              </div>
              <button
                type="button"
                disabled={
                  Boolean(billingStatus?.feelItUsed) ||
                  busyKey === "feel_it:once:once"
                }
                onClick={() =>
                  handleCheckout(
                    "feel_it",
                    "once",
                    "once",
                    feelItTier.name,
                    feelItTier.onceInr ?? 9
                  )
                }
                className="h-10 px-6 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer shadow-sm"
              >
                {busyKey === "feel_it:once:once" && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>{billingStatus?.feelItUsed ? "Claimed" : "Feel It"}</span>
              </button>
            </div>
          </div>

          {/* Card 3: Week Pass */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs dark:shadow-none">
            <div className="space-y-3 min-w-0">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-cyan-700 dark:text-cyan-300">
                  {weekPassTier.name}{" "}
                  <span className="font-serif-italic font-normal text-cyan-700 dark:text-cyan-300">
                    — {weekPassTier.tagline}
                  </span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
                  {weekPassTier.description}
                </p>
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700 dark:text-zinc-300">
                {weekPassTier.features.map((feat) => (
                  <li key={feat} className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-cyan-600/12 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-300 flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {formatInr(weekPassTier.onceInr ?? 49)}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-500">once</span>
              </div>
              <button
                type="button"
                disabled={busyKey === "week_pass:once:once"}
                onClick={() =>
                  handleCheckout(
                    "week_pass",
                    "once",
                    "once",
                    weekPassTier.name,
                    weekPassTier.onceInr ?? 49
                  )
                }
                className="h-10 px-5 rounded-full border border-slate-300 dark:border-white/15 bg-white dark:bg-[#16191C] hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-slate-900 dark:text-white inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                {busyKey === "week_pass:once:once" && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Get Week Pass</span>
              </button>
            </div>
          </div>
        </div>

        {/* Recurring Plans Header + Monthly/Yearly Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white">
            Recurring plans
          </h2>

          <div
            role="group"
            aria-label="Billing frequency"
            className="inline-flex items-center rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-1 self-start sm:self-auto shadow-xs dark:shadow-none"
          >
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                cycle === "monthly"
                  ? "bg-slate-100 text-slate-900 shadow-xs dark:bg-[#1C2128] dark:text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle("yearly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer ${
                cycle === "yearly"
                  ? "bg-slate-100 text-slate-900 shadow-xs dark:bg-[#1C2128] dark:text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              }`}
            >
              <span>Yearly</span>
              <span className="font-mono-label text-[9px] font-bold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA]">
                2 MONTHS FREE
              </span>
            </button>
          </div>
        </div>

        {/* 3-Column Recurring Plans Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
          {recurringTiers.map((tier) => {
            const displayPrice = cycle === "yearly" ? tier.yearlyInr : tier.monthlyInr;
            const monthlyEq = Math.round(tier.yearlyInr / 12);
            const subBusy = isRecurringLoading(tier.id, "subscription");
            const onceBusy = isRecurringLoading(tier.id, "once");
            const isCurrent =
              billingStatus?.planId === tier.id &&
              billingStatus?.subscriptionStatus === "active";

            return (
              <div
                key={tier.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between bg-white dark:bg-[#111315] transition shadow-xs dark:shadow-none ${
                  tier.popular
                    ? "border-[#0284C7]/60 dark:border-[#49B0EA]/55 ring-1 ring-[#0284C7]/15 dark:ring-[#49B0EA]/20"
                    : "border-slate-200 dark:border-white/[0.08]"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <h3 className={`text-lg font-bold tracking-tight ${tier.headingClass}`}>
                      {tier.name}
                    </h3>
                    {tier.popular && (
                      <span className="inline-flex items-center gap-1 font-mono-label text-[9px] font-bold uppercase tracking-[0.06em] px-2 py-0.5 rounded-full bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F]">
                        <Sparkles className="w-2.5 h-2.5" />
                        POPULAR
                      </span>
                    )}
                    {isCurrent && (
                      <span className="font-mono-label text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-zinc-500">{tier.tagline}</p>
                  <p className="text-xs text-slate-700 dark:text-zinc-300 mt-0.5">
                    {tier.description}
                  </p>

                  <div className="mt-5 pb-5 border-b border-slate-200/80 dark:border-white/[0.06]">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl font-bold tracking-[-0.03em] text-slate-900 dark:text-white tabular-nums">
                        {formatInr(displayPrice)}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-zinc-500">
                        /{cycle === "yearly" ? "year" : "month"}
                      </span>
                    </div>
                    {cycle === "yearly" && (
                      <p className="text-[11px] font-medium text-[#0369A1] dark:text-[#49B0EA] mt-1">
                        {formatInr(monthlyEq)}/mo effective · save {formatInr(tier.monthlyInr * 2)}
                      </p>
                    )}
                  </div>

                  <ul className="py-5 space-y-2.5 text-xs text-slate-700 dark:text-zinc-300">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <span className="mt-0.5 w-4 h-4 rounded-full bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="pt-4 space-y-2.5">
                  <div className="relative pt-2">
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 z-10 px-2.5 py-0.5 rounded-full bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F] font-mono-label text-[9px] font-bold uppercase tracking-[0.06em] whitespace-nowrap">
                      MANY PREFER THIS
                    </span>
                    <button
                      type="button"
                      disabled={subBusy || isCurrent}
                      onClick={() =>
                        handleCheckout(
                          tier.id as Exclude<PlanId, "free">,
                          "subscription",
                          cycle,
                          tier.name,
                          displayPrice
                        )
                      }
                      className="w-full h-11 rounded-xl border border-[#0284C7]/55 dark:border-[#49B0EA]/55 bg-sky-600/10 hover:bg-sky-600/18 dark:bg-[#49B0EA]/14 dark:hover:bg-[#49B0EA]/22 text-xs font-bold text-[#0369A1] dark:text-[#87D2FA] flex items-center justify-center gap-1.5 transition disabled:opacity-55 cursor-pointer"
                    >
                      {subBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>
                        {isCurrent ? "Current active plan" : "Subscribe — cancel anytime"}
                      </span>
                    </button>
                  </div>

                  {tier.supportsOnce && (
                    <button
                      type="button"
                      disabled={onceBusy}
                      onClick={() =>
                        handleCheckout(
                          tier.id as Exclude<PlanId, "free">,
                          "once",
                          cycle,
                          tier.name,
                          displayPrice
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 hover:bg-slate-100 dark:bg-[#0B0D0F] dark:hover:bg-[#16191C] py-2.5 px-3 flex flex-col items-center justify-center transition disabled:opacity-60 cursor-pointer"
                    >
                      <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                        {onceBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>
                          Buy once — {cycle === "yearly" ? "1 year" : "1 month"} ·{" "}
                          {formatInr(displayPrice)}
                        </span>
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-zinc-500 mt-0.5">
                        one-time payment · no auto-renew · no mandate
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Auto Trim Add-on Top-Up Bar */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 shadow-xs dark:shadow-none">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-600/12 border border-sky-600/20 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/25 dark:text-[#49B0EA] flex items-center justify-center shrink-0">
              <Scissors className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Auto Trim +120 min
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Top-up pack for heavy trimmers — the minutes{" "}
                <span className="font-semibold text-slate-900 dark:text-zinc-200">
                  never expire
                </span>{" "}
                and stack with your plan.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busyKey === "autotrim_120:addon:once"}
            onClick={() =>
              handleCheckout(
                "autotrim_120",
                "addon",
                "once",
                "Auto Trim +120 min",
                addonPrice
              )
            }
            className="h-10 px-5 rounded-full border border-slate-300 dark:border-white/15 bg-white dark:bg-[#16191C] hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-slate-900 dark:text-white inline-flex items-center justify-center gap-1.5 transition shrink-0 whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            {busyKey === "autotrim_120:addon:once" && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            )}
            <span>Add — {formatInr(addonPrice)}</span>
          </button>
        </div>

        {/* Promo Code Redemption Bar */}
        <PricingPromoBar
          onRedeemed={(updated) => setBillingStatus(updated)}
          className="mb-8"
        />

        {/* Instagram Follow Promo Poster */}
        <InstagramPromoPoster contained={false} className="mb-10" />

        {/* Fine Print */}
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500 max-w-3xl">
          Prices include GST where applicable. Subscriptions can be cancelled anytime and stay
          active until the end of the paid period. Caption minutes are counted by the audio
          duration you transcribe. Payments are processed by Razorpay — we never see your card
          or UPI details.
        </p>
      </main>

      {/* Razorpay Setup Notice Modal */}
      {setupModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/40 dark:bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSetupModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111315] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-600/12 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:text-[#49B0EA] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {setupModal.planName} · {formatInr(setupModal.amountInr)}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                    {setupModal.purchaseMode === "subscription"
                      ? `Recurring ${setupModal.billingCycle} subscription`
                      : setupModal.purchaseMode === "addon"
                        ? "One-time top-up pack"
                        : "One-time payment"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSetupModal(null)}
                aria-label="Close notice"
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
              {setupModal.reason}
            </p>

            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#08090A] p-3.5 text-[11px] font-mono text-slate-700 dark:text-zinc-300 space-y-1">
              <div className="text-slate-500 dark:text-zinc-500"># backend/.env</div>
              <div>RAZORPAY_KEY_ID=rzp_test_...</div>
              <div>RAZORPAY_KEY_SECRET=...</div>
              <div>RAZORPAY_WEBHOOK_SECRET=...</div>
              {setupModal.needsPlanId && (
                <div className="text-[#0369A1] dark:text-[#49B0EA]">
                  RAZORPAY_PLAN_{PLAN_ENV_KEYS[setupModal.planId] ?? "EDITOR"}_
                  {setupModal.billingCycle.toUpperCase()}=plan_...
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Link
                href="/projects"
                className="h-9 px-4 rounded-full border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center hover:bg-slate-100 dark:hover:bg-white/5 transition"
              >
                Open Studio Free
              </Link>
              <button
                type="button"
                onClick={() => setSetupModal(null)}
                className="h-9 px-5 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-xs font-bold transition cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
