// Wo die App läuft: als Programm (Tauri) oder im Browser (PWA, vor allem auf dem iPhone)

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/** Verbindung zu Rust; undefined im Browser */
export const tauri = () =>
  (window as { __TAURI__?: { core: { invoke: Invoke } } }).__TAURI__?.core;

export const isAndroid = () => /Android/.test(navigator.userAgent);

/** iPads geben sich als Mac aus, haben aber einen Touchscreen. */
const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Nur am Computer kann der Nutzer den Datenordner selbst wählen. */
export const hasDataFolder = () => tauri() !== undefined && !isAndroid();

/** iPhone im Browser statt vom Home-Bildschirm: Dort ist der Speicher getrennt und nicht dauerhaft. */
export const needsInstall = () =>
  !tauri() && isApple() && !matchMedia("(display-mode: standalone)").matches;
