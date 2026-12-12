import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyResets,
  emptyProgress,
  formatProgress,
  mergeProgress,
  mergeResets,
  parseProgress,
  resetAll,
  resetCards,
  type Progress,
} from "../src/progress.ts";

const time = (day: number, hour: number) => new Date(2026, 2, day, hour);
const schedule = (at: Date) => ({ dueAt: at.toISOString(), lastReviewAt: at.toISOString() });
const activity = { correct: 1, total: 1, seconds: 10 };

/** Ein Gerät, das an diesen Tagen um 10 Uhr die Karte „a“ und „b“ bewertet hat */
function device(...days: number[]): Progress {
  const last = schedule(time(Math.max(...days), 10));
  return {
    ...emptyProgress(),
    cards: { a: { front: last, back: last }, b: { front: last } },
    days: Object.fromEntries(days.map((day) => [`2026-03-0${day}`, { quiz: activity }])),
  };
}

test("einzelne Karten gelten auf allen Geräten als neu, die Statistik bleibt", () => {
  const own = resetCards(device(1), ["a"], time(2, 12));
  const merged = mergeProgress([own, device(2)]);
  assert.deepEqual(Object.keys(merged.cards), ["b"]);
  assert.deepEqual(Object.keys(merged.days), ["2026-03-01", "2026-03-02"]);
  // später auf dem anderen Gerät gelernt: zählt wieder
  assert.deepEqual(Object.keys(mergeProgress([own, device(3)]).cards).sort(), ["a", "b"]);
});

test("alles zurücksetzen gilt auch für Dateien anderer Geräte", () => {
  const own = resetAll(time(2, 12));
  const merged = mergeProgress([own, device(1, 2)]);
  assert.deepEqual(merged.cards, {});
  assert.deepEqual(merged.days, {});
  assert.deepEqual(Object.keys(mergeProgress([own, device(1, 2, 3)]).days), ["2026-03-03"]);
});

test("kennt ein Gerät das Zurücksetzen, zählt dort auch der Rest des Tages", () => {
  const own = resetAll(time(2, 12));
  const old = device(1, 2);
  const other = applyResets(old, mergeResets([old, own]));
  assert.deepEqual(other.days, {});
  other.days["2026-03-02"] = { quiz: activity };
  other.cards.a = { front: schedule(time(2, 13)) };
  const merged = mergeProgress([own, other]);
  assert.equal(merged.days["2026-03-02"].quiz!.correct, 1);
  assert.ok(merged.cards.a.front);
});

test("es zählt das späteste Zurücksetzen, egal in welcher Datei", () => {
  const first = resetAll(time(1, 12));
  const second = resetAll(time(3, 12));
  assert.equal(mergeResets([second, first]).all, time(3, 12).toISOString());
  assert.deepEqual(mergeProgress([first, second, device(2, 3)]).days, {});
});

test("Zeitpunkte werden gespeichert und geprüft", () => {
  const progress = resetCards(resetAll(time(1, 12)), ["a"], time(2, 12));
  assert.deepEqual(parseProgress(formatProgress(progress)), progress);
  const file = (resets: unknown) =>
    JSON.stringify({ format: "amky-fortschritt-v1", cards: {}, resets });
  assert.equal(parseProgress(file({ all: "gestern", cards: {} })), null);
  assert.equal(parseProgress(file({ cards: { a: 1 } })), null);
});
