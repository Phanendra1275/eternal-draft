import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safeNext";
import {
  isSupabaseConfigured,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from "@/lib/supabase/env";

const GUEST_ONLY = ["/login", "/signup"];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isGuestPage = GUEST_ONLY.includes(pathname);

  let response = NextResponse.next({ request });
  let signedIn = false;

  if (isSupabaseConfigured) {
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
          // Cache-Control etc., so a CDN never stores a response carrying a session
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    });
    // Verifies the token and refreshes an expired session (unlike getSession)
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims);
  }

  if (signedIn === !isGuestPage) return response;

  const target = signedIn
    ? new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url)
    : new URL(`/login?next=${encodeURIComponent(pathname + search)}`, request.url);
  const redirect = NextResponse.redirect(target);
  // Keep any refreshed or cleared session cookies on the redirect
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

// Pages only: /api, /uploads and /exports are proxied to FastAPI, which verifies tokens itself.
export const config = {
  matcher: ["/projects/:path*", "/editor/:path*", "/admin/:path*", "/reset-password", "/login", "/signup"],
};
