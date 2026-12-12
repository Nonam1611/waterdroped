import type { DecorItem } from "@/components/DecorLayer";
import type { Lighting, Season, WaterPhysics } from "@/components/WaterSurface";
import { DEFAULT_PHYSICS } from "@/components/WaterSurface";
import { DEFAULT_PARAMS, sanitizeParams, type WaterParams } from "@/lib/water-params";

export type StillwaterSnapshot = {
  version: 1;
  params: WaterParams;
  physics: WaterPhysics;
  lighting: Lighting;
  season: Season;
  foam: number;
  sound: boolean;
  rain: boolean;
  fishCount: number;
  decor: DecorItem[];
};

export type DesktopMenuAction =
  | "menu-open-bg"
  | "menu-save-preset"
  | "menu-load-preset"
  | "menu-export-gif"
  | "menu-toggle-ui"
  | "menu-clear-ripples"
  | "menu-toggle-rain"
  | "menu-toggle-sound"
  | "menu-diagnostics"
  | "menu-check-updates";

const STATE_STORAGE_KEY = "sw-desktop-state-v1";
const APPDATA_STATE_FILE = "stillwater-state.json";

const VALID_LIGHTING = new Set<Lighting>(["default", "day", "sunset", "night"]);
const VALID_SEASON = new Set<Season>(["none", "spring", "summer", "autumn", "winter"]);
const VALID_DECOR = new Set(["starfish", "coral", "moss", "algae", "sand", "shell"]);

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function isMobileTauri(): boolean {
  if (!isTauri() || typeof navigator === "undefined") return false;
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isAndroidApp(): boolean {
  if (!isTauri() || typeof navigator === "undefined") return false;
  return /android/i.test(navigator.userAgent);
}

export function isTauriDesktop(): boolean {
  return isTauri() && !isMobileTauri();
}

export function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function clampNum(v: unknown, lo: number, hi: number, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
}

export function sanitizeSnapshot(raw: unknown): StillwaterSnapshot {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawPhys =
    obj["physics"] && typeof obj["physics"] === "object"
      ? (obj["physics"] as Record<string, unknown>)
      : {};
  const lighting = VALID_LIGHTING.has(obj["lighting"] as Lighting)
    ? (obj["lighting"] as Lighting)
    : "default";
  const season = VALID_SEASON.has(obj["season"] as Season) ? (obj["season"] as Season) : "none";
  const rawDecor = Array.isArray(obj["decor"]) ? obj["decor"] : [];
  const decor: DecorItem[] = rawDecor
    .filter((it): it is DecorItem => {
      if (!it || typeof it !== "object") return false;
      const d = it as Record<string, unknown>;
      return (
        VALID_DECOR.has(String(d["k"])) &&
        Number.isFinite(Number(d["x"])) &&
        Number.isFinite(Number(d["y"]))
      );
    })
    .slice(0, 60)
    .map((it) => ({
      k: it.k,
      x: clampNum(it.x, 0, 1, 0.5),
      y: clampNum(it.y, 0, 1, 0.5),
      s: clampNum(it.s, 0.4, 2.5, 1),
      r: clampNum(it.r, -10, 10, 0),
    }));

  return {
    version: 1,
    params:
      obj["params"] && typeof obj["params"] === "object"
        ? sanitizeParams(obj["params"] as Record<string, unknown>)
        : DEFAULT_PARAMS,
    physics: {
      strength: clampNum(rawPhys["strength"], 0.2, 2.5, DEFAULT_PHYSICS.strength),
      speed: clampNum(rawPhys["speed"], 0.4, 2, DEFAULT_PHYSICS.speed),
      refraction: clampNum(rawPhys["refraction"], 0.3, 2.5, DEFAULT_PHYSICS.refraction),
      wind: clampNum(rawPhys["wind"], 0, 2, DEFAULT_PHYSICS.wind),
    },
    lighting,
    season,
    foam: clampNum(obj["foam"], 0, 2, 1),
    sound: Boolean(obj["sound"]),
    rain: Boolean(obj["rain"]),
    fishCount: Math.max(0, Math.min(8, Math.floor(Number(obj["fishCount"]) || 0))),
    decor,
  };
}

function guessMimeAndKind(filePath: string): { mime: string; kind: "image" | "video" } {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) {
    return { mime: "video/mp4", kind: "video" };
  }
  if (lower.endsWith(".webm")) return { mime: "video/webm", kind: "video" };
  if (lower.endsWith(".mov")) return { mime: "video/quicktime", kind: "video" };
  if (lower.endsWith(".ogv")) return { mime: "video/ogg", kind: "video" };
  if (lower.endsWith(".png")) return { mime: "image/png", kind: "image" };
  if (lower.endsWith(".webp")) return { mime: "image/webp", kind: "image" };
  if (lower.endsWith(".gif")) return { mime: "image/gif", kind: "image" };
  if (lower.endsWith(".svg")) return { mime: "image/svg+xml", kind: "image" };
  return { mime: "image/jpeg", kind: "image" };
}

