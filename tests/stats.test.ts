import assert from "node:assert/strict";
import { test } from "node:test";
import { addActivity, emptyProgress, formatProgress, mergeProgress, parseProgress, type Days } from "../src/progress.ts";
import { dayKey, formatDuration, formatTime, streak, summarize } from "../src/stats.ts";

const today = new Date(2026, 2, 2, 0, 30); // kurz nach Mitternacht, nach einem Monatswechsel
const activity = (correct: number, total: number, seconds = 60) => ({ correct, total, seconds });

test("Datum folgt der Ortszeit", () => assert.equal(dayKey(today), "2026-03-02"));

test("Zusammenfassung nach Zeitraum", () => {
  const days: Days = {
    "2026-03-02": { quiz: activity(3, 4), audio: activity(0, 0, 30) },
    "2026-02-24": { quiz: activity(1, 4), cards: activity(1, 2) },
    "2026-02-23": { quiz: activity(5, 5) },
  };
  assert.deepEqual(summarize(days, today, 1), { points: 3, quizRate: 0.75, cardsRate: null, seconds: 90 });
  assert.equal(summarize(days, today, 7).points, 4);
  assert.equal(summarize(days, today).points, 9);
});

test("Serie zählt Tage in Folge, heute darf noch fehlen", () => {
  const days = (...dates: string[]): Days =>
    Object.fromEntries(dates.map((date) => [date, { quiz: activity(0, 1) }]));
  assert.equal(streak({}, today), 0);
  assert.equal(streak(days("2026-03-02", "2026-03-01", "2026-02-28", "2026-02-26"), today), 3);
  assert.equal(streak(days("2026-03-01", "2026-02-28"), today), 2);
  assert.equal(streak(days("2026-02-28"), today), 0);
});

test("Tage werden addiert, auch über mehrere Geräte", () => {
  const days: Days = {};
  addActivity(days, "2026-03-02", "quiz", activity(1, 2, 0.1));
  addActivity(days, "2026-03-02", "quiz", activity(1, 2, 0.2));
  assert.deepEqual(days, { "2026-03-02": { quiz: activity(2, 4, 0.3) } });
  const merged = mergeProgress([{ ...emptyProgress(), days }, { ...emptyProgress(), days }]);
  assert.equal(merged.days["2026-03-02"].quiz?.total, 8);
});

test("alte Dateien ohne Tage bleiben lesbar, kaputte Tage nicht", () => {
  assert.deepEqual(parseProgress('{"format":"amky-fortschritt-v1","cards":{}}'), emptyProgress());
  assert.equal(parseProgress('{"format":"amky-fortschritt-v1","cards":{},"days":{"x":{"quiz":{}}}}'), null);
  const progress = { ...emptyProgress(), days: { "2026-03-02": { cards: activity(1, 1) } } };
  assert.deepEqual(parseProgress(formatProgress(progress)), progress);
});

test("Lernzeit ist lesbar", () => {
  assert.deepEqual([0, 7.9, 187, 3727].map(formatTime), ["0:00", "0:07", "3:07", "1:02:07"]);
  assert.deepEqual([0, 20, 60, 3700].map(formatDuration), ["0 min", "< 1 min", "1 min", "1 h 1 min"]);
});
