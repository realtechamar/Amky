// Kapitel und Unterthemen verschieben, umbenennen und löschen.
// Beim Verschieben und Umbenennen bleiben die ids, also auch der Fortschritt.
import { element, pageTitle, plural } from "./dom.ts";
import { createFolderPicker } from "./folder-picker.ts";
import {
  chaptersIn, CHAPTER_DEPTH, formatPath, foldersIn, mediaPaths, sameName, samePlace, titles, type Folder,
} from "./library.ts";
import { confirmControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import { deleteChapter, deleteMedia, moveChapter } from "./storage.ts";
import type { Place } from "./topic.ts";

const isChapter = (folder: Folder) => folder.path.length === CHAPTER_DEPTH;

/**
 * Gibt jedem Kapitel des Ordners einen neuen Pfad, entweder allen oder keinem: Nach einem Fehler
 * kommt zurück, was schon verschoben ist.
 */
async function relocate(place: Place, folder: Folder, newPath: string[]): Promise<void> {
  const { chapters, paths } = place.library();
  // Frisch geholt: Nach einem gescheiterten Versuch ist die Bibliothek neu geladen.
  const own = chaptersIn(chapters, folder.path);
  const moves = own.map((chapter) => {
    const [topic, subtopic, name] = [...newPath, ...titles(chapter).slice(newPath.length)];
    return { chapter, to: { topic, subtopic, chapter: name } };
  });
  for (const { to } of moves) {
    const taken = chapters.some((other) => !own.includes(other) && samePlace(other, to));
    if (taken) throw `„${formatPath(titles(to))}“ gibt es schon.`;
  }
  const done: typeof moves = [];
  try {
    for (const move of moves) {
      await moveChapter(paths.get(move.chapter)!, move.to);
      done.push(move);
    }
  } catch (error) {
    await place.reload();
    const now = place.library();
    for (const { chapter, to } of done) {
      const moved = now.chapters.find((other) => samePlace(other, to));
      if (moved) await moveChapter(now.paths.get(moved)!, chapter);
    }
    throw error;
  } finally {
    await place.reload();
  }
}

/** Seite mit einem Feld oder einer Auswahl und einem Knopf. `save` gibt den neuen Pfad zurück. */
function showForm(
  title: HTMLElement,
  heading: string,
  field: HTMLElement,
  label: string,
  save: () => Promise<string[]>,
  back: () => void,
  onSaved: (path: string[]) => void,
): void {
  const status = element("div", [], "fehler");
  status.role = "alert";
  const submit = element("button", label, "primaer");
  const form = element("form", [
    element("section", [element("h2", heading), field], "bereich"),
    status,
    element("div", [submit], "knoepfe"),
  ], "erstellen");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
      onSaved(await save());
    } catch (error) {
      status.replaceChildren(element("p", String(error)));
    } finally {
      submit.disabled = false;
    }
  });
  showPage([title, form], back);
}

export function showMove(
  place: Place,
  folder: Folder,
  back: () => void,
  onMoved: (path: string[]) => void,
): void {
  const picker = createFolderPicker(isChapter(folder) ? 2 : 1);
  picker.update(place.library().chapters);
  showForm(
    pageTitle(formatPath(folder.path), "In welchen Ordner?", isChapter(folder)
      ? "Das Kapitel kommt dorthin. Dein Fortschritt bleibt erhalten."
      : `Das Unterthema mit ${plural(folder.chapters.length, "Kapitel", "Kapiteln")} kommt dorthin. Dein Fortschritt bleibt erhalten.`),
    "Neuer Ort",
    picker.node,
    "Verschieben",
    async () => {
      const target = picker.read();
      if (target.some((name) => !name)) throw "Gib dem neuen Ordner einen Namen.";
      const path = [...target, ...folder.path.slice(target.length)];
      if (formatPath(path) === formatPath(folder.path)) {
        throw "Das ist schon der jetzige Ordner. Wähle einen anderen.";
      }
      await relocate(place, folder, path);
      return path;
    },
    back,
    onMoved,
  );
}

export function showRename(
  place: Place,
  folder: Folder,
  back: () => void,
  onRenamed: (path: string[]) => void,
): void {
  const input = element("input", "", "feld");
  input.type = "text";
  input.autocomplete = "off";
  input.required = true;
  input.value = folder.name;
  const parent = folder.path.slice(0, -1);
  showForm(
    pageTitle(formatPath(folder.path), isChapter(folder) ? "Kapitel umbenennen" : "Unterthema umbenennen",
      "Dein Fortschritt bleibt erhalten."),
    "Neuer Name",
    element("label", ["Name", input]),
    "Umbenennen",
    async () => {
      const name = input.value.trim();
      if (!name) throw "Gib einen Namen ein.";
      const path = [...parent, name];
      if (name === folder.name) return path;
      const taken = foldersIn(place.library().chapters, parent)
        .some((other) => other.name !== folder.name && sameName(other.name, name));
      if (taken) throw `„${name}“ gibt es in „${formatPath(parent)}“ schon. Wähle einen anderen Namen.`;
      await relocate(place, folder, path);
      return path;
    },
    back,
    onRenamed,
  );
  input.select();
}

/** Knopf „Löschen“ mit Bestätigung. Danach geht es in den Ordner darüber, falls es ihn noch gibt. */
export function deleteControl(place: Place, folder: Folder, back: () => void): HTMLElement {
  const media = unusedMedia(place, folder);
  const count = (key: "cards" | "quiz") => folder.chapters.reduce((sum, chapter) => sum + chapter[key].length, 0);
  const content = [
    ...(isChapter(folder) ? [] : [plural(folder.chapters.length, "Kapitel", "Kapitel")]),
    plural(count("cards"), "Karte", "Karten"),
    plural(count("quiz"), "Quizfrage", "Quizfragen"),
    ...(media.length > 0 ? [plural(media.length, "Audio oder Bild", "Audios und Bilder")] : []),
  ];
  return confirmControl(
    "Löschen",
    `„${formatPath(folder.path)}“ wird gelöscht: ${content.join(", ")}. Beim Synchronisieren verschwindet es auch ` +
      "auf deinen anderen Geräten. Das lässt sich nicht rückgängig machen. Punkte und Statistik bleiben.",
    async () => {
      const { chapters, paths } = place.library();
      try {
        for (const chapter of chaptersIn(chapters, folder.path)) await deleteChapter(paths.get(chapter)!);
        for (const path of media) await deleteMedia(path);
      } finally {
        await place.reload();
      }
      const rest = foldersIn(place.library().chapters, folder.path.slice(0, -1));
      if (rest.length > 0) back();
      else place.home();
    },
    { confirm: "Ja, löschen", done: "", failed: "Nicht vollständig gelöscht" },
  );
}

/** Audios und Bilder, die nur dieser Ordner braucht */
function unusedMedia(place: Place, folder: Folder): string[] {
  const { chapters, problems } = place.library();
  // Eine Datei, die sich nicht laden liess, könnte sie auch brauchen.
  if (problems.length > 0) return [];
  const others = [...mediaPaths(chapters.filter((chapter) => !folder.chapters.includes(chapter)))];
  return [...mediaPaths(folder.chapters)].filter((path) => !others.some((other) => sameName(other, path)));
}
