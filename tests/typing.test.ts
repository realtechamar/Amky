import assert from "node:assert/strict";
import test from "node:test";
import type { Folder } from "../src/library.ts";
import {
  buildTypingLines,
  calculateAccuracy,
  calculateWpm,
  evaluateTypingLine,
  rankErrorLines,
} from "../src/typing.ts";
import {
  emptyTypingHistory,
  recordTypingRun,
  summarizeTypingStats,
} from "../src/typing-store.ts";

test("buildTypingLines nutzt bevorzugt chapter.typing und fällt sonst auf kurze Karten (<= 60 Zeichen) zurück", () => {
  const folder: Folder = {
    name: "Netzwerke",
    path: ["IT", "Netzwerke"],
    chapters: [
      {
        format: "lernapp-v1",
        topic: "IT",
        subtopic: "Netzwerke",
        chapter: "Mit Typing",
        cards: [{ id: "c1", front: "Sollte ignoriert werden", back: "weil typing da ist" }],
        quiz: [],
        typing: ["DNS = Domain Name System", "HTTP = Port 80"],
      },
      {
        format: "lernapp-v1",
        topic: "IT",
        subtopic: "Netzwerke",
        chapter: "Nur Karten",
        cards: [
          { id: "c2", front: "`SSH`", back: "Port 22" },
          { id: "c3", front: "A".repeat(61), back: "zu lange Vorderseite" },
          { id: "c4", front: "Kurz", back: "B".repeat(61) },
          { id: "c5", front: "VM", back: "virtuelle Maschine" },
        ],
        quiz: [],
      },
    ],
  };

  const lines = buildTypingLines(folder);
  assert.deepEqual(lines, [
    "DNS = Domain Name System",
    "HTTP = Port 80",
    "SSH = Port 22",
    "VM = virtuelle Maschine",
  ]);
});

test("buildTypingLines gibt leere Liste zurück, wenn weder typing noch kurze Karten existieren", () => {
  const folder: Folder = {
    name: "Lang",
    path: ["Lang"],
    chapters: [
      {
        format: "lernapp-v1",
        topic: "Lang",
        subtopic: "A",
        chapter: "B",
        cards: [{ id: "x1", front: "F".repeat(80), back: "A".repeat(80) }],
        quiz: [],
      },
    ],
  };
  assert.deepEqual(buildTypingLines(folder), []);
});

test("evaluateTypingLine bewertet Zeichen für Zeichen inkl. Cursor und Gross-/Kleinschreibung", () => {
  const strict = evaluateTypingLine("DNS = 53", "dNS ", true);
  assert.equal(strict.chars.length, 8);
  assert.equal(strict.chars[0].state, "wrong");
  assert.equal(strict.chars[1].state, "correct");
  assert.equal(strict.chars[2].state, "correct");
  assert.equal(strict.chars[3].state, "correct");
  assert.equal(strict.chars[4].state, "cursor");
  assert.equal(strict.chars[5].state, "pending");
  assert.equal(strict.correctCount, 3);
  assert.equal(strict.wrongCount, 1);
  assert.equal(strict.completed, false);

  const lenient = evaluateTypingLine("DNS = 53", "dns = 53", false);
  assert.equal(lenient.correctCount, 8);
  assert.equal(lenient.wrongCount, 0);
  assert.equal(lenient.completed, true);
});

test("calculateWpm, calculateAccuracy und rankErrorLines rechnen sauber", () => {
  // 250 richtige Zeichen in 60 Sekunden = 50 WPM
  assert.equal(calculateWpm(250, 60_000), 50);
  assert.equal(calculateWpm(0, 60_000), 0);
  assert.equal(calculateWpm(100, 0), 0);

  assert.equal(calculateAccuracy(95, 100), 95);
  assert.equal(calculateAccuracy(0, 0), 100);

  const ranked = rankErrorLines([
    { line: "A = 1", errors: 0 },
    { line: "B = 2", errors: 2 },
    { line: "C = 3", errors: 5 },
    { line: "D = 4", errors: 1 },
  ]);
  assert.deepEqual(ranked, [
    { line: "C = 3", errors: 5 },
    { line: "B = 2", errors: 2 },
    { line: "D = 4", errors: 1 },
  ]);
});

test("typing-store speichert Tageswerte (WPM, Genauigkeit) und fasst Statistik zusammen", () => {
  let history = emptyTypingHistory();
  history = recordTypingRun(history, { date: "2026-12-14", wpm: 40, accuracy: 92, lines: 10 });
  history = recordTypingRun(history, { date: "2026-12-15", wpm: 50, accuracy: 96, lines: 12 });
  history = recordTypingRun(history, { date: "2026-12-15", wpm: 60, accuracy: 98, lines: 8 });

  const summary = summarizeTypingStats(history, new Date(2026, 11, 15, 12, 0));
  assert.equal(summary.totalSessions, 3);
  assert.equal(summary.totalLines, 30);
  assert.equal(summary.bestWpm, 60);
  assert.equal(summary.todayWpm, 55);
  assert.equal(summary.todayAccuracy, 97);
  assert.equal(summary.weekWpm, 50);
  assert.equal(summary.weekAccuracy, 95);
});
