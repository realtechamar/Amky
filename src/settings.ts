// Einstellungen: Datenordner, Gerätename, Lernoptionen (FSRS-Zielquote, Active Recall,
// Pomodoro-Profil, Warm-up, Tagesziel), Export/Speicherschutz & Backups.
import pkg from "../package.json";
import { formatBackupDate, formatBackupName, formatBackupSize } from "./backup.ts";
import { RETENTION_LEVELS, type TargetRetention } from "./cards.ts";
import { deviceForm } from "./device.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import { errorLogSection } from "./error-log.ts";
import { formatLastExport, getLastExportDate } from "./export.ts";
import { showExport } from "./export-view.ts";
import type { Chapter } from "./format.ts";
import { isSafeUrl } from "./material.ts";
import { getStorageEstimate, hasDataFolder, requestStoragePersist, tauri } from "./platform.ts";
import { POMODORO_PRESET_LIST, type PomodoroPresetId } from "./pomodoro.ts";
import { syncPomodoroPreferences } from "./pomodoro-view.ts";
import { loadPreferences, savePreferences } from "./preferences.ts";
import { afterUpdates, resetAllProgress } from "./progress-store.ts";
import { clearFlagged } from "./ranked-store.ts";
import { confirmControl, resetControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import { createBackup, getDataDir, getDevice, listBackups, restoreBackup, setDataDir } from "./storage.ts";
import { clearTypingHistory } from "./typing-store.ts";

interface Changes {
  onFolder: () => Promise<void>;
  onDevice: (name: string) => void;
  chapters: () => Chapter[];
}

export function showSettings(device: string, changes: Changes, back: () => void): void {
  const here = () => showSettings(device, changes, back);
  const allChapters = changes.chapters();
  const exportAll = button(
    `Alle Themen exportieren (${plural(allChapters.length, "Kapitel", "Kapitel")})`,
    () => showExport(changes.chapters(), "Alle Themen", here),
    "primaer",
  );
  exportAll.disabled = allChapters.length === 0;

  const persistLine = element("p", "Speicherschutz wird geprüft …", "hinweis");
  const estimateLine = element("p", "", "hinweis");
  if (!tauri()) {
    void requestStoragePersist().then((state) => {
      persistLine.textContent = state === "granted"
        ? "Speicherschutz (Browser): aktiv – dauerhafter Speicher zugesagt."
        : state === "denied"
          ? "Speicherschutz (Browser): nicht zugesagt – bitte regelmässig exportieren."
          : "Speicherschutz (Browser): von diesem Browser nicht unterstützt – bitte regelmässig exportieren.";
    });
    void getStorageEstimate().then((info) => {
      if (!info) return;
      estimateLine.textContent = `Lokaler Browser-Speicher: ${formatBackupSize(info.usageBytes)} von ${formatBackupSize(info.quotaBytes)} belegt.`;
    });
  }

  showPage([
    pageTitle(
      `${hasDataFolder() ? "Datenordner und Gerätename gelten" : "Der Gerätename gilt"} nur für dieses Gerät`,
      "Einstellungen",
    ),
    element("div", [
      ...(hasDataFolder() ? [element("section", [folderForm(changes.onFolder)], "bereich")] : []),
      element("section", [deviceForm(device, "Umbenennen", changes.onDevice)], "bereich"),
      learningOptionsSection(),
      element("section", [
        element("h2", "Export"),
        element("p", "Exportiere alle Kapitel als Amky-ZIP (wiederimportierbar) oder als Anki-CSV.", "hinweis"),
        element("p", `Letzter Export: ${formatLastExport(getLastExportDate())}`, "hinweis"),
        ...(!tauri() ? [persistLine, estimateLine] : []),
        element("div", [exportAll], "knoepfe"),
      ], "bereich"),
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
            clearTypingHistory();
          },
        ),
      ], "bereich"),
      backupSection(changes.onFolder),
      errorLogSection(pkg.version),
    ], "bereiche"),
  ], back, undefined, { nav: "einstellungen" });
}

