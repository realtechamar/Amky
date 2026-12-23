import { aiGuide } from "./ai-guide.ts";
import { formatBackupName, shouldRunDailyBackup } from "./backup.ts";
import { showCreate } from "./editor-view.ts";
import { deviceForm } from "./device.ts";
import { button, element, pageTitle } from "./dom.ts";
import { installErrorLogHandlers, logError } from "./error-log.ts";
import {
  formatLastExport,
  getLastExportDate,
  hasUserContentToExport,
  shouldShowExportReminder,
} from "./export.ts";
import { showExport } from "./export-view.ts";
import { homeView } from "./home.ts";
import { getLanguage, onLanguageChange, setLanguage, t, tPlural } from "./i18n.ts";
import { createImportPanel } from "./import.ts";
import { showInfo } from "./info-view.ts";
import { installLessons, lessonIds } from "./lessons.ts";
import { preinstalledEnFiles, preinstalledFiles } from "./lesson-files.ts";
import { buildLibrary, type Library, type StoredFile } from "./library.ts";
import { showLibraryView } from "./library-view.ts";
import { createPreinstalledLocalizer } from "./preinstalled-i18n.ts";
import { isIosWeb, needsInstall, requestStoragePersist, tauri } from "./platform.ts";
import { showFocusTimer } from "./pomodoro-view.ts";
import { loadPreferences } from "./preferences.ts";
import { afterUpdates, readProgress } from "./progress-store.ts";
import { searchResultsView } from "./search-view.ts";
import { showSettings } from "./settings.ts";
import {
  clearSearchInput,
  focusGlobalSearch,
  setShellDevice,
  setupShell,
  showPage,
  type NavSection,
} from "./shell.ts";
import { setupShortcuts } from "./shortcuts.ts";
import { showStats } from "./stats-view.ts";
import { createBackup, getDataDir, getDevice, listBackups, listChapters, listMaterials } from "./storage.ts";
import { getActiveTheme, initTheme, setTheme } from "./theme.ts";
import { showFolder, type Place } from "./topic.ts";
import { isWarmupDoneToday, markWarmupDoneToday } from "./warmup.ts";
import { showWarmup } from "./warmup-view.ts";

const preinstalledLocalizer = createPreinstalledLocalizer(preinstalledFiles, preinstalledEnFiles);
let rawChapters: StoredFile[] = [];
let rawMaterials: StoredFile[] = [];
let library: Library = buildLibrary([]);
/** null, solange das Gerät noch keinen Namen hat */
let device: string | null = null;
let suggestion = "";
let exportReminderDismissed = false;
let currentSection: NavSection = "start";

const place: Place = { library: () => library, reload: loadLibrary, home: showHome };

let importer = createImportPanel(place, () => showCreate(place, (chapter) =>
  showFolder(place, [chapter.topic, chapter.subtopic]), showCreateHub), showCreateHub);

function rebuildLibrary(): void {
  const base = buildLibrary(rawChapters, rawMaterials);
  const lang = getLanguage();
  const chapters = base.chapters.map((chapter) => preinstalledLocalizer.localizeChapter(chapter, lang));
  const paths = new Map<import("./format.ts").Chapter, string>();
  base.chapters.forEach((orig, idx) => {
    const filePath = base.paths.get(orig);
    if (filePath !== undefined) paths.set(chapters[idx], filePath);
  });
  library = { ...base, chapters, paths };
}

async function loadLibrary(): Promise<void> {
  try {
    await getDataDir(); // legt den Ordner an, falls er fehlt
    const [chapters, materials] = await Promise.all([listChapters(), listMaterials()]);
    rawChapters = chapters;
    rawMaterials = materials;
    rebuildLibrary();
  } catch (error) {
    logError("loadLibrary", error);
    rawChapters = [];
    rawMaterials = [];
    library = { ...buildLibrary([]), problems: [String(error)] };
  }
}

function navigateTo(section: NavSection): void {
  if (device === null) {
    askDeviceName();
    return;
  }
  currentSection = section;
  if (section === "start") showHome();
  else if (section === "bibliothek") showLibraryView(place);
  else if (section === "fortschritt") void showStats(library.chapters, showHome);
  else if (section === "erstellen") showCreateHub();
  else if (section === "info") showInfo({ openCreate: () => navigateTo("erstellen"), openSettings });
  else if (section === "einstellungen") openSettings();
}

