// Quiz: Länge, Bewertung und Punkte
import type { QuizQuestion, TypingQuestion } from "./format.ts";

/** Getippter Text, gewählte Optionen oder null für „Weiss ich nicht“ */
export type Answer = string | number[] | null;

export const QUIZ_LENGTHS = [10, 20];

const COMMAND_QUESTION_RE = /\b(?:befehl|kommando|command|terminal|shell|bash|skript)\b/i;
const CLI_FLAG_RE = /^[a-z][a-z0-9._-]+\s+(?:--?[A-Za-z][A-Za-z0-9-]*|\+[rwxstX]+)(?:\s|$)/;
const CLI_SYNTAX_RE = /^(?:\/|\.\.?\/)|(?:\|\||&&|>>|2>|\|)/;

/** Erkennt Befehle (Shell/CLI/Slash-Commands), bei denen Gross-/Kleinschreibung und Worttrennung zählen. */
export function isCommandQuestion(question: TypingQuestion): boolean {
  const expected = question.answer.trim();
  if (!expected) return false;
  if (CLI_SYNTAX_RE.test(expected) || CLI_FLAG_RE.test(expected)) return true;
  if (COMMAND_QUESTION_RE.test(question.question) && !/[=^]/.test(expected)) return true;
  return false;
}

const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, " ");
const normalizeLenient = (value: string) => value.replace(/\s+/g, "").toLowerCase();

/**
 * Tippantworten:
 * - Bei Befehlen zählen Gross-/Kleinschreibung und Worttrennung (mehrfache Leerzeichen sind egal).
 * - Bei Formeln und Begriffen werden Leerzeichen sowie Gross-/Kleinschreibung ignoriert (z. B. «-x + 3» == «-x+3»).
 * Auswahlfragen zählen nur mit genau den richtigen Optionen.
 */
export function isCorrect(question: QuizQuestion, answer: Answer): boolean {
  if (question.type === "typing") {
    if (typeof answer !== "string" || answer.trim() === "") return false;
    if (isCommandQuestion(question)) {
      return collapseSpaces(answer) === collapseSpaces(question.answer);
    }
    return normalizeLenient(answer) === normalizeLenient(question.answer);
  }
  return (
    Array.isArray(answer) &&
    answer.length === question.correct.length &&
    question.correct.every((index) => answer.includes(index))
  );
}

/** 1 Punkt pro richtige Antwort */
export const countPoints = (questions: QuizQuestion[], answers: Answer[]) =>
  questions.filter((question, i) => isCorrect(question, answers[i])).length;