function learningOptionsSection(): HTMLElement {
  const prefs = loadPreferences();

  const fourSteps = element("input");
  fourSteps.type = "checkbox";
  fourSteps.checked = prefs.fourStepRating;
  fourSteps.addEventListener("change", () => {
    savePreferences({ fourStepRating: fourSteps.checked });
  });

  const activeRecall = element("input");
  activeRecall.type = "checkbox";
  activeRecall.checked = prefs.activeRecallTyping;
  activeRecall.addEventListener("change", () => {
    savePreferences({ activeRecallTyping: activeRecall.checked });
  });

  const retentionSelect = element("select", [], "feld");
  retentionSelect.ariaLabel = "FSRS Ziel-Behaltensquote";
  const retentionLabels: Record<TargetRetention, string> = {
    0.8: "80 % – Weniger Wiederholungen (entspannt)",
    0.85: "85 % – Ausgewogen (empfohlen)",
    0.9: "90 % – Standard (empfohlen)",
    0.92: "92 % – Prüfungsintensiv (mehr Wiederholungen)",
  };
  for (const level of RETENTION_LEVELS) {
    const opt = element("option", retentionLabels[level]);
    opt.value = String(level);
    opt.selected = prefs.targetRetention === level;
    retentionSelect.append(opt);
  }
  const retentionStatus = element("p", "", "hinweis");
  retentionStatus.role = "status";
  retentionSelect.addEventListener("change", () => {
    const next = Number(retentionSelect.value) as TargetRetention;
    savePreferences({ targetRetention: next });
    retentionStatus.textContent = `Ziel-Behaltensquote auf ${Math.round(next * 100)} % gespeichert (gilt ab der nächsten Bewertung).`;
  });

  const presetSelect = element("select", [], "feld");
  presetSelect.ariaLabel = "Standard-Pomodoro-Profil";
  for (const preset of POMODORO_PRESET_LIST) {
    const opt = element("option", `${preset.label} (${preset.rounds} Runden)`);
    opt.value = preset.id;
    opt.selected = prefs.pomodoroPreset === preset.id;
    presetSelect.append(opt);
  }
  presetSelect.addEventListener("change", () => {
    savePreferences({ pomodoroPreset: presetSelect.value as PomodoroPresetId });
    syncPomodoroPreferences();
  });

  const soundToggle = element("input");
  soundToggle.type = "checkbox";
  soundToggle.checked = prefs.pomodoroSound;
  soundToggle.addEventListener("change", () => {
    savePreferences({ pomodoroSound: soundToggle.checked });
    syncPomodoroPreferences();
  });

  const goalInput = element("input", "", "feld");
  goalInput.type = "number";
  goalInput.min = "5";
  goalInput.max = "500";
  goalInput.step = "5";
  goalInput.value = String(prefs.dailyGoal);
  goalInput.ariaLabel = "Tagesziel in Karten";
  const goalStatus = element("p", "", "hinweis");
  goalStatus.role = "status";
  goalInput.addEventListener("change", () => {
    const val = Math.min(500, Math.max(5, Math.round(Number(goalInput.value) || 20)));
    goalInput.value = String(val);
    savePreferences({ dailyGoal: val });
    goalStatus.textContent = `Tagesziel auf ${val} Karten pro Tag gesetzt.`;
  });

  const warmupToggle = element("input");
  warmupToggle.type = "checkbox";
  warmupToggle.checked = prefs.warmupEnabled;
  warmupToggle.addEventListener("change", () => {
    savePreferences({ warmupEnabled: warmupToggle.checked });
  });

  const aiLinkInput = element("input", "", "feld");
  aiLinkInput.type = "url";
  aiLinkInput.placeholder = "https://chatgpt.com/g/… oder Gemini-Gem-Link";
  aiLinkInput.value = prefs.customAiUrl;
  aiLinkInput.ariaLabel = "Eigener KI-Link (optional)";
  aiLinkInput.autocomplete = "off";
  aiLinkInput.spellcheck = false;
  const aiLinkStatus = element("p", "", "hinweis");
  aiLinkStatus.role = "status";
  aiLinkInput.addEventListener("change", () => {
    const val = aiLinkInput.value.trim();
    if (!val) {
      savePreferences({ customAiUrl: "" });
      aiLinkStatus.className = "hinweis";
      aiLinkStatus.textContent = "Eigener KI-Link entfernt – Standardauswahl (ChatGPT, Claude, Gemini) aktiv.";
      return;
    }
    if (!isSafeUrl(val)) {
      aiLinkStatus.className = "fehler";
      aiLinkStatus.textContent = "Bitte eine gültige Adresse mit https:// oder http:// eingeben.";
      return;
    }
    savePreferences({ customAiUrl: val });
    aiLinkStatus.className = "hinweis";
    aiLinkStatus.textContent = "Eigener KI-Link gespeichert – «Mit KI erstellen» kopiert ab jetzt nur dein Thema und öffnet diesen Link.";
  });

  return element("section", [
    element("h2", "Lernen & Fokus"),
    element("label", [
      fourSteps,
      " Vier Bewertungsstufen bei Karteikarten (Nochmal · Schwer · Gut · Leicht)",
    ], "option"),
    element("p", "Standardmässig bewertest du mit «Nochmal (1)» und «Gut (2)».", "hinweis"),
    element("label", [
      activeRecall,
      " Active-Recall-Schreibmodus: Antwort bei Karteikarten vor dem Aufdecken eintippen",
    ], "option"),
    element("label", ["FSRS Ziel-Behaltensquote", retentionSelect]),
    element("p", "85–90 % bieten das beste Verhältnis aus Erinnerung und Aufwand. Höhere Werte steigern die täglichen Karten spürbar.", "hinweis"),
    retentionStatus,
    element("label", ["Pomodoro Standard-Profil", presetSelect]),
    element("label", [
      soundToggle,
      " Sanfter Signalton beim Pomodoro-Phasenwechsel",
    ], "option"),
    element("label", [
      warmupToggle,
      " Kurzes Warm-up vor dem Lernen anbieten (max. 3 Min., jederzeit überspringbar)",
    ], "option"),
    element("label", ["Tagesziel (Karten pro Tag)", goalInput]),
    goalStatus,
    element("label", ["Eigener KI-Link (optional)", aiLinkInput]),
    element("p", "Optionaler Link zu deinem Custom GPT oder Gemini-Gem. Ohne Link nutzt Amky ChatGPT, Claude oder Gemini direkt.", "hinweis"),
    aiLinkStatus,
  ], "bereich");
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

function backupSection(onRestored: Changes["onFolder"]): HTMLElement {
  const folderHint = element("p", "", "hinweis");
  const status = element("p", "", "hinweis");
  status.ariaLive = "polite";
  const list = element("div", [], "backup-liste");

  const showStatus = (message: string, failed = false) => {
    status.textContent = message;
    status.className = failed ? "fehler" : "hinweis";
  };

  const nowButton = button("Backup jetzt", async () => {
    nowButton.disabled = true;
    showStatus("Backup wird erstellt …");
    try {
      const [name, size] = await afterUpdates(async () => {
        const [, current] = await listBackups();
        const names = current.map(([entry]) => entry);
        return createBackup(formatBackupName(new Date(), names));
      });
      await refresh();
      showStatus(`Backup erstellt: ${name} (${formatBackupSize(size)}).`);
    } catch (error) {
      showStatus(`Backup fehlgeschlagen: ${error}`, true);
    } finally {
      nowButton.disabled = false;
    }
  }, "primaer");

  async function refresh(): Promise<void> {
    try {
      const [dir, backups] = await listBackups();
      folderHint.textContent = `Speicherort (ausserhalb von LernApp): ${dir}`;
      if (backups.length === 0) {
        list.replaceChildren(element("p", "Noch keine Backups vorhanden.", "hinweis"));
        return;
      }
      list.replaceChildren(
        ...backups.map(([name, size]) =>
          element("div", [
            element("div", [
              element("strong", formatBackupDate(name)),
              element("span", `${name} · ${formatBackupSize(size)}`, "kachel-info"),
            ], "backup-info"),
            confirmControl(
              "Wiederherstellen",
              `Stand vom ${formatBackupDate(name)} wiederherstellen? Vorher wird automatisch ein Backup des aktuellen Stands angelegt. Audio und Material bleiben unverändert.`,
              async () => {
                const [restored, safety] = await afterUpdates(async () => {
                  const [, current] = await listBackups();
                  const safetyName = formatBackupName(new Date(), current.map(([entry]) => entry));
                  return restoreBackup(name, safetyName);
                });
                await onRestored();
                await refresh();
                showStatus(
                  `Wiederhergestellt (${plural(restored, "Datei", "Dateien")}). Vorheriger Stand gesichert als ${safety}.`,
                );
              },
              { confirm: "Ja, wiederherstellen", done: "", failed: "Wiederherstellen fehlgeschlagen" },
            ),
          ], "backup-zeile"),
        ),
      );
    } catch (error) {
      showStatus(`Backups konnten nicht geladen werden: ${error}`, true);
    }
  }

  void refresh();

  return element("section", [
    element("h2", "Backups"),
    element("p",
      "Beim Start höchstens 1× pro Tag automatisch (inhalte und fortschritt, ohne Audio und Material). Die letzten 14 bleiben erhalten.",
      "hinweis"),
    folderHint,
    element("div", [nowButton], "knoepfe"),
    status,
    list,
  ], "bereich ki");
}