export async function sendDesktopNotification(title: string, body: string): Promise<void> {
  if (!isTauri()) return;
  try {
    const notif = await import("@tauri-apps/plugin-notification");
    let granted = await notif.isPermissionGranted();
    if (!granted) {
      const permission = await notif.requestPermission();
      granted = permission === "granted";
    }
    if (granted) {
      notif.sendNotification({ title, body });
    }
  } catch {
    // Ignore notification errors cleanly
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (isTauri()) {
    try {
      const { writeText } = await import("@tauri-apps/plugin-clipboard-manager");
      await writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function openExternalUrl(url: string): Promise<boolean> {
  if (!isSafeHttpsUrl(url)) return false;
  if (isTauri()) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function openLocalMediaFile(): Promise<{
  url: string;
  kind: "image" | "video";
  name: string;
} | null> {
  if (!isTauri()) return null;
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { readFile } = await import("@tauri-apps/plugin-fs");
  const selected = await open({
    multiple: false,
    title: "Chọn ảnh hoặc video nền cho Stillwater",
    filters: [
      {
        name: "Ảnh & Video",
        extensions: ["jpg", "jpeg", "png", "webp", "gif", "avif", "mp4", "webm", "mov", "m4v"],
      },
    ],
  });
  if (!selected || typeof selected !== "string") return null;
  const bytes = await readFile(selected);
  // Protect mobile WebView RAM from oversized video blobs (> 64 MB).
  if (isMobileTauri() && bytes.byteLength > 64 * 1024 * 1024) {
    throw new Error("Tệp vượt quá giới hạn 64 MB trên thiết bị di động.");
  }
  const { mime, kind } = guessMimeAndKind(selected);
  const blob = new Blob([bytes], { type: mime });
  const name = selected.split(/[/\\]/).pop() ?? selected;
  return { url: URL.createObjectURL(blob), kind, name };
}

export async function saveGifToDisk(blob: Blob, filename = "stillwater.gif"): Promise<boolean> {
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const targetPath = await save({
      title: "Lưu ảnh động GIF",
      defaultPath: filename,
      filters: [{ name: "GIF Image", extensions: ["gif"] }],
    });
    if (!targetPath) return false;
    const buffer = await blob.arrayBuffer();
    await writeFile(targetPath, new Uint8Array(buffer));
    await sendDesktopNotification("Stillwater", "Đã xuất ảnh động GIF thành công.");
    return true;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

export async function exportSnapshotToFile(snapshot: StillwaterSnapshot): Promise<boolean> {
  const json = JSON.stringify(snapshot, null, 2);
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");
    const targetPath = await save({
      title: "Lưu cấu hình Stillwater",
      defaultPath: "stillwater-preset.json",
      filters: [{ name: "Stillwater Preset", extensions: ["json"] }],
    });
    if (!targetPath) return false;
    await writeTextFile(targetPath, json);
    await sendDesktopNotification("Stillwater", "Đã lưu tệp cấu hình mặt nước.");
    return true;
  }

  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "stillwater-preset.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

export async function importSnapshotFromFile(): Promise<StillwaterSnapshot | null> {
  if (!isTauri()) return null;
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { readTextFile } = await import("@tauri-apps/plugin-fs");
  const selected = await open({
    multiple: false,
    title: "Nạp cấu hình Stillwater",
    filters: [{ name: "Stillwater Preset", extensions: ["json"] }],
  });
  if (!selected || typeof selected !== "string") return null;
  const content = await readTextFile(selected);
  return sanitizeSnapshot(JSON.parse(content));
}

export async function saveSnapshotToAppData(snapshot: StillwaterSnapshot): Promise<void> {
  const json = JSON.stringify(snapshot);
  try {
    localStorage.setItem(STATE_STORAGE_KEY, json);
  } catch {
    // ignore storage quota
  }
  if (!isTauri()) return;
  try {
    const { BaseDirectory, mkdir, writeTextFile } = await import("@tauri-apps/plugin-fs");
    await mkdir("", { baseDir: BaseDirectory.AppData, recursive: true });
    await writeTextFile(APPDATA_STATE_FILE, json, { baseDir: BaseDirectory.AppData });
  } catch {
    // localStorage fallback already updated
  }
}

export async function loadSnapshotFromAppData(): Promise<StillwaterSnapshot | null> {
  if (isTauri()) {
    try {
      const { BaseDirectory, readTextFile } = await import("@tauri-apps/plugin-fs");
      const text = await readTextFile(APPDATA_STATE_FILE, { baseDir: BaseDirectory.AppData });
      return sanitizeSnapshot(JSON.parse(text));
    } catch {
      // fall through to localStorage
    }
  }
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export type UpdateProgress = {
  downloaded: number;
  total?: number;
  percent: number;
};

export type DesktopUpdateInfo = {
  available: boolean;
  currentVersion?: string;
  version?: string;
  body?: string;
  installAndRelaunch?: (onProgress?: (progress: UpdateProgress) => void) => Promise<void>;
};

const AUTO_UPDATE_PREF_KEY = "sw-desktop-auto-update";

export function getAutoCheckUpdatesPref(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_UPDATE_PREF_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function setAutoCheckUpdatesPref(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_UPDATE_PREF_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}

export async function getDesktopVersion(): Promise<string> {
  if (!isTauri()) return "1.0.0";
  try {
    const { getVersion } = await import("@tauri-apps/api/app");
    return await getVersion();
  } catch {
    return "1.0.0";
  }
}

export async function toggleDesktopFullscreen(): Promise<void> {
  if (!isTauriDesktop()) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    const fs = await win.isFullscreen();
    await win.setFullscreen(!fs);
  } catch {
    // ignore
  }
}

export async function checkDesktopUpdate(): Promise<DesktopUpdateInfo> {
  if (!isTauriDesktop()) return { available: false, currentVersion: "1.0.0" };
  const currentVersion = await getDesktopVersion();
  const { check } = await import("@tauri-apps/plugin-updater");
  const update = await check();
  if (!update) return { available: false, currentVersion };
  return {
    available: true,
    currentVersion,
    version: update.version,
    ...(update.body !== undefined ? { body: update.body } : {}),
    installAndRelaunch: async (onProgress) => {
      let downloaded = 0;
      let total: number | undefined;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength;
          onProgress?.({
            downloaded: 0,
            ...(total !== undefined ? { total } : {}),
            percent: 0,
          });
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          const percent =
            total && total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : 0;
          onProgress?.({
            downloaded,
            ...(total !== undefined ? { total } : {}),
            percent,
          });
        } else if (event.event === "Finished") {
          onProgress?.({
            downloaded,
            ...(total !== undefined ? { total } : {}),
            percent: 100,
          });
        }
      });
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },
  };
}

export async function subscribeDesktopMenu(
  onAction: (action: DesktopMenuAction) => void,
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  const { listen } = await import("@tauri-apps/api/event");
  const unlisten = await listen<string>("stillwater:menu", (event) => {
    onAction(event.payload as DesktopMenuAction);
  });
  return unlisten;
}

export async function subscribeBeforeClose(onBeforeClose: () => void): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  const { listen } = await import("@tauri-apps/api/event");
  const unlisten = await listen("stillwater:before-close", () => {
    onBeforeClose();
  });
  return unlisten;
}
