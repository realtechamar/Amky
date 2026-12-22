// Knöpfe für alles, was sich nicht rückgängig machen lässt, immer mit Bestätigung
import { button, element } from "./dom.ts";
import { t } from "./i18n.ts";

export const resetControl = (
  label: string,
  warning: string,
  reset: () => Promise<void>,
  enabled = true,
) => confirmControl(label, warning, reset, {
  confirm: t("reset.confirm"),
  done: t("reset.done"),
  failed: t("reset.failed"),
}, enabled);

/** Knopf, der erst erklärt, was verloren geht, und dann nochmals fragt. */
export function confirmControl(
  label: string,
  warning: string,
  action: () => Promise<void>,
  texts: { confirm: string; done: string; failed: string },
  enabled = true,
): HTMLElement {
  const box = element("div", [], "zuruecksetzen");
  box.ariaLive = "polite";
  const ask = button(label, () => {
    const confirm = button(texts.confirm, run, "gefahr");
    const cancel = button(t("common.cancel"), () => showStart(""));
    async function run(): Promise<void> {
      confirm.disabled = cancel.disabled = true;
      try {
        await action();
        showStart(texts.done);
      } catch (error) {
        showStart(`${texts.failed}: ${error}`, true);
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
