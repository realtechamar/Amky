// Suchergebnis-Ansicht für die globale Suche in der oberen Leiste.
import { button, element, plural } from "./dom.ts";
import type { Chapter } from "./format.ts";
import type { Folder, Library } from "./library.ts";
import type { MaterialItem } from "./material.ts";
import { searchLibrary } from "./search.ts";

interface SearchCallbacks {
  openFolder: (path: string[]) => void;
  openChapter: (chapter: Chapter) => void;
  openLibrary: () => void;
  close: () => void;
}

const LEVEL_NAMES = ["Thema", "Unterthema", "Kapitel"];

export function searchResultsView(library: Library, query: string, callbacks: SearchCallbacks): Node[] {
  const results = searchLibrary(library, query);
  const total = results.folders.length + results.cards.length + results.materials.length;

  const header = element("div", [
    element("div", [
      element("h1", `Suche: «${query.trim()}»`),
      element("p", total === 0
        ? "Keine Treffer gefunden."
        : plural(total, "Treffer", "Treffer"), "unterzeile"),
    ]),
    button("Suche schliessen", callbacks.close),
  ], "kopfzeile seitentitel");

  if (total === 0) return [header];

  const sections: Node[] = [header];

  if (results.folders.length > 0) {
    sections.push(
      element("section", [
        element("h2", `Themen & Kapitel (${results.folders.length})`),
        element("div", results.folders.map((folder) => folderRow(folder, callbacks.openFolder)), "such-liste"),
      ], "such-gruppe"),
    );
  }

  if (results.cards.length > 0) {
    sections.push(
      element("section", [
        element("h2", `Karten (${results.cards.length})`),
        element("div", results.cards.map(({ chapter, card, path }) => {
          const item = button("", () => callbacks.openChapter(chapter), "such-treffer");
          item.append(
            element("span", path.join(" › "), "such-pfad"),
            element("strong", card.front, "such-titel"),
            element("span", card.back, "such-antwort"),
          );
          return item;
        }), "such-liste"),
      ], "such-gruppe"),
    );
  }

  if (results.materials.length > 0) {
    sections.push(
      element("section", [
        element("h2", `Material (${results.materials.length})`),
        element("div", results.materials.map((mat) => materialRow(mat, callbacks)), "such-liste"),
      ], "such-gruppe"),
    );
  }

  return sections;
}

function folderRow(folder: Folder, open: (path: string[]) => void): HTMLElement {
  const row = button("", () => open(folder.path), "such-treffer");
  const level = LEVEL_NAMES[Math.min(folder.path.length - 1, LEVEL_NAMES.length - 1)];
  row.append(
    element("span", `${level} · ${folder.path.join(" › ")}`, "such-pfad"),
    element("strong", folder.name, "such-titel"),
  );
  return row;
}

function materialRow(item: MaterialItem, callbacks: SearchCallbacks): HTMLElement {
  const row = button("", () => {
    if (item.path.length > 0) callbacks.openFolder(item.path);
    else callbacks.openLibrary();
  }, "such-treffer");
  const sub = item.url ?? item.fileName ?? (item.text ? item.text.slice(0, 90) : "");
  row.append(
    element("span", item.path.length > 0 ? item.path.join(" › ") : "Bibliothek", "such-pfad"),
    element("strong", item.title, "such-titel"),
    ...(sub ? [element("span", sub, "such-antwort")] : []),
  );
  return row;
}
