import assert from "node:assert/strict";
import { test } from "node:test";
import type { QuizQuestion } from "../src/format.ts";
import { countPoints, isCorrect } from "../src/quiz.ts";

const typing: QuizQuestion = { id: "t", type: "typing", question: "?", answer: "ls -a" };
const choice: QuizQuestion = {
  id: "c",
  type: "choice",
  question: "?",
  options: ["rm", "ls", "unlink", "cd"],
  correct: [2, 0],
};

test("Tippantwort zählt 1:1, nur Leerzeichen am Rand sind egal", () => {
  assert.equal(isCorrect(typing, "  ls -a "), true);
  for (const wrong of ["LS -a", "ls  -a", "ls-a", "ls -A", "", null]) {
    assert.equal(isCorrect(typing, wrong), false, String(wrong));
  }
});

test("Auswahl braucht genau die richtigen Optionen, Reihenfolge egal", () => {
  assert.equal(isCorrect(choice, [0, 2]), true);
  for (const wrong of [[0], [0, 1], [0, 1, 2], [], null]) {
    assert.equal(isCorrect(choice, wrong), false, String(wrong));
  }
});

test("1 Punkt pro richtige Antwort", () => {
  assert.equal(countPoints([typing, choice, typing], ["ls -a", [0, 2], null]), 2);
});
