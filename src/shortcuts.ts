// Tastenkürzel: Eine Taste löst den sichtbaren Knopf aus, der für sie angemeldet ist.

const LABELS: Record<string, string> = { " ": "Leertaste" };

/** Meldet ein Tastenkürzel für einen Knopf an und zeigt es darauf an. */
export function withKey(button: HTMLButtonElement, key: string): HTMLButtonElement {
  button.dataset.key = key;
  button.dataset.hint = LABELS[key] ?? key;
  button.setAttribute("aria-keyshortcuts", key === " " ? "Space" : key);
  return button;
}

export function withoutKey(button: HTMLButtonElement): void {
  delete button.dataset.key;
  delete button.dataset.hint;
  button.removeAttribute("aria-keyshortcuts");
}

function isTypingTarget(target: HTMLElement): boolean {
  return target.matches("input:not([type=range], [type=radio], [type=checkbox]), textarea, select")
    || target.isContentEditable;
}

export function setupShortcuts(onSearchShortcut?: () => void): void {
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (isTypingTarget(target)) return;
    if (event.key === "/" && onSearchShortcut) {
      event.preventDefault();
      onSearchShortcut();
      return;
    }
    // Auf Knöpfen und Kästchen hat die Leertaste schon eine Bedeutung.
    if (event.key === " " && target.closest("button, input:not([type=range])")) return;
    const button = [...document.querySelectorAll<HTMLButtonElement>("button[data-key]")].find(
      (candidate) => candidate.dataset.key === event.key && !candidate.disabled,
    );
    if (!button) return;
    event.preventDefault();
    button.click();
  });
}
