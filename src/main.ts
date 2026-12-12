import { showAudio } from "./audio-view.ts";
import { showCards } from "./cards-view.ts";
import { element } from "./dom.ts";
import { homeView } from "./home.ts";
import { setupImport } from "./import.ts";
import { buildLibrary, type Folder, type Library } from "./library.ts";
import type { Method } from "./progress.ts";
import { showQuiz } from "./quiz-view.ts";
import { setupShortcuts } from "./shortcuts.ts";
import { showStats } from "./stats-view.ts";
import { getDataDir, listChapters, setDataDir } from "./storage.ts";

const view = document.querySelector<HTMLElement>("#ansicht")!;
const admin = document.querySelector<HTMLElement>("#verwaltung")!;
const folderForm = document.querySelector<HTMLFormElement>("#ordner-form")!;
const folderInput = document.querySelector<HTMLInputElement>("#ordner")!;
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
    folderInput.value = await action();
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
  void updateFolder(
    () => setDataDir(folderInput.value),
    "Ordner geändert. Vorhandene Dateien wurden nicht verschoben.",
  );
});

setupShortcuts();
setupImport(
  document.querySelector<HTMLInputElement>("#datei")!,
  document.querySelector<HTMLElement>("#ergebnis")!,
  reload,
);
void updateFolder(getDataDir, "");
