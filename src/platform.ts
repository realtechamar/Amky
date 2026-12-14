// Wo die App läuft: als Programm (Tauri) oder im Browser (PWA, vor allem auf dem iPhone)

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

interface Tauri {
  core: { invoke: Invoke };
}

const api = () => (window as { __TAURI__?: Tauri }).__TAURI__;

/** Verbindung zu Rust; undefined im Browser */
export const tauri = () => api()?.core;

export const isAndroid = () => /Android/.test(navigator.userAgent);

/** iPads geben sich als Mac aus, haben aber einen Touchscreen. */
const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Die App für Android, nicht der Browser */
export const isAndroidApp = () => isAndroid() && tauri() !== undefined;

/** Nur am Computer kann der Nutzer den Datenordner selbst wählen. */
export const hasDataFolder = () => tauri() !== undefined && !isAndroid();

/** Läuft im Browser oder als PWA auf iPhone/iPad (ohne Tauri). */
export const isIosWeb = () => !tauri() && isApple();

/** iPhone im Browser statt vom Home-Bildschirm: Dort ist der Speicher getrennt und nicht dauerhaft. */
export const needsInstall = () =>
  isIosWeb() && !matchMedia("(display-mode: standalone)").matches;

export type StoragePersistStatus = "granted" | "denied" | "unsupported";

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
}

/** Fragt dauerhaften Browser-Speicher (navigator.storage.persist) an. */
export async function requestStoragePersist(): Promise<StoragePersistStatus> {
  if (!navigator.storage?.persist) return "unsupported";
  try {
    if (await navigator.storage.persisted?.()) return "granted";
    return (await navigator.storage.persist()) ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

/** Liefert belegten Browser-Speicher und Quote (StorageManager.estimate) in PWA/Web. */
export async function getStorageEstimate(): Promise<StorageEstimateInfo | null> {
  if (!navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    if (typeof est.usage !== "number" || typeof est.quota !== "number") return null;
    return { usageBytes: est.usage, quotaBytes: est.quota };
  } catch {
    return null;
  }
}
