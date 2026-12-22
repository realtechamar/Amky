// Ansicht für den Mix-Modus (Interleaving): Themen/Unterthemen wählen und gemischt lernen
import { alreadyReviewedToday, CardRound, dueCards, review, type ReviewGrade } from "./cards.ts";
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { t, tPlural } from "./i18n.ts";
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
  const place = () => t("mix.place");
  let progress: CardProgress;
  let warnings: string[];

  try {
    const loaded = await readProgress();
    progress = loaded.progress.cards;
    warnings = loaded.warnings;
  } catch (error) {
    showPage([pageTitle(place(), t("mix.title")), element("p", String(error), "fehler")], back);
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
          element("span", tPlural(topicCardCount, "unit.card.one", "unit.card.many"), "kachel-info"),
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
            element("span", tPlural(count, "unit.card.one", "unit.card.many"), "kachel-info"),
          ], "option mix-zeile"),
        );
      }
      groupBox.append(subList);
      list.append(groupBox);
    }

    const directions = element("div", [
      directionChoice("front", t("mix.front")),
      directionChoice("back", t("mix.back")),
    ]);
    directions.role = "radiogroup";
    directions.ariaLabel = t("cards.whichSide");

    const startDue = button(
      t("mix.startDue", { count: totalDue }),
      () => run(interleaveCards(dueGroups)),
      "primaer",
    );
    startDue.disabled = totalDue === 0;

    const startAll = button(
      t("mix.startAll", { count: totalCards }),
      () => run(interleaveCards(groups)),
    );
    startAll.disabled = totalCards === 0;

    const quickButtons = element("div", [
      button(t("mix.selectAll"), () => {
        allKeys.forEach((key) => selected.add(key));
        showSetup();
      }),
      button(t("mix.clearSelection"), () => {
        selected.clear();
        showSetup();
      }),
    ], "knoepfe");

    const infoHint = selected.size < 2 && allKeys.length >= 2
      ? t("mix.hintNeedTwo")
      : selected.size === 1 && allKeys.length === 1
        ? t("mix.hintSingle")
        : t("mix.hintReady", { count: tPlural(selected.size, "unit.area.one", "unit.area.many") });

    showPage([
      pageTitle(place(), t("mix.heading"), t("mix.subtitle")),
      ...warnings.map((warning) => element("p", warning, "fehler")),
      quickButtons,
      list,
      element("p", infoHint, "hinweis"),
      directions,
      element("div", [startDue, startAll], "knoepfe"),
    ], back, undefined, { rerender: showSetup });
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
          status.textContent = t("cards.saveFailed", { error: String(error) });
          status.role = "alert";
          status.hidden = false;
        },
      );
      showCard();
    };

    const showCard = () => {
      const card = round.current;
      if (!card) {
        const again = button(t("mix.newRound"), showSetup, "primaer");
        showPage([
          element("div", [
            pageTitle(place(), t("cards.finishedTitle"), t("cards.finishedSubtitle", { known: round.knownAtOnce, total: round.total })),
            status,
            element("div", [again, button(t("common.done"), back)], "knoepfe"),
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
            withKey(button(t("cards.gradeAgain"), () => rate("again"), "nicht-gewusst"), "1"),
            withKey(button(t("cards.gradeHard"), () => rate("hard"), "stufe-schwer"), "2"),
            withKey(button(t("cards.gradeGood"), () => rate("good"), "gewusst"), "3"),
            withKey(button(t("cards.gradeEasy"), () => rate("easy"), "stufe-leicht"), "4"),
          );
        } else {
          controls.replaceChildren(
            withKey(button(t("cards.gradeAgain"), () => rate("again"), "nicht-gewusst"), "1"),
            withKey(button(t("cards.gradeGood"), () => rate("good"), "gewusst"), "2"),
          );
        }
        reverse.focus({ preventScroll: true });
      };
      sheet.addEventListener("click", turn);
      const flip = withKey(button(t("cards.showAnswer"), turn, "primaer"), " ");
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
