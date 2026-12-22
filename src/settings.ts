// Einstellungen: Datenordner, Gerätename, Lernoptionen (FSRS-Zielquote, Active Recall,
// Pomodoro-Profil, Warm-up, Tagesziel), Export/Speicherschutz & Backups.
import pkg from "../package.json";
import { formatBackupDate, formatBackupName, formatBackupSize } from "./backup.ts";
import { RETENTION_LEVELS, type TargetRetention } from "./cards.ts";
import { deviceForm } from "./device.ts";
import { button, element, pageTitle } from "./dom.ts";
import { errorLogSection } from "./error-log.ts";
import { formatLastExport, getLastExportDate } from "./export.ts";
import { showExport } from "./export-view.ts";
import type { Chapter } from "./format.ts";
import { t, tPlural, type TranslationKey } from "./i18n.ts";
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
    t("createHub.exportAllBtn", { count: tPlural(allChapters.length, "unit.chapter.one", "unit.chapter.many") }),
    () => showExport(changes.chapters(), t("home.allTopics"), here),
    "primaer",
  );
  exportAll.disabled = allChapters.length === 0;

  const persistLine = element("p", t("settings.persistChecking"), "hinweis");
  const estimateLine = element("p", "", "hinweis");
  if (!tauri()) {
    void requestStoragePersist().then((state) => {
      persistLine.textContent = state === "granted"
        ? t("settings.persistGranted")
        : state === "denied"
          ? t("settings.persistDenied")
          : t("settings.persistUnsupported");
    });
    void getStorageEstimate().then((info) => {
      if (!info) return;
      estimateLine.textContent = t("settings.storageEstimate", {
        used: formatBackupSize(info.usageBytes),
        quota: formatBackupSize(info.quotaBytes),
      });
    });
  }

  const dataExtras = element("details", [
    element("summary", t("settings.advancedTitle"), "einstellungen-erweitert-titel"),
    element("div", [
      element("div", [
        element("h3", t("createHub.exportTitle")),
        element("p", t("createHub.exportDesc"), "hinweis"),
        element("p", t("createHub.lastExport", { date: formatLastExport(getLastExportDate()) }), "hinweis"),
        ...(!tauri() ? [persistLine, estimateLine] : []),
        element("div", [exportAll], "knoepfe"),
      ], "einstellungen-unterblock"),
      backupSection(changes.onFolder, true),
      element("div", [
        element("h3", t("nav.progress")),
        element("p", t("settings.progressResetHint"), "hinweis"),
        resetControl(
          t("settings.resetAll"),
          t("settings.resetAllWarn"),
          async () => {
            await resetAllProgress();
            clearFlagged();
            clearTypingHistory();
          },
        ),
      ], "einstellungen-unterblock"),
      errorLogSection(pkg.version, true),
    ], "einstellungen-erweitert-inhalt"),
  ], "einstellungen-erweitert");

  const dataSection = element("section", [
    element("h2", t("settings.secData")),
    ...(hasDataFolder() ? [element("div", [folderForm(changes.onFolder)], "einstellungen-unterblock")] : []),
    element("div", [deviceForm(device, t("common.rename"), changes.onDevice)], "einstellungen-unterblock"),
    dataExtras,
  ], "bereich");

  showPage([
    pageTitle(
      hasDataFolder() ? t("settings.subtitleFolder") : t("settings.subtitleDevice"),
      t("nav.settings"),
    ),
    element("div", [
      dataSection,
      learningOptionsSection(),
      pomodoroOptionsSection(),
    ], "einstellungen-spalte"),
  ], back, undefined, { nav: "einstellungen", rerender: here });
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
  retentionSelect.ariaLabel = t("settings.retentionLabel");
  const retentionKeys: Record<TargetRetention, TranslationKey> = {
    0.8: "settings.retention.0.8",
    0.85: "settings.retention.0.85",
    0.9: "settings.retention.0.9",
    0.92: "settings.retention.0.92",
  };
  for (const level of RETENTION_LEVELS) {
    const opt = element("option", t(retentionKeys[level]));
    opt.value = String(level);
    opt.selected = prefs.targetRetention === level;
    retentionSelect.append(opt);
  }
  const retentionStatus = element("p", "", "hinweis");
  retentionStatus.role = "status";
  retentionSelect.addEventListener("change", () => {
    const next = Number(retentionSelect.value) as TargetRetention;
    savePreferences({ targetRetention: next });
    retentionStatus.textContent = t("settings.retentionSaved", { percent: Math.round(next * 100) });
  });

  const warmupToggle = element("input");
  warmupToggle.type = "checkbox";
  warmupToggle.checked = prefs.warmupEnabled;
  warmupToggle.addEventListener("change", () => {
    savePreferences({ warmupEnabled: warmupToggle.checked });
  });

  const goalInput = element("input", "", "feld");
  goalInput.type = "number";
  goalInput.min = "5";
  goalInput.max = "500";
  goalInput.step = "5";
  goalInput.value = String(prefs.dailyGoal);
  goalInput.ariaLabel = t("settings.dailyGoalAria");
  const goalStatus = element("p", "", "hinweis");
  goalStatus.role = "status";
  goalInput.addEventListener("change", () => {
    const val = Math.min(500, Math.max(5, Math.round(Number(goalInput.value) || 20)));
    goalInput.value = String(val);
    savePreferences({ dailyGoal: val });
    goalStatus.textContent = t("settings.dailyGoalSaved", { value: val });
  });

  const aiLinkInput = element("input", "", "feld");
  aiLinkInput.type = "url";
  aiLinkInput.placeholder = t("settings.aiLinkPlaceholder");
  aiLinkInput.value = prefs.customAiUrl;
  aiLinkInput.ariaLabel = t("settings.aiLinkLabel");
  aiLinkInput.autocomplete = "off";
  aiLinkInput.spellcheck = false;
  const aiLinkStatus = element("p", "", "hinweis");
  aiLinkStatus.role = "status";
  aiLinkInput.addEventListener("change", () => {
    const val = aiLinkInput.value.trim();
    if (!val) {
      savePreferences({ customAiUrl: "" });
      aiLinkStatus.className = "hinweis";
      aiLinkStatus.textContent = t("settings.aiLinkRemoved");
      return;
    }
    if (!isSafeUrl(val)) {
      aiLinkStatus.className = "fehler";
      aiLinkStatus.textContent = t("settings.aiLinkInvalid");
      return;
    }
    savePreferences({ customAiUrl: val });
    aiLinkStatus.className = "hinweis";
    aiLinkStatus.textContent = t("settings.aiLinkSaved");
  });

  return element("section", [
    element("h2", t("settings.secLearning")),
    element("div", [
      element("label", [fourSteps, t("settings.fourSteps")], "option"),
      element("p", t("settings.fourStepsHint"), "hinweis"),
      element("label", [activeRecall, t("settings.activeRecall")], "option"),
      element("label", [t("settings.retentionLabel"), retentionSelect]),
      element("p", t("settings.retentionHint"), "hinweis"),
      retentionStatus,
      element("label", [warmupToggle, t("settings.warmupToggle")], "option"),
    ], "einstellungen-unterblock"),
    element("div", [
      element("label", [t("settings.dailyGoalLabel"), goalInput]),
      goalStatus,
      element("label", [t("settings.aiLinkLabel"), aiLinkInput]),
      element("p", t("settings.aiLinkHint"), "hinweis"),
      aiLinkStatus,
    ], "einstellungen-unterblock"),
  ], "bereich");
}

