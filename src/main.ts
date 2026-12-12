import { showAudio } from "./audio-view.ts";
import { showCards } from "./cards-view.ts";
import { deviceForm } from "./device.ts";
import { element } from "./dom.ts";
import { homeView } from "./home.ts";
import { setupImport } from "./import.ts";
import { buildLibrary, type Folder, type Library } from "./library.ts";
import { afterUpdates } from "./progress-store.ts";
import type { Method } from "./progress.ts";
import { showQuiz } from "./quiz-view.ts";
import { setupShortcuts } from "./shortcuts.ts";
import { showStats } from "./stats-view.ts";
import { setupTheme } from "./theme.ts";
import { getDataDir, getDevice, listChapters, setDataDir } from "./storage.ts";

const view = document.querySelector<HTMLElement>("#ansicht")!;
const admin = document.querySelector<HTMLElement>("#verwaltung")!;
const folderForm = document.querySelector<HTMLFormElement>("#ordner-form")!;
const folderInput = document.querySelector<HTMLInputElement>("#ordner")!;
const deviceSettings = document.querySelector<HTMLElement>("#geraet")!;
const folderStatus = document.querySelector<HTMLElement>("#ordner-status")!;

let library: Library = { chapters: [], problems: [] };

function showHome(path: string[]): void {
  admin.hidden = path.length > 0;
  view.replaceChildren(...homeView(library, path, { open: showHome, showStats: openStats, start }));
}

function openStats(): void {
  admin.hidden = true;
  void showStats(view, () => showHome([]));
}

function start(method: Method, folder: Folder): void {
  admin.hidden = true;
  const exit = () => showHome(folder.path.slice(0, -1));
  if (method === "cards") void showCards(view, folder, exit);
  else if (method === "quiz") showQuiz(view, folder, exit);
  else showAudio(view, folder, exit);
}

async function reload(): Promise<void> {
  try {
    library = buildLibrary(await listChapters());
    showHome([]);
  } catch (error) {
    view.replaceChildren(element("p", String(error), "fehler"));
  }
}

async function updateFolder(action: () => Promise<string>, message: string): Promise<void> {
  try {
    folderInput.value = folderInput.defaultValue = await action();
    folderStatus.textContent = message;
    folderStatus.className = "";
  } catch (error) {
    folderStatus.textContent = String(error);
    folderStatus.className = "fehler";
    return;
  }
  await reload();
}

folderForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void changeFolder();
});

async function changeFolder(): Promise<void> {
  const before = folderInput.defaultValue;
  await updateFolder(
    () => afterUpdates(() => setDataDir(folderInput.value)),
    "Ordner geändert. Vorhandene Dateien wurden nicht verschoben.",
  );
  if (folderInput.defaultValue === before) return;
  const [name, , used] = await getDevice();
  if (used) {
    folderStatus.textContent +=
      ` Dort gibt es schon Fortschritt von „${name}“. Gehört er zu einem anderen Gerät, ändere den Gerätenamen.`;
  }
}

/** Beim ersten Start zuerst nach dem Gerätenamen fragen, sonst kann nichts gespeichert werden. */
async function boot(): Promise<void> {
  try {
    const [name, suggestion] = await getDevice();
    if (name === null) {
      admin.hidden = true;
      const form = deviceForm(suggestion, "Weiter", () => void boot());
      form.querySelector("button")!.className = "primaer";
      view.replaceChildren(element("h2", "Wie heisst dieses Gerät?"), form);
      form.querySelector("input")!.select();
      return;
    }
    deviceSettings.replaceChildren(deviceForm(name, "Umbenennen", () => {}));
  } catch (error) {
    deviceSettings.replaceChildren(element("p", String(error), "fehler"));
  }
  await updateFolder(getDataDir, "");
}

setupTheme({
  light: document.querySelector<HTMLButtonElement>("#hell")!,
  dark: document.querySelector<HTMLButtonElement>("#dunkel")!,
});
setupShortcuts();
setupImport(
  document.querySelector<HTMLInputElement>("#datei")!,
  document.querySelector<HTMLElement>("#ergebnis")!,
  reload,
);
void boot();
