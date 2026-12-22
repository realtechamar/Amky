// Ansicht des Ranked-Modus: Einstellungen, Zeitdruck-Runde, Ränge und Bestwerte
import { showCards } from "./cards-view.ts";
import { button, element, pageTitle } from "./dom.ts";
import type { ChoiceQuestion, QuizQuestion } from "./format.ts";
import { t, tPlural, type TranslationKey } from "./i18n.ts";
import { formatPath, type Folder } from "./library.ts";
import type { TypingMatch } from "./quiz.ts";
import {
  buildCardQuestions,
  buildQuizQuestions,
  checkQuizRankedAnswer,
  checkRankedTypingAnswer,
  DEFAULT_TIME_LIMIT,
  maxScoreFor,
  rankById,
  scoreAnswer,
  TIME_LIMIT_OPTIONS,
  type RankedQuestion,
  type RankedSource,
  type RankId,
  type RankInfo,
} from "./ranked.ts";
import { getRankedRecord, saveRankedRun, scopeKeyFor } from "./ranked-store.ts";
import { richText } from "./render.ts";
import { showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";

let chosenLimit: number = DEFAULT_TIME_LIMIT;
let chosenSource: RankedSource = "cards";

interface RunRow {
  prompt: string;
  answerText: string;
  match: TypingMatch;
  timedOut: boolean;
  points: number;
}

const RANK_KEYS: Record<RankId, TranslationKey> = {
  diamond: "rank.diamond",
  gold: "rank.gold",
  silver: "rank.silver",
  bronze: "rank.bronze",
  none: "rank.none",
};

const NEXT_RANK_KEYS: Record<string, TranslationKey> = {
  Diamant: "rank.diamond",
  Gold: "rank.gold",
  Silber: "rank.silver",
  Bronze: "rank.bronze",
};

export function showRanked(folder: Folder, back: () => void): void {
  const place = () => t("ranked.place", { path: formatPath(folder.path) });
  const scopeKey = scopeKeyFor(folder.path);
  const cards = folder.chapters.flatMap((chapter) => chapter.cards);
  const quiz = folder.chapters.flatMap((chapter) => chapter.quiz);

  if (chosenSource === "cards" && cards.length === 0 && quiz.length > 0) chosenSource = "quiz";
  if (chosenSource === "quiz" && quiz.length === 0 && cards.length > 0) chosenSource = "cards";

  function showSetup(): void {
    const record = getRankedRecord(scopeKey);
    const activeCount = chosenSource === "cards" ? cards.length : quiz.length;

    const recordPanel = element("section", [element("h2", t("ranked.bestTitle"))], "bereich");
    if (record) {
      const rank = rankById(record.bestRank);
      recordPanel.append(
        element("div", [
          rankBadge(rank),
          element("span", t("ranked.bestScoreLine", { score: record.bestScore, percent: record.bestPercent }), "ranked-bestwert"),
        ], "ranked-kopf"),
        element("div", [
          statBox(String(record.bestScore), t("ranked.statBest")),
          statBox(String(record.bestStreak), t("ranked.statStreak")),
          statBox(String(record.runs), t(record.runs === 1 ? "unit.round.one" : "unit.round.many")),
        ], "werte"),
      );
    } else {
      recordPanel.append(
        element("p", t("ranked.noBest"), "hinweis"),
      );
    }

    const limitButtons = TIME_LIMIT_OPTIONS.map((seconds) => {
      const btn = button(`${seconds} s`, () => {
        chosenLimit = seconds;
        showSetup();
      }, chosenLimit === seconds ? "primaer" : "");
      btn.ariaPressed = String(chosenLimit === seconds);
      return btn;
    });

    const settingsPanel = element("section", [
      element("h2", t("nav.settings")),
      element("p", t("ranked.timeLimit"), "hinweis"),
      element("div", limitButtons, "knoepfe"),
    ], "bereich");

    if (cards.length > 0 && quiz.length > 0) {
      const sourceButtons: [RankedSource, string][] = [
        ["cards", t("ranked.sourceCards", { count: cards.length })],
        ["quiz", t("ranked.sourceQuiz", { count: quiz.length })],
      ];
      settingsPanel.append(
        element("p", t("ranked.content"), "hinweis"),
        element("div", sourceButtons.map(([value, label]) => {
          const btn = button(label, () => {
            chosenSource = value;
            showSetup();
          }, chosenSource === value ? "primaer" : "");
          btn.ariaPressed = String(chosenSource === value);
          return btn;
        }), "knoepfe"),
      );
    }

    settingsPanel.append(element("p", t("ranked.fsrsNote"), "hinweis"));

    const start = button(t("ranked.startBtn", { count: tPlural(activeCount, "unit.question.one", "unit.question.many") }), () => {
      const questions = chosenSource === "cards"
        ? buildCardQuestions(cards)
        : buildQuizQuestions(quiz);
      run(questions, chosenLimit);
    }, "primaer");
    start.disabled = activeCount === 0;

    showPage([
      pageTitle(place(), t("ranked.title"), t("ranked.subtitle")),
      element("div", [recordPanel, settingsPanel], "bereiche"),
      element("div", [start], "knoepfe"),
    ], back, undefined, { rerender: showSetup });
    if (!start.disabled) start.focus();
  }

  function run(questions: RankedQuestion[], limitSeconds: number): void {
    const limitMs = limitSeconds * 1000;
    const maxScore = maxScoreFor(questions.length);
    const wrongCardIds = new Set<string>();
    const rows: RunRow[] = [];
    let index = 0;
    let score = 0;
    let speedTotal = 0;
    let streakTotal = 0;
    let streak = 0;
    let bestStreak = 0;
    let correctCount = 0;

    const showQuestion = () => {
      const item = questions[index];
      if (!item) {
        showResult(rows, score, maxScore, correctCount, speedTotal, streakTotal, bestStreak, [...wrongCardIds]);
        return;
      }

      let resolved = false;
      let ticker = 0;
      let nextTimer = 0;
      const deadline = Date.now() + limitMs;

      const stopTimers = () => {
        clearInterval(ticker);
        clearTimeout(nextTimer);
      };

      const timeFill = element("div", [], "zeitbalken-fuellung");
      const timeBar = element("div", [timeFill], "zeitbalken");
      const timeLabel = element("span", `${limitSeconds.toFixed(1)} s`, "zeit-wert");
      timeLabel.role = "timer";

      const hud = element("div", [
        element("span", t("ranked.questionProgress", { index: index + 1, total: questions.length }), "hinweis"),
        element("span", t("ranked.hudScore", { score }) + (streak >= 2 ? t("ranked.hudStreak", { streak }) : ""), "ranked-punkte"),
        timeLabel,
      ], "ranked-leiste");

      const feedback = element("div", [], "ranked-feedback");
      feedback.ariaLive = "polite";

      const advance = () => {
        stopTimers();
        index++;
        showQuestion();
      };

      const finishQuestion = (
        outcome: boolean | TypingMatch,
        timedOut: boolean,
        prompt: string,
        answerText: string,
        cardId?: string,
        showExpectedOnFeedback = false,
      ) => {
        if (resolved) return;
        resolved = true;
        clearInterval(ticker);

        const match: TypingMatch = outcome === true ? "exact" : outcome === false ? "wrong" : outcome;
        const correct = match !== "wrong";
        const remainingMs = timedOut ? 0 : Math.max(deadline - Date.now(), 0);
        if (correct) {
          streak++;
          bestStreak = Math.max(bestStreak, streak);
          correctCount++;
        } else {
          streak = 0;
          if (cardId) wrongCardIds.add(cardId);
        }

        const breakdown = scoreAnswer(match, remainingMs, limitMs, streak);
        score += breakdown.total;
        speedTotal += breakdown.speedBonus;
        streakTotal += breakdown.streakBonus;
        rows.push({ prompt, answerText, match, timedOut, points: breakdown.total });

        const parts = [t("ranked.pointsAdded", { points: breakdown.total })];
        if (breakdown.speedBonus > 0) parts.push(t("ranked.speedAdded", { points: breakdown.speedBonus }));
        if (breakdown.streakBonus > 0) parts.push(t("ranked.streakAdded", { points: breakdown.streakBonus }));

        const flagSuffix = cardId ? t("ranked.flaggedSuffix") : "";
        const message = match === "exact"
          ? t("ranked.correctMsg", { details: parts.join(" · ") })
          : match === "typo"
            ? t("ranked.typoMsg", { details: parts.join(" · ") })
            : timedOut
              ? `${t("ranked.timeoutMsg")}${flagSuffix}`
              : `${t("ranked.wrongMsg")}${flagSuffix}`;

        const nextBtn = withKey(button(t("common.next"), advance, "primaer"), "Enter");
        const nodes: Node[] = [element("p", message, correct ? "richtig" : "fehler")];
        if (match === "typo" || (!correct && showExpectedOnFeedback)) {
          nodes.push(element("div", [element("span", `${t("common.correctAnswer")} `, "hinweis"), richText(answerText)], "hinweis"));
        }
        nodes.push(element("div", [nextBtn], "knoepfe"));
        feedback.replaceChildren(...nodes);
        nextBtn.focus({ preventScroll: true });
        nextTimer = window.setTimeout(advance, match === "exact" ? 850 : 1500);
      };

      const body = element("div", [], "ranked-inhalt");
      let onTimeout = () => {};

      if (item.kind === "card-typing") {
        const input = element("input", "", "antwort");
        input.type = "text";
        input.ariaLabel = t("common.answerLabel");
        input.placeholder = t("ranked.typePlaceholder");
        input.autocomplete = "off";
        input.spellcheck = false;
        input.setAttribute("autocapitalize", "off");
        input.setAttribute("autocorrect", "off");
        const submit = element("button", t("common.answer"), "primaer");
        submit.dataset.hint = "Enter";
        const form = element("form", [input, element("div", [submit], "knoepfe")]);
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          if (resolved) return;
          const given = input.value.trim();
          if (!given) return;
          input.disabled = true;
          submit.disabled = true;
          const match = checkRankedTypingAnswer(item.prompt, item.answer, given);
          finishQuestion(match, false, item.prompt, item.answer, item.cardId, true);
        });
        onTimeout = () => {
          input.disabled = true;
          submit.disabled = true;
          finishQuestion("wrong", true, item.prompt, item.answer, item.cardId, true);
        };
        body.append(element("div", [richText(item.prompt)], "karte"), form);
      } else if (item.kind === "card-choice") {
        const optionButtons: HTMLButtonElement[] = [];
        const pick = (chosenIndex: number) => {
          if (resolved) return;
          const correct = chosenIndex === item.correctIndex;
          optionButtons.forEach((btn, i) => {
            btn.disabled = true;
            if (i === item.correctIndex) btn.classList.add("wahl-richtig");
            else if (i === chosenIndex) btn.classList.add("wahl-falsch");
          });
          finishQuestion(correct, false, item.prompt, item.options[item.correctIndex], item.cardId);
        };
        item.options.forEach((option, i) => {
          const btn = withKey(button("", () => pick(i), "ranked-option"), String(i + 1));
          btn.append(richText(option));
          optionButtons.push(btn);
        });
        onTimeout = () => {
          optionButtons.forEach((btn, i) => {
            btn.disabled = true;
            if (i === item.correctIndex) btn.classList.add("wahl-richtig");
          });
          finishQuestion(false, true, item.prompt, item.options[item.correctIndex], item.cardId);
        };
        body.append(
          element("div", [richText(item.prompt)], "karte"),
          element("div", optionButtons, "ranked-optionen"),
        );
      } else if (item.kind === "card-flip") {
        const answerBox = element("div", [richText(item.answer)], "karte");
        answerBox.hidden = true;
        const controls = element("div", [], "knoepfe");
        const reveal = () => {
          if (resolved) return;
          answerBox.hidden = false;
          controls.replaceChildren(
            withKey(button(t("ranked.notKnown"), () => {
              finishQuestion(false, false, item.prompt, item.answer, item.cardId);
            }, "nicht-gewusst"), "1"),
            withKey(button(t("ranked.known"), () => {
              finishQuestion(true, false, item.prompt, item.answer, item.cardId);
            }, "gewusst"), "2"),
          );
        };
        controls.append(withKey(button(t("cards.showAnswer"), reveal, "primaer"), " "));
        onTimeout = () => {
          answerBox.hidden = false;
          controls.replaceChildren();
          finishQuestion(false, true, item.prompt, item.answer, item.cardId);
        };
        body.append(element("div", [richText(item.prompt)], "karte"), answerBox, controls);
      } else {
        const q = item.question;
        const answerText = q.type === "typing"
          ? q.answer
          : q.correct.map((i) => q.options[i]).join(", ");
        const { fields, read, lock } = quizFields(q);
        const submit = element("button", t("common.answer"), "primaer");
        submit.dataset.hint = "Enter";
        const form = element("form", [...fields, element("div", [submit], "knoepfe")]);
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          if (resolved) return;
          const answer = read();
          if (answer.length === 0) return;
          lock();
          submit.disabled = true;
          finishQuestion(checkQuizRankedAnswer(q, answer), false, q.question, answerText, undefined, q.type === "typing");
        });
        onTimeout = () => {
          lock();
          submit.disabled = true;
          finishQuestion("wrong", true, q.question, answerText, undefined, q.type === "typing");
        };
        body.append(element("div", [richText(q.question)], "karte"), form);
      }

      const updateTimer = () => {
        const left = Math.max(deadline - Date.now(), 0);
        const ratio = left / limitMs;
        timeFill.style.transform = `scaleX(${ratio})`;
        timeBar.classList.toggle("knapp", ratio <= 0.3);
        timeLabel.textContent = `${(left / 1000).toFixed(1)} s`;
        if (left <= 0) onTimeout();
      };

      showPage([
        element("div", [
          element("p", place(), "ort"),
          hud,
          timeBar,
          body,
          feedback,
        ], "fragen"),
      ], back, stopTimers, { fullscreen: true });

      const focusTarget = body.querySelector<HTMLElement>("input, button");
      focusTarget?.focus();
      updateTimer();
      ticker = window.setInterval(updateTimer, 50);
    };

    showQuestion();
  }

  function showResult(
    rows: RunRow[],
    score: number,
    maxScore: number,
    correctCount: number,
    speedTotal: number,
    streakTotal: number,
    bestStreak: number,
    wrongCardIds: string[],
  ): void {
    const saved = saveRankedRun(scopeKey, score, maxScore, bestStreak, wrongCardIds);
    const percent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

    const renderResult = () => {
      const rankLabel = t(RANK_KEYS[saved.rank.id]);
      const recordHint = saved.isNewBest && saved.previousBest > 0
        ? t("ranked.newBest", { diff: score - saved.previousBest })
        : saved.isNewBest && score > 0
          ? t("ranked.firstBest")
          : t("ranked.keepBest", { score: saved.record.bestScore });

      const nextRankName = saved.rank.nextLabel
        ? t(NEXT_RANK_KEYS[saved.rank.nextLabel] ?? "rank.bronze")
        : null;
      const nextRankNote = nextRankName && saved.rank.nextMinPercent !== null
        ? t("ranked.nextRank", { rank: nextRankName, points: Math.ceil((saved.rank.nextMinPercent / 100) * maxScore) })
        : t("ranked.topRank");

      const summary = element("section", [
        element("div", [
          rankBadge(saved.rank),
          element("span", t("ranked.bestScoreLine", { score, percent }), "ranked-bestwert"),
        ], "ranked-kopf"),
        element("p", recordHint, saved.isNewBest ? "richtig" : "hinweis"),
        element("p", nextRankNote, "hinweis"),
        element("div", [
          statBox(`${correctCount} / ${rows.length}`, t("cloze.statCorrect")),
          statBox(String(bestStreak), t("ranked.statStreak")),
          statBox(`+${speedTotal}`, t("ranked.statSpeed")),
          statBox(`+${streakTotal}`, t("ranked.statStreakBonus")),
        ], "werte"),
      ], "bereich");

      const flaggedBox = wrongCardIds.length > 0
        ? [element("section", [
            element("h2", t("ranked.flaggedTitle")),
            element("p",
              wrongCardIds.length === 1
                ? t("ranked.flaggedDescOne")
                : t("ranked.flaggedDescMany", { count: wrongCardIds.length }),
              "hinweis"),
            element("div", [
              button(t("ranked.learnFlagged"), () => void showCards(folder, back), "primaer"),
            ], "knoepfe"),
          ], "bereich")]
        : [];

      const again = button(t("ranked.playAgain"), () => {
        const questions = chosenSource === "cards"
          ? buildCardQuestions(cards)
          : buildQuizQuestions(quiz);
        run(questions, chosenLimit);
      }, "primaer");

      showPage([
        pageTitle(place(), t("ranked.resultTitle", { rank: rankLabel, score })),
        summary,
        ...flaggedBox,
        element("div", [again, button(t("nav.settings"), showSetup)], "knoepfe"),
        element("ol", rows.map(resultRow), "auswertung"),
      ], back, undefined, { rerender: renderResult });
      again.focus({ preventScroll: true });
    };
    renderResult();
  }

  showSetup();
}

