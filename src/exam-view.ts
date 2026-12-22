// Prüfungsmodus (Klausur-Simulation): realistische Prüfung mit Zeitlimit, Fragen-Navigator,
// ohne Zwischen-Hinweise. Auswertung erst nach Abgabe; falsche Karten werden für FSRS vorgemerkt.
import { renderFullscreenProgress, showCardBatch } from "./cards-view.ts";
import { button, element, pageTitle } from "./dom.ts";
import {
  buildExamItems,
  defaultExamMinutes,
  gradeExam,
  type ExamAnswer,
  type ExamItem,
  type ExamItemResult,
  type ExamReport,
  type ExamVerdict,
} from "./exam.ts";
import type { ChoiceQuestion, QuizQuestion } from "./format.ts";
import { t, tPlural, type TranslationKey } from "./i18n.ts";
import { formatPath, type Folder } from "./library.ts";
import { addActivity } from "./progress.ts";
import { updateProgress } from "./progress-store.ts";
import { flagCard } from "./ranked-store.ts";
import { richText } from "./render.ts";
import { fullscreenMeta, showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import { dayKey, formatDuration, formatTime, Stopwatch } from "./stats.ts";

const LENGTH_CHOICES = [10, 15, 25];

const VERDICT_KEYS: Record<ExamVerdict, TranslationKey> = {
  Prüfungsreif: "exam.verdict.ready",
  "Gut vorbereitet": "exam.verdict.good",
  "Knapp bestanden": "exam.verdict.barely",
  "Mehr Übung nötig": "exam.verdict.more",
};

export function showExam(folder: Folder, back: () => void): void {
  const place = () => t("exam.place", { path: formatPath(folder.path) });
  const allCards = folder.chapters.flatMap((ch) => ch.cards);
  const totalAvailable =
    folder.chapters.reduce((sum, ch) => sum + ch.quiz.length + ch.cards.length, 0);

  let selectedLength = Math.min(15, totalAvailable);
  let customMinutes: number | null = null; // null = automatisch (defaultExamMinutes), 0 = ohne Zeitlimit

  function showSetup(): void {
    const lengthRow = element(
      "div",
      [
        ...LENGTH_CHOICES.filter((n) => n < totalAvailable).map((n) => {
          const btn = button(t("exam.tasksBtn", { count: n }), () => {
            selectedLength = n;
            showSetup();
          }, selectedLength === n ? "primaer filter-knopf" : "filter-knopf");
          btn.ariaPressed = String(selectedLength === n);
          return btn;
        }),
        (() => {
          const btn = button(t("common.all", { count: totalAvailable }), () => {
            selectedLength = totalAvailable;
            showSetup();
          }, selectedLength === totalAvailable ? "primaer filter-knopf" : "filter-knopf");
          btn.ariaPressed = String(selectedLength === totalAvailable);
          return btn;
        })(),
      ],
      "knoepfe",
    );

    const recommended = defaultExamMinutes(selectedLength);
    const timeOptions: [string, number | null][] = [
      [t("exam.recommended", { minutes: recommended }), null],
      [t("exam.minutes", { minutes: 10 }), 10],
      [t("exam.minutes", { minutes: 20 }), 20],
      [t("exam.noLimit"), 0],
    ];
    const timeRow = element(
      "div",
      timeOptions.map(([label, val]) => {
        const active = customMinutes === val;
        const btn = button(label, () => {
          customMinutes = val;
          showSetup();
        }, active ? "primaer filter-knopf" : "filter-knopf");
        btn.ariaPressed = String(active);
        return btn;
      }),
      "knoepfe",
    );

    const startBtn = button(
      t("exam.startBtn", { count: tPlural(selectedLength, "unit.task.one", "unit.task.many") }),
      () => {
        const items = buildExamItems(folder, selectedLength);
        const minutes = customMinutes === null ? defaultExamMinutes(items.length) : customMinutes;
        runExam(items, minutes);
      },
      "primaer",
    );
    startBtn.disabled = totalAvailable === 0;

    showPage([
      pageTitle(place(), t("exam.title"), t("exam.subtitle")),
      element("section", [
        element("h2", t("exam.scopeHeading")),
        lengthRow,
        element("h2", t("exam.timeHeading")),
        timeRow,
        element("p", t("exam.tip"), "hinweis"),
        element("div", [startBtn], "knoepfe"),
      ], "bereich"),
    ], back, undefined, { rerender: showSetup });
    startBtn.focus();
  }

  function runExam(items: ExamItem[], limitMinutes: number): void {
    const answers: ExamAnswer[] = items.map(() => null);
    let current = 0;
    const stopwatch = new Stopwatch();
    const limitSeconds = limitMinutes > 0 ? limitMinutes * 60 : 0;
    const deadline = limitSeconds > 0 ? Date.now() + limitSeconds * 1000 : 0;
    let timerId = 0;
    let finished = false;
    let confirmOpen = false;

    const stopTimer = () => clearInterval(timerId);

    const secondsLeft = () =>
      deadline > 0 ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 0;

    const submitExam = (timeExpired = false) => {
      if (finished) return;
      finished = true;
      stopTimer();
      const elapsed = Math.max(1, stopwatch.lap());
      const report = gradeExam(items, answers);
      showResult(report, elapsed, timeExpired, items, limitMinutes);
    };

    const renderQuestion = () => {
      if (finished) return;
      const item = items[current];
      const answeredCount = answers.filter(isAnswered).length;

      const timerLabel = element(
        "span",
        deadline > 0 ? `⏱ ${formatTime(secondsLeft())}` : t("exam.noLimitShort"),
        "zeit-wert",
      );

      stopTimer();
      if (deadline > 0) {
        timerId = window.setInterval(() => {
          const left = secondsLeft();
          timerLabel.textContent = `⏱ ${formatTime(left)}`;
          timerLabel.classList.toggle("fehler", left <= 60);
          if (left <= 0) submitExam(true);
        }, 250);
      }

      const saveCurrentAnswer = (value: ExamAnswer) => {
        answers[current] = value;
        confirmOpen = false;
        updateNavDots();
      };

      // --- Fragetyp-spezifisches Eingabefeld ---
      const { promptText, inputNodes, focusTarget } = buildQuestionControls(
        item,
        answers[current],
        saveCurrentAnswer,
        () => {
          if (current + 1 < items.length) {
            current++;
            confirmOpen = false;
            renderQuestion();
          }
        },
      );

      // --- Fragen-Navigator ---
      const navButtons = items.map((_, idx) => {
        const dot = button(String(idx + 1), () => {
          current = idx;
          confirmOpen = false;
          renderQuestion();
        }, "pruefung-nav-punkt");
        dot.ariaLabel = t("exam.taskAria", { index: idx + 1 });
        return dot;
      });
      const updateNavDots = () => {
        navButtons.forEach((btn, idx) => {
          btn.classList.toggle("aktuell", idx === current);
          btn.classList.toggle("beantwortet", isAnswered(answers[idx]));
        });
      };
      updateNavDots();

      const prevBtn = button(t("common.backArrow"), () => {
        if (current > 0) {
          current--;
          confirmOpen = false;
          renderQuestion();
        }
      });
      prevBtn.disabled = current === 0;

      const nextBtn = button(t("common.nextArrow"), () => {
        if (current + 1 < items.length) {
          current++;
          confirmOpen = false;
          renderQuestion();
        }
      }, current + 1 < items.length ? "primaer" : "");
      nextBtn.disabled = current + 1 >= items.length;

      const warnSlot = element("div", [], "pruefung-abgabe-hinweis");
      const finishBtn = button(t("exam.submitBtn"), () => {
        const openCount = answers.filter((a) => !isAnswered(a)).length;
        if (openCount > 0 && !confirmOpen) {
          confirmOpen = true;
          warnSlot.replaceChildren(
            element(
              "p",
              t(openCount === 1 ? "exam.unansweredOne" : "exam.unansweredMany", { count: openCount }),
              "hinweis",
            ),
            element("div", [
              button(t("exam.submitConfirm"), () => submitExam(false), "primaer"),
              button(t("exam.keepChecking"), () => {
                confirmOpen = false;
                warnSlot.replaceChildren();
              }),
            ], "knoepfe"),
          );
          return;
        }
        submitExam(false);
      }, current + 1 >= items.length ? "primaer" : "umrandet");

      const badgeText =
        item.kind === "quiz"
          ? item.question.type === "typing"
            ? t("exam.badgeQuizTyping")
            : t("exam.badgeQuizChoice")
          : item.kind === "card-choice"
            ? t("exam.badgeCardChoice")
            : t("exam.badgeCardTyping");

      showPage([
        element("div", [
          element("div", [
            element("span", `${badgeText} · ${item.sourceChapter}`, "hinweis"),
            timerLabel,
          ], "ranked-leiste"),
          element("div", navButtons, "pruefung-navigator"),
          element("div", [richText(promptText)], "karte"),
          element("div", inputNodes, "pruefung-eingabe"),
          element("div", [prevBtn, nextBtn, finishBtn], "knoepfe"),
          warnSlot,
        ], "fragen"),
      ], back, stopTimer, { fullscreen: true });

      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(
          answeredCount,
          items.length,
          t("exam.progressLabel", { current: current + 1, total: items.length, name: folder.name }),
        ),
      );
      focusTarget?.focus();
    };

    renderQuestion();
  }

  function showResult(
    report: ExamReport,
    seconds: number,
    timeExpired: boolean,
    items: ExamItem[],
    limitMinutes: number,
  ): void {
    for (const cardId of report.wrongCardIds) flagCard(cardId);

    const status = element("p", "", "fehler");
    status.hidden = true;
    updateProgress((own) =>
      addActivity(own.days, dayKey(new Date()), "quiz", {
        correct: report.correct,
        total: report.total,
        seconds,
      }),
    ).catch((error) => {
      status.textContent = t("quiz.saveFailed", { error: String(error) });
      status.role = "alert";
      status.hidden = false;
    });

    const wrongCards = allCards.filter((c) => report.wrongCardIds.includes(c.id));
    let onlyWrong = false;

    const renderResult = () => {
      const verdictText = t(VERDICT_KEYS[report.verdict]);
      const listEl = element("ol", [], "auswertung");
      const filterAllBtn = button(t("common.all", { count: report.total }), () => {
        onlyWrong = false;
        renderList();
      }, "filter-knopf primaer");
      const wrongTotal = report.total - report.correct;
      const filterWrongBtn = button(t("exam.onlyWrong", { count: wrongTotal }), () => {
        onlyWrong = true;
        renderList();
      }, "filter-knopf");
      filterWrongBtn.disabled = wrongTotal === 0;

      const renderList = () => {
        filterAllBtn.classList.toggle("primaer", !onlyWrong);
        filterWrongBtn.classList.toggle("primaer", onlyWrong);
        const visible = onlyWrong ? report.results.filter((r) => !r.correct) : report.results;
        listEl.replaceChildren(...visible.map((entry) => examResultRow(entry)));
      };
      renderList();

      const actions: HTMLElement[] = [];
      if (wrongCards.length > 0) {
        actions.push(
          button(
            t("exam.practiceWrong", { count: wrongCards.length }),
            () => void showCardBatch(t("exam.wrongScope", { name: folder.name }), wrongCards, back),
            "primaer",
          ),
        );
      }
      actions.push(
        button(
          t("exam.newExam"),
          () => runExam(buildExamItems(folder, items.length), limitMinutes),
          wrongCards.length === 0 ? "primaer" : "",
        ),
      );
      actions.push(button(t("exam.changeSettings"), showSetup));
      actions.push(button(t("common.done"), back));

      const verdictClass = report.passed ? "pruefung-urteil bestanden" : "pruefung-urteil offen";

      showPage([
        pageTitle(
          place(),
          `${report.percent} % · ${verdictText}`,
          t("exam.resultSubtitle", { correct: report.correct, total: report.total, duration: formatDuration(seconds) }) +
            (timeExpired ? t("exam.timeExpiredSuffix") : ""),
        ),
        status,
        element("section", [
          element("div", [
            element("span", verdictText, verdictClass),
            element("span", t("exam.pointsScore", { correct: report.correct, total: report.total }), "wert-klein"),
          ], "kopfzeile"),
          ...(report.wrongCardIds.length > 0
            ? [
                element(
                  "p",
                  t(report.wrongCardIds.length === 1 ? "exam.flaggedOne" : "exam.flaggedMany", {
                    count: report.wrongCardIds.length,
                  }),
                  "hinweis",
                ),
              ]
            : []),
          element("div", actions, "knoepfe"),
        ], "bereich"),
        element("div", [
          element("h2", t("exam.detailsTitle")),
          element("div", [filterAllBtn, filterWrongBtn], "warmup-aktionen"),
        ], "kopfzeile abschnitt-titel"),
        listEl,
      ], back, undefined, { rerender: renderResult });
      (actions[0] as HTMLButtonElement).focus({ preventScroll: true });
    };
    renderResult();
  }

  showSetup();
}

