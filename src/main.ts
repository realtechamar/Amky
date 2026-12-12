import { resolveConflict, type ConflictDecision } from "./conflict.ts";
import { parseChapter, type Chapter } from "./format.ts";
import { getDataDir, loadChapter, saveChapter, setDataDir } from "./storage.ts";

const input = document.querySelector<HTMLInputElement>("#datei")!;
const output = document.querySelector<HTMLElement>("#ergebnis")!;
const folderForm = document.querySelector<HTMLFormElement>("#ordner-form")!;
const folderInput = document.querySelector<HTMLInputElement>("#ordner")!;
const folderStatus = document.querySelector<HTMLElement>("#ordner-status")!;

// textContent statt innerHTML: Importdateien dürfen kein HTML einschleusen.
function element(tag: string, text: string, className = ""): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function button(text: string, onClick: () => void): HTMLElement {
  const node = element("button", text);
  node.addEventListener("click", onClick);
  return node;
}

function showErrors(title: string, errors: string[]): void {
  const list = document.createElement("ul");
  list.append(...errors.map((error) => element("li", error)));
  output.replaceChildren(element("h2", title, "fehler"), list);
}

function showChapter(chapter: Chapter, ...message: HTMLElement[]): void {
  output.replaceChildren(
    element("h2", `${chapter.topic} › ${chapter.subtopic} › ${chapter.chapter}`),
    element("p", `Karten: ${chapter.cards.length}, Quizfragen: ${chapter.quiz.length}`),
    ...message,
  );
}

async function save(chapter: Chapter, json: string, replace: boolean): Promise<void> {
  try {
    const path = await saveChapter(chapter, json, replace);
    showChapter(chapter, element("p", `Gespeichert: ${path}`));
  } catch (error) {
    showErrors("Speichern fehlgeschlagen", [String(error)]);
  }
}

async function importFile(file: File): Promise<void> {
  const json = await file.text();
  const result = parseChapter(json);
  if (!result.ok) {
    showErrors("Datei ist ungültig", result.errors);
    return;
  }
  const { chapter } = result;

  const saved = await loadChapter(chapter);
  if (saved === null) {
    await save(chapter, json, false);
    return;
  }

  // Ist die gespeicherte Datei beschädigt, entscheidet immer der Nutzer.
  const existing = parseChapter(saved);
  const decision: ConflictDecision = existing.ok
    ? resolveConflict(existing.chapter, chapter)
    : "ask";
  const kept = () => showChapter(chapter, element("p", "Gespeicherte Fassung bleibt unverändert."));

  if (decision === "replace") {
    await save(chapter, json, true);
  } else if (decision === "keep") {
    kept();
  } else {
    showChapter(
      chapter,
      element("p", "Dieses Kapitel ist schon gespeichert. Ersetzen?"),
      button("Ersetzen", () => void save(chapter, json, true)),
      button("Behalten", kept),
    );
  }
}

input.addEventListener("change", async () => {
  const file = input.files?.[0];
  if (!file) return;
  try {
    await importFile(file);
  } catch (error) {
    showErrors("Import fehlgeschlagen", [String(error)]);
  }
  input.value = ""; // damit dieselbe Datei erneut gewählt werden kann
});

async function updateFolder(action: () => Promise<string>, message: string): Promise<void> {
  try {
    folderInput.value = await action();
    folderStatus.textContent = message;
    folderStatus.className = "";
  } catch (error) {
    folderStatus.textContent = String(error);
    folderStatus.className = "fehler";
  }
}

folderForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void updateFolder(
    () => setDataDir(folderInput.value),
    "Ordner geändert. Vorhandene Dateien wurden nicht verschoben.",
  );
});

void updateFolder(getDataDir, "");