function rankBadge(rank: RankInfo): HTMLElement {
  return element("span", t(RANK_KEYS[rank.id]), `rang-abzeichen rang-${rank.id}`);
}

function statBox(value: string, label: string): HTMLElement {
  return element("div", [element("span", value, "wert"), element("span", label)], "kennzahl");
}

function resultRow(row: RunRow): HTMLElement {
  const correct = row.match !== "wrong";
  const statusText = row.match === "exact"
    ? t("ranked.rowCorrect", { points: row.points })
    : row.match === "typo"
      ? t("ranked.rowTypo", { points: row.points })
      : row.timedOut
        ? t("ranked.timeoutMsg")
        : t("ranked.wrongMsg");
  return element("li", [
    richText(row.prompt),
    element("p", statusText, correct ? "richtig" : "fehler"),
    element("p", t("common.correctAnswer")),
    richText(row.answerText),
  ]);
}

function quizFields(question: QuizQuestion): {
  fields: Node[];
  read: () => string | number[];
  lock: () => void;
} {
  if (question.type === "typing") {
    const input = element("input", "", "antwort");
    input.type = "text";
    input.ariaLabel = t("common.answerLabel");
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("autocorrect", "off");
    return {
      fields: [input],
      read: () => input.value.trim(),
      lock: () => (input.disabled = true),
    };
  }
  return choiceQuizFields(question);
}

function choiceQuizFields(question: ChoiceQuestion): {
  fields: Node[];
  read: () => number[];
  lock: () => void;
} {
  const boxes = question.options.map(() => {
    const box = element("input");
    box.type = "checkbox";
    return box;
  });
  return {
    fields: [
      element("p", t("quiz.choiceHint")),
      ...question.options.map((option, i) => element("label", [boxes[i], richText(option)], "option")),
    ],
    read: () => boxes.flatMap((box, i) => (box.checked ? [i] : [])),
    lock: () => boxes.forEach((box) => (box.disabled = true)),
  };
}
