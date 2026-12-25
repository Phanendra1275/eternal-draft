import { idbGetMedia, idbSetMedia } from "./mediaStore";

export { idbGetMedia, idbSetMedia };

export async function cacheProjectMedia(projectId: string, file: File): Promise<void> {
  return idbSetMedia(projectId, file, file.name);
}

export async function getCachedProjectMedia(projectId: string): Promise<File | null> {
  return idbGetMedia(projectId);
}
