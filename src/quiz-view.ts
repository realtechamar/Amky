// Ansicht des Quiz: Länge wählen, Fragen beantworten, Auswertung am Ende
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle } from "./dom.ts";
import type { ChoiceQuestion, QuizQuestion } from "./format.ts";
import { t } from "./i18n.ts";
import { formatPath, type Folder } from "./library.ts";
import { addActivity } from "./progress.ts";
import { updateProgress } from "./progress-store.ts";
import { countPoints, isCorrect, QUIZ_LENGTHS, type Answer } from "./quiz.ts";
import { richText } from "./render.ts";
import { fullscreenMeta, showPage } from "./shell.ts";
import { dayKey, Stopwatch } from "./stats.ts";

export function showQuiz(folder: Folder, back: () => void): void {
  const place = () => t("quiz.place", { path: formatPath(folder.path) });
  const all = folder.chapters.flatMap((chapter) => chapter.quiz);

  function showSetup(): void {
    const lengths = QUIZ_LENGTHS.map((length) => {
      const node = button(t("quiz.countBtn", { count: length }), () => run(all.slice(0, length)));
      node.disabled = all.length < length;
      return node;
    });
    const startAll = button(t("common.all", { count: all.length }), () => run(all), "primaer");
    showPage([
      pageTitle(place(), t("quiz.howMany"), t("quiz.subtitle")),
      element("div", [...lengths, startAll], "knoepfe"),
    ], back, undefined, { rerender: showSetup });
    startAll.focus();
  }

  function run(questions: QuizQuestion[]): void {
    const answers: Answer[] = [];
    const stopwatch = new Stopwatch();
    let seconds = 0;

    const showQuestion = () => {
      const question = questions[answers.length];
      if (!question) {
        showResult(questions, answers, seconds);
        return;
      }
      const next = (answer: Answer) => {
        answers.push(answer);
        seconds += stopwatch.lap();
        showQuestion();
      };
      const { fields, read } = question.type === "typing" ? typingField() : choiceFields(question);
      const submit = element("button", t("common.answer"), "primaer");
      submit.dataset.hint = "Enter";
      const form = element("form", [
        ...fields,
        element("div", [submit, button(t("quiz.dontKnow"), () => next(null))], "knoepfe"),
      ]);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        // Leere Antworten nicht annehmen: Ein zweites Enter soll keine Frage überspringen.
        const answer = read();
        if (answer.length > 0) next(answer);
      });
      showPage([
        element("div", [
          element("div", [richText(question.question)], "karte"),
          form,
        ], "fragen"),
      ], back, undefined, { fullscreen: true });
      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(answers.length, questions.length, folder.name),
      );
      form.querySelector("input")!.focus();
    };
    showQuestion();
  }

  function showResult(questions: QuizQuestion[], answers: Answer[], seconds: number): void {
    const points = countPoints(questions, answers);
    const percent = Math.round((points / questions.length) * 100);
    const status = element("p", "", "fehler");
    status.hidden = true;
    updateProgress((own) =>
      addActivity(own.days, dayKey(new Date()), "quiz", {
        correct: points,
        total: questions.length,
        seconds,
      }),
    ).catch((error) => {
      status.textContent = t("quiz.saveFailed", { error: String(error) });
      status.role = "alert";
      status.hidden = false;
    });
    const renderResult = () => {
      const again = button(t("common.again"), () => run(questions), "primaer");
      showPage([
        pageTitle(place(), t("quiz.resultTitle", { points, total: questions.length }), t("quiz.hitRate", { percent })),
        status,
        element("div", [again, button(t("common.otherLength"), showSetup)], "knoepfe"),
        element("ol", questions.map((question, i) => resultRow(question, answers[i])), "auswertung"),
      ], back, undefined, { rerender: renderResult });
      again.focus({ preventScroll: true });
    };
    renderResult();
  }

  showSetup();
}

interface Fields {
  fields: Node[];
  read: () => string | number[];
}

function typingField(): Fields {
  const input = element("input", "", "antwort");
  input.type = "text";
  input.ariaLabel = t("common.answerLabel");
  // Die Antwort zählt 1:1, darum darf nichts automatisch korrigiert werden.
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("autocorrect", "off");
  return { fields: [input], read: () => input.value.trim() };
}

function choiceFields(question: ChoiceQuestion): Fields {
  const boxes = question.options.map(() => {
    const box = element("input");
    box.type = "checkbox";
    return box;
  });
  return {
    fields: [
      element("p", t("quiz.choiceHint")),
      ...question.options.map((option, i) =>
        element("label", [boxes[i], richText(option)], "option"),
      ),
    ],
    read: () => boxes.flatMap((box, i) => (box.checked ? [i] : [])),
  };
}

function resultRow(question: QuizQuestion, answer: Answer): HTMLElement {
  const correct = isCorrect(question, answer);
  const row = element("li", [
    richText(question.question),
    element("p", correct ? t("common.correctMark") : t("common.wrongMark"), correct ? "richtig" : "fehler"),
  ]);
  if (!correct) {
    const given = answer === null ? [element("span", t("common.none"))] : answerNodes(question, answer);
    row.append(element("p", t("common.yourAnswer")), ...given);
  }
  const solution = question.type === "typing" ? question.answer : question.correct;
  row.append(element("p", t("common.correctAnswer")), ...answerNodes(question, solution));
  return row;
}

function answerNodes(question: QuizQuestion, answer: string | number[]): Node[] {
  // Tippantworten unverändert zeigen, weil jedes Zeichen zählt.
  if (question.type === "typing") return [element("code", String(answer), "inhalt")];
  return (answer as number[]).map((index) => richText(question.options[index]));
}
