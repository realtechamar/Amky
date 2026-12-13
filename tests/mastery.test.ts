import assert from "node:assert/strict";
import test from "node:test";
import type { Card } from "../src/format.ts";
import { cardMastery, countMastery, isDifficultCard, masteryPercentages } from "../src/mastery.ts";
import type { CardProgress } from "../src/progress.ts";

const card = (id: string): Card => ({ id, front: `Frage ${id}`, back: `Antwort ${id}` });

test("cardMastery klassifiziert exakt nach Stabilität: Neu, Lernen (<7), Sicher (7-30), Gemeistert (>30)", () => {
  const progress: CardProgress = {
    c_lernen: { front: { dueAt: "2026-12-14T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 6.9 } },
    c_sicher_low: { front: { dueAt: "2026-12-20T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 7 } },
    c_sicher_high: { front: { dueAt: "2027-01-12T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 30 } },
    c_gemeistert: { front: { dueAt: "2027-02-01T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 30.1 } },
    // Falls beide Richtungen gelernt sind, zählt die höhere Stabilität
    c_beide: {
      front: { dueAt: "2026-12-14T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 3 },
      back: { dueAt: "2027-01-20T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 35 },
    },
  };

  assert.equal(cardMastery("c_neu", progress), "new");
  assert.equal(cardMastery("c_lernen", progress), "learning");
  assert.equal(cardMastery("c_sicher_low", progress), "familiar");
  assert.equal(cardMastery("c_sicher_high", progress), "familiar");
  assert.equal(cardMastery("c_gemeistert", progress), "mastered");
  assert.equal(cardMastery("c_beide", progress), "mastered");
});

test("countMastery und masteryPercentages summieren alle vier Stufen sauber", () => {
  const cards = [card("a"), card("b"), card("c"), card("d"), card("e")];
  const progress: CardProgress = {
    b: { front: { dueAt: "2026-12-14T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 2 } },
    c: { front: { dueAt: "2026-12-25T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 15 } },
    d: { front: { dueAt: "2027-02-01T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 45 } },
    e: { front: { dueAt: "2027-02-01T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 60 } },
  };

  const counts = countMastery(cards, progress);
  assert.deepEqual(counts, { new: 1, learning: 1, familiar: 1, mastered: 2, total: 5 });

  const pct = masteryPercentages(counts);
  assert.deepEqual(pct, { new: 20, learning: 20, familiar: 20, mastered: 40 });
  assert.deepEqual(masteryPercentages(countMastery([], progress)), {
    new: 0,
    learning: 0,
    familiar: 0,
    mastered: 0,
  });
});

test("isDifficultCard erkennt schwierige Karten (vorgemerkt, niedrige Stabilität oder hohe FSRS-Difficulty)", () => {
  const progress: CardProgress = {
    hard_stab: { front: { dueAt: "2026-12-14T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 2.5, difficulty: 5 } },
    hard_diff: { front: { dueAt: "2026-12-25T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 12, difficulty: 7.5 } },
    easy: { front: { dueAt: "2027-02-01T00:00:00Z", lastReviewAt: "2026-12-13T10:00:00Z", stability: 40, difficulty: 4 } },
  };

  assert.equal(isDifficultCard("hard_stab", progress), true);
  assert.equal(isDifficultCard("hard_diff", progress), true);
  assert.equal(isDifficultCard("easy", progress), false);
  assert.equal(isDifficultCard("easy", progress, new Set(["easy"])), true);
  assert.equal(isDifficultCard("unseen", progress), false);
});
