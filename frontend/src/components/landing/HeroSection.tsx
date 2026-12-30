"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Sparkles,
} from "lucide-react";
import { ApiError, fetchBillingStatus, redeemPromoCode } from "@/lib/api";
import { useUser } from "@/lib/supabase/useUser";

const LAUNCH_CODE = "EDIT";
const PENDING_PROMO_KEY = "eternaldraft:pendingPromo";
const RULER_TICKS = [0, 1, 2, 3, 4, 5];

type PromoState =
  | "idle"
  | "submitting"
  | "guest_saved"
  | "unlocked"
  | "already"
  | "ineligible"
  | "error";

function fmtMin(value: number): string {
  return Number.isInteger(value) ? `${value}.0m` : `${value.toFixed(1)}m`;
}

export const HeroSection: React.FC = () => {
  const user = useUser();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const autoCheckedUserRef = useRef<string | null>(null);

  const [codeInput, setCodeInput] = useState<string>("");
  const [promoState, setPromoState] = useState<PromoState>("idle");
  const [feedback, setFeedback] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [minutesLimit, setMinutesLimit] = useState<number>(2);
  const [minutesUsed, setMinutesUsed] = useState<number>(0);

  const isClaimed = promoState === "unlocked" || promoState === "already";
  const isAboveOffer = promoState === "ineligible";
  const remainingMin = Math.max(0, minutesLimit - minutesUsed);

  const executeRedeem = useCallback(async (raw: string) => {
    const normalized = raw.trim().toUpperCase();
    if (!normalized) {
      setPromoState("error");
      setFeedback(`Enter launch code ${LAUNCH_CODE} to unlock up to 5 free minutes.`);
      return;
    }

    setPromoState("submitting");
    setFeedback("");
    try {
      const res = await redeemPromoCode(normalized);
      setCodeInput(res.code);
      setMinutesLimit(res.minutesLimit);
      setMinutesUsed(res.minutesUsed);
      if (res.ok) {
        setPromoState("unlocked");
      } else if (res.alreadyRedeemed) {
        setPromoState("already");
      } else {
        setPromoState("ineligible");
      }
      setFeedback(res.message);
    } catch (err) {
      setPromoState("error");
      if (err instanceof ApiError) {
        setFeedback(err.message);
      } else {
        setFeedback(`Could not apply code right now. Try again shortly.`);
      }
    }
  }, []);

  useEffect(() => {
    if (!user) {
      autoCheckedUserRef.current = null;
      try {
        const saved = window.localStorage.getItem(PENDING_PROMO_KEY);
        if (saved && saved.trim().toUpperCase() === LAUNCH_CODE) {
          setCodeInput(LAUNCH_CODE);
          setPromoState("guest_saved");
          setFeedback(`Code ${LAUNCH_CODE} saved — sign in to unlock 5 free caption minutes.`);
        }
      } catch {
        // Ignore storage access errors
      }
      return;
    }

    if (autoCheckedUserRef.current === user.id) return;
    autoCheckedUserRef.current = user.id;

    let cancelled = false;
    (async () => {
      try {
        const status = await fetchBillingStatus();
        if (cancelled) return;
        setMinutesLimit(status.minutesLimit);
        setMinutesUsed(status.minutesUsed);

        const redeemed = (status.redeemedPromos ?? []).map((c) => c.toUpperCase());
        if (redeemed.includes(LAUNCH_CODE)) {
          try {
            window.localStorage.removeItem(PENDING_PROMO_KEY);
          } catch {
            // Ignore
          }
          setCodeInput(LAUNCH_CODE);
          setPromoState("already");
          setFeedback(`Code ${LAUNCH_CODE} is already active on your account.`);
          return;
        }

        let pending: string | null = null;
        try {
          pending = window.localStorage.getItem(PENDING_PROMO_KEY);
          if (pending) window.localStorage.removeItem(PENDING_PROMO_KEY);
        } catch {
          pending = null;
        }

        if (status.minutesLimit >= 5) {
          setPromoState("ineligible");
          setFeedback(
            `Your plan already includes ${Number(status.minutesLimit.toFixed(1))} caption minutes (above the 5 min launch offer).`
          );
          return;
        }

        if (pending && pending.trim().toUpperCase() === LAUNCH_CODE) {
          await executeRedeem(LAUNCH_CODE);
        }
      } catch {
        // Silent background check failure — user can still apply manually
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, executeRedeem]);

  const handlePrefillCode = async () => {
    setCodeInput(LAUNCH_CODE);
    if (promoState === "error") {
      setPromoState("idle");
      setFeedback("");
    }
    try {
      await navigator.clipboard.writeText(LAUNCH_CODE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard optional
    }
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = codeInput.trim().toUpperCase();

    if (!normalized) {
      setPromoState("error");
      setFeedback(`Enter launch code ${LAUNCH_CODE} to unlock up to 5 free minutes.`);
      inputRef.current?.focus();
      return;
    }

    if (!user) {
      if (normalized !== LAUNCH_CODE) {
        setPromoState("error");
        setFeedback(`Code not recognized. Try launch code ${LAUNCH_CODE}.`);
        return;
      }
      try {
        window.localStorage.setItem(PENDING_PROMO_KEY, LAUNCH_CODE);
      } catch {
        // Ignore storage errors
      }
      setCodeInput(LAUNCH_CODE);
      setPromoState("guest_saved");
      setFeedback(`Code ${LAUNCH_CODE} saved — sign in to unlock 5 free caption minutes.`);
      return;
    }

    await executeRedeem(normalized);
  };

  return (
    <section className="relative overflow-hidden bg-[#F5F7FA] dark:bg-[#0B0D0F] pt-32 sm:pt-36 pb-16 sm:pb-24 px-4 sm:px-6 border-b border-slate-200/80 dark:border-white/[0.06]">
      {/* Subtle Architectural Hairline Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.04)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.032)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.032)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_20%,transparent_100%)]"
      />

      {/* Quiet Top-Center Ambient Tint (never loud neon) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_55%_55%_at_50%_0%,rgba(3,105,161,0.09),transparent_72%)] dark:bg-[radial-gradient(ellipse_55%_55%_at_50%_0%,rgba(73,176,234,0.12),transparent_72%)]"
      />

      <div className="relative z-10 max-w-5xl mx-auto flex flex-col items-center text-center">
        {/* Minimal Eyebrow Pill */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-slate-200/90 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.03] backdrop-blur-sm text-xs text-slate-600 dark:text-zinc-400 mb-7 shadow-2xs dark:shadow-none">
          <span>Built for</span>
          <strong className="font-semibold text-slate-900 dark:text-white">
            Indian &amp; global creators
          </strong>
          <span className="text-slate-300 dark:text-zinc-600">·</span>
          <span>18 presets</span>
        </div>

        {/* Display Headline with Hand-Drawn Loop + Real NLE Selection Bounding Box */}
        <h1 className="text-[40px] sm:text-[60px] lg:text-[74px] font-bold tracking-[-0.045em] leading-[1.06] text-slate-900 dark:text-[#F4F6F8] mb-6 select-none">
          <span className="inline-flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4">
            <span>Human-Grade</span>
            <span className="relative inline-block px-2 sm:px-3 text-[#0369A1] dark:text-[#49B0EA]">
              <span className="relative z-10">Natural</span>
              {/* Hand-drawn organic ellipse loop */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 100"
                fill="none"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -inset-x-2 -inset-y-1 sm:-inset-x-3 sm:-inset-y-2 w-[calc(100%+16px)] sm:w-[calc(100%+24px)] h-[calc(100%+8px)] sm:h-[calc(100%+16px)] text-[#0369A1]/75 dark:text-[#49B0EA]/80"
              >
                <path
                  d="M28 24C84 6 196 4 236 30C258 45 250 76 198 86C136 98 42 94 14 70C-6 52 12 22 72 16C138 9 218 14 242 42"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </span>

          <br />

          {/* Selection Bounding Box with 4 Square Anchor Handles */}
          <span className="relative inline-block mt-2 sm:mt-3 px-4 sm:px-6 py-1 sm:py-1.5 border border-slate-500/70 dark:border-white/55">
            <span
              aria-hidden="true"
              className="absolute -top-[4px] -left-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span
              aria-hidden="true"
              className="absolute -top-[4px] -right-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-[4px] -left-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-[4px] -right-[4px] w-[7px] h-[7px] bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-600 dark:border-white/80"
            />
            <span>Caption Studio</span>
          </span>
        </h1>

        {/* Concise Subtitle */}
        <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-zinc-400 max-w-xl mb-8">
          Turn raw reels &amp; videos into word-timed captions in{" "}
          <span className="text-slate-800 dark:text-zinc-200 font-medium">
            Telugish, Hinglish &amp; native scripts
          </span>
          , with Auto-Trim silence cuts and crisp 4K MP4 or SRT exports.
        </p>

        {/* Primary Pill CTA */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-14 sm:mb-16">
          <Link
            href="/projects"
            className="h-11 px-7 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-sm font-bold tracking-[-0.01em] inline-flex items-center justify-center transition shadow-sm"
          >
            Open Studio
          </Link>
          <Link
            href="/pricing"
            className="h-11 px-6 rounded-full border border-slate-300 dark:border-white/[0.14] bg-white/80 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] text-sm font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center justify-center transition"
          >
            See plans
          </Link>
        </div>

        {/* New Year 2027 & Launch Offer — Studio Pass Voucher */}
        <div className="w-full max-w-4xl mx-auto">
          <div className="relative rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#141618] overflow-hidden text-left shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_64px_-24px_rgba(0,0,0,0.8)]">
            <div className="grid grid-cols-1 md:grid-cols-[1.24fr_0.96fr]">
              {/* Left Pane: Offer Details & NLE Allowance Ruler */}
              <div className="relative p-5 sm:p-7 flex flex-col justify-between gap-6 border-b md:border-b-0 md:border-r border-dashed border-slate-200 dark:border-white/[0.12] min-w-0">
                {/* Perforated Seam Notches (Desktop) */}
                <span
                  aria-hidden="true"
                  className="hidden md:block z-10 absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-200 dark:border-white/[0.1]"
                />
                <span
                  aria-hidden="true"
                  className="hidden md:block z-10 absolute -bottom-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#F5F7FA] dark:bg-[#0B0D0F] border border-slate-200 dark:border-white/[0.1]"
                />

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-[0.14em] uppercase text-[#0369A1] dark:text-[#49B0EA]">
                      <Sparkles className="w-3.5 h-3.5" />
                      New Year 2027 · Launch Offer
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                        isClaimed
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-zinc-300"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isClaimed
                            ? "bg-emerald-500"
                            : "bg-[#0369A1] dark:bg-[#49B0EA] animate-pulse"
                        }`}
                      />
                      {isClaimed
                        ? "Claimed"
                        : isAboveOffer
                          ? `${Number(minutesLimit.toFixed(1))}m active`
                          : "Limited window"}
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-[26px] font-bold tracking-[-0.03em] leading-[1.15] text-slate-900 dark:text-white">
                    Unlock up to{" "}
                    <span className="text-[#0369A1] dark:text-[#49B0EA]">
                      5 free
                    </span>{" "}
                    caption minutes
                  </h2>
                  <p className="text-[13px] leading-relaxed text-slate-600 dark:text-zinc-400 mt-2 max-w-md">
                    Apply code{" "}
                    <code className="px-1.5 py-0.5 rounded bg-sky-600/10 dark:bg-[#49B0EA]/15 font-mono text-[12px] font-bold text-[#0369A1] dark:text-[#87D2FA] tracking-[0.08em]">
                      {LAUNCH_CODE}
                    </code>{" "}
                    once per account to expand your free Studio caption allowance
                    from 2 min to 5 min.
                  </p>
                </div>

                {/* NLE-Style Allowance Scale (0m → 2m → 5m) */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                    <span className="font-mono uppercase tracking-[0.08em] text-slate-500 dark:text-zinc-500">
                      Caption allowance
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
                      {isClaimed || isAboveOffer
                        ? `${fmtMin(remainingMin)} left / ${fmtMin(minutesLimit)}`
                        : "2.0m → 5.0m (+3.0m)"}
                    </span>
                  </div>

                  <div className="h-8 rounded-lg bg-slate-100 dark:bg-[#0B0D0F] border border-slate-200/90 dark:border-white/[0.08] p-1 flex gap-1">
                    <div className="basis-[40%] rounded-[5px] bg-slate-300/90 dark:bg-white/[0.16] flex items-center justify-center px-2 text-[10px] font-mono font-bold text-slate-700 dark:text-zinc-200 whitespace-nowrap">
                      2m FREE
                    </div>
                    <div
                      className={`basis-[60%] rounded-[5px] flex items-center justify-center px-2 text-[10px] font-mono font-bold whitespace-nowrap transition-colors ${
                        isClaimed
                          ? "bg-[#0369A1] text-white dark:bg-[#49B0EA] dark:text-[#05080F]"
                          : isAboveOffer
                            ? "bg-sky-600/18 dark:bg-[#49B0EA]/20 border border-[#0369A1]/40 dark:border-[#49B0EA]/40 text-[#0369A1] dark:text-[#87D2FA]"
                            : "border border-dashed border-[#0369A1]/50 dark:border-[#49B0EA]/45 bg-[repeating-linear-gradient(-45deg,rgba(3,105,161,0.06),rgba(3,105,161,0.06)_6px,transparent_6px,transparent_12px)] dark:bg-[repeating-linear-gradient(-45deg,rgba(73,176,234,0.09),rgba(73,176,234,0.09)_6px,transparent_6px,transparent_12px)] text-[#0369A1] dark:text-[#87D2FA]"
                      }`}
                    >
                      {isClaimed
                        ? "+3m UNLOCKED"
                        : isAboveOffer
                          ? `PLAN: ${fmtMin(minutesLimit)}`
                          : `+3m · CODE ${LAUNCH_CODE}`}
                    </div>
                  </div>

                  {/* Subtle Tick Ruler */}
                  <div
                    aria-hidden="true"
                    className="mt-1.5 flex items-center justify-between px-0.5 text-[9px] font-mono text-slate-400 dark:text-zinc-500 tabular-nums"
                  >
                    {RULER_TICKS.map((m) => (
                      <span
                        key={m}
                        className={`flex flex-col items-center gap-0.5 ${
                          m === 2 || m === 5
                            ? "text-slate-600 dark:text-zinc-300 font-semibold"
                            : ""
                        }`}
                      >
                        <span
                          className={`w-px ${
                            m === 2 || m === 5
                              ? "h-2 bg-[#0369A1]/70 dark:bg-[#49B0EA]/70"
                              : "h-1 bg-slate-300 dark:bg-white/15"
                          }`}
                        />
                        <span>{m}m</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Pane: Code Entry & Live Redemption */}
              <div className="p-5 sm:p-7 bg-slate-50/75 dark:bg-white/[0.015] flex flex-col justify-center gap-4 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="hero-promo-input"
                    className="text-[10px] font-mono font-bold tracking-[0.14em] uppercase text-slate-500 dark:text-zinc-400"
                  >
                    Promo code
                  </label>
                  {!isClaimed && !isAboveOffer && (
                    <button
                      type="button"
                      onClick={handlePrefillCode}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] hover:border-[#0369A1]/50 dark:hover:border-[#49B0EA]/50 text-[10px] font-mono font-semibold text-slate-700 dark:text-zinc-200 transition cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA]" />
                          <span>Use {LAUNCH_CODE}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="flex items-stretch gap-2">
                  <input
                    ref={inputRef}
                    id="hero-promo-input"
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value.toUpperCase());
                      if (promoState === "error" || promoState === "guest_saved") {
                        setPromoState("idle");
                        setFeedback("");
                      }
                    }}
                    placeholder={LAUNCH_CODE}
                    maxLength={24}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={promoState === "submitting" || isClaimed || isAboveOffer}
                    className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#0B0D0F] text-sm font-mono font-bold tracking-[0.18em] uppercase text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/30 focus:border-[#0369A1] dark:focus:ring-[#49B0EA]/30 dark:focus:border-[#49B0EA] disabled:opacity-65 transition"
                  />
                  <button
                    type="submit"
                    disabled={promoState === "submitting" || isClaimed || isAboveOffer}
                    className={`h-11 px-5 rounded-xl text-sm font-bold tracking-[-0.01em] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition shrink-0 cursor-pointer disabled:cursor-default ${
                      isClaimed
                        ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-[#05080F]"
                        : "bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] disabled:opacity-60"
                    }`}
                  >
                    {promoState === "submitting" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isClaimed ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Applied</span>
                      </>
                    ) : (
                      <span>Apply</span>
                    )}
                  </button>
                </form>

                {/* Contextual Status Area */}
                <div className="min-h-[52px] flex flex-col justify-center">
                  {promoState === "guest_saved" && (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed">
                        {feedback}
                      </p>
                      <Link
                        href="/login?next=/"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0369A1] dark:text-[#49B0EA] hover:underline"
                      >
                        <span>Sign in to claim 5 free minutes</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}

                  {(promoState === "unlocked" || promoState === "already") && (
                    <div className="space-y-2">
                      <p className="flex items-start gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 leading-relaxed">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{feedback}</span>
                      </p>
                      <Link
                        href="/projects"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0369A1] dark:text-[#49B0EA] hover:underline"
                      >
                        <span>Open Studio &amp; upload a video</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}

                  {promoState === "ineligible" && (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                        {feedback}
                      </p>
                      <Link
                        href="/projects"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0369A1] dark:text-[#49B0EA] hover:underline"
                      >
                        <span>Open Studio</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}

                  {promoState === "error" && (
                    <p className="flex items-start gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{feedback}</span>
                    </p>
                  )}

                  {(promoState === "idle" || promoState === "submitting") && (
                    <p className="text-[11px] text-slate-500 dark:text-zinc-500 leading-relaxed">
                      One-time per account · No card required · Works across
                      Telugish, Hinglish &amp; all 18 presets.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Floating Hint Pill Under Voucher */}
          <div className="mt-3 flex items-center justify-end sm:pr-6">
            {isClaimed ? (
              <Link
                href="/projects"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-500/30 bg-white/90 dark:bg-[#141618] text-[11px] font-medium text-emerald-700 dark:text-emerald-300 shadow-2xs dark:shadow-none hover:border-emerald-500/50 transition"
              >
                <Check className="w-3 h-3" />
                <span>{fmtMin(minutesLimit)} allowance ready · Open Studio</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handlePrefillCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white/90 dark:bg-[#141618] hover:border-[#0369A1]/40 dark:hover:border-[#49B0EA]/40 text-[11px] font-medium text-slate-600 dark:text-zinc-300 shadow-2xs dark:shadow-none transition cursor-pointer"
              >
                <ArrowUp className="w-3 h-3 text-[#0369A1] dark:text-[#49B0EA]" />
                <span>
                  Click to prefill code{" "}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {LAUNCH_CODE}
                  </strong>{" "}
                  · 2 min → 5 min
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export const HeroSectionMemo = React.memo(HeroSection);
