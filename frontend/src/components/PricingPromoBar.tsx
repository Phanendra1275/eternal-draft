"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Loader2, Tag, X } from "lucide-react";
import { ApiError, fetchBillingStatus, redeemPromoCode } from "@/lib/api";
import { useUser } from "@/lib/supabase/useUser";
import { BillingStatusResponse } from "@/lib/types";

const PENDING_PROMO_KEY = "eternaldraft:pendingPromo";
const INSTAGRAM_URL =
  "https://www.instagram.com/eternal_draft?jplx=MWFydjBwcDk2YWdmNg==";

interface PricingPromoBarProps {
  onRedeemed?: (updated: BillingStatusResponse) => void;
  className?: string;
}

export const PricingPromoBar: React.FC<PricingPromoBarProps> = ({
  onRedeemed,
  className = "",
}) => {
  const user = useUser();
  const autoAttemptedRef = useRef<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "success" | "info" | "error" | "guest";
    text: string;
  } | null>(null);

  const applyCode = useCallback(
    async (raw: string) => {
      const normalized = raw.trim().toUpperCase();
      if (!normalized) {
        setNotice({
          kind: "error",
          text: "Enter your promo code from @eternal_draft on Instagram.",
        });
        return;
      }
      setBusy(true);
      setNotice(null);
      try {
        const res = await redeemPromoCode(normalized);
        setCode(res.code);
        if (res.ok) {
          setNotice({ kind: "success", text: res.message });
          if (onRedeemed) {
            fetchBillingStatus()
              .then(onRedeemed)
              .catch(() => {});
          }
        } else {
          setNotice({ kind: "info", text: res.message });
        }
      } catch (err) {
        setNotice({
          kind: "error",
          text:
            err instanceof ApiError
              ? err.message
              : "Could not apply promo code right now.",
        });
      } finally {
        setBusy(false);
      }
    },
    [onRedeemed]
  );

  useEffect(() => {
    if (!user) {
      autoAttemptedRef.current = null;
      return;
    }
    if (autoAttemptedRef.current === user.id) return;
    autoAttemptedRef.current = user.id;

    let pending: string | null = null;
    try {
      pending = window.localStorage.getItem(PENDING_PROMO_KEY);
      if (pending) window.localStorage.removeItem(PENDING_PROMO_KEY);
    } catch {
      pending = null;
    }
    if (pending && pending.trim()) {
      setCode(pending.trim().toUpperCase());
      applyCode(pending);
    }
  }, [user, applyCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setNotice({
        kind: "error",
        text: "Enter your promo code from @eternal_draft on Instagram.",
      });
      return;
    }
    if (!user) {
      try {
        window.localStorage.setItem(PENDING_PROMO_KEY, normalized);
      } catch {
        // Ignore storage errors
      }
      setNotice({
        kind: "guest",
        text: "Code saved — sign in to verify and unlock up to 5 free caption minutes.",
      });
      return;
    }
    applyCode(normalized);
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111315] p-4 sm:p-5 shadow-xs dark:shadow-none ${className}`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-600/12 border border-sky-600/20 text-[#0369A1] dark:bg-[#49B0EA]/15 dark:border-[#49B0EA]/25 dark:text-[#49B0EA] flex items-center justify-center shrink-0">
            <Tag className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Have a promo code?
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Follow{" "}
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0369A1] dark:text-[#49B0EA] hover:underline"
              >
                @eternal_draft
              </a>{" "}
              on Instagram to unlock up to 5 free caption minutes.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex items-stretch gap-2 shrink-0 w-full md:w-auto">
          <input
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              if (notice) setNotice(null);
            }}
            placeholder="ENTER CODE"
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            className="flex-1 md:w-44 min-w-0 h-10 px-3.5 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#0B0D0F] text-xs font-mono font-bold tracking-[0.14em] uppercase text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/30 dark:focus:ring-[#49B0EA]/30"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-10 px-5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-[#49B0EA] dark:hover:bg-[#87D2FA] dark:text-[#05080F] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition shrink-0 cursor-pointer disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Apply"}
          </button>
        </form>
      </div>

      {notice && (
        <div
          className={`mt-3 pt-3 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs ${
            notice.kind === "success"
              ? "text-emerald-700 dark:text-emerald-300"
              : notice.kind === "error"
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-700 dark:text-zinc-300"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {notice.kind === "success" ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : notice.kind === "error" ? (
              <X className="w-3.5 h-3.5 shrink-0" />
            ) : null}
            <span>{notice.text}</span>
          </span>
          {notice.kind === "guest" && (
            <Link
              href="/login?next=/pricing"
              className="inline-flex items-center gap-1 font-bold text-[#0369A1] dark:text-[#49B0EA] hover:underline"
            >
              <span>Sign in to apply</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
};