function isAnswered(answer: ExamAnswer): boolean {
  if (answer === null || answer === undefined) return false;
  if (typeof answer === "string") return answer.trim().length > 0;
  if (Array.isArray(answer)) return answer.length > 0;
  return typeof answer === "number";
}

function buildQuestionControls(
  item: ExamItem,
  initial: ExamAnswer,
  onChange: (value: ExamAnswer) => void,
  onEnterNext: () => void,
): { promptText: string; inputNodes: Node[]; focusTarget: HTMLElement | null } {
  if (item.kind === "card-choice") {
    const currentIdx = typeof initial === "number" ? initial : -1;
    const buttons: HTMLButtonElement[] = item.options.map((opt, idx) => {
      const btn = withKey(
        button("", () => {
          buttons.forEach((b, i) => b.classList.toggle("gewaehlt", i === idx));
          onChange(idx);
        }, currentIdx === idx ? "option pruefung-option gewaehlt" : "option pruefung-option"),
        String(idx + 1),
      );
      btn.append(richText(opt));
      return btn;
    });
    return {
      promptText: item.prompt,
      inputNodes: [
        element("p", t("exam.pickHint"), "hinweis"),
        element("div", buttons, "pruefung-optionen"),
      ],
      focusTarget: buttons[0] ?? null,
    };
  }

  if (item.kind === "card-typing") {
    const input = element("input", "", "antwort");
    input.type = "text";
    input.ariaLabel = t("common.answerLabel");
    input.placeholder = t("exam.typePlaceholder");
    input.autocomplete = "off";
    input.spellcheck = false;
    input.value = typeof initial === "string" ? initial : "";
    input.addEventListener("input", () => onChange(input.value));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        onEnterNext();
      }
    });
    return {
      promptText: item.prompt,
      inputNodes: [input],
      focusTarget: input,
    };
  }

  // item.kind === "quiz"
  const q: QuizQuestion = item.question;
  if (q.type === "typing") {
    const input = element("input", "", "antwort");
    input.type = "text";
    input.ariaLabel = t("common.answerLabel");
    input.placeholder = t("exam.exactPlaceholder");
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("autocorrect", "off");
    input.value = typeof initial === "string" ? initial : "";
    input.addEventListener("input", () => onChange(input.value));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        onEnterNext();
      }
    });
    return {
      promptText: q.question,
      inputNodes: [input],
      focusTarget: input,
    };
  }

  const choiceQ: ChoiceQuestion = q;
  const selected = Array.isArray(initial) ? new Set(initial) : new Set<number>();
  const boxes = choiceQ.options.map((_, idx) => {
    const box = element("input");
    box.type = "checkbox";
    box.checked = selected.has(idx);
    box.addEventListener("change", () => {
      const picked = boxes.flatMap((b, i) => (b.checked ? [i] : []));
      onChange(picked.length > 0 ? picked : null);
    });
    return box;
  });
  return {
    promptText: choiceQ.question,
    inputNodes: [
      element("p", t("quiz.choiceHint"), "hinweis"),
      ...choiceQ.options.map((opt, idx) => element("label", [boxes[idx], richText(opt)], "option")),
    ],
    focusTarget: boxes[0] ?? null,
  };
}

