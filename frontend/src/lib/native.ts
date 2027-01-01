"use client";

import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

export const DEEP_LINK_SCHEME = "com.eternaldraft.app";
export const AUTH_CALLBACK_DEEP_LINK = `${DEEP_LINK_SCHEME}://auth/callback`;

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
}

export function isMobileBundle(): boolean {
  return process.env.NEXT_PUBLIC_MOBILE_APP === "1" || isNativeApp();
}

export async function initNativeChrome(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#08090A" });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // Ignore unsupported platform APIs
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore splash errors
  }
}

export async function triggerHaptic(level: "light" | "medium" = "light"): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.impact({
      style: level === "medium" ? ImpactStyle.Medium : ImpactStyle.Light,
    });
  } catch {
    // Ignore unsupported devices
  }
}

function sanitizeNativeFilename(filename: string): string {
  const cleaned = filename.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-");
  return cleaned || `eternaldraft-${Date.now()}`;
}

function arrayBufferToBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + step));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Save a text subtitle file (.srt/.vtt) to Capacitor cache and open the Android Share sheet
 * so the user can save to Files/Drive or share it directly.
 */
export async function nativeSaveAndShareText(
  content: string,
  filename: string
): Promise<boolean> {
  if (!isNativeApp()) return false;
  const safeName = sanitizeNativeFilename(filename);
  const path = `exports/${safeName}`;
  await Filesystem.writeFile({
    path,
    data: content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  await Share.share({
    title: safeName,
    text: `Subtitles exported from Eternal Draft (${safeName})`,
    url: uri,
    dialogTitle: "Save or share subtitles",
  });
  return true;
}

/**
 * Write a Blob in base64 chunks (multiples of 3 bytes so intermediate chunks carry no '=' padding)
 * to avoid exhausting WebView / bridge memory on larger video exports.
 */
async function writeBlobChunked(path: string, blob: Blob): Promise<void> {
  const CHUNK_SIZE = 3 * 1024 * 128; // 384 KiB (exact multiple of 3 bytes)
  const total = blob.size;
  if (total === 0) {
    await Filesystem.writeFile({
      path,
      data: "",
      directory: Directory.Cache,
      recursive: true,
    });
    return;
  }

  let offset = 0;
  let first = true;
  while (offset < total) {
    const end = Math.min(total, offset + CHUNK_SIZE);
    const slice = blob.slice(offset, end);
    const buf = new Uint8Array(await slice.arrayBuffer());
    const b64 = arrayBufferToBase64(buf);
    if (first) {
      await Filesystem.writeFile({
        path,
        data: b64,
        directory: Directory.Cache,
        recursive: true,
      });
      first = false;
    } else {
      await Filesystem.appendFile({
        path,
        data: b64,
        directory: Directory.Cache,
      });
    }
    offset = end;
  }
}

/**
 * Download or persist an exported MP4 (from either a local blob: URL or a remote FastAPI URL)
 * to the native cache directory and open the Android Share sheet (save to Files/Gallery/social apps).
 */
export async function nativeSaveAndShareMedia(
  url: string,
  filename: string
): Promise<boolean> {
  if (!isNativeApp()) return false;
  const safeName = sanitizeNativeFilename(filename);
  const path = `exports/${safeName}`;

  if (url.startsWith("http://") || url.startsWith("https://")) {
    await Filesystem.downloadFile({
      url,
      path,
      directory: Directory.Cache,
      recursive: true,
    });
  } else {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Could not read exported file (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    await writeBlobChunked(path, blob);
  }

  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  await Share.share({
    title: safeName,
    text: `Video exported from Eternal Draft (${safeName})`,
    url: uri,
    dialogTitle: "Save or share video",
  });
  return true;
}

export function openServerSettingsModal(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("eternaldraft:open-server-settings"));
}
