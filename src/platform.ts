// Wo die App läuft: als Programm (Tauri) oder im Browser (PWA, vor allem auf dem iPhone)

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

interface Tauri {
  core: { invoke: Invoke };
  app: { onBackButtonPress: (handler: () => void) => Promise<{ unregister: () => Promise<void> }> };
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
const androidApp = () => (isAndroid() ? api()?.app : undefined);

let listener = Promise.resolve<{ unregister: () => Promise<void> } | null>(null);

/**
 * Leitet die Zurück-Taste von Android um, null = Android schliesst die App. Gibt false zurück, wo es
 * diese Taste nicht gibt. Der Verlauf des Browsers reicht dort nicht: Chromium überspringt Einträge,
 * die ohne Antippen entstanden sind, und die App ginge beim zweiten „Zurück“ zu.
 */
export function onBackButton(handler: (() => void) | null): boolean {
  const app = androidApp();
  if (!app) return false;
  listener = listener.then(async (current) => {
    if (handler && !current) return app.onBackButtonPress(handler);
    if (!handler && current) await current.unregister();
    return handler ? current : null;
  }).catch((error) => {
    console.error(error);
    return null;
  });
  return true;
}

/** Nur am Computer kann der Nutzer den Datenordner selbst wählen. */
export const hasDataFolder = () => tauri() !== undefined && !isAndroid();

/** iPhone im Browser statt vom Home-Bildschirm: Dort ist der Speicher getrennt und nicht dauerhaft. */
export const needsInstall = () =>
  !tauri() && isApple() && !matchMedia("(display-mode: standalone)").matches;
