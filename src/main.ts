import { formatBackupName, shouldRunDailyBackup } from "./backup.ts";
import { showCreate } from "./editor-view.ts";
import { deviceForm } from "./device.ts";
import { element, pageTitle } from "./dom.ts";
import { homeView } from "./home.ts";
import { createImportPanel } from "./import.ts";
import { installLessons } from "./lessons.ts";
import { buildLibrary, type Library } from "./library.ts";
import { showMix } from "./mix-view.ts";
import { afterUpdates } from "./progress-store.ts";
import { showSettings } from "./settings.ts";
import { needsInstall, tauri } from "./platform.ts";
import { setupShell, showPage } from "./shell.ts";
import { setupShortcuts } from "./shortcuts.ts";
import { showStats } from "./stats-view.ts";
import { createBackup, getDataDir, getDevice, listBackups, listChapters, listMaterials } from "./storage.ts";
import { setupTheme } from "./theme.ts";
import { showFolder, type Place } from "./topic.ts";

let library: Library = buildLibrary([]);
/** null, solange das Gerät noch keinen Namen hat */
let device: string | null = null;
let suggestion = "";

const place: Place = { library: () => library, reload: loadLibrary, home: showHome };

const importer = createImportPanel(place, () => showCreate(place, (chapter) =>
  showFolder(place, [chapter.topic, chapter.subtopic]), showHome));

async function loadLibrary(): Promise<void> {
  try {
    await getDataDir(); // legt den Ordner an, falls er fehlt
    const [chapters, materials] = await Promise.all([listChapters(), listMaterials()]);
    library = buildLibrary(chapters, materials);
  } catch (error) {
    library = { ...buildLibrary([]), problems: [String(error)] };
  }
}

function showHome(): void {
  if (device === null) {
    askDeviceName();
    return;
  }
  const name = device;
  showPage([
    ...installHint(),
    ...homeView(library, name, importer.panel, {
      openTopic: (folder) => showFolder(place, folder.path),
      openMix: () => void showMix(library.chapters, [], showHome),
      openStats: () => void showStats(showHome),
      openSettings: () => showSettings(name, {
        onFolder: openFolder,
        onDevice: (changed) => (device = changed),
        chapters: () => library.chapters,
      }, showHome),
    }),
  ], null, importer.clear);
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
  const form = deviceForm(suggestion, "Weiter", (name) => {
    device = name;
    showHome();
  });
  form.querySelector("button")!.className = "primaer";
  showPage([
    ...installHint(),
    pageTitle("Willkommen bei Amky", "Wie heisst dieses Gerät?"),
    element("section", [form], "bereich"),
  ], null);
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
setupShell(showHome);
setupShortcuts();
void boot();

if (import.meta.env.PROD && !tauri()) navigator.serviceWorker?.register("./sw.js").catch(console.error);
