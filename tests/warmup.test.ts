import assert from "node:assert/strict";
import test from "node:test";
import { review } from "../src/cards.ts";
import {
  evaluateSchulteTime,
  generateMathTasks,
  generateSchulteGrid,
  generateStroopRounds,
  pickWarmupGame,
  pickWarmupGameForFocus,
  yesterdayCards,
} from "../src/warmup.ts";

test("B2 yesterdayCards holt bis zu 5 Karten vom Vortag und überspringt andere Tage", () => {
  const today = new Date(2026, 4, 15, 10, 0);
  const yesterday = new Date(2026, 4, 14, 18, 0);
  const twoDaysAgo = new Date(2026, 4, 13, 18, 0);

  const cards = Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, front: `F${i}`, back: `A${i}` }));
  const progress = {
    c0: { front: review(undefined, true, yesterday) },
    c1: { front: review(undefined, false, yesterday) },
    c2: { back: review(undefined, true, yesterday) },
    c3: { front: review(undefined, true, yesterday) },
    c4: { front: review(undefined, true, yesterday) },
    c5: { front: review(undefined, true, yesterday) },
    c6: { front: review(undefined, true, twoDaysAgo) },
    c7: { front: review(undefined, true, today) },
  };

  const picked = yesterdayCards(cards, progress, today, 5);
  assert.equal(picked.length, 5);
  assert.ok(picked.every((c) => !["c6", "c7"].includes(c.id)));

  // Keine Karten vom Vortag -> leere Liste (Teil 1 wird übersprungen)
  assert.deepEqual(yesterdayCards(cards.slice(6), progress, today, 5), []);
});

test("B2 Mini-Denkspiele: Stroop (15), Kopfrechnen (8), Schulte 5x5 (1..25), kein Sudoku", () => {
  const games = new Set([pickWarmupGame(() => 0.0), pickWarmupGame(() => 0.5), pickWarmupGame(() => 0.99)]);
  assert.deepEqual([...games].sort(), ["math", "schulte", "stroop"]);

  const stroop = generateStroopRounds(15, () => 0.42);
  assert.equal(stroop.length, 15);
  assert.ok(stroop.every((item) => item.word.length > 0 && item.inkId.length > 0));

  const math = generateMathTasks(8, () => 0.37);
  assert.equal(math.length, 8);
  for (const task of math) {
    assert.ok(Number.isInteger(task.answer) && task.answer >= 0);
    assert.ok(task.prompt.length >= 3);
  }

  const grid = generateSchulteGrid(() => 0.5);
  assert.equal(grid.length, 25);
  assert.deepEqual([...grid].sort((a, b) => a - b), Array.from({ length: 25 }, (_, i) => i + 1));
});

test("Warm-up Fokuswahl & Schulte-Zeitbewertung folgen den Forschungs-Empfehlungen", () => {
  assert.equal(pickWarmupGameForFocus("reading", () => 0.1), "schulte");
  assert.equal(pickWarmupGameForFocus("reading", () => 0.9), "schulte");
  assert.equal(pickWarmupGameForFocus("logic", () => 0.1), "stroop");
  assert.equal(pickWarmupGameForFocus("logic", () => 0.8), "math");

  assert.equal(evaluateSchulteTime(20).label, "Sehr fokussiert");
  assert.equal(evaluateSchulteTime(32).label, "Guter Fokus");
  assert.equal(evaluateSchulteTime(55).label, "Ruhiger Start");
});
