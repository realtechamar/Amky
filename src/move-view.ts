// Kapitel oder Unterthema in einen anderen Ordner verschieben. Die ids bleiben, also auch der Fortschritt.
import { element, pageTitle, plural } from "./dom.ts";
import { createFolderPicker } from "./folder-picker.ts";
import { CHAPTER_DEPTH, formatPath, samePlace, titles, type Folder } from "./library.ts";
import { showPage } from "./shell.ts";
import { moveChapter } from "./storage.ts";
import type { Place } from "./topic.ts";

export function showMove(
  place: Place,
  folder: Folder,
  back: () => void,
  onMoved: (path: string[]) => void,
): void {
  const { chapters, paths } = place.library();
  const isChapter = folder.path.length === CHAPTER_DEPTH;
  const picker = createFolderPicker(isChapter ? 2 : 1);
  picker.update(chapters);
  const status = element("div", [], "fehler");
  status.role = "alert";
  const submit = element("button", "Verschieben", "primaer");

  /** Alles wird geprüft, bevor das erste Kapitel verschoben wird. */
  function plan(target: string[]) {
    if (target.some((name) => !name)) throw "Gib dem neuen Ordner einen Namen.";
    const moves = folder.chapters.map((chapter) => {
      const to = [...target, ...titles(chapter).slice(target.length)];
      return { chapter, to: { topic: to[0], subtopic: to[1], chapter: to[2] } };
    });
    if (moves.every(({ chapter, to }) => formatPath(titles(chapter)) === formatPath(titles(to)))) {
      throw "Das ist schon der jetzige Ordner. Wähle einen anderen.";
    }
    for (const { to } of moves) {
      const taken = chapters.some((other) => !folder.chapters.includes(other) && samePlace(other, to));
      if (taken) throw `„${formatPath(titles(to))}“ gibt es schon.`;
    }
    return moves;
  }

  async function move(): Promise<void> {
    submit.disabled = true;
    let started = false;
    try {
      const target = picker.read();
      const moves = plan(target);
      started = true;
      for (const { chapter, to } of moves) await moveChapter(paths.get(chapter)!, to);
      await place.reload();
      onMoved([...target, ...folder.path.slice(target.length)]);
    } catch (error) {
      // Ein Teil kann schon verschoben sein.
      if (started) await place.reload();
      status.replaceChildren(element("p", String(error)));
    } finally {
      submit.disabled = false;
    }
  }

  const form = element("form", [
    element("section", [element("h2", "Neuer Ort"), picker.node], "bereich"),
    status,
    element("div", [submit], "knoepfe"),
  ], "erstellen");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void move();
  });

  showPage([
    pageTitle(formatPath(folder.path), "In welchen Ordner?", isChapter
      ? "Das Kapitel kommt dorthin. Dein Fortschritt bleibt erhalten."
      : `Das Unterthema mit ${plural(folder.chapters.length, "Kapitel", "Kapiteln")} kommt dorthin. Dein Fortschritt bleibt erhalten.`),
    form,
  ], back);
}
