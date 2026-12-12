// Themenseite („Wie willst du lernen?“) und Auswahl zwischen Lernkarten und Quiz
import { showAudio } from "./audio-view.ts";
import { showCards } from "./cards-view.ts";
import { button, choice, element, pageTitle, plural } from "./dom.ts";
import { countContent, descend, foldersIn, folderAt, formatPath, CHAPTER_DEPTH, type Folder } from "./library.ts";
import type { Chapter } from "./format.ts";
import { startTimer, timerPanel } from "./pomodoro-view.ts";
import { showQuiz } from "./quiz-view.ts";
import { resetCardProgress } from "./progress-store.ts";
import { resetControl } from "./reset.ts";
import { showPage } from "./shell.ts";

export function showTopic(chapters: Chapter[], path: string[], back: () => void): void {
  const folder = folderAt(chapters, descend(chapters, path));
  const here = () => showTopic(chapters, path, back);
  const cardIds = folder.chapters.flatMap((chapter) => chapter.cards.map(({ id }) => id));
  const cards = cardIds.length > 0;
  const quiz = folder.chapters.some((chapter) => chapter.quiz.length > 0);
  const audio = folder.chapters.some((chapter) => chapter.audio);

  showPage([
    pageTitle(formatPath(folder.path), "Wie willst du lernen?", countContent(folder).join(" und ")),
    element("div", [
      choice("Klassisch", "Lernkarten oder Quiz in deinem eigenen Tempo",
        () => showClassic(folder, here), cards || quiz),
      choice("Pomodoro-Technik", "25 Minuten lernen, 5 Minuten Pause",
        () => showPomodoro(folder, here), cards || quiz),
      choice("Audio", audio ? "Anhören oder herunterladen" : "Kein Audio vorhanden",
        () => showAudio(folder, here), audio),
    ], "auswahl hervorgehoben"),
    ...parts(chapters, folder, here),
    resetControl(
      "Fortschritt zurücksetzen",
      `${plural(cardIds.length, "Lernkarte", "Lernkarten")} von „${formatPath(folder.path)}“ ` +
        `${cardIds.length === 1 ? "gilt" : "gelten"} danach auf allen Geräten wieder als neu. ` +
        "Punkte, Lernzeit und Serie bleiben. Das lässt sich nicht rückgängig machen.",
      () => resetCardProgress(cardIds),
      cards,
    ),
  ], back);
}

/** Unterthemen oder Kapitel, um nur einen Teil zu lernen */
function parts(chapters: Chapter[], folder: Folder, here: () => void): HTMLElement[] {
  if (folder.path.length >= CHAPTER_DEPTH) return [];
  const rows = foldersIn(chapters, folder.path).map((part) => {
    const row = button("", () => showTopic(chapters, part.path, here), "zeile");
    row.append(
      element("span", part.name, "zeile-name"),
      element("span", countContent(part).join(" · "), "kachel-info"),
    );
    return row;
  });
  return [element("section", [element("h2", "Nur einen Teil lernen"), ...rows], "teile")];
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
