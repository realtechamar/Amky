// Suchergebnis-Ansicht für die globale Suche in der oberen Leiste.
import { button, element } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { t, tPlural, type TranslationKey } from "./i18n.ts";
import type { Folder, Library } from "./library.ts";
import type { MaterialItem } from "./material.ts";
import { searchLibrary } from "./search.ts";

interface SearchCallbacks {
  openFolder: (path: string[]) => void;
  openChapter: (chapter: Chapter) => void;
  openLibrary: () => void;
  close: () => void;
}

const LEVEL_KEYS: readonly TranslationKey[] = ["search.level0", "search.level1", "search.level2"];

export function searchResultsView(library: Library, query: string, callbacks: SearchCallbacks): Node[] {
  const results = searchLibrary(library, query);
  const total = results.folders.length + results.cards.length + results.materials.length;

  const header = element("div", [
    element("div", [
      element("h1", t("search.title", { query: query.trim() })),
      element("p", total === 0
        ? t("search.none")
        : tPlural(total, "unit.hit.one", "unit.hit.many"), "unterzeile"),
    ]),
    button(t("search.close"), callbacks.close),
  ], "kopfzeile seitentitel");

  if (total === 0) return [header];

  const sections: Node[] = [header];

  if (results.folders.length > 0) {
    sections.push(
      element("section", [
        element("h2", t("search.folders", { count: results.folders.length })),
        element("div", results.folders.map((folder) => folderRow(folder, callbacks.openFolder)), "such-liste"),
      ], "such-gruppe"),
    );
  }

  if (results.cards.length > 0) {
    sections.push(
      element("section", [
        element("h2", t("search.cards", { count: results.cards.length })),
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
        element("h2", t("search.materials", { count: results.materials.length })),
        element("div", results.materials.map((mat) => materialRow(mat, callbacks)), "such-liste"),
      ], "such-gruppe"),
    );
  }

  return sections;
}

function folderRow(folder: Folder, open: (path: string[]) => void): HTMLElement {
  const row = button("", () => open(folder.path), "such-treffer");
  const level = t(LEVEL_KEYS[Math.min(folder.path.length - 1, LEVEL_KEYS.length - 1)]);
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
    element("span", item.path.length > 0 ? item.path.join(" › ") : t("nav.library"), "such-pfad"),
    element("strong", item.title, "such-titel"),
    ...(sub ? [element("span", sub, "such-antwort")] : []),
  );
  return row;
}
