// Gerätename: Nach ihm heisst die Fortschrittsdatei, darum braucht jedes Gerät einen eigenen.
import { button, element } from "./dom.ts";
import { t } from "./i18n.ts";
import { afterUpdates } from "./progress-store.ts";
import { setDeviceName } from "./storage.ts";

/** Formular für den ersten Start und für die Einstellungen */
export function deviceForm(name: string, label: string, onSaved: (name: string) => void): HTMLFormElement {
  const input = element("input", "", "feld");
  input.type = "text";
  input.value = name;
  input.required = true;
  input.maxLength = 50;
  input.spellcheck = false;
  input.autocomplete = "off";
  const status = element("div");
  status.ariaLive = "polite";
  const submit = element("button", label);

  async function save(wanted: string, confirmed: boolean): Promise<void> {
    try {
      const saved = await afterUpdates(() => setDeviceName(wanted, confirmed));
      if (saved !== null) {
        input.value = saved;
        status.replaceChildren(element("p", t("device.saved")));
        onSaved(saved);
        return;
      }
      status.replaceChildren(
        element("p", t("device.exists", { name: wanted })),
        element("div", [
          button(t("device.useExisting"), () => void save(wanted, true)),
          button(t("device.otherName"), () => {
            status.replaceChildren();
            input.select();
          }),
        ], "knoepfe"),
      );
    } catch (error) {
      status.replaceChildren(element("p", String(error), "fehler"));
    }
  }

  const form = element("form", [
    element("label", [t("device.label"), input]),
    element("p", t("device.hint"), "hinweis"),
    submit,
    status,
  ]);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void save(input.value.trim(), false);
  });
  return form;
}