function pomodoroOptionsSection(): HTMLElement {
  const prefs = loadPreferences();

  const presetSelect = element("select", [], "feld");
  presetSelect.ariaLabel = t("settings.pomodoroPreset");
  for (const preset of POMODORO_PRESET_LIST) {
    const label = t(`pomodoro.preset.${preset.id}` as TranslationKey);
    const opt = element("option", t("pomodoro.presetRounds", { label, rounds: preset.rounds }));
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

  return element("section", [
    element("h2", t("settings.secPomodoro")),
    element("label", [t("settings.pomodoroPreset"), presetSelect]),
    element("label", [soundToggle, t("settings.pomodoroSound")], "option"),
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
    element("label", [t("settings.folderLabel"), input]),
    element("p", t("settings.folderHint"), "hinweis"),
    element("button", t("settings.changeBtn")),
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
        ? t("settings.folderExists", { name: name ?? "" })
        : t("settings.folderSaved"));
    } catch (error) {
      show(String(error), true);
    }
  });
  return form;
}

function backupSection(onRestored: Changes["onFolder"], embedded = false): HTMLElement {
  const folderHint = element("p", "", "hinweis");
  const status = element("p", "", "hinweis");
  status.ariaLive = "polite";
  const list = element("div", [], "backup-liste");

  const showStatus = (message: string, failed = false) => {
    status.textContent = message;
    status.className = failed ? "fehler" : "hinweis";
  };

  const nowButton = button(t("settings.backupNow"), async () => {
    nowButton.disabled = true;
    showStatus(t("settings.backupCreating"));
    try {
      const [name, size] = await afterUpdates(async () => {
        const [, current] = await listBackups();
        const names = current.map(([entry]) => entry);
        return createBackup(formatBackupName(new Date(), names));
      });
      await refresh();
      showStatus(t("settings.backupCreated", { name, size: formatBackupSize(size) }));
    } catch (error) {
      showStatus(t("settings.backupFailed", { error: String(error) }), true);
    } finally {
      nowButton.disabled = false;
    }
  }, "primaer");

  async function refresh(): Promise<void> {
    try {
      const [dir, backups] = await listBackups();
      folderHint.textContent = t("settings.backupDir", { dir });
      if (backups.length === 0) {
        list.replaceChildren(element("p", t("settings.backupEmpty"), "hinweis"));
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
              t("settings.restore"),
              t("settings.restoreWarn", { date: formatBackupDate(name) }),
              async () => {
                const [restored, safety] = await afterUpdates(async () => {
                  const [, current] = await listBackups();
                  const safetyName = formatBackupName(new Date(), current.map(([entry]) => entry));
                  return restoreBackup(name, safetyName);
                });
                await onRestored();
                await refresh();
                showStatus(
                  t("settings.restoreDone", {
                    count: tPlural(restored, "unit.file.one", "unit.file.many"),
                    safety,
                  }),
                );
              },
              { confirm: t("settings.restoreConfirm"), done: "", failed: t("settings.restoreFailed") },
            ),
          ], "backup-zeile"),
        ),
      );
    } catch (error) {
      showStatus(t("settings.backupLoadFail", { error: String(error) }), true);
    }
  }

  void refresh();

  return element(embedded ? "div" : "section", [
    element(embedded ? "h3" : "h2", t("settings.backupsTitle")),
    element("p", t("settings.backupsDesc"), "hinweis"),
    folderHint,
    element("div", [nowButton], "knoepfe"),
    status,
    list,
  ], embedded ? "einstellungen-unterblock" : "bereich ki");
}