function openSettings(): void {
  if (device === null) return;
  const name = device;
  showSettings(name, {
    onFolder: openFolder,
    onDevice: (changed) => {
      device = changed;
      setShellDevice(changed);
    },
    chapters: () => library.chapters,
  }, showHome);
}

function showHome(): void {
  if (device === null) {
    askDeviceName();
    return;
  }
  currentSection = "start";
  setShellDevice(device);
  showPage([
    ...homeView(library, {
      openTopic: (folder) => showFolder(place, folder.path),
      openCreate: () => navigateTo("erstellen"),
    }),
    ...installHint(),
    ...exportHint(),
    ...warmupHint(),
  ], null, undefined, { nav: "start", rerender: showHome });
}

/** B2: Dezentes, überspringbares Warm-up als schmale Zeile (in Einstellungen abschaltbar). */
function warmupHint(): HTMLElement[] {
  const allCards = library.chapters.flatMap((ch) => ch.cards);
  if (allCards.length === 0 || !loadPreferences().warmupEnabled || isWarmupDoneToday()) return [];
  return [
    element("section", [
      element("span", t("home.warmupTitle"), "hinweis-schmal-text"),
      element("div", [
        button(t("home.warmupStart"), () => void showWarmup(allCards, showHome), "primaer pill-knopf"),
        button(t("home.warmupSkipToday"), () => {
          markWarmupDoneToday();
          showHome();
        }, "filter-knopf"),
      ], "warmup-aktionen"),
    ], "bereich hinweis-schmal warmup-leiste"),
  ];
}

function showCreateHub(): void {
  importer.clear();
  const allChapters = library.chapters;
  const exportBtn = button(
    t("createHub.exportAllBtn", { count: tPlural(allChapters.length, "unit.chapter.one", "unit.chapter.many") }),
    () => showExport(library.chapters, t("home.allTopics"), showCreateHub),
  );
  exportBtn.disabled = allChapters.length === 0;

  showPage([
    pageTitle(t("createHub.subtitle"), t("createHub.title")),
    element("div", [
      importer.panel,
      element("section", [
        element("h2", t("createHub.exportTitle")),
        element("p", t("createHub.exportDesc"), "hinweis"),
        element("p", t("createHub.lastExport", { date: formatLastExport(getLastExportDate()) }), "hinweis"),
        element("div", [exportBtn], "knoepfe"),
      ], "bereich"),
    ], "bereiche"),
    aiGuide({ onImportChapter: (chapter, json) => importer.importParsedChapter(chapter, json) }),
  ], null, importer.clear, { nav: "erstellen", rerender: showCreateHub });
}

function handleSearch(query: string): void {
  if (device === null) return;
  const trimmed = query.trim();
  if (!trimmed) {
    navigateTo(currentSection);
    return;
  }
  const close = () => {
    clearSearchInput();
    navigateTo(currentSection);
  };
  showPage(
    searchResultsView(library, trimmed, {
      openFolder: (path) => {
        clearSearchInput();
        showFolder(place, path);
      },
      openChapter: (chapter) => {
        clearSearchInput();
        showFolder(place, [chapter.topic, chapter.subtopic, chapter.chapter]);
      },
      openLibrary: () => {
        clearSearchInput();
        navigateTo("bibliothek");
      },
      close,
    }),
    close,
    undefined,
    { nav: null, rerender: () => handleSearch(query) },
  );
}

/** Im Safari-Tab kann das iPhone Daten nach sieben Tagen löschen, auf dem Home-Bildschirm nicht. */
function installHint(): HTMLElement[] {
  if (!needsInstall()) return [];
  return [element("section", [
    element("h2", t("home.iosInstallTitle")),
    element("p", t("home.iosInstallBody")),
  ], "bereich hinweis-box")];
}

/** iOS-Hinweis und 7-Tage-Export-Erinnerung in der PWA (erst wenn eigene Inhalte oder Lernstand existieren). */
function exportHint(): HTMLElement[] {
  if (tauri()) return [];
  const chapters = library.chapters;
  if (chapters.length === 0) return [];
  const slot = element("div");
  slot.hidden = true;

  void readProgress()
    .then(({ progress }) => {
      if (!slot.isConnected) return;
      if (!hasUserContentToExport(chapters, lessonIds, progress)) return;
      const ios = isIosWeb();
      const due = shouldShowExportReminder({
        chapters,
        lessonIds,
        progress,
        lastExportIso: getLastExportDate(),
        dismissed: exportReminderDismissed,
      });
      if (!ios && !due) return;

      const exportNow = button(
        t("home.exportNow"),
        () => showExport(library.chapters, t("home.allTopics"), showHome),
        "primaer",
      );
      const actions: HTMLElement[] = [exportNow];
      if (!ios && due) {
        actions.push(button(t("home.remindLater"), () => {
          exportReminderDismissed = true;
          showHome();
        }));
      }

      const text = ios
        ? t("home.iosExportBody") + (due ? t("home.iosExportOverdue") : "")
        : t("home.exportOverdueBody");

      slot.replaceChildren(
        element("section", [
          element("span", text, "hinweis-schmal-text"),
          element("div", actions, "warmup-aktionen"),
        ], "bereich hinweis-box hinweis-schmal"),
      );
      slot.hidden = false;
    })
    .catch(() => {
      // Fortschritt unlesbar -> Startseite nicht blockieren.
    });

  return [slot];
}

