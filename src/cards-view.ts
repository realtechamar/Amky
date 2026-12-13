// Ansicht der Lernkarten: Auswahl, Runde, Ergebnis
import { CardRound, dueCards, review } from "./cards.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import type { Card } from "./format.ts";
import { formatPath, type Folder } from "./library.ts";
import { addActivity, setSchedule, type CardProgress, type Direction } from "./progress.ts";
import { readProgress, updateProgress } from "./progress-store.ts";
import { flagCard, getFlaggedCards, unflagCard } from "./ranked-store.ts";
import { richText } from "./render.ts";
import { showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import { dayKey, Stopwatch } from "./stats.ts";

let direction: Direction = "front";

export async function showCards(folder: Folder, back: () => void): Promise<void> {
  const place = `${formatPath(folder.path)} · Lernkarten`;
  const cards = folder.chapters.flatMap((chapter) => chapter.cards);
  let progress: CardProgress;
  let warnings: string[];

  try {
    const loaded = await readProgress();
    progress = loaded.progress.cards;
    warnings = loaded.warnings;
  } catch (error) {
    showPage([pageTitle(place, "Lernkarten"), element("p", String(error), "fehler")], back);
    return;
  }

  function showSetup(): void {
    const flagged = getFlaggedCards();
    const flaggedCount = cards.filter((card) => flagged.has(card.id)).length;
    const due = dueCards(cards, progress, direction, new Date(), flagged);
    const startDue = button(`Fällige lernen (${due.length})`, () => run(due), "primaer");
    startDue.disabled = due.length === 0;
    const directions = element("div", [
      directionChoice("front", "Vorderseite"),
      directionChoice("back", "Rückseite"),
    ]);
    directions.role = "radiogroup";
    directions.ariaLabel = "Welche Seite zuerst?";
    showPage([
      pageTitle(place, "Welche Seite zuerst?"),
      ...warnings.map((warning) => element("p", warning, "fehler")),
      directions,
      ...(flaggedCount > 0
        ? [element("p", `${plural(flaggedCount, "Karte", "Karten")} zur Wiederholung vorgemerkt.`, "hinweis")]
        : []),
      ...(due.length === 0 ? [element("p", "Heute ist nichts mehr fällig.")] : []),
      element("div", [
        startDue,
        button(`Alle lernen (${cards.length})`, () => run(cards)),
      ], "knoepfe"),
    ], back);
    if (!startDue.disabled) startDue.focus();
  }

  function directionChoice(value: Direction, text: string): HTMLElement {
    const input = element("input");
    input.type = "radio";
    input.name = "richtung";
    input.checked = direction === value;
    input.addEventListener("change", () => {
      direction = value;
      showSetup();
      document.querySelector<HTMLInputElement>("input[name=richtung]:checked")?.focus();
    });
    return element("label", [input, text], "option");
  }

  function run(selected: Card[]): void {
    const round = new CardRound(selected);
    const status = element("p", "", "fehler");
    status.hidden = true;

    const stopwatch = new Stopwatch();
    const rate = (known: boolean) => {
      const now = new Date();
      const currentId = round.current?.id;
      const card = round.answer(known);
      if (currentId) {
        if (known) unflagCard(currentId);
        else flagCard(currentId);
      }
      const activity = {
        correct: card && known ? 1 : 0,
        total: card ? 1 : 0,
        seconds: stopwatch.lap(),
      };
      const schedule = card && review(progress[card.id]?.[direction], known, now);
      if (card && schedule) setSchedule(progress, card.id, direction, schedule);
      const side = direction;
      updateProgress((own) => {
        if (card && schedule) setSchedule(own.cards, card.id, side, schedule);
        addActivity(own.days, dayKey(now), "cards", activity);
      }).then(
        () => {
          status.textContent = "";
          status.hidden = true;
          status.removeAttribute("role");
        },
        (error) => {
          status.textContent = `Fortschritt nicht gespeichert: ${error}`;
          status.role = "alert";
          status.hidden = false;
        },
      );
      showCard();
    };

    const showCard = () => {
      const card = round.current;
      if (!card) {
        const again = button("Weiter lernen", showSetup, "primaer");
        showPage([
          pageTitle(place, "Geschafft", `${round.knownAtOnce} von ${round.total} beim ersten Mal gewusst.`),
          status,
          element("div", [again], "knoepfe"),
        ], back);
        again.focus();
        return;
      }
      const [question, answer] =
        direction === "front" ? [card.front, card.back] : [card.back, card.front];
      const controls = element("div", [], "knoepfe");
      const front = element("div", [richText(question)], "seite");
      const reverse = element("div", [richText(question, "frage"), richText(answer)], "seite rueckseite");
      reverse.tabIndex = -1;
      reverse.inert = true; // die Antwort bleibt auch für Screenreader verdeckt
      const sheet = element("div", [front, reverse], "blatt");
      const turn = () => {
        sheet.classList.add("umgedreht");
        front.inert = true;
        reverse.inert = false;
        controls.replaceChildren(
          withKey(button("Nicht gewusst", () => rate(false), "nicht-gewusst"), "1"),
          withKey(button("Gewusst", () => rate(true), "gewusst"), "2"),
        );
        reverse.focus({ preventScroll: true }); // sonst geht der Fokus mit dem Knopf verloren
      };
      const flip = withKey(button("Umdrehen", turn, "primaer"), " ");
      controls.append(flip);
      showPage([
        element("div", [
          element("p", place, "ort"),
          element("p", `Noch ${round.remaining} von ${round.total}`, "hinweis"),
          element("div", [sheet], "lernkarte"),
          controls,
          status,
        ], "runde"),
      ], showSetup);
      flip.focus();
    };
    showCard();
  }

  showSetup();
}
