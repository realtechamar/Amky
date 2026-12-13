// Ordnerseite: links Unterthemen/Kapitel (max. 2 + Mehr + Suche), rechts Material; darunter „Hier lernen“
import { showAudio } from "./audio-view.ts";
import { showCards } from "./cards-view.ts";
import { button, choice, element, pageTitle, plural } from "./dom.ts";
import { showEdit } from "./editor-view.ts";
import { showExport } from "./export-view.ts";
import { showGames } from "./games-view.ts";
import { CHAPTER_DEPTH, countContent, folderAt, foldersIn, formatPath, titles, type Folder, type Library } from "./library.ts";
import { deleteControl, showMove, showRename } from "./manage-view.ts";
import { materialPanel } from "./material-view.ts";
import { showMix } from "./mix-view.ts";
import { startTimer, timerPanel } from "./pomodoro-view.ts";
import { resetCardProgress } from "./progress-store.ts";
import { showQuiz } from "./quiz-view.ts";
import { clearFlagged } from "./ranked-store.ts";
import { showRanked } from "./ranked-view.ts";
import { resetControl } from "./reset.ts";
import { showPage } from "./shell.ts";

/** Was die Ordnerseiten von der App brauchen */
export interface Place {
  /** Immer der aktuelle Stand, auch nach dem Verschieben */
  library: () => Library;
  reload: () => Promise<void>;
  home: () => void;
}

const VISIBLE_SUBFOLDERS = 2;

/** Merkt sich pro Ordnerpfad, ob „Mehr“ aufgeklappt ist. */
const expandedFolders = new Set<string>();

/** Kachel für ein Thema, Unterthema oder Kapitel */
export function folderTile(folder: Folder, open: () => void, ...extra: Node[]): HTMLElement {
  const tile = button("", open, "kachel");
  tile.append(
    element("span", folder.name, "kachel-name"),
    element("span", countContent(folder).join(" · "), "kachel-info"),
    ...extra,
  );
  return tile;
}

/** „Zurück“ führt immer in den Ordner darüber, vom Thema zur Startseite. */
export function showFolder(place: Place, path: string[]): void {
  const { chapters, materials } = place.library();
  const folder = folderAt(chapters, path);
  const parent = path.slice(0, -1);
  const here = () => showFolder(place, path);
  const back = parent.length > 0 ? () => showFolder(place, parent) : place.home;
  const isChapter = path.length === CHAPTER_DEPTH;

  const cardIds = folder.chapters.flatMap((chapter) => chapter.cards.map(({ id }) => id));
  const cards = cardIds.length > 0;
  const quiz = folder.chapters.some((chapter) => chapter.quiz.length > 0);
  const audio = folder.chapters.some((chapter) => chapter.audio);

  const subSection = isChapter
    ? []
    : [
        element("div", [
          subfolderSection(place, path, foldersIn(chapters, path, materials)),
          materialPanel(place, path, here),
        ], "ordner-geteilt"),
      ];

  const manage = element("section", [], "verwalten");
  const open = (moved: string[]) => showFolder(place, moved);
  manage.append(button("Bearbeiten", () => {
    if (isChapter) void showEdit(place, folder.chapters[0], (saved) => open(titles(saved)), here);
    else showRename(place, folder, here, open);
  }, "umrandet"));
  // Ein Thema liegt selbst in keinem Ordner.
  if (parent.length > 0) {
    manage.append(button("In anderen Ordner verschieben", () => showMove(place, folder, here, open), "umrandet"));
  }
  const exportBtn = button("Exportieren", () => showExport(folder.chapters, formatPath(path), here), "umrandet");
  exportBtn.disabled = folder.chapters.length === 0;
  manage.append(exportBtn);
  manage.append(resetControl(
    "Fortschritt zurücksetzen",
    `${plural(cardIds.length, "Lernkarte", "Lernkarten")} von „${formatPath(path)}“ ` +
      `${cardIds.length === 1 ? "gilt" : "gelten"} danach auf allen Geräten wieder als neu. ` +
      "Punkte, Lernzeit und Serie bleiben. Das lässt sich nicht rückgängig machen.",
    async () => {
      await resetCardProgress(cardIds);
      clearFlagged(cardIds);
    },
    cards,
  ));
  manage.append(deleteControl(place, folder, back));

  showPage([
    pageTitle(["Themen", ...parent].join(" · "), folder.name, countContent(folder).join(" und ")),
    ...subSection,
    element("section", [
      element("h2", "Hier lernen"),
      element("p", isChapter ? "Nur dieses Kapitel" : `Alles aus „${folder.name}“`, "hinweis"),
      element("div", [
        choice("Klassisch", "Lernkarten oder Quiz in deinem eigenen Tempo",
          () => showClassic(folder, here), cards || quiz),
        choice("Pomodoro-Technik", "25 Minuten lernen, 5 Minuten Pause",
          () => showPomodoro(folder, here), cards || quiz),
        choice("Ranked-Modus", cards || quiz
          ? "Unter Zeitdruck gegen deine Bestwerte spielen"
          : "Keine Karten oder Quizfragen vorhanden",
          () => showRanked(folder, here), cards || quiz),
        choice("Mix-Modus", cards
          ? "Karten aus mehreren Themen oder Unterthemen gemischt lernen"
          : "Keine Karten vorhanden",
          () => void showMix(chapters, path, here), cards),
        choice("Minispiele", cards
          ? "Memory und Lückentext mit deinen Karten"
          : "Keine Karten vorhanden",
          () => showGames(folder, here), cards),
        choice("Audio", audio ? "Anhören oder herunterladen" : "Kein Audio vorhanden",
          () => showAudio(folder, here), audio),
      ], "auswahl hervorgehoben"),
    ]),
    manage,
  ], back);
}

