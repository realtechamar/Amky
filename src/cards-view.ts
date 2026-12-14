// Ansicht der Lernkarten (Layout v2 Vollbild + B1 + Active Recall Schreibmodus + FSRS-Zielquote):
// Oben «✕», «3 / 20», Fortschrittsbalken. Mitte Karte. Optional Antwort vor dem Aufdecken eintippen.
// Bewertung «Nochmal (1) · Gut (2)» (optional 4 Stufen in den Einstellungen).
// FSRS zählt nur die erste Bewertung pro Karte und Tag; «Nochmal» kommt nach 3–5 Karten wieder.
import {
  alreadyReviewedToday,
  CardRound,
  compareTypedRecall,
  dueCards,
  review,
  type ReviewGrade,
} from "./cards.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import type { Card } from "./format.ts";
import { formatPath, type Folder } from "./library.ts";
import { loadPreferences, savePreferences } from "./preferences.ts";
import { addActivity, setSchedule, type CardProgress, type Direction } from "./progress.ts";
import { readProgress, updateProgress } from "./progress-store.ts";
import { flagCard, getFlaggedCards, unflagCard } from "./ranked-store.ts";
import { richText } from "./render.ts";
import { fullscreenMeta, showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import { dayKey, Stopwatch } from "./stats.ts";

let direction: Direction = "front";

export function renderFullscreenProgress(done: number, total: number, label?: string): HTMLElement {
  const step = Math.min(done + 1, Math.max(total, 1));
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const fill = element("span", "", "lern-balken-fuellung");
  fill.style.width = `${pct}%`;
  return element("div", [
    element("div", [
      element("span", `${step} / ${total}`, "lern-zaehler"),
      ...(label ? [element("span", label, "lern-ort")] : []),
    ], "lern-meta-zeile"),
    element("div", [fill], "lern-balken"),
  ], "lern-fortschritt");
}

export async function showCards(folder: Folder, back: () => void): Promise<void> {
  const place = `${formatPath(folder.path)} · Karteikarten`;
  const cards = folder.chapters.flatMap((chapter) => chapter.cards);
  let progress: CardProgress;
  let warnings: string[];

  try {
    const loaded = await readProgress();
    progress = loaded.progress.cards;
    warnings = loaded.warnings;
  } catch (error) {
    showPage([pageTitle(place, "Karteikarten"), element("p", String(error), "fehler")], back);
    return;
  }

  function showSetup(): void {
    const prefs = loadPreferences();
    const flagged = getFlaggedCards();
    const flaggedCount = cards.filter((card) => flagged.has(card.id)).length;
    const due = dueCards(cards, progress, direction, new Date(), flagged);
    const startDue = button(`Fällige lernen (${due.length})`, () => run(due), "primaer");
    startDue.disabled = due.length === 0;
    const directions = element("div", [
      directionChoice("front", "Vorderseite zuerst"),
      directionChoice("back", "Rückseite zuerst"),
    ]);
    directions.role = "radiogroup";
    directions.ariaLabel = "Welche Seite zuerst?";

    const recallInput = element("input");
    recallInput.type = "checkbox";
    recallInput.checked = prefs.activeRecallTyping;
    recallInput.addEventListener("change", () => {
      savePreferences({ activeRecallTyping: recallInput.checked });
    });
    const recallOption = element("label", [
      recallInput,
      " Antwort vor dem Aufdecken eintippen (Active Recall mit sofortigem Vergleich)",
    ], "option");

    showPage([
      pageTitle(place, "Welche Seite zuerst?"),
      ...warnings.map((warning) => element("p", warning, "fehler")),
      directions,
      recallOption,
      ...(flaggedCount > 0
        ? [element("p", `${plural(flaggedCount, "Karte", "Karten")} zur Wiederholung vorgemerkt.`, "hinweis")]
        : []),
      ...(due.length === 0 ? [element("p", "Heute ist nichts mehr fällig.", "unterzeile")] : []),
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
    const prefs = loadPreferences();
    const fourSteps = prefs.fourStepRating;
    const typingRecall = prefs.activeRecallTyping;
    const desiredRetention = prefs.targetRetention;
    const status = element("p", "", "fehler");
    status.hidden = true;

    const stopwatch = new Stopwatch();
    const rate = (grade: ReviewGrade) => {
      const now = new Date();
      const known = grade !== "again";
      const currentId = round.current?.id;
      const firstInRound = round.answer(known);
      if (currentId) {
        if (known) unflagCard(currentId);
        else flagCard(currentId);
      }
      // B1: FSRS zählt nur die erste Bewertung pro Karte und Tag.
      const countForFsrs = Boolean(
        firstInRound && !alreadyReviewedToday(progress[firstInRound.id]?.[direction], now),
      );
      const activity = {
        correct: firstInRound && known ? 1 : 0,
        total: firstInRound ? 1 : 0,
        seconds: stopwatch.lap(),
      };
      const schedule = firstInRound && countForFsrs
        ? review(progress[firstInRound.id]?.[direction], grade, now, desiredRetention)
        : null;
      if (firstInRound && schedule) setSchedule(progress, firstInRound.id, direction, schedule);
      const side = direction;
      updateProgress((own) => {
        if (firstInRound && schedule) setSchedule(own.cards, firstInRound.id, side, schedule);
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
        const remainingDue = dueCards(cards, progress, direction, new Date(), getFlaggedCards());
        const actions: HTMLElement[] = [];
        if (remainingDue.length > 0) {
          actions.push(button(`Weiter mit fälligen Karten (${remainingDue.length})`, () => run(remainingDue), "primaer"));
          actions.push(button("Fertig", back));
        } else {
          actions.push(button("Fertig", back, "primaer"));
          actions.push(button("Nochmal lernen", showSetup));
        }
        showPage([
          element("div", [
            pageTitle(place, "Geschafft", `${round.knownAtOnce} von ${round.total} beim ersten Mal gewusst.`),
            status,
            element("div", actions, "knoepfe"),
          ], "runde"),
        ], back, undefined, { fullscreen: true });
        (actions[0] as HTMLButtonElement).focus();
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
      const recallFeedback = element("div", [], "recall-vergleich");
      recallFeedback.hidden = true;
      let turned = false;

      let recallInputEl: HTMLInputElement | null = null;
      let recallForm: HTMLFormElement | null = null;

      const turn = () => {
        if (turned) return;
        turned = true;
        sheet.classList.add("umgedreht");
        front.inert = true;
        reverse.inert = false;
        if (recallForm) recallForm.hidden = true;

        if (typingRecall && recallInputEl) {
          const given = recallInputEl.value.trim();
          const cmp = compareTypedRecall(answer, given);
          if (cmp.status === "exact") {
            recallFeedback.className = "recall-vergleich recall-exakt";
            recallFeedback.replaceChildren(
              element("strong", "✓ Stimmt exakt überein"),
              element("span", `Deine Eingabe: «${given}»`, "hinweis"),
            );
            recallFeedback.hidden = false;
          } else if (cmp.status === "close") {
            recallFeedback.className = "recall-vergleich recall-nah";
            recallFeedback.replaceChildren(
              element("strong", "≈ Sehr nah dran – kurz vergleichen"),
              element("span", `Deine Eingabe: «${given}»`, "hinweis"),
            );
            recallFeedback.hidden = false;
          } else if (cmp.status === "different") {
            recallFeedback.className = "recall-vergleich recall-abweichend";
            recallFeedback.replaceChildren(
              element("strong", "Vergleiche deine Antwort mit der Lösung"),
              element("span", `Deine Eingabe: «${given}»`, "hinweis"),
            );
            recallFeedback.hidden = false;
          }
        }

        if (fourSteps) {
          controls.replaceChildren(
            withKey(button("Nochmal", () => rate("again"), "nicht-gewusst"), "1"),
            withKey(button("Schwer", () => rate("hard"), "stufe-schwer"), "2"),
            withKey(button("Gut", () => rate("good"), "gewusst"), "3"),
            withKey(button("Leicht", () => rate("easy"), "stufe-leicht"), "4"),
          );
        } else {
          controls.replaceChildren(
            withKey(button("Nochmal", () => rate("again"), "nicht-gewusst"), "1"),
            withKey(button("Gut", () => rate("good"), "gewusst"), "2"),
          );
        }
        reverse.focus({ preventScroll: true });
      };

      sheet.addEventListener("click", turn);

      const pageChildren: Node[] = [element("div", [sheet], "lernkarte")];

      if (typingRecall) {
        recallInputEl = element("input", "", "antwort recall-feld");
        recallInputEl.type = "text";
        recallInputEl.placeholder = "Antwort aus dem Gedächtnis eintippen …";
        recallInputEl.ariaLabel = "Antwort vor dem Aufdecken eintippen";
        recallInputEl.autocomplete = "off";
        recallInputEl.spellcheck = false;

        const submitBtn = element("button", "Prüfen & Aufdecken", "primaer");
        submitBtn.dataset.hint = "Enter";
        const skipBtn = button("Direkt zeigen", turn);

        recallForm = element("form", [
          recallInputEl,
          element("div", [submitBtn, skipBtn], "knoepfe"),
        ], "recall-form");
        recallForm.addEventListener("submit", (event) => {
          event.preventDefault();
          turn();
        });
        pageChildren.push(recallForm, recallFeedback, controls, status);
      } else {
        const flip = withKey(button("Antwort zeigen", turn, "primaer"), " ");
        controls.append(flip);
        pageChildren.push(controls, status);
      }

      showPage([
        element("div", pageChildren, "runde"),
      ], back, undefined, { fullscreen: true });

      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(round.completed, round.total, folder.name),
      );
      if (recallInputEl) recallInputEl.focus();
      else controls.querySelector<HTMLButtonElement>("button")?.focus();
    };
    showCard();
  }

  showSetup();
}

/** Startet direkt eine feste Karten-Auswahl (z. B. für Aufholmodus oder Prüfungsfehler) im selben Vollbild-Ablauf. */
export async function showCardBatch(title: string, batch: Card[], back: () => void): Promise<void> {
  if (batch.length === 0) {
    back();
    return;
  }
  const folder: Folder = {
    name: title,
    path: [title],
    chapters: [{ format: "lernapp-v1", topic: title, subtopic: "", chapter: title, cards: batch, quiz: [] }],
  };
  await showCards(folder, back);
}
