import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildExamItems,
  defaultExamMinutes,
  gradeExam,
  type ExamAnswer,
} from "../src/exam.ts";
import type { Folder } from "../src/library.ts";

const sampleFolder: Folder = {
  name: "Netzwerke",
  path: ["IT", "Netzwerke"],
  chapters: [
    {
      format: "lernapp-v1",
      topic: "IT",
      subtopic: "Netzwerke",
      chapter: "Grundlagen",
      cards: [
        { id: "c1", front: "Port von HTTP", back: "80" },
        { id: "c2", front: "Port von HTTPS", back: "443" },
        { id: "c3", front: "Port von SSH", back: "22" },
        { id: "c4", front: "Port von DNS", back: "53" },
      ],
      quiz: [
        { type: "typing", question: "Welches Protokoll löst Namen in IPs auf?", answer: "DNS" },
        {
          type: "choice",
          question: "Welche sind Schicht-4-Protokolle?",
          options: ["TCP", "IP", "UDP", "ARP"],
          correct: [0, 2],
        },
      ],
    },
  ],
};

test("buildExamItems kombiniert Quizfragen und Karten-Fragen ohne Duplikate", () => {
  const items = buildExamItems(sampleFolder, 6, () => 0.3);
  assert.equal(items.length, 6);
  const quizItems = items.filter((i) => i.kind === "quiz");
  const cardItems = items.filter((i) => i.kind === "card-choice");
  assert.equal(quizItems.length, 2);
  assert.equal(cardItems.length, 4);
  for (const item of cardItems) {
    assert.equal(item.options.length, 4);
    assert.equal(new Set(item.options).size, 4);
    assert.equal(item.options[item.correctIndex], item.expected);
  }
});

test("buildExamItems nutzt Tippen bei weniger als 4 unterschiedlichen Karten-Antworten", () => {
  const tiny: Folder = {
    name: "Kurz",
    path: ["Kurz"],
    chapters: [
      {
        format: "lernapp-v1",
        topic: "Kurz",
        subtopic: "A",
        chapter: "B",
        cards: [
          { id: "k1", front: "Hauptstadt Schweiz", back: "Bern" },
          { id: "k2", front: "Hauptstadt Österreich", back: "Wien" },
        ],
        quiz: [],
      },
    ],
  };
  const items = buildExamItems(tiny, 10, () => 0.5);
  assert.equal(items.length, 2);
  assert.ok(items.every((i) => i.kind === "card-typing"));
});

test("gradeExam wertet alle Fragetypen aus, vergibt Urteil und sammelt falsche Karten-IDs", () => {
  const items = buildExamItems(sampleFolder, 6, () => 0.25);
  const answers: ExamAnswer[] = items.map((item, idx) => {
    if (idx === 0) return null; // absichtlich falsch/leer
    if (item.kind === "quiz") {
      return item.question.type === "typing" ? item.question.answer : [...item.question.correct];
    }
    if (item.kind === "card-choice") return item.correctIndex;
    return item.expected;
  });

  const report = gradeExam(items, answers);
  assert.equal(report.total, 6);
  assert.equal(report.correct, 5);
  assert.equal(report.percent, 83);
  assert.equal(report.passed, true);
  assert.equal(report.verdict, "Gut vorbereitet");
  if (items[0].kind !== "quiz") {
    assert.deepEqual(report.wrongCardIds, [items[0].cardId]);
  }
});

test("defaultExamMinutes skaliert sinnvoll mit Fragenanzahl", () => {
  assert.equal(defaultExamMinutes(2), 3);
  assert.equal(defaultExamMinutes(12), 9);
  assert.equal(defaultExamMinutes(20), 15);
});
