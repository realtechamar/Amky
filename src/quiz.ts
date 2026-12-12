// Quiz: Länge, Bewertung und Punkte
import type { QuizQuestion } from "./format.ts";

/** Getippter Text, gewählte Optionen oder null für „Weiss ich nicht“ */
export type Answer = string | number[] | null;

export const QUIZ_LENGTHS = [10, 20];

/** Tippantworten gelten nur 1:1, Auswahlfragen nur mit genau den richtigen Optionen. */
export function isCorrect(question: QuizQuestion, answer: Answer): boolean {
  if (question.type === "typing") {
    return typeof answer === "string" && answer.trim() === question.answer.trim();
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
