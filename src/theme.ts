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
    // Die Farben in styles.css nutzen light-dark() und folgen color-scheme.
    document.documentElement.style.colorScheme = theme;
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
