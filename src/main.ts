import { showCards } from "./cards-view.ts";
import { button, element } from "./dom.ts";
import { homeView, type Method } from "./home.ts";
import { setupImport } from "./import.ts";
import { buildLibrary, formatPath, type Folder, type Library } from "./library.ts";
import { getDataDir, listChapters, setDataDir } from "./storage.ts";

const view = document.querySelector<HTMLElement>("#ansicht")!;
const admin = document.querySelector<HTMLElement>("#verwaltung")!;
const folderForm = document.querySelector<HTMLFormElement>("#ordner-form")!;
const folderInput = document.querySelector<HTMLInputElement>("#ordner")!;
const folderStatus = document.querySelector<HTMLElement>("#ordner-status")!;

let library: Library = { chapters: [], problems: [] };

function showHome(path: string[]): void {
  admin.hidden = path.length > 0;
  view.replaceChildren(...homeView(library, path, { open: showHome, start }));
}

function start(method: Method, folder: Folder): void {
  admin.hidden = true;
  const exit = () => showHome(folder.path.slice(0, -1));
  if (method === "cards") {
    void showCards(view, folder, exit);
    return;
  }
  view.replaceChildren(
    element("h2", formatPath(folder.path)),
    element("p", "Diese Lernmethode ist noch nicht verfügbar."),
    button("Zurück", exit),
  );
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

setupImport(
  document.querySelector<HTMLInputElement>("#datei")!,
  document.querySelector<HTMLElement>("#ergebnis")!,
  reload,
);
void updateFolder(getDataDir, "");
