import assert from "node:assert/strict";
import { test } from "node:test";
import type { QuizQuestion } from "../src/format.ts";
import { countPoints, evaluateTypingAnswer, isCorrect, stripParentheticals } from "../src/quiz.ts";

const typing: QuizQuestion = { id: "t", type: "typing", question: "?", answer: "ls -a" };
const choice: QuizQuestion = {
  id: "c",
  type: "choice",
  question: "?",
  options: ["rm", "ls", "unlink", "cd"],
  correct: [2, 0],
};

test("Tippantwort bei Befehlen prüft Gross-/Kleinschreibung und Trennung, toleriert Mehrfach-Leerzeichen", () => {
  assert.equal(isCorrect(typing, "  ls -a "), true);
  assert.equal(isCorrect(typing, "ls  -a"), true);
  for (const wrong of ["LS -a", "ls-a", "ls -A", "", null]) {
    assert.equal(isCorrect(typing, wrong), false, String(wrong));
  }
  const pwd: QuizQuestion = { id: "p", type: "typing", question: "Welcher Befehl zeigt den Ordner?", answer: "pwd" };
  assert.equal(isCorrect(pwd, "pwd"), true);
  assert.equal(isCorrect(pwd, "PWD"), false);
  const chmod: QuizQuestion = { id: "ch", type: "typing", question: "Befehl für ausführbar?", answer: "chmod +x Amky.AppImage" };
  assert.equal(isCorrect(chmod, "chmod +x Amky.AppImage"), true);
  assert.equal(isCorrect(chmod, "chmod +x amky.appimage"), false);
  const slash: QuizQuestion = { id: "s", type: "typing", question: "Befehl zum Beenden?", answer: "/exit" };
  assert.equal(isCorrect(slash, "/exit"), true);
  assert.equal(isCorrect(slash, "/EXIT"), false);
});

test("Tippantwort bei Formeln und Begriffen ignoriert Leerzeichen und Gross-/Kleinschreibung", () => {
  const algebra: QuizQuestion = { id: "a1", type: "typing", question: "Was ergibt -(x - 3)?", answer: "-x + 3" };
  for (const ok of ["-x + 3", "-x+3", " -x +3 ", "-X + 3", "-X+3"]) {
    assert.equal(isCorrect(algebra, ok), true, ok);
  }
  for (const wrong of ["-x - 3", "x + 3", "", "   ", null]) {
    assert.equal(isCorrect(algebra, wrong), false, String(wrong));
  }

  const binom: QuizQuestion = { id: "a2", type: "typing", question: "Ausmultipliziert:", answer: "a^2 - b^2" };
  assert.equal(isCorrect(binom, "a^2-b^2"), true);
  assert.equal(isCorrect(binom, "A^2 - B^2"), true);

  const keyword: QuizQuestion = { id: "k1", type: "typing", question: "Wie heisst der Timer?", answer: "TON" };
  assert.equal(isCorrect(keyword, "ton"), true);
  assert.equal(isCorrect(keyword, "Ton"), true);
  assert.equal(isCorrect(keyword, "tof"), false);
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

test("evaluateTypingAnswer ignoriert Klammerzusätze und erlaubt im Ranked-Modus 1 Tippfehler ab 5 Zeichen (ausser Code/Formeln)", () => {
  assert.equal(stripParentheticals("Speicherprogrammierbare Steuerung (englisch: PLC)"), "Speicherprogrammierbare Steuerung");
  assert.equal(stripParentheticals("$2^8=256$ (0 bis 255)"), "$2^8=256$");
  assert.equal(stripParentheticals("$(a+b)+c=a+(b+c)$"), "$(a+b)+c=a+(b+c)$");

  const opts = { allowTypo: true, ignoreParentheticals: true };
  // Klammerzusatz ignoriert
  assert.equal(evaluateTypingAnswer({ id: "1", type: "typing", question: "Was ergibt Minus mal Minus?", answer: "Plus (immer positiv)" }, "plus", opts), "exact");
  assert.equal(evaluateTypingAnswer({ id: "2", type: "typing", question: "Werte eines Bytes?", answer: "$2^8=256$ (0 bis 255)" }, "2^8 = 256", opts), "exact");
  // 1 Tippfehler ab 5 Zeichen -> "typo", 2 Tippfehler -> "wrong"
  assert.equal(evaluateTypingAnswer({ id: "3", type: "typing", question: "Regel?", answer: "Distributivgesetz" }, "Distributivgesets", opts), "typo");
  assert.equal(evaluateTypingAnswer({ id: "3", type: "typing", question: "Regel?", answer: "Distributivgesetz" }, "Distributivgxxx", opts), "wrong");
  // Kurze Wörter (< 5 Zeichen): 0 Tippfehler
  assert.equal(evaluateTypingAnswer({ id: "4", type: "typing", question: "Vorzeichen?", answer: "Plus" }, "Pluz", opts), "wrong");
  // Code & Formeln: exakt, 0 Tippfehler
  assert.equal(evaluateTypingAnswer({ id: "5", type: "typing", question: "Zuweisung?", answer: "`:=`" }, ":=", opts), "exact");
  assert.equal(evaluateTypingAnswer({ id: "6", type: "typing", question: "Dateien?", answer: "`mkdir`" }, "MKDIR", opts), "wrong");
  assert.equal(evaluateTypingAnswer({ id: "6", type: "typing", question: "Dateien?", answer: "`mkdir`" }, "mkdi", opts), "wrong");
  assert.equal(evaluateTypingAnswer({ id: "7", type: "typing", question: "Binom?", answer: "$a^2-b^2$" }, "a^2 - b^2", opts), "exact");
  assert.equal(evaluateTypingAnswer({ id: "7", type: "typing", question: "Binom?", answer: "$a^2-b^2$" }, "a^2+b^2", opts), "wrong");
});
