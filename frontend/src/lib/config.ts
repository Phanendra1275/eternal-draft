export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}

/**
 * Returns false on deployed serverless hosts (e.g. eternal-draft.vercel.app)
 * when NEXT_PUBLIC_API_URL is unset or points at localhost/127.0.0.1,
 * preventing useless network failures or Mixed-Content errors.
 */
export function hasLiveBackend(): boolean {
  if (typeof window === "undefined") {
    const env = (process.env.NEXT_PUBLIC_API_URL || "").trim();
    return Boolean(env) && !env.includes("localhost") && !env.includes("127.0.0.1");
  }
  const host = window.location.hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  if (isLocal) return true;

  const envUrl = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  if (!envUrl || envUrl.includes("localhost") || envUrl.includes("127.0.0.1")) {
    return false;
  }
  return true;
}
