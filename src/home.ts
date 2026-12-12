// Startseite: Ordner mit Lernmethoden auf jeder Ebene
import { button, element } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { CHAPTER_DEPTH, foldersIn, type Folder, type Library } from "./library.ts";
import type { Method } from "./progress.ts";

interface Actions {
  open: (path: string[]) => void;
  showStats: () => void;
  start: (method: Method, folder: Folder) => void;
}

const METHODS: { method: Method; label: string; count: (chapter: Chapter) => number }[] = [
  { method: "cards", label: "Lernkarten", count: (c) => c.cards.length },
  { method: "quiz", label: "Quiz", count: (c) => c.quiz.length },
  { method: "audio", label: "Audio", count: (c) => (c.audio ? 1 : 0) },
];

export function homeView(library: Library, path: string[], actions: Actions): Node[] {
  const folders = foldersIn(library.chapters, path);
  const nodes: Node[] = [];
  if (path.length > 0) nodes.push(breadcrumb(path, actions.open));
  if (folders.length === 0) {
    nodes.push(element("p", "Noch keine Inhalte. Importiere unten eine Lerndatei."));
  } else {
    nodes.push(element("ul", folders.map((folder) => folderRow(folder, actions)), "ordnerliste"));
  }
  if (path.length === 0) nodes.push(button("Statistik", actions.showStats));
  if (path.length === 0 && library.problems.length > 0) {
    nodes.push(
      element("h2", "Nicht geladene Dateien", "fehler"),
      element("ul", library.problems.map((problem) => element("li", problem))),
    );
  }
  return nodes;
}

function breadcrumb(path: string[], open: Actions["open"]): HTMLElement {
  const nav = element("nav", [button("Start", () => open([]), "link")], "pfad");
  nav.ariaLabel = "Pfad";
  path.forEach((name, i) => {
    const last = i === path.length - 1;
    nav.append(
      " › ",
      last ? element("strong", name) : button(name, () => open(path.slice(0, i + 1)), "link"),
    );
  });
  return nav;
}

function folderRow(folder: Folder, actions: Actions): HTMLElement {
  const isChapter = folder.path.length === CHAPTER_DEPTH;
  const name = isChapter
    ? element("span", `📄 ${folder.name}`, "name")
    : button(`📁 ${folder.name}`, () => actions.open(folder.path), "link name");

  const methods = METHODS.map(({ method, label, count }) => {
    const total = folder.chapters.reduce((sum, chapter) => sum + count(chapter), 0);
    const node = button(`${label} (${total})`, () => actions.start(method, folder));
    // Nicht verstecken, nur ausgrauen (AGENTS.md)
    if (total === 0) {
      node.disabled = true;
      node.title = "Kein Inhalt vorhanden";
    } else if (method === "audio") {
      node.disabled = true;
      node.title = "Audio ist noch nicht verfügbar";
    }
    return node;
  });
  return element("li", [name, element("div", methods, "methoden")]);
}