function examResultRow(entry: ExamItemResult): HTMLElement {
  const { item, answer, correct } = entry;
  const prompt = item.kind === "quiz" ? item.question.question : item.prompt;
  const row = element("li", [
    richText(prompt),
    element("p", correct ? t("common.correctMark") : t("common.wrongMark"), correct ? "richtig" : "fehler"),
  ]);

  if (!correct) {
    const givenNodes: Node[] = [];
    if (!isAnswered(answer)) {
      givenNodes.push(element("span", t("common.noAnswer")));
    } else if (item.kind === "card-choice" && typeof answer === "number") {
      givenNodes.push(richText(item.options[answer] ?? "—"));
    } else if (item.kind === "quiz" && item.question.type === "choice" && Array.isArray(answer)) {
      const opts = item.question.options;
      givenNodes.push(...answer.map((i) => richText(opts[i])));
    } else {
      givenNodes.push(element("code", String(answer), "inhalt"));
    }
    row.append(element("p", t("common.yourAnswer")), ...givenNodes);
  }

  const solutionNodes: Node[] = [];
  if (item.kind === "quiz") {
    if (item.question.type === "typing") {
      solutionNodes.push(element("code", item.question.answer, "inhalt"));
    } else {
      const opts = item.question.options;
      solutionNodes.push(...item.question.correct.map((i) => richText(opts[i])));
    }
  } else {
    solutionNodes.push(richText(item.expected));
  }
  row.append(element("p", t("common.correctAnswer")), ...solutionNodes);
  return row;
}
