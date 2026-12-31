import { apiUrl } from "./config";
import { getAccessToken } from "./supabase/client";
import {
  AdminAccessResponse,
  AdminDailyLimitsPayload,
  AdminOverviewResponse,
  AdminRateLimitRule,
  AspectRatio,
  BillingCatalogResponse,
  BillingCheckoutResponse,
  BillingCycle,
  BillingStatusResponse,
  ExportResolution,
  ExportResponse,
  ExportStartResponse,
  ExportStatusResponse,
  JobStatusResponse,
  PlanId,
  ProjectData,
  ProjectSummary,
  PromoRedeemResponse,
  PurchaseMode,
  ScriptMode,
  SilenceItem,
  StyleConfig,
  SupportChatMessage,
  SupportChatResponse,
  WordItem,
} from "./types";

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function parseError(res: Response, fallback: string): Promise<ApiError> {
  try {
    const body = await res.json();
    const detail = body?.detail;
    if (detail && typeof detail === "object") {
      const msg = detail.error_message || detail.message || fallback;
      return new ApiError(String(msg), res.status, detail.code);
    }
    const msg = body?.error_message || detail || body?.message || fallback;
    return new ApiError(String(msg), res.status, body?.code);
  } catch {
    return new ApiError(`${fallback} (HTTP ${res.status})`, res.status);
  }
}

/** fetch() for our own API only: attaches the signed-in user's Supabase access token. */
async function authFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  if (!token) throw new ApiError("Your session has ended. Please sign in again.", 401);
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(url, { ...init, headers });
}

export function resolveMediaUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("blob:")) {
    return path;
  }
  return apiUrl(path);
}

export async function fetchUsage(): Promise<{
  minutesUsed: number;
  minutesLimit: number;
  autoTrimUsed?: number;
  autoTrimLimit?: number;
  autoTrimBonus?: number;
  planId?: string;
  subscriptionStatus?: string;
}> {
  const res = await authFetch(apiUrl("/api/usage"), { cache: "no-store" });
  if (!res.ok) throw await parseError(res, "Failed to fetch usage");
  return res.json();
}

export async function fetchBillingPlans(): Promise<BillingCatalogResponse> {
  const res = await fetch(apiUrl("/api/billing/plans"), { cache: "no-store" });
  if (!res.ok) throw await parseError(res, "Failed to fetch plans");
  return res.json();
}

export async function fetchBillingStatus(): Promise<BillingStatusResponse> {
  const res = await authFetch(apiUrl("/api/billing/status"), { cache: "no-store" });
  if (!res.ok) throw await parseError(res, "Failed to fetch billing status");
  return res.json();
}