/** Nach dem Start und nach einem Wechsel des Datenordners */
async function openFolder(): Promise<void> {
  const problems = await installLessons(() =>
    showPage([element("p", t("setup.loadingLessons"), "unterzeile")], null),
  ).catch((error) => [String(error)]);
  await loadLibrary();
  // Ist der ganze Ordner nicht erreichbar, steht das schon da.
  library.problems.push(...problems.filter((problem) => !library.problems.includes(problem)));
}

/** Beim ersten Start zuerst nach dem Gerätenamen fragen (inkl. Sprach- und Hell/Dunkel-Wahl). */
function askDeviceName(): void {
  setShellDevice(null);
  const lang = getLanguage();
  const theme = getActiveTheme();

  const langGroup = element("div", [
    Object.assign(button("DE", () => setLanguage("de", true)), { ariaPressed: String(lang === "de") }),
    element("span", "|", "sprache-trenner"),
    Object.assign(button("EN", () => setLanguage("en", true)), { ariaPressed: String(lang === "en") }),
  ], "umschalter-zeile");
  langGroup.role = "group";
  langGroup.ariaLabel = t("nav.langGroup");

  const themeGroup = element("div", [
    Object.assign(button(t("nav.light"), () => {
      setTheme("light");
      askDeviceName();
    }), { ariaPressed: String(theme === "light") }),
    Object.assign(button(t("nav.dark"), () => {
      setTheme("dark");
      askDeviceName();
    }), { ariaPressed: String(theme === "dark") }),
  ], "umschalter-zeile");
  themeGroup.role = "group";
  themeGroup.ariaLabel = t("nav.themeGroup");

  const prefsRow = element("div", [langGroup, themeGroup], "einrichtung-optionen");

  const form = deviceForm(suggestion, t("common.next"), (name) => {
    device = name;
    setShellDevice(name);
    showHome();
  });
  form.querySelector("button")!.className = "primaer";
  showPage([
    ...installHint(),
    pageTitle(t("setup.welcome"), t("setup.askDevice")),
    element("section", [prefsRow, form], "bereich"),
  ], null, undefined, { nav: null, rerender: askDeviceName });
  form.querySelector("input")!.select();
}

async function boot(): Promise<void> {
  try {
    [device, suggestion] = await getDevice();
  } catch (error) {
    logError("boot", error);
    showPage([element("p", String(error), "fehler")], null);
    return;
  }
  await openFolder();
  if (!tauri()) void requestStoragePersist();
  void runDailyBackup();
  showHome();
}

/** Beim Start höchstens 1× pro Tag automatisch sichern (inhalte/ und fortschritt/, ohne Audio/Material). */
async function runDailyBackup(): Promise<void> {
  if (device === null || library.chapters.length === 0) return;
  try {
    await afterUpdates(async () => {
      const [, backups] = await listBackups();
      const names = backups.map(([name]) => name);
      const now = new Date();
      if (shouldRunDailyBackup(names, now)) {
        await createBackup(formatBackupName(now, names));
      }
    });
  } catch {
    // Ein fehlgeschlagenes automatisches Backup darf den Start der App nicht blockieren.
  }
}

installErrorLogHandlers();
initTheme();
setupShell({
  navigate: navigateTo,
  search: handleSearch,
  openTimer: () => {
    if (device === null) {
      askDeviceName();
      return;
    }
    const previous = currentSection;
    showFocusTimer(() => navigateTo(previous), showHome);
  },
});
setupShortcuts(focusGlobalSearch);
onLanguageChange(() => {
  rebuildLibrary();
  if (device !== null) navigateTo(currentSection);
});
void boot();

if (import.meta.env.PROD && !tauri()) navigator.serviceWorker?.register("./sw.js").catch(console.error);
