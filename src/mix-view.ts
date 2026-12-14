// Ansicht für den Mix-Modus (Interleaving): Themen/Unterthemen wählen und gemischt lernen
import { alreadyReviewedToday, CardRound, dueCards, review, type ReviewGrade } from "./cards.ts";
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { foldersIn } from "./library.ts";
import { collectMixGroups, interleaveCards, subtopicKey, type MixedCard } from "./mix.ts";
import { loadPreferences } from "./preferences.ts";
import { addActivity, setSchedule, type CardProgress, type Direction } from "./progress.ts";
import { readProgress, updateProgress } from "./progress-store.ts";
import { flagCard, getFlaggedCards, unflagCard } from "./ranked-store.ts";
import { richText } from "./render.ts";
import { fullscreenMeta, showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import { dayKey, Stopwatch } from "./stats.ts";

let direction: Direction = "front";

export async function showMix(
  chapters: Chapter[],
  initialPath: string[],
  back: () => void,
): Promise<void> {
  const place = "Mix-Modus · Interleaving";
  let progress: CardProgress;
  let warnings: string[];

  try {
    const loaded = await readProgress();
    progress = loaded.progress.cards;
    warnings = loaded.warnings;
  } catch (error) {
    showPage([pageTitle(place, "Mix-Modus"), element("p", String(error), "fehler")], back);
    return;
  }

  const topics = foldersIn(chapters, [])
    .map((topic) => ({
      topic,
      subtopics: foldersIn(chapters, topic.path).filter((sub) =>
        sub.chapters.some((chapter) => chapter.cards.length > 0),
      ),
    }))
    .filter((entry) => entry.subtopics.length > 0);

  const allKeys = topics.flatMap(({ topic, subtopics }) =>
    subtopics.map((sub) => subtopicKey(topic.name, sub.name)),
  );

  // Vorauswahl: von einer Themenseite aus alle Unterthemen dieses Themas, sonst alles.
  const selected = new Set<string>(
    initialPath.length >= 1
      ? allKeys.filter((key) => key.startsWith(`${initialPath[0]}\0`))
      : allKeys,
  );
  if (selected.size === 0) allKeys.forEach((key) => selected.add(key));

  function showSetup(): void {
    const flagged = getFlaggedCards();
    const groups = collectMixGroups(chapters, selected);
    const dueGroups = groups
      .map((group) => {
        const dueIds = new Set(
          dueCards(group.map((entry) => entry.card), progress, direction, new Date(), flagged)
            .map((card) => card.id),
        );
        return group.filter((entry) => dueIds.has(entry.card.id));
      })
      .filter((group) => group.length > 0);

    const totalCards = groups.reduce((sum, group) => sum + group.length, 0);
    const totalDue = dueGroups.reduce((sum, group) => sum + group.length, 0);

    const list = element("div", [], "mix-gruppen");
    for (const { topic, subtopics } of topics) {
      const keys = subtopics.map((sub) => subtopicKey(topic.name, sub.name));
      const allChecked = keys.every((key) => selected.has(key));
      const someChecked = keys.some((key) => selected.has(key));

      const topicBox = element("input");
      topicBox.type = "checkbox";
      topicBox.checked = allChecked;
      topicBox.indeterminate = !allChecked && someChecked;
      topicBox.addEventListener("change", () => {
        for (const key of keys) {
          if (topicBox.checked) selected.add(key);
          else selected.delete(key);
        }
        showSetup();
      });

      const topicCardCount = subtopics.reduce(
        (sum, sub) => sum + sub.chapters.reduce((cSum, ch) => cSum + ch.cards.length, 0),
        0,
      );
      const groupBox = element("section", [
        element("label", [
          topicBox,
          element("span", topic.name, "mix-thema-name"),
          element("span", plural(topicCardCount, "Karte", "Karten"), "kachel-info"),
        ], "mix-thema"),
      ], "bereich mix-gruppe");

      const subList = element("div", [], "mix-unterthemen");
      for (const sub of subtopics) {
        const key = subtopicKey(topic.name, sub.name);
        const count = sub.chapters.reduce((sum, ch) => sum + ch.cards.length, 0);
        const box = element("input");
        box.type = "checkbox";
        box.checked = selected.has(key);
        box.addEventListener("change", () => {
          if (box.checked) selected.add(key);
          else selected.delete(key);
          showSetup();
        });
        subList.append(
          element("label", [
            box,
            element("span", sub.name),
            element("span", plural(count, "Karte", "Karten"), "kachel-info"),
          ], "option mix-zeile"),
        );
      }
      groupBox.append(subList);
      list.append(groupBox);
    }

    const directions = element("div", [
      directionChoice("front", "Vorderseite"),
      directionChoice("back", "Rückseite"),
    ]);
    directions.role = "radiogroup";
    directions.ariaLabel = "Welche Seite zuerst?";

    const startDue = button(
      `Fällige gemischt lernen (${totalDue})`,
      () => run(interleaveCards(dueGroups)),
      "primaer",
    );
    startDue.disabled = totalDue === 0;

    const startAll = button(
      `Alle gemischt lernen (${totalCards})`,
      () => run(interleaveCards(groups)),
    );
    startAll.disabled = totalCards === 0;

    const quickButtons = element("div", [
      button("Alle auswählen", () => {
        allKeys.forEach((key) => selected.add(key));
        showSetup();
      }),
      button("Auswahl leeren", () => {
        selected.clear();
        showSetup();
      }),
    ], "knoepfe");

    const infoHint = selected.size < 2 && allKeys.length >= 2
      ? "Wähle mindestens zwei Bereiche, damit die Karten abwechselnd gemischt werden."
      : selected.size === 1 && allKeys.length === 1
        ? "Es gibt aktuell nur ein Unterthema – die Karten werden in gemischter Reihenfolge abgefragt."
        : `${plural(selected.size, "Bereich", "Bereiche")} gewählt · Karten wechseln sich ab.`;

    showPage([
      pageTitle(
        place,
        "Themen und Unterthemen mischen",
        "Karten aus den gewählten Bereichen werden abwechselnd gemischt. Der normale Ablauf bleibt ungemischt.",
      ),
      ...warnings.map((warning) => element("p", warning, "fehler")),
      quickButtons,
      list,
      element("p", infoHint, "hinweis"),
      directions,
      element("div", [startDue, startAll], "knoepfe"),
    ], back);
    if (!startDue.disabled) startDue.focus();
  }

  function directionChoice(value: Direction, text: string): HTMLElement {
    const input = element("input");
    input.type = "radio";
    input.name = "mix-richtung";
    input.checked = direction === value;
    input.addEventListener("change", () => {
      direction = value;
      showSetup();
      document.querySelector<HTMLInputElement>("input[name=mix-richtung]:checked")?.focus();
    });
    return element("label", [input, text], "option");
  }

  function run(mixed: MixedCard[]): void {
    const labels = new Map(mixed.map((entry) => [entry.card.id, entry.label]));
    const round = new CardRound(mixed.map((entry) => entry.card));
    const prefs = loadPreferences();
    const fourSteps = prefs.fourStepRating;
    const desiredRetention = prefs.targetRetention;
    const status = element("p", "", "fehler");
    status.hidden = true;
    const stopwatch = new Stopwatch();

    const rate = (grade: ReviewGrade) => {
      const now = new Date();
      const known = grade !== "again";
      const currentId = round.current?.id;
      const card = round.answer(known);
      if (currentId) {
        if (known) unflagCard(currentId);
        else flagCard(currentId);
      }
      const countForFsrs = Boolean(
        card && !alreadyReviewedToday(progress[card.id]?.[direction], now),
      );
      const activity = {
        correct: card && known ? 1 : 0,
        total: card ? 1 : 0,
        seconds: stopwatch.lap(),
      };
      const schedule = card && countForFsrs
        ? review(progress[card.id]?.[direction], grade, now, desiredRetention)
        : null;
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
        const again = button("Neue Mix-Runde", showSetup, "primaer");
        showPage([
          element("div", [
            pageTitle(place, "Geschafft", `${round.knownAtOnce} von ${round.total} beim ersten Mal gewusst.`),
            status,
            element("div", [again, button("Fertig", back)], "knoepfe"),
          ], "runde"),
        ], back, undefined, { fullscreen: true });
        again.focus();
        return;
      }
      const [question, answer] =
        direction === "front" ? [card.front, card.back] : [card.back, card.front];
      const controls = element("div", [], "knoepfe");
      const front = element("div", [richText(question)], "seite");
      const reverse = element("div", [richText(question, "frage"), richText(answer)], "seite rueckseite");
      reverse.tabIndex = -1;
      reverse.inert = true;
      const sheet = element("div", [front, reverse], "blatt");
      let turned = false;
      const turn = () => {
        if (turned) return;
        turned = true;
        sheet.classList.add("umgedreht");
        front.inert = true;
        reverse.inert = false;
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
      const flip = withKey(button("Antwort zeigen", turn, "primaer"), " ");
      controls.append(flip);
      showPage([
        element("div", [
          element("div", [sheet], "lernkarte"),
          controls,
          status,
        ], "runde"),
      ], back, undefined, { fullscreen: true });
      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(round.completed, round.total, labels.get(card.id) ?? "Mix"),
      );
      flip.focus();
    };
    showCard();
  }

  showSetup();
}
