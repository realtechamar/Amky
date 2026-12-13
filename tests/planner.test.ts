import assert from "node:assert/strict";
import test from "node:test";
import { review } from "../src/cards.ts";
import { buildCatchUpPlan, buildExamPlan } from "../src/planner.ts";

test("Aufholmodus erkennt Rückstand über Tagesziel und wählt älteste überfällige Karten zuerst", () => {
  const now = new Date(2026, 4, 20, 12, 0);
  const cards = Array.from({ length: 30 }, (_, i) => ({ id: `k${i}`, front: `F${i}`, back: `A${i}` }));
  const overdueOld = { ...review(undefined, true, new Date(2026, 4, 1)), dueAt: new Date(2026, 4, 5).toISOString() };
  const overdueNewer = { ...review(undefined, true, new Date(2026, 4, 10)), dueAt: new Date(2026, 4, 15).toISOString() };
  const future = { ...review(undefined, true, now), dueAt: new Date(2026, 5, 10).toISOString() };

  const progress = {
    k0: { front: future },
    k1: { front: overdueNewer },
    k2: { front: overdueOld },
  };

  const plan = buildCatchUpPlan(cards, progress, now, 10);
  assert.equal(plan.totalDue, 29);
  assert.equal(plan.overdueCount, 2);
  assert.equal(plan.isBacklog, true);
  assert.equal(plan.batch.length, 10);
  // Älteste überfällige Karte (k2) muss ganz vorne kommen, dann k1
  assert.equal(plan.batch[0].id, "k2");
  assert.equal(plan.batch[1].id, "k1");
  assert.equal(plan.estimatedDays, 3);
});

test("Prüfungsplan berechnet verbleibende Tage und Karten pro Tag pro Thema", () => {
  const now = new Date(2026, 4, 10, 9, 0); // 10.05.2026
  const cards = Array.from({ length: 40 }, (_, i) => ({ id: `m${i}`, front: `F${i}`, back: `A${i}` }));
  // 10 Karten bereits gemeistert (Stabilität > 30 Tage), 30 noch offen
  const mastered = { ...review(undefined, true, now), stability: 45, dueAt: new Date(2026, 6, 1).toISOString() };
  const progress = Object.fromEntries(cards.slice(0, 10).map((c) => [c.id, { front: mastered }]));

  const upcoming = buildExamPlan("Mathematik", cards, progress, "2026-05-20", now);
  assert.equal(upcoming.status, "upcoming");
  assert.equal(upcoming.daysLeft, 10);
  assert.equal(upcoming.remainingCards, 30);
  assert.equal(upcoming.cardsPerDay, 3);

  const examToday = buildExamPlan("Mathematik", cards, progress, "2026-05-10", now);
  assert.equal(examToday.status, "today");
  assert.equal(examToday.daysLeft, 0);

  const examPast = buildExamPlan("Mathematik", cards, progress, "2026-05-01", now);
  assert.equal(examPast.status, "past");
  assert.ok(examPast.daysLeft < 0);
});
