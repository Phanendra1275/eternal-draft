"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { DEFAULT_AFTER_LOGIN } from "@/lib/safeNext";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

const COPY: Record<AuthMode, { title: string; accent: string; sub: string; submit: string }> = {
  login: {
    title: "Welcome",
    accent: "back.",
    sub: "Sign in to open your projects.",
    submit: "Sign in",
  },
  signup: {
    title: "Create your",
    accent: "account.",
    sub: "Free during Public Beta.",
    submit: "Create account",
  },
  forgot: {
    title: "Reset your",
    accent: "password.",
    sub: "We'll email you a link to choose a new one.",
    submit: "Send reset link",
  },
  reset: {
    title: "Choose a new",
    accent: "password.",
    sub: "You'll use it the next time you sign in.",
    submit: "Update password",
  },
};

const INPUT_CLASS =
  "w-full h-11 rounded-xl bg-[#08090A] border border-white/10 px-3.5 text-sm text-zinc-100 focus:outline-none focus:border-[#49B0EA]";
const LINK_CLASS = "text-[#49B0EA] hover:text-[#87D2FA] font-medium transition";

interface AuthFormProps {
  mode: AuthMode;
  /** Same-site path, already validated with safeNext() */
  next?: string;
  initialError?: string;
  initialNotice?: string;
}

export const AuthForm: React.FC<AuthFormProps> = ({
  mode,
  next = DEFAULT_AFTER_LOGIN,
  initialError,
  initialNotice,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(initialNotice ?? null);

  const copy = COPY[mode];
  const supabase = getSupabaseBrowserClient();
  const nextQuery = next === DEFAULT_AFTER_LOGIN ? "" : `?next=${encodeURIComponent(next)}`;

  const callbackUrl = (path: string) =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(path)}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: callbackUrl("/reset-password"),
        });
        if (err) throw err;
        setNotice("If that email has an account, a reset link is on its way.");
        setBusy(false);
        return;
      }

      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callbackUrl(next) },
        });
        if (err) throw err;
        if (!data.session) {
          setNotice("Check your inbox and click the link to confirm your email.");
          setBusy(false);
          return;
        }
      } else if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      } else {
        const { error: err } = await supabase.auth.updateUser({ password });
        if (err) throw err;
      }
      // Full navigation so middleware sees the new session cookies
      window.location.assign(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08090A] text-zinc-100 flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="flex items-center gap-2 font-bold text-base tracking-tight mb-8">
        <img
          src="/eternal-draft-icon.png"
          alt=""
          className="w-6 h-6 rounded-[6px] object-cover shrink-0"
        />
        <span>
          <span className="text-white">eternal</span>
          <span className="text-[#49B0EA]">Draft</span>
        </span>
      </Link>

      <main className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#111315] p-6 sm:p-7 shadow-2xl">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-white">
          {copy.title}{" "}
          <span className="font-serif-italic font-normal text-[#49B0EA]">{copy.accent}</span>
        </h1>
        <p className="text-xs text-zinc-400 mt-1.5">{copy.sub}</p>

        {!supabase && (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
          >
            Sign-in isn&apos;t configured on this deployment yet.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode !== "reset" && (
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-medium text-zinc-300">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          )}

          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-xs font-medium text-zinc-300">
                  {mode === "reset" ? "New password" : "Password"}
                </label>
                {mode === "login" && (
                  <Link href="/forgot-password" className={`text-xs ${LINK_CLASS}`}>
                    Forgot password?
                  </Link>
                )}
              </div>
              <input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
            >
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !supabase}
            className="w-full h-11 rounded-full bg-[#49B0EA] hover:bg-[#87D2FA] text-[#05080F] text-sm font-bold inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {copy.submit}
          </button>
        </form>

        {mode !== "reset" && (
          <p className="mt-5 text-center text-xs text-zinc-400">
            {mode === "login" ? "New here? " : "Already have an account? "}
            <Link
              href={`${mode === "login" ? "/signup" : "/login"}${nextQuery}`}
              className={LINK_CLASS}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </Link>
          </p>
        )}
      </main>
    </div>
  );
};
