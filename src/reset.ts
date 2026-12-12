// Fortschritt zurücksetzen, immer mit Bestätigung
import { button, element } from "./dom.ts";

/** Knopf, der erst erklärt, was verloren geht, und dann nochmals fragt. */
export function resetControl(
  label: string,
  warning: string,
  reset: () => Promise<void>,
  enabled = true,
): HTMLElement {
  const box = element("div", [], "zuruecksetzen");
  box.ariaLive = "polite";
  const ask = button(label, () => {
    const confirm = button("Ja, zurücksetzen", run, "gefahr");
    const cancel = button("Abbrechen", () => showStart(""));
    async function run(): Promise<void> {
      confirm.disabled = cancel.disabled = true;
      try {
        await reset();
        showStart("Fortschritt zurückgesetzt.");
      } catch (error) {
        showStart(`Nicht zurückgesetzt: ${error}`, true);
      }
    }
    box.replaceChildren(
      element("p", warning),
      element("div", [confirm, cancel], "knoepfe"),
    );
    cancel.focus(); // ein versehentliches Enter löscht nichts
  }, "umrandet");
  ask.disabled = !enabled;

  function showStart(message: string, failed = false): void {
    box.replaceChildren(ask, element("p", message, failed ? "fehler" : ""));
    ask.focus();
  }
  box.append(ask);
  return box;
}
