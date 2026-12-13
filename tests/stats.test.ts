import assert from "node:assert/strict";
import { test } from "node:test";
import { addActivity, emptyProgress, formatProgress, mergeProgress, parseProgress, type Days } from "../src/progress.ts";
import {
  dailyGoalStatus,
  dailyRepetitions,
  dayKey,
  formatDuration,
  formatTime,
  reviewForecast,
  streak,
  summarize,
} from "../src/stats.ts";
import { review } from "../src/cards.ts";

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

test("dailyRepetitions liefert exakte Tagesreihe für 30 Tage und 12 Wochen", () => {
  const days: Days = {
    "2026-03-02": { cards: activity(4, 5), quiz: activity(2, 3) },
    "2026-02-28": { audio: activity(0, 0, 120) },
  };
  const series = dailyRepetitions(days, today, 30);
  assert.equal(series.length, 30);
  assert.equal(series[series.length - 1].date, "2026-03-02");
  assert.equal(series[series.length - 1].cards, 5);
  assert.equal(series[series.length - 1].quiz, 3);
  assert.equal(series[series.length - 1].total, 8);
  assert.equal(series[series.length - 1].active, true);
  const feb28 = series.find((d) => d.date === "2026-02-28")!;
  assert.equal(feb28.total, 0);
  assert.equal(feb28.active, true);
  assert.equal(dailyRepetitions(days, today, 84).length, 84);
});

test("reviewForecast zählt heute fällig, morgen und diese Woche", () => {
  const cards = ["a", "b", "c", "d"].map((id) => ({ id, front: id, back: id }));
  const now = new Date(2026, 2, 2, 12, 0);
  const schedTomorrow = { ...review(undefined, false, now), dueAt: new Date(2026, 2, 3, 12, 0).toISOString() };
  const schedIn4Days = { ...review(undefined, true, now), dueAt: new Date(2026, 2, 6, 12, 0).toISOString() };
  const schedIn20Days = { ...review(undefined, true, now), dueAt: new Date(2026, 2, 22, 12, 0).toISOString() };
  const progress = {
    b: { front: schedTomorrow },
    c: { front: schedIn4Days },
    d: { front: schedIn20Days },
  };
  // a = neu (heute), b = morgen, c = in 4 Tagen, d = in 20 Tagen
  const forecast = reviewForecast(cards, progress, now);
  assert.equal(forecast.today, 1);
  assert.equal(forecast.tomorrow, 1);
  assert.equal(forecast.week, 3);
});

test("B3 dailyGoalStatus berechnet Fortschritt gegen Tagesziel", () => {
  const days: Days = {
    "2026-03-02": { cards: activity(12, 15) },
  };
  assert.deepEqual(dailyGoalStatus(days, today, 20), {
    done: 15,
    goal: 20,
    percent: 75,
    reached: false,
  });
  assert.deepEqual(dailyGoalStatus(days, today, 10), {
    done: 15,
    goal: 10,
    percent: 100,
    reached: true,
  });
});
