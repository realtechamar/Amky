import { aiGuide } from "./ai-guide.ts";
import { formatBackupName, shouldRunDailyBackup } from "./backup.ts";
import { showCreate } from "./editor-view.ts";
import { deviceForm } from "./device.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import { installErrorLogHandlers, logError } from "./error-log.ts";
import { getLastExportDate, isExportReminderDue, formatLastExport } from "./export.ts";
import { showExport } from "./export-view.ts";
import { homeView } from "./home.ts";
import { createImportPanel } from "./import.ts";
import { showInfo } from "./info-view.ts";
import { installLessons } from "./lessons.ts";
import { buildLibrary, type Library } from "./library.ts";
import { showLibraryView } from "./library-view.ts";
import { isIosWeb, needsInstall, requestStoragePersist, tauri } from "./platform.ts";
import { showFocusTimer } from "./pomodoro-view.ts";
import { loadPreferences } from "./preferences.ts";
import { afterUpdates } from "./progress-store.ts";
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
import { setupTheme } from "./theme.ts";
import { showFolder, type Place } from "./topic.ts";
import { isWarmupDoneToday, markWarmupDoneToday } from "./warmup.ts";
import { showWarmup } from "./warmup-view.ts";

let library: Library = buildLibrary([]);
/** null, solange das Gerät noch keinen Namen hat */
let device: string | null = null;
let suggestion = "";
let exportReminderDismissed = false;
let currentSection: NavSection = "start";

const place: Place = { library: () => library, reload: loadLibrary, home: showHome };

const importer = createImportPanel(place, () => showCreate(place, (chapter) =>
  showFolder(place, [chapter.topic, chapter.subtopic]), showCreateHub), showCreateHub);

async function loadLibrary(): Promise<void> {
  try {
    await getDataDir(); // legt den Ordner an, falls er fehlt
    const [chapters, materials] = await Promise.all([listChapters(), listMaterials()]);
    library = buildLibrary(chapters, materials);
  } catch (error) {
    logError("loadLibrary", error);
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
    ...installHint(),
    ...exportHint(),
    ...warmupHint(),
    ...homeView(library, {
      openTopic: (folder) => showFolder(place, folder.path),
      openCreate: () => navigateTo("erstellen"),
      importChapter: (chapter, json) => importer.importParsedChapter(chapter, json),
    }),
  ], null, undefined, { nav: "start" });
}

/** B2: Dezenter, überspringbarer Warm-up-Hinweis (in Einstellungen abschaltbar). */
function warmupHint(): HTMLElement[] {
  const allCards = library.chapters.flatMap((ch) => ch.cards);
  if (allCards.length === 0 || !loadPreferences().warmupEnabled || isWarmupDoneToday()) return [];
  return [
    element("section", [
      element("div", [
        element("strong", "Kurzes Warm-up (2–3 Min.)"),
        element("span", "5 Karten von gestern + ein kurzes Denkspiel – zählt nicht für FSRS.", "kachel-info"),
      ], "warmup-text"),
      element("div", [
        button("Warm-up starten", () => void showWarmup(allCards, showHome), "primaer pill-knopf"),
        button("Heute überspringen", () => {
          markWarmupDoneToday();
          showHome();
        }, "filter-knopf"),
      ], "warmup-aktionen"),
    ], "bereich warmup-leiste"),
  ];
}

function showCreateHub(): void {
  const allChapters = library.chapters;
  const exportBtn = button(
    `Alle Themen exportieren (${plural(allChapters.length, "Kapitel", "Kapitel")})`,
    () => showExport(library.chapters, "Alle Themen", showCreateHub),
  );
  exportBtn.disabled = allChapters.length === 0;

  showPage([
    pageTitle("Importieren, erstellen, mit KI generieren oder exportieren", "Erstellen / Import"),
    element("div", [
      importer.panel,
      element("section", [
        element("h2", "Export"),
        element("p", "Exportiere deine Themen als wiederimportierbares Amky-ZIP (optional mit Audio) oder als Anki-CSV.", "hinweis"),
        element("p", `Letzter Export: ${formatLastExport(getLastExportDate())}`, "hinweis"),
        element("div", [exportBtn], "knoepfe"),
      ], "bereich"),
    ], "bereiche"),
    aiGuide({ onImportChapter: (chapter, json) => importer.importParsedChapter(chapter, json) }),
  ], null, importer.clear, { nav: "erstellen" });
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
    { nav: null },
  );
}

/** Im Safari-Tab kann das iPhone Daten nach sieben Tagen löschen, auf dem Home-Bildschirm nicht. */
function installHint(): HTMLElement[] {
  if (!needsInstall()) return [];
  return [element("section", [
    element("h2", "Amky auf den Home-Bildschirm legen"),
    element("p", "Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Öffne Amky danach immer von dort: " +
      "Die App hat einen eigenen Speicher, im Safari-Tab Gelerntes ist dort nicht vorhanden."),
  ], "bereich hinweis-box")];
}

/** iOS-Hinweis und 7-Tage-Export-Erinnerung in der PWA (nur Hinweis, kein Push). */
function exportHint(): HTMLElement[] {
  if (tauri()) return [];
  const ios = isIosWeb();
  const hasChapters = library.chapters.length > 0;
  const due = hasChapters && !exportReminderDismissed && isExportReminderDue(getLastExportDate());
  if (!ios && !due) return [];

  const exportNow = button(
    "Jetzt exportieren",
    () => showExport(library.chapters, "Alle Themen", showHome),
    "primaer",
  );
  exportNow.disabled = !hasChapters;
  const actions: HTMLElement[] = [exportNow];
  if (!ios && due) {
    actions.push(button("Später erinnern", () => {
      exportReminderDismissed = true;
      showHome();
    }));
  }

  const text = ios
    ? "Daten liegen nur in Safari. Regelmässig exportieren." +
      (due ? " Dein letzter Export ist über 7 Tage her." : "")
    : "Dein letzter Export ist über 7 Tage her (oder es wurde noch nicht exportiert). Exportiere deine Themen regelmässig zur Sicherheit.";

  return [element("section", [
    element("h2", ios ? "Hinweis für iPhone / iPad" : "Export-Erinnerung"),
    element("p", text),
    element("div", actions, "knoepfe"),
  ], "bereich hinweis-box")];
}

/** Nach dem Start und nach einem Wechsel des Datenordners */
async function openFolder(): Promise<void> {
  const problems = await installLessons(() =>
    showPage([element("p", "Lerninhalte werden eingerichtet …", "unterzeile")], null),
  ).catch((error) => [String(error)]);
  await loadLibrary();
  // Ist der ganze Ordner nicht erreichbar, steht das schon da.
  library.problems.push(...problems.filter((problem) => !library.problems.includes(problem)));
}

/** Beim ersten Start zuerst nach dem Gerätenamen fragen, sonst kann nichts gespeichert werden. */
function askDeviceName(): void {
  setShellDevice(null);
  const form = deviceForm(suggestion, "Weiter", (name) => {
    device = name;
    setShellDevice(name);
    showHome();
  });
  form.querySelector("button")!.className = "primaer";
  showPage([
    ...installHint(),
    pageTitle("Willkommen bei Amky", "Wie heisst dieses Gerät?"),
    element("section", [form], "bereich"),
  ], null, undefined, { nav: null });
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
setupTheme({
  light: document.querySelector<HTMLButtonElement>("#hell")!,
  dark: document.querySelector<HTMLButtonElement>("#dunkel")!,
});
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
void boot();

if (import.meta.env.PROD && !tauri()) navigator.serviceWorker?.register("./sw.js").catch(console.error);
