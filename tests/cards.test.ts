import assert from "node:assert/strict";
import { test } from "node:test";
import { CardRound, dueCards, review } from "../src/cards.ts";
import { emptyProgress, formatProgress, mergeProgress, parseProgress, type CardProgress } from "../src/progress.ts";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(2026, 0, 1, 20, 0);
const later = (days: number) => new Date(now.getTime() + days * DAY);
const cards = ["a", "b", "c"].map((id) => ({ id, front: id, back: id }));

test("gewusste Karten kommen in wachsenden Abständen wieder", () => {
  const first = review(undefined, true, now);
  const days = (Date.parse(first.dueAt) - now.getTime()) / DAY;
  assert.ok(days >= 1);
  const second = review(first, true, new Date(first.dueAt));
  assert.ok(Date.parse(second.dueAt) - Date.parse(first.dueAt) > days * DAY);
  assert.equal(second.reps, 2);
});

test("nicht gewusste Karten sind morgen fällig, auch schon früher am Tag", () => {
  const progress: CardProgress = { a: { front: review(undefined, false, now) } };
  const ids = (date: Date) => dueCards(cards.slice(0, 1), progress, "front", date).map((c) => c.id);
  assert.deepEqual(ids(now), []);
  assert.deepEqual(ids(new Date(2026, 0, 2, 7, 0)), ["a"]);
});

test("Wiederholungen kommen vor neuen Karten, Richtungen sind getrennt", () => {
  const progress: CardProgress = { b: { front: review(undefined, true, now) } };
  const ids = (direction: "front" | "back", date: Date) =>
    dueCards(cards, progress, direction, date).map((c) => c.id);
  assert.deepEqual(ids("front", now), ["a", "c"]);
  assert.deepEqual(ids("front", later(30)), ["b", "a", "c"]);
  assert.deepEqual(ids("back", now), ["a", "b", "c"]);
});

test("Runde wiederholt nicht gewusste Karten, bewertet aber nur einmal", () => {
  const round = new CardRound(cards.slice(0, 2));
  assert.equal(round.answer(false)?.id, "a");
  assert.equal(round.answer(true)?.id, "b");
  assert.equal(round.current?.id, "a");
  assert.equal(round.answer(false), null);
  assert.equal(round.answer(true), null);
  assert.equal(round.current, undefined);
  assert.equal(round.knownAtOnce, 1);
});

test("Fortschritt übersteht Speichern und Laden", () => {
  const progress = { cards: { a: { back: review(undefined, true, now) } }, days: {}, resets: { cards: {} } };
  assert.deepEqual(parseProgress(formatProgress(progress)), progress);
  assert.equal(parseProgress("{"), null);
  assert.equal(parseProgress('{"format":"amky-fortschritt-v1","cards":{"a":{"front":{}}}}'), null);
});

test("beim Zusammenführen gilt die letzte Bewertung", () => {
  const old = review(undefined, true, now);
  const recent = review(old, false, later(5));
  const other = review(undefined, true, now);
  const devices = [{ a: { front: recent } }, { a: { front: old, back: other } }];
  const merged = mergeProgress(devices.map((cards) => ({ ...emptyProgress(), cards })));
  assert.deepEqual(merged.cards, { a: { front: recent, back: other } });
});
