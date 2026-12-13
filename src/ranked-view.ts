// Ansicht des Ranked-Modus: Einstellungen, Zeitdruck-Runde, Ränge und Bestwerte
import { showCards } from "./cards-view.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import type { ChoiceQuestion, QuizQuestion } from "./format.ts";
import { formatPath, type Folder } from "./library.ts";
import {
  buildCardQuestions,
  buildQuizQuestions,
  checkQuizRankedAnswer,
  DEFAULT_TIME_LIMIT,
  maxScoreFor,
  rankById,
  scoreAnswer,
  TIME_LIMIT_OPTIONS,
  type RankedQuestion,
  type RankedSource,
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
  correct: boolean;
  timedOut: boolean;
  points: number;
}

export function showRanked(folder: Folder, back: () => void): void {
  const place = `${formatPath(folder.path)} · Ranked-Modus`;
  const scopeKey = scopeKeyFor(folder.path);
  const cards = folder.chapters.flatMap((chapter) => chapter.cards);
  const quiz = folder.chapters.flatMap((chapter) => chapter.quiz);

  if (chosenSource === "cards" && cards.length === 0 && quiz.length > 0) chosenSource = "quiz";
  if (chosenSource === "quiz" && quiz.length === 0 && cards.length > 0) chosenSource = "cards";

  function showSetup(): void {
    const record = getRankedRecord(scopeKey);
    const activeCount = chosenSource === "cards" ? cards.length : quiz.length;

    const recordPanel = element("section", [element("h2", "Dein Bestwert")], "bereich");
    if (record) {
      const rank = rankById(record.bestRank);
      recordPanel.append(
        element("div", [
          rankBadge(rank),
          element("span", `${record.bestScore} Punkte (${record.bestPercent} %)`, "ranked-bestwert"),
        ], "ranked-kopf"),
        element("div", [
          statBox(String(record.bestScore), "Bestwert"),
          statBox(String(record.bestStreak), "Beste Serie"),
          statBox(String(record.runs), plural(record.runs, "Runde", "Runden").split(" ")[1]),
        ], "werte"),
      );
    } else {
      recordPanel.append(
        element("p", "Noch kein Bestwert in diesem Bereich. Starte deine erste Runde gegen die Uhr.", "hinweis"),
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
      element("h2", "Einstellungen"),
      element("p", "Zeitlimit pro Frage", "hinweis"),
      element("div", limitButtons, "knoepfe"),
    ], "bereich");

    if (cards.length > 0 && quiz.length > 0) {
      const sourceButtons: [RankedSource, string][] = [
        ["cards", `Lernkarten (${cards.length})`],
        ["quiz", `Quizfragen (${quiz.length})`],
      ];
      settingsPanel.append(
        element("p", "Inhalt", "hinweis"),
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

    settingsPanel.append(
      element("p",
        "Antworten im Ranked-Modus ändern deinen FSRS-Wiederholungsplan nicht. " +
        "Falsch beantwortete Karten werden für das normale Lernen vorgemerkt.",
        "hinweis"),
    );

    const start = button(`Runde starten (${plural(activeCount, "Frage", "Fragen")})`, () => {
      const questions = chosenSource === "cards"
        ? buildCardQuestions(cards)
        : buildQuizQuestions(quiz);
      run(questions, chosenLimit);
    }, "primaer");
    start.disabled = activeCount === 0;

    showPage([
      pageTitle(place, "Ranked-Modus", "Punkte für richtige Antworten, Bonus für Tempo und Serien."),
      element("div", [recordPanel, settingsPanel], "bereiche"),
      element("div", [start], "knoepfe"),
    ], back);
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
        element("span", `Frage ${index + 1} von ${questions.length}`, "hinweis"),
        element("span", `${score} Pkt.${streak >= 2 ? ` · Serie ${streak}×` : ""}`, "ranked-punkte"),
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
        correct: boolean,
        timedOut: boolean,
        prompt: string,
        answerText: string,
        cardId?: string,
      ) => {
        if (resolved) return;
        resolved = true;
        clearInterval(ticker);

        const remainingMs = timedOut ? 0 : Math.max(deadline - Date.now(), 0);
        if (correct) {
          streak++;
          bestStreak = Math.max(bestStreak, streak);
          correctCount++;
        } else {
          streak = 0;
          if (cardId) wrongCardIds.add(cardId);
        }

        const breakdown = scoreAnswer(correct, remainingMs, limitMs, streak);
        score += breakdown.total;
        speedTotal += breakdown.speedBonus;
        streakTotal += breakdown.streakBonus;
        rows.push({ prompt, answerText, correct, timedOut, points: breakdown.total });

        const parts = [`+${breakdown.total} Punkte`];
        if (breakdown.speedBonus > 0) parts.push(`Tempo +${breakdown.speedBonus}`);
        if (breakdown.streakBonus > 0) parts.push(`Serie +${breakdown.streakBonus}`);

        const message = correct
          ? `✓ Richtig · ${parts.join(" · ")}`
          : timedOut
            ? `✗ Zeit abgelaufen${cardId ? " · Karte zur Wiederholung vorgemerkt" : ""}`
            : `✗ Falsch${cardId ? " · Karte zur Wiederholung vorgemerkt" : ""}`;

        const nextBtn = withKey(button("Weiter", advance, "primaer"), "Enter");
        feedback.replaceChildren(
          element("p", message, correct ? "richtig" : "fehler"),
          element("div", [nextBtn], "knoepfe"),
        );
        nextBtn.focus({ preventScroll: true });
        nextTimer = window.setTimeout(advance, correct ? 850 : 1400);
      };

      const body = element("div", [], "ranked-inhalt");
      let onTimeout = () => {};

      if (item.kind === "card-choice") {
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
            withKey(button("Nicht gewusst", () => {
              finishQuestion(false, false, item.prompt, item.answer, item.cardId);
            }, "nicht-gewusst"), "1"),
            withKey(button("Gewusst", () => {
              finishQuestion(true, false, item.prompt, item.answer, item.cardId);
            }, "gewusst"), "2"),
          );
        };
        controls.append(withKey(button("Antwort zeigen", reveal, "primaer"), " "));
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
        const submit = element("button", "Antworten", "primaer");
        submit.dataset.hint = "Enter";
        const form = element("form", [...fields, element("div", [submit], "knoepfe")]);
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          if (resolved) return;
          const answer = read();
          if (answer.length === 0) return;
          lock();
          submit.disabled = true;
          finishQuestion(checkQuizRankedAnswer(q, answer), false, q.question, answerText);
        });
        onTimeout = () => {
          lock();
          submit.disabled = true;
          finishQuestion(false, true, q.question, answerText);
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
          element("p", place, "ort"),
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

    const recordHint = saved.isNewBest && saved.previousBest > 0
      ? `Neuer Bestwert! (+${score - saved.previousBest} Punkte über deinem bisherigen Rekord)`
      : saved.isNewBest && score > 0
        ? "Erster Bestwert gespeichert!"
        : `Dein Bestwert liegt bei ${saved.record.bestScore} Punkten.`;

    const nextRankNote = saved.rank.nextLabel && saved.rank.nextMinPercent !== null
      ? `Nächster Rang: ${saved.rank.nextLabel} (ab ${Math.ceil((saved.rank.nextMinPercent / 100) * maxScore)} Punkten).`
      : "Höchster Rang erreicht!";

    const summary = element("section", [
      element("div", [
        rankBadge(saved.rank),
        element("span", `${score} Punkte (${percent} %)`, "ranked-bestwert"),
      ], "ranked-kopf"),
      element("p", recordHint, saved.isNewBest ? "richtig" : "hinweis"),
      element("p", nextRankNote, "hinweis"),
      element("div", [
        statBox(`${correctCount} / ${rows.length}`, "Richtig"),
        statBox(String(bestStreak), "Beste Serie"),
        statBox(`+${speedTotal}`, "Tempo-Bonus"),
        statBox(`+${streakTotal}`, "Serien-Bonus"),
      ], "werte"),
    ], "bereich");

    const flaggedBox = wrongCardIds.length > 0
      ? [element("section", [
          element("h2", "Zur Wiederholung vorgemerkt"),
          element("p",
            wrongCardIds.length === 1
              ? "1 Karte wurde falsch beantwortet oder lief ab und erscheint jetzt beim normalen Lernen ganz vorne."
              : `${wrongCardIds.length} Karten wurden falsch beantwortet oder liefen ab und erscheinen jetzt beim normalen Lernen ganz vorne.`,
            "hinweis"),
          element("div", [
            button("Vorgemerkte Karten jetzt lernen", () => void showCards(folder, back), "primaer"),
          ], "knoepfe"),
        ], "bereich")]
      : [];

    const again = button("Nochmal spielen", () => {
      const questions = chosenSource === "cards"
        ? buildCardQuestions(cards)
        : buildQuizQuestions(quiz);
      run(questions, chosenLimit);
    }, "primaer");

    showPage([
      pageTitle(place, `${saved.rank.label} · ${score} Punkte`),
      summary,
      ...flaggedBox,
      element("div", [again, button("Einstellungen", showSetup)], "knoepfe"),
      element("ol", rows.map(resultRow), "auswertung"),
    ], back);
    again.focus({ preventScroll: true });
  }

  showSetup();
}

function rankBadge(rank: RankInfo): HTMLElement {
  return element("span", rank.label, `rang-abzeichen rang-${rank.id}`);
}

function statBox(value: string, label: string): HTMLElement {
  return element("div", [element("span", value, "wert"), element("span", label)], "kennzahl");
}

function resultRow(row: RunRow): HTMLElement {
  const statusText = row.correct
    ? `✓ Richtig (+${row.points} Pkt.)`
    : row.timedOut
      ? "✗ Zeit abgelaufen"
      : "✗ Falsch";
  return element("li", [
    richText(row.prompt),
    element("p", statusText, row.correct ? "richtig" : "fehler"),
    element("p", "Richtige Antwort:"),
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
    input.ariaLabel = "Antwort";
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
      element("p", "Eine oder mehrere Antworten sind richtig."),
      ...question.options.map((option, i) => element("label", [boxes[i], richText(option)], "option")),
    ],
    read: () => boxes.flatMap((box, i) => (box.checked ? [i] : [])),
    lock: () => boxes.forEach((box) => (box.disabled = true)),
  };
}
