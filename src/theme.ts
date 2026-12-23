// Hell oder dunkel: folgt dem System, bis der Nutzer wählt. Die Wahl gilt pro Gerät.

export type Theme = "light" | "dark";

const KEY = "amky-darstellung";
const system = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
const listeners = new Set<(theme: Theme) => void>();

export function getStoredTheme(): Theme | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

export function getActiveTheme(): Theme {
  return getStoredTheme() ?? (system?.matches ? "dark" : "light");
}

export function applyTheme(): Theme {
  const theme = getActiveTheme();
  if (typeof document !== "undefined") {
    // Als Attribut, nicht als Inline-Stil: Vite übersetzt light-dark() beim Bauen so, dass nur
    // color-scheme aus dem Stylesheet zählt.
    document.documentElement.dataset.theme = theme;
  }
  for (const fn of listeners) fn(theme);
  return theme;
}

export function setTheme(theme: Theme): void {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(KEY, theme);
  } catch {
    // Speicher gesperrt
  }
  applyTheme();
}

export function onThemeChange(fn: (theme: Theme) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Initialisiert das Farbschema (folgt dem System bis zur ersten Wahl). */
export function initTheme(): void {
  system?.addEventListener("change", () => {
    applyTheme();
  });
  applyTheme();
}

/** Verbindet zwei Knöpfe (Hell / Dunkel) mit der Darstellung. */
export function setupTheme(buttons: Record<Theme, HTMLButtonElement>): void {
  const sync = () => {
    const theme = getActiveTheme();
    buttons.light.ariaPressed = String(theme === "light");
    buttons.dark.ariaPressed = String(theme === "dark");
  };
  for (const theme of ["light", "dark"] as const) {
    buttons[theme].addEventListener("click", () => {
      setTheme(theme);
      sync();
    });
  }
  onThemeChange(sync);
  applyTheme();
}
