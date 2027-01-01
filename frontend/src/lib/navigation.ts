import { isMobileBundle } from "./native";

/**
 * Build the editor route for a project.
 * - On web/Vercel: dynamic App Router path `/editor/<projectId>`.
 * - On static Capacitor mobile bundles: static query route `/editor/?id=<projectId>`.
 */
export function editorHref(projectId: string): string {
  if (isMobileBundle()) {
    return `/editor/?id=${encodeURIComponent(projectId)}`;
  }
  return `/editor/${projectId}`;
}

/**
 * Build the dedicated mobile export & share route for a project.
 */
export function exportHref(projectId: string): string {
  return `/export/?id=${encodeURIComponent(projectId)}`;
}

/**
 * Normalize app routes when navigating inside a static trailingSlash bundle.
 */
export function appHref(path: string): string {
  if (!isMobileBundle()) return path;
  if (!path.startsWith("/")) return path;
  const [pathname, query = ""] = path.split("?");
  if (pathname === "/" || pathname.endsWith("/")) {
    return query ? `${pathname}?${query}` : pathname;
  }
  return query ? `${pathname}/?${query}` : `${pathname}/`;
}
