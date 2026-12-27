import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safeNext";
import {
  isSupabaseConfigured,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from "@/lib/supabase/env";

/**
 * Landing point for Supabase email links. Handles the default templates (?code=, PKCE) and
 * customized templates that link here with ?token_hash=&type=.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const next = safeNext(params.get("next"));

  const response = NextResponse.redirect(new URL(next, request.url));
  response.headers.set("Cache-Control", "private, no-store");

  // Supabase reports used/expired links here as ?error_code=otp_expired
  let reason = params.get("error_code") ?? "missing_code";

  if (isSupabaseConfigured) {
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) =>
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          ),
      },
    });
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return response;
      reason = error.code ?? error.name;
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (!error) return response;
      reason = error.code ?? error.name;
    }
  }

  const hasVerifier = request.cookies.getAll().some((c) => c.name.includes("code-verifier"));
  console.warn(`[auth/callback] ${JSON.stringify({ reason, hasCode: Boolean(code), hasVerifier })}`);

  // Supabase issues a code only after accepting the link, so the email is already confirmed even
  // if this browser could not turn the code into a session. A password reset does need one.
  const login = new URL("/login", request.url);
  if (code && next !== "/reset-password") login.searchParams.set("confirmed", "1");
  else login.searchParams.set("error", "link");
  login.searchParams.set("next", next);
  return NextResponse.redirect(login);
}
