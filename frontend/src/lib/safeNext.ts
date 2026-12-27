export const DEFAULT_AFTER_LOGIN = "/projects";

/** Accept only same-site paths for ?next=, so sign-in links cannot redirect to another site. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return DEFAULT_AFTER_LOGIN;
  try {
    const base = "http://internal.invalid";
    const url = new URL(next, base);
    // Path normalization can itself yield "//host" (e.g. "/.//host"), so check the result too
    if (url.origin !== base || url.pathname.startsWith("//")) return DEFAULT_AFTER_LOGIN;
    return `${url.pathname}${url.search}`;
  } catch {
    return DEFAULT_AFTER_LOGIN;
  }
}
