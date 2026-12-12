// Hell oder dunkel: folgt dem System, bis der Nutzer wählt. Die Wahl gilt pro Gerät.

type Theme = "light" | "dark";

const KEY = "amky-darstellung";
const system = matchMedia("(prefers-color-scheme: dark)");

function chosen(): Theme | null {
  const value = localStorage.getItem(KEY);
  return value === "light" || value === "dark" ? value : null;
}

/** Verbindet die beiden Knöpfe der Kopfzeile mit der Darstellung. */
export function setupTheme(buttons: Record<Theme, HTMLButtonElement>): void {
  const apply = () => {
    const theme = chosen() ?? (system.matches ? "dark" : "light");
    // Als Attribut, nicht als Inline-Stil: Vite übersetzt light-dark() beim Bauen so, dass nur
    // color-scheme aus dem Stylesheet zählt.
    document.documentElement.dataset.theme = theme;
    buttons.light.ariaPressed = String(theme === "light");
    buttons.dark.ariaPressed = String(theme === "dark");
  };
  for (const theme of ["light", "dark"] as const) {
    buttons[theme].addEventListener("click", () => {
      localStorage.setItem(KEY, theme);
      apply();
    });
  }
  system.addEventListener("change", apply);
  apply();
}
