import assert from "node:assert/strict";
import { test } from "node:test";
import {
  alreadyReviewedToday,
  CardRound,
  compareTypedRecall,
  dueCards,
  RETENTION_LEVELS,
  review,
} from "../src/cards.ts";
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

test("B1: Nicht gewusste Karte kommt nach 3 bis 5 anderen Karten wieder (nicht erst ganz am Ende)", () => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: `k${i + 1}`, front: `F${i + 1}`, back: `A${i + 1}` }));
  const round = new CardRound(ten);
  // k1 nicht gewusst -> muss nach 3..5 anderen Karten erneut auftauchen
  assert.equal(round.answer(false)?.id, "k1");
  const seenBeforeRepeat: string[] = [];
  while (round.current && round.current.id !== "k1") {
    seenBeforeRepeat.push(round.current.id);
    round.answer(true);
  }
  assert.equal(round.current?.id, "k1");
  assert.ok(
    seenBeforeRepeat.length >= 3 && seenBeforeRepeat.length <= 5,
    `Erwartet 3–5 Karten dazwischen, bekommen: ${seenBeforeRepeat.length}`,
  );
  // Zweite Bewertung derselben Karte in der Runde zählt nicht mehr für FSRS
  assert.equal(round.answer(true), null);
});

test("B1: alreadyReviewedToday erkennt doppelte Bewertung am selben Tag", () => {
  const morning = new Date(2026, 4, 10, 8, 30);
  const evening = new Date(2026, 4, 10, 22, 15);
  const nextMorning = new Date(2026, 4, 11, 7, 0);
  const sched = review(undefined, false, morning);
  assert.equal(alreadyReviewedToday(undefined, morning), false);
  assert.equal(alreadyReviewedToday(sched, evening), true);
  assert.equal(alreadyReviewedToday(sched, nextMorning), false);
});

test("Vier Bewertungsstufen (again, hard, good, easy) planen gültige Abstände", () => {
  const again = review(undefined, "again", now);
  const hard = review(undefined, "hard", now);
  const good = review(undefined, "good", now);
  const easy = review(undefined, "easy", now);
  assert.ok(Date.parse(again.dueAt) <= Date.parse(hard.dueAt));
  assert.ok(Date.parse(hard.dueAt) <= Date.parse(good.dueAt));
  assert.ok(Date.parse(good.dueAt) <= Date.parse(easy.dueAt));
});

test("Ziel-Behaltensquote (desiredRetention) steuert den FSRS-Abstand", () => {
  assert.deepEqual([...RETENTION_LEVELS], [0.8, 0.85, 0.9, 0.92]);
  const first = review(undefined, "good", now, 0.9);
  const atReview = new Date(first.dueAt);
  const relaxed = review(first, "good", atReview, 0.8);
  const strict = review(first, "good", atReview, 0.92);
  assert.ok(
    Date.parse(relaxed.dueAt) > Date.parse(strict.dueAt),
    `Erwartet längeres Intervall bei 80 % (${relaxed.dueAt}) als bei 92 % (${strict.dueAt})`,
  );
});

test("compareTypedRecall erkennt exakte, nahe und abweichende Antworten", () => {
  assert.equal(compareTypedRecall("TCP/IP", "  ").status, "empty");
  assert.equal(compareTypedRecall("`git status`", "git   STATUS").status, "exact");
  assert.equal(compareTypedRecall("**DNS** (Domain Name System)", "dns domain name system").status, "close");
  assert.equal(compareTypedRecall("Hypertext Transfer Protocol", "Simple Mail Transfer").status, "different");
});
