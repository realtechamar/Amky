// Startseite: Themen als Kacheln, eigene Themen, Statistik, Mit KI lernen
import { aiGuide } from "./ai-guide.ts";
import { button, element, plural } from "./dom.ts";
import { foldersIn, topicOrigin, type Folder, type Library } from "./library.ts";
import { lessonIds } from "./lessons.ts";
import { readProgress } from "./progress-store.ts";
import { formatDuration, formatRate, streak, summarize } from "./stats.ts";
import { folderTile } from "./topic.ts";

interface Actions {
  openTopic: (folder: Folder) => void;
  openMix: () => void;
  openStats: () => void;
  openSettings: () => void;
}

const VISIBLE_TOPICS = 4;

/** CSS-Klasse des Etiketts */
const BADGES = { "Selbst erstellt": "eigen", Vorinstalliert: "vorinstalliert", Importiert: "" };

/** „Mehr“ bleibt offen, wenn man von einem Thema zurückkommt. */
let expanded = false;

export function homeView(
  library: Library,
  device: string,
  importPanel: HTMLElement,
  actions: Actions,
): Node[] {
  const hasCards = library.chapters.some((chapter) => chapter.cards.length > 0);
  const mixButton = button("Mix-Modus", actions.openMix, "umrandet");
  mixButton.disabled = !hasCards;
  return [
    element("div", [element("h1", "Was möchtest du lernen?"), mixButton], "kopfzeile"),
    topicGrid(foldersIn(library.chapters, [], library.materials), actions.openTopic),
    ...problems(library.problems),
    element("div", [importPanel, statsPanel(actions.openStats), aiGuide()], "bereiche"),
    element("footer", [
      element("span", `Gerät: ${device}`),
      button("Einstellungen", actions.openSettings, "link"),
    ]),
  ];
}

function topicGrid(topics: Folder[], open: Actions["openTopic"]): HTMLElement {
  if (topics.length === 0) {
    return element("p", "Noch keine Themen. Importiere unten eine Lerndatei oder erstelle ein Thema.", "unterzeile");
  }
  const grid = element("div", [], "kacheln");
  const render = () => {
    const shown = expanded ? topics : topics.slice(0, VISIBLE_TOPICS);
    grid.replaceChildren(...shown.map((topic) => topicTile(topic, open)));
    if (topics.length <= VISIBLE_TOPICS) return;
    const hidden = topics.length - VISIBLE_TOPICS;
    const more = button("", () => {
      expanded = !expanded;
      render();
      grid.querySelector<HTMLElement>(".mehr")!.focus();
    }, "kachel mehr");
    more.ariaExpanded = String(expanded);
    more.append(
      element("span", expanded ? "Weniger" : "Mehr", "kachel-name"),
      element("span", expanded
        ? `Nur ${VISIBLE_TOPICS} Themen zeigen`
        : plural(hidden, "weiteres Thema", "weitere Themen"), "kachel-info"),
    );
    grid.append(more);
  };
  render();
  return grid;
}

function topicTile(topic: Folder, open: Actions["openTopic"]): HTMLElement {
  const origin = topicOrigin(topic, lessonIds);
  return folderTile(topic, () => open(topic), element("span", origin, `etikett ${BADGES[origin]}`));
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

function statsPanel(openStats: () => void): HTMLElement {
  const values = element("div", [], "werte");
  const show = (points: string, rate: string, time: string, days: string) =>
    values.replaceChildren(
      ...[[points, "Punkte heute"], [rate, "Trefferquote"], [time, "Lernzeit"], [days, "Serie"]].map(
        ([value, label]) =>
          element("div", [element("span", value, "wert"), element("span", label)], "kennzahl"),
      ),
    );
  show("–", "–", "–", "–");
  // Wird nachgereicht, damit die Themen sofort da sind. Fehler zeigt „Alle Statistiken“.
  readProgress().then(({ progress: { days } }) => {
    const today = new Date();
    const total = summarize(days, today);
    if (Object.keys(days).length === 0) return;
    show(
      String(summarize(days, today, 1).points),
      formatRate(total.quizRate),
      formatDuration(total.seconds),
      plural(streak(days, today), "Tag", "Tage"),
    );
  }, () => {});
  return element("section", [
    element("div", [
      element("h2", "Statistik"),
      button("Alle Statistiken", openStats, "link"),
    ], "kopfzeile"),
    values,
  ], "bereich breit");
}
