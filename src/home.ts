// Startseite (Layout v2): Themenkacheln mit Beherrschungsbalken & «X fällig» sowie «Mit KI lernen».
// Keine Begrüssung, keine Serie.
import { aiGuide } from "./ai-guide.ts";
import { dueCards } from "./cards.ts";
import { button, element, plural } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { foldersIn, isExampleFolder, topicOrigin, type Folder, type Library } from "./library.ts";
import { lessonIds } from "./lessons.ts";
import { countMastery, masteryPercentages, type MasteryCounts } from "./mastery.ts";
import { readProgress } from "./progress-store.ts";
import { getFlaggedCards } from "./ranked-store.ts";

interface Actions {
  openTopic: (folder: Folder) => void;
  openCreate: () => void;
  importChapter: (chapter: Chapter, json: string) => void;
}

const VISIBLE_TOPICS = 4;

/** CSS-Klasse des Etiketts */
const BADGES = { "Selbst erstellt": "eigen", Vorinstalliert: "vorinstalliert", Importiert: "" };

/** „Mehr“ bleibt offen, wenn man von einem Thema zurückkommt. */
let expanded = false;

interface TopicMeta {
  folder: Folder;
  subtopics: number;
  cardCount: number;
  due: number;
  mastery: MasteryCounts;
}

export function homeView(library: Library, actions: Actions): Node[] {
  const topics = foldersIn(library.chapters, [], library.materials);
  return [
    element("div", [
      element("h1", "Was möchtest du lernen?"),
      element("p", "Empfohlen: zuerst die Themen mit fälligen Karten", "unterzeile"),
    ], "seitentitel"),
    topicGrid(topics, library, actions),
    ...problems(library.problems),
    aiGuide({ onImportChapter: actions.importChapter, onImportFile: actions.openCreate }),
  ];
}

function topicGrid(topics: Folder[], library: Library, actions: Actions): HTMLElement {
  if (topics.length === 0) {
    return element("section", [
      element("p", "Noch keine Themen vorhanden. Importiere eine Lerndatei oder erstelle dein erstes Thema.", "unterzeile"),
      element("div", [
        button("Erstellen / Importieren", actions.openCreate, "primaer"),
      ], "knoepfe"),
    ], "bereich");
  }

  const grid = element("div", [], "kacheln start-kacheln");
  const flagged = getFlaggedCards();
  let items: TopicMeta[] = topics.map((folder) => {
    const cards = folder.chapters.flatMap((c) => c.cards);
    const subtopics = foldersIn(folder.chapters, folder.path, library.materials).length;
    return {
      folder,
      subtopics,
      cardCount: cards.length,
      due: cards.length,
      mastery: { new: cards.length, learning: 0, familiar: 0, mastered: 0, total: cards.length },
    };
  });

  const render = () => {
    const shown = expanded ? items : items.slice(0, VISIBLE_TOPICS);
    grid.replaceChildren(...shown.map((item) => topicTile(item, actions.openTopic)));
    if (items.length <= VISIBLE_TOPICS) return;
    const hidden = items.length - VISIBLE_TOPICS;
    const more = button("", () => {
      expanded = !expanded;
      render();
      grid.querySelector<HTMLElement>(".mehr")?.focus();
    }, "kachel start-kachel mehr");
    more.ariaExpanded = String(expanded);
    more.append(
      element("span", expanded ? "Weniger ▴" : "Mehr ▾", "kachel-name"),
      element("span", expanded
        ? `Nur ${VISIBLE_TOPICS} Themen zeigen`
        : plural(hidden, "weiteres Thema", "weitere Themen"), "kachel-info"),
    );
    grid.append(more);
  };

  render();

  // Fortschritt asynchron nachladen: genaue Fälligkeitszahlen, Sortierung (fällige zuerst) & Beherrschungsbalken.
  void readProgress().then(({ progress }) => {
    if (!grid.isConnected) return;
    const now = new Date();
    items = topics.map((folder) => {
      const cards = folder.chapters.flatMap((c) => c.cards);
      const subtopics = foldersIn(folder.chapters, folder.path, library.materials).length;
      const due = dueCards(cards, progress.cards, "front", now, flagged).length;
      const mastery = countMastery(cards, progress.cards);
      return { folder, subtopics, cardCount: cards.length, due, mastery };
    });
    // Themen mit fälligen Karten zuerst (meiste fällige zuerst), innerhalb gleicher Gruppe alphabetisch.
    items.sort((a, b) => {
      const aDue = a.due > 0 ? 1 : 0;
      const bDue = b.due > 0 ? 1 : 0;
      if (aDue !== bDue) return bDue - aDue;
      if (b.due !== a.due) return b.due - a.due;
      return 0;
    });
    render();
  }, () => {});

  return grid;
}

function topicTile(meta: TopicMeta, open: Actions["openTopic"]): HTMLElement {
  const { folder, subtopics, cardCount, due, mastery } = meta;
  const origin = topicOrigin(folder, lessonIds);
  const tile = button("", () => open(folder), "kachel start-kachel");

  const summaryParts: string[] = [];
  if (subtopics > 0) summaryParts.push(plural(subtopics, "Unterthema", "Unterthemen"));
  summaryParts.push(plural(cardCount, "Karte", "Karten"));

  const metaRow: HTMLElement[] = [
    element("span", origin, `etikett ${BADGES[origin]}`),
  ];
  if (isExampleFolder(folder, lessonIds)) {
    metaRow.push(element("span", "Beispiel", "etikett beispiel"));
  }
  if (due > 0) {
    metaRow.push(element("span", `${due} fällig`, "faellig-chip"));
  }

  tile.append(
    element("span", folder.name, "kachel-name"),
    element("span", summaryParts.join(" · "), "kachel-info"),
    element("div", metaRow, "kachel-abzeichen"),
    masteryBar(mastery),
  );
  return tile;
}

export function masteryBar(counts: MasteryCounts): HTMLElement {
  const pct = masteryPercentages(counts);
  const bar = element("div", [], "beherrschung-balken");
  bar.setAttribute(
    "aria-label",
    `Beherrschung: ${counts.new} neu, ${counts.learning} lernen, ${counts.familiar} sicher, ${counts.mastered} gemeistert`,
  );
  if (counts.total === 0) return bar;
  const segments: [number, string][] = [
    [pct.new, "seg-neu"],
    [pct.learning, "seg-lernen"],
    [pct.familiar, "seg-sicher"],
    [pct.mastered, "seg-gemeistert"],
  ];
  for (const [width, cls] of segments) {
    if (width <= 0) continue;
    const span = element("span", "", cls);
    span.style.width = `${width}%`;
    bar.append(span);
  }
  return bar;
}

function problems(list: string[]): HTMLElement[] {
  if (list.length === 0) return [];
  return [
    element("section", [
      element("h2", "Nicht geladene Dateien", "fehler"),
      element("ul", list.map((problem) => element("li", problem))),
    ], "bereich"),
  ];
}