/** Linker Bereich auf Themen- und Unterthemen-Seiten: höchstens 2 Kacheln + „Mehr“ + Suchfeld bei vielen Einträgen. */
function subfolderSection(place: Place, path: string[], parts: Folder[]): HTMLElement {
  const isTopic = path.length === 1;
  const heading = isTopic ? "Unterthemen" : "Kapitel";
  const singular = isTopic ? "weiteres Unterthema" : "weiteres Kapitel";
  const many = isTopic ? "weitere Unterthemen" : "weitere Kapitel";
  const key = formatPath(path);

  const grid = element("div", [], "kacheln unterordner-kacheln");
  const search = element("input", "", "feld suchfeld");
  search.type = "search";
  search.placeholder = `${heading} durchsuchen …`;
  search.ariaLabel = `${heading} durchsuchen`;
  search.autocomplete = "off";

  const render = () => {
    const query = search.value.trim().toLowerCase();
    const filtered = query
      ? parts.filter((part) => part.name.toLowerCase().includes(query))
      : parts;

    if (parts.length === 0) {
      grid.replaceChildren(
        element("p", isTopic ? "Noch keine Unterthemen vorhanden." : "Noch keine Kapitel vorhanden.", "hinweis"),
      );
      return;
    }

    if (filtered.length === 0) {
      grid.replaceChildren(element("p", `Kein Treffer für „${search.value.trim()}“.`, "hinweis"));
      return;
    }

    const isExpanded = expandedFolders.has(key);
    const shown = query || isExpanded ? filtered : filtered.slice(0, VISIBLE_SUBFOLDERS);
    grid.replaceChildren(
      ...shown.map((part) => folderTile(part, () => showFolder(place, part.path))),
    );

    if (!query && filtered.length > VISIBLE_SUBFOLDERS) {
      const hidden = filtered.length - VISIBLE_SUBFOLDERS;
      const more = button("", () => {
        if (expandedFolders.has(key)) expandedFolders.delete(key);
        else expandedFolders.add(key);
        render();
        grid.querySelector<HTMLElement>(".mehr")?.focus();
      }, "kachel mehr");
      more.ariaExpanded = String(isExpanded);
      more.append(
        element("span", isExpanded ? "Weniger" : "Mehr", "kachel-name"),
        element("span", isExpanded
          ? `Nur ${VISIBLE_SUBFOLDERS} ${heading} zeigen`
          : plural(hidden, singular, many), "kachel-info"),
      );
      grid.append(more);
    }
  };

  search.addEventListener("input", render);
  render();

  return element("section", [
    element("h2", heading),
    ...(parts.length > VISIBLE_SUBFOLDERS ? [search] : []),
    grid,
  ], "unterordner-bereich");
}

function showClassic(folder: Folder, back: () => void): void {
  showPage([
    pageTitle(`${formatPath(folder.path)} · Klassisch`, "Lernkarten oder Quiz?",
      "Lerne ohne Zeitdruck, so lange du willst."),
    methodChoice(folder, () => showClassic(folder, back), "auswahl hervorgehoben"),
  ], back);
}

function showPomodoro(folder: Folder, back: () => void): void {
  showPage([
    pageTitle(`${formatPath(folder.path)} · Pomodoro-Technik`, "Lernen mit Pomodoro",
      "Wähle eine Methode. Der Timer läuft mit, auch beim Wechseln."),
    timerPanel,
    // Wer eine Methode wählt, will lernen: Der Timer startet dann von selbst.
    methodChoice(folder, () => showPomodoro(folder, back), "auswahl", startTimer),
  ], back);
}

function methodChoice(
  folder: Folder,
  here: () => void,
  className: string,
  onStart = () => {},
): HTMLElement {
  const run = (show: () => void) => () => {
    onStart();
    show();
  };
  const cards = folder.chapters.reduce((sum, chapter) => sum + chapter.cards.length, 0);
  const questions = folder.chapters.reduce((sum, chapter) => sum + chapter.quiz.length, 0);
  return element("div", [
    choice("Lernkarten", cards
      ? `${plural(cards, "Karte", "Karten")} · Umdrehen und bewerten`
      : "Keine Karten vorhanden", run(() => void showCards(folder, here)), cards > 0),
    choice("Quiz", questions
      ? `${plural(questions, "Frage", "Fragen")} · Tippen oder Multiple Choice`
      : "Keine Fragen vorhanden", run(() => showQuiz(folder, here)), questions > 0),
  ], className);
}
