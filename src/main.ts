import { aiGuide } from "./ai-guide.ts";
import { formatBackupName, shouldRunDailyBackup } from "./backup.ts";
import { showCreate } from "./editor-view.ts";
import { deviceForm } from "./device.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import { getLastExportDate, isExportReminderDue } from "./export.ts";
import { showExport } from "./export-view.ts";
import { homeView } from "./home.ts";
import { createImportPanel } from "./import.ts";
import { installLessons } from "./lessons.ts";
import { buildLibrary, type Library } from "./library.ts";
import { showMix } from "./mix-view.ts";
import { isIosWeb, needsInstall, requestStoragePersist, tauri } from "./platform.ts";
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

let library: Library = buildLibrary([]);
/** null, solange das Gerät noch keinen Namen hat */
let device: string | null = null;
let suggestion = "";
let exportReminderDismissed = false;
let currentSection: NavSection = "start";

const place: Place = { library: () => library, reload: loadLibrary, home: showHome };

const importer = createImportPanel(place, () => showCreate(place, (chapter) =>
  showFolder(place, [chapter.topic, chapter.subtopic]), showCreateHub));

async function loadLibrary(): Promise<void> {
  try {
    await getDataDir(); // legt den Ordner an, falls er fehlt
    const [chapters, materials] = await Promise.all([listChapters(), listMaterials()]);
    library = buildLibrary(chapters, materials);
  } catch (error) {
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
  else if (section === "bibliothek") showBibliothek();
  else if (section === "fortschritt") void showStats(showHome);
  else if (section === "erstellen") showCreateHub();
  else if (section === "info") showInfo();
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
  const name = device;
  showPage([
    ...installHint(),
    ...exportHint(),
    ...homeView(library, name, importer.panel, {
      openTopic: (folder) => showFolder(place, folder.path),
      openMix: () => void showMix(library.chapters, [], showHome),
      openStats: () => navigateTo("fortschritt"),
      openSettings,
    }),
  ], null, importer.clear, { nav: "start" });
}

function showBibliothek(): void {
  const items = library.materials;
  const rows = items.length === 0
    ? [element("p", "Noch keine Unterlagen in der Bibliothek. Du kannst Material direkt in einem Thema hinzufügen.", "unterzeile")]
    : [element("div", items.map((item) => {
      const btn = button("", () => {
        if (item.path.length > 0) showFolder(place, item.path);
      }, "such-treffer");
      btn.append(
        element("span", item.path.join(" › ") || "Allgemein", "such-pfad"),
        element("strong", item.title, "such-titel"),
        element("span", item.url ?? item.fileName ?? item.text?.slice(0, 90) ?? "", "such-antwort"),
      );
      return btn;
    }), "such-liste")];

  showPage([
    pageTitle("Deine Unterlagen aus allen Themen", "Bibliothek"),
    element("section", [
      element("h2", `Unterlagen (${items.length})`),
      ...rows,
    ], "bereich"),
  ], null, undefined, { nav: "bibliothek" });
}

function showCreateHub(): void {
  const allChapters = library.chapters;
  const exportBtn = button(
    `Themen exportieren (${plural(allChapters.length, "Kapitel", "Kapitel")})`,
    () => showExport(library.chapters, "Alle Themen", showCreateHub),
  );
  exportBtn.disabled = allChapters.length === 0;

  showPage([
    pageTitle("Importieren, erstellen oder exportieren", "Erstellen / Import"),
    element("div", [
      importer.panel,
      element("section", [
        element("h2", "Export"),
        element("p", "Exportiere deine Themen als Amky-ZIP (wiederimportierbar) oder Anki-CSV.", "hinweis"),
        element("div", [exportBtn], "knoepfe"),
      ], "bereich"),
      aiGuide(),
    ], "bereiche"),
  ], null, importer.clear, { nav: "erstellen" });
}

function showInfo(): void {
  showPage([
    pageTitle("Offline lernen mit Karten, Quiz und Audio", "Info"),
    element("div", [
      element("section", [
        element("h2", "Was ist Amky?"),
        element("p", "Amky ist eine Offline-Lern-App für Lernkarten (FSRS), Quiz, Mix-Modus, Spiele und Audio. Alle Daten bleiben lokal auf deinem Gerät."),
        element("p", "Version: 0.2.0", "hinweis"),
      ], "bereich"),
      element("section", [
        element("h2", "Tastenkürzel"),
        element("ul", [
          element("li", [element("strong", "/"), " – Suche öffnen"]),
          element("li", [element("strong", "Leertaste"), " – Karte umdrehen"]),
          element("li", [element("strong", "1 / 2"), " – Nochmal / Gut bewerten"]),
          element("li", [element("strong", "Enter"), " – Antwort absenden"]),
        ]),
      ], "bereich"),
    ], "bereiche"),
  ], null, undefined, { nav: "info" });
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

setupTheme({
  light: document.querySelector<HTMLButtonElement>("#hell")!,
  dark: document.querySelector<HTMLButtonElement>("#dunkel")!,
});
setupShell({ navigate: navigateTo, search: handleSearch });
setupShortcuts(focusGlobalSearch);
void boot();

if (import.meta.env.PROD && !tauri()) navigator.serviceWorker?.register("./sw.js").catch(console.error);
