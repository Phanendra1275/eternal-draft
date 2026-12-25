import { API_BASE_URL } from "./config";
import {
  AspectRatio,
  ExportResolution,
  ExportResponse,
  ExportStartResponse,
  ExportStatusResponse,
  JobStatusResponse,
  ProjectData,
  ProjectSummary,
  ScriptMode,
  SilenceItem,
  StyleConfig,
  WordItem,
} from "./types";

export async function fetchUsage(): Promise<{ minutesUsed: number; minutesLimit: number }> {
  const res = await fetch("/api/usage");
  if (!res.ok) throw new Error("Failed to fetch usage");
  return res.json();
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const res = await fetch("/api/projects", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to list projects");
  return res.json();
}

export async function deleteProject(projectId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to delete project" }));
    throw new Error(err.detail || "Failed to delete project");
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

  const res = await fetch(`${API_BASE_URL}/api/projects`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Upload failed" }));
    throw new Error(err.detail || "Upload failed");
  }
  return res.json();
}

export async function fetchJobStatus(projectId: string): Promise<JobStatusResponse> {
  const res = await fetch(`/api/projects/${projectId}/status`);
  if (!res.ok) throw new Error("Failed to poll status");
  return res.json();
}

export async function fetchProject(projectId: string): Promise<ProjectData> {
  const res = await fetch(`/api/projects/${projectId}`);
  if (!res.ok) throw new Error("Failed to load project");
  return res.json();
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
  const res = await fetch(`/api/projects/${projectId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to save project");
  return res.json();
}

export async function reprocessProjectLanguage(
  projectId: string,
  scriptMode: ScriptMode,
  targetLanguage?: string
): Promise<ProjectData> {
  const qs = new URLSearchParams({ scriptMode });
  if (targetLanguage) qs.set("targetLanguage", targetLanguage);
  const res = await fetch(`/api/projects/${projectId}/reprocess-language?${qs.toString()}`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to switch language mode");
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
  // Call backend directly to bypass Next.js rewrite proxy's ~30s socket timeout during Remotion renders
  const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}/export/video`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `Export failed (HTTP ${res.status})` }));
    throw new Error(err.detail || "Export failed");
  }
  const data: ExportResponse = await res.json();
  if (data.exportUrl && data.exportUrl.startsWith("/")) {
    data.exportUrl = `${API_BASE_URL}${data.exportUrl}`;
  }
  return data;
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
  const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}/export/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `Export failed (HTTP ${res.status})` }));
    throw new Error(err.detail || "Export failed");
  }
  return res.json();
}

export async function fetchExportStatus(jobId: string): Promise<ExportStatusResponse> {
  const res = await fetch(`${API_BASE_URL}/api/export/status/${jobId}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch export status (HTTP ${res.status})`);
  }
  const data: ExportStatusResponse = await res.json();
  if (data.downloadUrl && data.downloadUrl.startsWith("/")) {
    data.downloadUrl = `${API_BASE_URL}${data.downloadUrl}`;
  }
  return data;
}

export async function cancelExportVideo(jobId: string): Promise<void> {
  await fetch(`${API_BASE_URL}/api/export/cancel/${jobId}`, { method: "POST" });
}
