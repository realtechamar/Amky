import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dueCards, review } from "../src/cards.ts";
import { buildExportZip, extractImportZip } from "../src/export.ts";
import { buildLibrary, foldersIn, type StoredFile } from "../src/library.ts";
import { countMastery } from "../src/mastery.ts";
import { buildCatchUpPlan, buildExamPlan } from "../src/planner.ts";
import type { CardProgress } from "../src/progress.ts";
import { searchLibrary } from "../src/search.ts";
import { dailyGoalStatus, dailyRepetitions, reviewForecast } from "../src/stats.ts";
import { yesterdayCards } from "../src/warmup.ts";

test("Launch-Test 1: Leere Daten verursachen nirgends einen Absturz", () => {
  const lib = buildLibrary([], []);
  const now = new Date(2026, 4, 20, 12, 0);
  assert.equal(lib.chapters.length, 0);
  assert.equal(foldersIn(lib.chapters, [], lib.materials).length, 0);
  assert.deepEqual(countMastery([], {}), { new: 0, learning: 0, familiar: 0, mastered: 0, total: 0 });
  assert.deepEqual(dueCards([], {}, "front", now), []);
  assert.deepEqual(searchLibrary(lib, "bash"), { folders: [], cards: [], materials: [] });
  assert.deepEqual(reviewForecast([], {}, now), { today: 0, tomorrow: 0, week: 0 });
  assert.equal(buildCatchUpPlan([], {}, now, 20).totalDue, 0);
  assert.deepEqual(yesterdayCards([], {}, now), []);
  assert.equal(dailyRepetitions({}, now, 84).length, 84);
  assert.equal(dailyGoalStatus({}, now, 20).percent, 0);
});

test("Launch-Test 2: Echte testdaten/-Datei lädt sauber durch alle Module", () => {
  const raw = readFileSync("testdaten/bash-dateien-grundbefehle.json", "utf8");
  const lib = buildLibrary([["Bash/Dateien/Grundbefehle.json", raw]], []);
  assert.equal(lib.problems.length, 0);
  assert.equal(lib.chapters.length, 1);
  const cards = lib.chapters[0].cards;
  assert.ok(cards.length >= 10);
  assert.equal(countMastery(cards, {}).new, cards.length);
  assert.ok(searchLibrary(lib, "pwd").cards.length >= 1);
});

test("Launch-Test 3: Stresstest mit 2000 Karten läuft flüssig und fehlerfrei", () => {
  const start = performance.now();
  const files: StoredFile[] = [];
  const progress: CardProgress = {};
  const now = new Date(2026, 4, 20, 12, 0);
  const yesterday = new Date(2026, 4, 19, 18, 0);

  let cardIndex = 0;
  for (let t = 1; t <= 20; t++) {
    for (let s = 1; s <= 2; s++) {
      for (let c = 1; c <= 2; c++) {
        const cards = [];
        for (let k = 1; k <= 25; k++) {
          cardIndex++;
          const id = `stress-${cardIndex}`;
          cards.push({
            id,
            front: `Frage ${cardIndex} zu Thema ${t}: Was bewirkt \`cmd-${k}\`?`,
            back: `Antwort ${cardIndex} ($x_${k} = ${k * 2}$)`,
          });
          // Verschiedene Beherrschungsstufen simulieren
          if (cardIndex % 4 === 0) {
            progress[id] = { front: { ...review(undefined, true, yesterday), stability: 45, dueAt: new Date(2026, 6, 1).toISOString() } };
          } else if (cardIndex % 4 === 1) {
            progress[id] = { front: { ...review(undefined, true, yesterday), stability: 14, dueAt: new Date(2026, 5, 1).toISOString() } };
          } else if (cardIndex % 4 === 2) {
            progress[id] = { front: { ...review(undefined, false, yesterday), stability: 2, dueAt: new Date(2026, 4, 18).toISOString() } };
          }
        }
        const chapter = {
          format: "lernapp-v1",
          topic: `Thema ${t}`,
          subtopic: `Unterthema ${s}`,
          chapter: `Kapitel ${c}`,
          cards,
          quiz: [{ id: `stress-q-${t}-${s}-${c}`, type: "typing", question: `Q${t}`, answer: "ok" }],
        };
        files.push([`Thema ${t}/Unterthema ${s}/Kapitel ${c}.json`, JSON.stringify(chapter)]);
      }
    }
  }

  assert.equal(cardIndex, 2000);
  const lib = buildLibrary(files, []);
  assert.equal(lib.problems.length, 0);
  assert.equal(lib.chapters.length, 80);

  const allCards = lib.chapters.flatMap((ch) => ch.cards);
  assert.equal(allCards.length, 2000);

  const mastery = countMastery(allCards, progress);
  assert.equal(mastery.total, 2000);
  assert.equal(mastery.new, 500);
  assert.equal(mastery.learning, 500);
  assert.equal(mastery.familiar, 500);
  assert.equal(mastery.mastered, 500);

  const due = dueCards(allCards, progress, "front", now);
  assert.equal(due.length, 1000);

  const catchUp = buildCatchUpPlan(allCards, progress, now, 20);
  assert.equal(catchUp.isBacklog, true);
  assert.equal(catchUp.batch.length, 20);
  assert.equal(catchUp.overdueCount, 500);

  const exam = buildExamPlan("Thema 1", lib.chapters.filter((c) => c.topic === "Thema 1").flatMap((c) => c.cards), progress, "2026-06-01", now);
  assert.equal(exam.status, "upcoming");
  assert.ok(exam.cardsPerDay > 0);

  const search = searchLibrary(lib, "cmd-12");
  assert.ok(search.cards.length > 0 && search.cards.length <= 40);

  const warm = yesterdayCards(allCards, progress, now, 5);
  assert.equal(warm.length, 5);

  const zip = buildExportZip(lib.chapters, new Map(), false);
  const extracted = extractImportZip(zip);
  assert.equal(extracted.chapters.length, 80);

  const elapsedMs = performance.now() - start;
  assert.ok(elapsedMs < 5000, `2000-Karten-Stresstest dauerte zu lange: ${elapsedMs.toFixed(0)} ms`);
});
