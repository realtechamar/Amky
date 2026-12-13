// Einstellungen: Datenordner und Gerätename. Beides gilt nur für dieses Gerät.
import { deviceForm } from "./device.ts";
import { element, pageTitle } from "./dom.ts";
import { hasDataFolder } from "./platform.ts";
import { afterUpdates, resetAllProgress } from "./progress-store.ts";
import { clearFlagged } from "./ranked-store.ts";
import { resetControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import { getDataDir, getDevice, setDataDir } from "./storage.ts";

interface Changes {
  onFolder: () => Promise<void>;
  onDevice: (name: string) => void;
}

export function showSettings(device: string, changes: Changes, back: () => void): void {
  showPage([
    pageTitle(
      `${hasDataFolder() ? "Datenordner und Gerätename gelten" : "Der Gerätename gilt"} nur für dieses Gerät`,
      "Einstellungen",
    ),
    element("div", [
      ...(hasDataFolder() ? [element("section", [folderForm(changes.onFolder)], "bereich")] : []),
      element("section", [deviceForm(device, "Umbenennen", changes.onDevice)], "bereich"),
      element("section", [
        element("h2", "Fortschritt"),
        element("p", "Ein einzelnes Thema setzt du auf seiner Themenseite zurück.", "hinweis"),
        resetControl(
          "Alles zurücksetzen",
          "Alle Lernkarten gelten danach auf allen Geräten wieder als neu. Punkte, Trefferquote, " +
            "Lernzeit und Serie beginnen bei null. Deine Themen bleiben. Das lässt sich nicht rückgängig machen.",
          async () => {
            await resetAllProgress();
            clearFlagged();
          },
        ),
      ], "bereich"),
    ], "bereiche"),
  ], back);
}

function folderForm(onChanged: Changes["onFolder"]): HTMLFormElement {
  const input = element("input", "", "feld");
  input.type = "text";
  input.required = true;
  input.spellcheck = false;
  input.autocomplete = "off";
  const status = element("p");
  status.ariaLive = "polite";
  const show = (message: string, failed = false) => {
    status.textContent = message;
    status.className = failed ? "fehler" : "";
  };
  let current = "";
  getDataDir().then(
    (path) => (input.value = current = path),
    (error) => show(String(error), true),
  );

  const form = element("form", [
    element("label", ["Datenordner", input]),
    element("p", "Vorhandene Dateien werden beim Ändern nicht verschoben.", "hinweis"),
    element("button", "Ändern"),
    status,
  ]);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const path = await afterUpdates(() => setDataDir(input.value));
      const changed = path !== current;
      input.value = current = path;
      await onChanged();
      const [name, , used] = await getDevice();
      show(changed && used
        ? `Ordner geändert. Dort gibt es schon Fortschritt von „${name}“. Gehört er zu einem anderen Gerät, ändere den Gerätenamen.`
        : "Ordner gespeichert.");
    } catch (error) {
      show(String(error), true);
    }
  });
  return form;
}