export async function createBillingCheckout(payload: {
  planId: Exclude<PlanId, "free">;
  purchaseMode: PurchaseMode;
  billingCycle: BillingCycle;
}): Promise<BillingCheckoutResponse> {
  const res = await authFetch(apiUrl("/api/billing/checkout"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, "Could not start checkout");
  return res.json();
}

export async function verifyBillingPayment(payload: {
  orderRecordId: string;
  razorpayOrderId?: string;
  razorpaySubscriptionId?: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<BillingStatusResponse> {
  const res = await authFetch(apiUrl("/api/billing/verify"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, "Payment verification failed");
  return res.json();
}

export async function cancelBillingSubscription(): Promise<BillingStatusResponse> {
  const res = await authFetch(apiUrl("/api/billing/cancel"), { method: "POST" });
  if (!res.ok) throw await parseError(res, "Could not cancel subscription");
  return res.json();
}

export async function redeemPromoCode(code: string): Promise<PromoRedeemResponse> {
  const res = await authFetch(apiUrl("/api/billing/redeem"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) throw await parseError(res, "Could not apply promo code");
  return res.json();
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const res = await authFetch(apiUrl("/api/projects"), { cache: "no-store" });
  if (!res.ok) throw await parseError(res, "Failed to list projects");
  const items: ProjectSummary[] = await res.json();
  return items.map((item) => ({
    ...item,
    thumbnailUrl: item.thumbnailUrl ? resolveMediaUrl(item.thumbnailUrl) : null,
  }));
}

export async function deleteProject(projectId: string): Promise<void> {
  const res = await authFetch(apiUrl(`/api/projects/${projectId}`), {
    method: "DELETE",
  });
  if (!res.ok) {
    throw await parseError(res, "Failed to delete project");
  }
}

export async function uploadProject(params: {
  file: File;
  language: string;
  scriptMode: ScriptMode;
  targetLanguage?: string;
}): Promise<JobStatusResponse> {
  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("language", params.language);
  formData.append("scriptMode", params.scriptMode);
  if (params.targetLanguage) {
    formData.append("targetLanguage", params.targetLanguage);
  }

  const res = await authFetch(apiUrl("/api/projects"), {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw await parseError(res, "Upload failed");
  }
  return res.json();
}

export async function restoreProjectMedia(
  projectId: string,
  file: File,
  projectSnapshot?: ProjectData
): Promise<{ ok: boolean; mediaUrl: string }> {
  const formData = new FormData();
  formData.append("file", file);
  if (projectSnapshot) {
    formData.append("dataJson", JSON.stringify(projectSnapshot));
  }
  const res = await authFetch(apiUrl(`/api/projects/${projectId}/restore-media`), {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw await parseError(res, "Failed to re-sync media with server");
  }
  const data = await res.json();
  return {
    ok: Boolean(data.ok),
    mediaUrl: resolveMediaUrl(data.mediaUrl),
  };
}

export async function fetchJobStatus(projectId: string): Promise<JobStatusResponse> {
  const res = await authFetch(apiUrl(`/api/projects/${projectId}/status`), { cache: "no-store" });
  if (!res.ok) throw await parseError(res, "Failed to poll status");
  return res.json();
}

export async function fetchProject(projectId: string): Promise<ProjectData> {
  const res = await authFetch(apiUrl(`/api/projects/${projectId}`), { cache: "no-store" });
  if (!res.ok) throw await parseError(res, "Failed to load project");
  const data: ProjectData = await res.json();
  return {
    ...data,
    mediaUrl: resolveMediaUrl(data.mediaUrl),
  };
}

export async function saveProject(
  projectId: string,
  payload: {
    title?: string;
    words?: WordItem[];
    silences?: SilenceItem[];
    styleConfig?: StyleConfig;
  }
): Promise<ProjectData> {
  const res = await authFetch(apiUrl(`/api/projects/${projectId}`), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, "Failed to save project");
  const data: ProjectData = await res.json();
  return {
    ...data,
    mediaUrl: resolveMediaUrl(data.mediaUrl),
  };
}

export async function reprocessProjectLanguage(
  projectId: string,
  scriptMode: ScriptMode,
  targetLanguage?: string,
  sourceLanguage?: string,
  forceRetranscribe = false
): Promise<ProjectData> {
  const qs = new URLSearchParams({ scriptMode });
  if (targetLanguage) qs.set("targetLanguage", targetLanguage);
  if (sourceLanguage) qs.set("sourceLanguage", sourceLanguage);
  if (forceRetranscribe) qs.set("forceRetranscribe", "true");
  const res = await authFetch(
    apiUrl(`/api/projects/${projectId}/reprocess-language?${qs.toString()}`),
    { method: "POST" }
  );
  if (!res.ok) throw await parseError(res, "Failed to switch language mode");
  const data: ProjectData = await res.json();
  return {
    ...data,
    mediaUrl: resolveMediaUrl(data.mediaUrl),
  };
}

export async function startExportWithMedia(
  file: File,
  meta: {
    projectId: string;
    title: string;
    duration: number;
    mediaType: "video" | "audio";
  },
  payload: {
    words: WordItem[];
    silences: SilenceItem[];
    styleConfig: StyleConfig;
    applyAutoTrim: boolean;
    aspectRatio: AspectRatio;
    canvasBg: string;
    renderMode: "remotion" | "fast_ass";
    resolution: ExportResolution;
    enhanceColors: boolean;
  }
): Promise<ExportStartResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("payloadJson", JSON.stringify(payload));
  formData.append("projectId", meta.projectId);
  formData.append("title", meta.title);
  formData.append("duration", String(meta.duration));
  formData.append("mediaType", meta.mediaType);

  const res = await authFetch(apiUrl("/api/export-with-media"), {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw await parseError(res, "Export with media failed");
  }
  return res.json();
}

export async function exportVideo(
  projectId: string,
  payload: {
    words: WordItem[];
    silences: SilenceItem[];
    styleConfig: StyleConfig;
    applyAutoTrim: boolean;
    aspectRatio: AspectRatio;
    canvasBg: string;
    renderMode: "remotion" | "fast_ass";
    resolution: ExportResolution;
    enhanceColors: boolean;
  }
): Promise<ExportResponse> {
  const res = await authFetch(apiUrl(`/api/projects/${projectId}/export/video`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw await parseError(res, "Export failed");
  }
  const data: ExportResponse = await res.json();
  if (data.exportUrl) {
    data.exportUrl = resolveMediaUrl(data.exportUrl);
  }
  return data;
}

export async function fetchBackendHealth(): Promise<{
  status: string;
  memoryMb?: number;
  remotionAvailable?: boolean;
} | null> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 3000);
  try {
    const res = await fetch(apiUrl("/api/health"), {
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function startExportVideo(
  projectId: string,
  payload: {
    words: WordItem[];
    silences: SilenceItem[];
    styleConfig: StyleConfig;
    applyAutoTrim: boolean;
    aspectRatio: AspectRatio;
    canvasBg: string;
    renderMode: "remotion" | "fast_ass";
    resolution: ExportResolution;
    enhanceColors: boolean;
  }
): Promise<ExportStartResponse> {
  const timeoutCtrl = new AbortController();
  const timer = window.setTimeout(() => timeoutCtrl.abort(), 15000);
  try {
    const res = await authFetch(apiUrl(`/api/projects/${projectId}/export/start`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: timeoutCtrl.signal,
    });
    if (!res.ok) {
      throw await parseError(res, "Export failed");
    }
    return res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchExportStatus(jobId: string): Promise<ExportStatusResponse> {
  const res = await authFetch(apiUrl(`/api/export/status/${jobId}`), {
    cache: "no-store",
  });
  if (!res.ok) {
    throw await parseError(res, "Failed to fetch export status");
  }
  const data: ExportStatusResponse = await res.json();
  if (data.downloadUrl) {
    data.downloadUrl = resolveMediaUrl(data.downloadUrl);
  }
  return data;
}

export async function cancelExportVideo(jobId: string): Promise<void> {
  await authFetch(apiUrl(`/api/export/cancel/${jobId}`), { method: "POST" });
}

export async function fetchAdminAccess(): Promise<AdminAccessResponse> {
  const res = await authFetch(apiUrl("/api/admin/access"), { cache: "no-store" });
  if (!res.ok) throw await parseError(res, "Failed to verify admin access");
  return res.json();
}

export async function fetchAdminOverview(days = 14): Promise<AdminOverviewResponse> {
  const res = await authFetch(apiUrl(`/api/admin/overview?days=${days}`), {
    cache: "no-store",
  });
  if (!res.ok) throw await parseError(res, "Failed to load admin analytics");
  return res.json();
}

export async function updateAdminDailyLimits(
  payload: AdminDailyLimitsPayload
): Promise<AdminDailyLimitsPayload & { ok: boolean; updatedAt?: string | null; updatedBy?: string | null }> {
  const res = await authFetch(apiUrl("/api/admin/limits"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, "Failed to update daily limits");
  return res.json();
}

export async function updateAdminRateLimitRule(
  ruleKey: string,
  payload: { maxRequests: number; windowSeconds: number; enabled: boolean }
): Promise<AdminRateLimitRule & { ok: boolean }> {
  const res = await authFetch(apiUrl(`/api/admin/rate-limits/${encodeURIComponent(ruleKey)}`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, "Failed to update rate limit rule");
  return res.json();
}

export async function resetAdminRateLimitStats(): Promise<void> {
  const res = await authFetch(apiUrl("/api/admin/rate-limits/reset-stats"), {
    method: "POST",
  });
  if (!res.ok) throw await parseError(res, "Failed to reset rate limit counters");
}

export async function purgeExpiredProjectsAdmin(): Promise<{ ok: boolean; purgedCount: number }> {
  const res = await authFetch(apiUrl("/api/admin/purge-expired"), {
    method: "POST",
  });
  if (!res.ok) throw await parseError(res, "Failed to purge expired projects");
  return res.json();
}

export async function sendSupportChat(payload: {
  message: string;
  history: SupportChatMessage[];
}): Promise<SupportChatResponse> {
  const res = await fetch(apiUrl("/api/assistant/chat"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, "Assistant is temporarily busy");
  return res.json();
}
