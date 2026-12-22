import assert from "node:assert/strict";
import test from "node:test";
import { dueCards, review } from "../src/cards.ts";
import type { Card } from "../src/format.ts";
import {
  buildCardQuestions,
  checkRankedTypingAnswer,
  clearFlaggedCards,
  DEFAULT_TIME_LIMIT,
  emptyRankedState,
  isShortTypeableBack,
  maxScoreFor,
  parseRankedState,
  rankFor,
  recordRankedRun,
  scoreAnswer,
  TIME_LIMIT_OPTIONS,
} from "../src/ranked.ts";

const shortCards: Card[] = [
  { id: "c1", front: "Dateien auflisten?", back: "`ls`" },
  { id: "c2", front: "Aktuelles Verzeichnis?", back: "`pwd`" },
  { id: "c3", front: "Verzeichnis wechseln?", back: "`cd`" },
  { id: "c4", front: "Ordner erstellen?", back: "`mkdir`" },
];

const longCards: Card[] = [
  { id: "l1", front: "Was ist CODESYS?", back: "Entwicklungsumgebung zum Programmieren von SPS nach IEC 61131-3" },
  { id: "l2", front: "Wie arbeitet eine SPS?", back: "Zyklisch: Eingänge lesen, Programm abarbeiten, Ausgänge schreiben" },
  { id: "l3", front: "Was ist FUP?", back: "Funktionsplan: grafisch, Bausteine mit Ein- und Ausgängen verbinden" },
  { id: "l4", front: "Was ist KOP?", back: "Kontaktplan: grafisch, mit Kontakten und Spulen wie Stromlaufplan" },
];

test("scoreAnswer gibt Basis-, Tempo- und Serien-Bonus für richtige Antworten", () => {
  const first = scoreAnswer(true, 10_000, 10_000, 1);
  assert.deepEqual(first, { base: 100, speedBonus: 100, streakBonus: 0, total: 200 });

  const third = scoreAnswer(true, 5_000, 10_000, 3);
  assert.deepEqual(third, { base: 100, speedBonus: 50, streakBonus: 50, total: 200 });

  const longStreak = scoreAnswer(true, 0, 10_000, 20);
  assert.deepEqual(longStreak, { base: 100, speedBonus: 0, streakBonus: 150, total: 250 });

  const wrong = scoreAnswer(false, 8_000, 10_000, 0);
  assert.deepEqual(wrong, { base: 0, speedBonus: 0, streakBonus: 0, total: 0 });

  // 1 Tippfehler -> 80 % Punkte
  const typo = scoreAnswer("typo", 10_000, 10_000, 1);
  assert.deepEqual(typo, { base: 80, speedBonus: 80, streakBonus: 0, total: 160 });
  assert.equal(DEFAULT_TIME_LIMIT, 20);
  assert.deepEqual([...TIME_LIMIT_OPTIONS], [10, 15, 20, 30, 45]);
});

test("rankFor ordnet Bronze, Silber, Gold und Diamant nach Prozent des Maximums zu", () => {
  const max = maxScoreFor(5);
  assert.equal(max, 1250);
  assert.equal(rankFor(0, max).id, "none");
  assert.equal(rankFor(Math.ceil(max * 0.25), max).id, "bronze");
  assert.equal(rankFor(Math.ceil(max * 0.5), max).id, "silver");
  assert.equal(rankFor(Math.ceil(max * 0.75), max).id, "gold");
  assert.equal(rankFor(Math.ceil(max * 0.9), max).id, "diamond");
});

test("buildCardQuestions tippt kurze Rückseiten und nutzt Auswahl/Aufdecken bei längeren Rückseiten", () => {
  assert.equal(isShortTypeableBack("`ls`"), true);
  assert.equal(isShortTypeableBack("PLC_PRG"), true);
  assert.equal(isShortTypeableBack("$2^8=256$ (0 bis 255)"), true);
  assert.equal(isShortTypeableBack("$\\dfrac{1}{a^n}$"), false);
  assert.equal(isShortTypeableBack(longCards[0].back), false);

  const typed = buildCardQuestions(shortCards, () => 0.25);
  assert.equal(typed.length, 4);
  for (const q of typed) {
    assert.equal(q.kind, "card-typing");
  }
  assert.equal(checkRankedTypingAnswer("Ordner erstellen?", "`mkdir`", "mkdir"), "exact");
  assert.equal(checkRankedTypingAnswer("Ordner erstellen?", "`mkdir`", "MKDIR"), "wrong");
  assert.equal(checkRankedTypingAnswer("Regel?", "Distributivgesetz (Rechnen)", "distributivgesets"), "typo");

  const questions = buildCardQuestions(longCards, () => 0.25);
  assert.equal(questions.length, 4);
  for (const q of questions) {
    assert.equal(q.kind, "card-choice");
    if (q.kind === "card-choice") {
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4);
      const original = longCards.find((c) => c.id === q.cardId)!;
      assert.equal(q.options[q.correctIndex], original.back);
    }
  }

  // Bei nur einer langen Karte gibt es keine falschen Optionen: Karte wird zum Aufdecken gezeigt.
  const single = buildCardQuestions([longCards[0]]);
  assert.equal(single.length, 1);
  assert.equal(single[0].kind, "card-flip");
});

test("recordRankedRun speichert Bestwerte, Ränge und merkt falsche Karten vor", () => {
  const max = maxScoreFor(4);
  const first = recordRankedRun(
    emptyRankedState(),
    "Bash/Dateien",
    600,
    max,
    2,
    ["c2", "c4"],
    "2026-12-13T10:00:00.000Z",
  );
  assert.equal(first.isNewBest, true);
  assert.equal(first.previousBest, 0);
  assert.deepEqual(first.state.flaggedCards, ["c2", "c4"]);

  const second = recordRankedRun(
    first.state,
    "Bash/Dateien",
    400,
    max,
    1,
    ["c2", "c3"],
    "2026-12-13T10:05:00.000Z",
  );
  assert.equal(second.isNewBest, false);
  assert.equal(second.state.records["Bash/Dateien"].bestScore, 600);
  assert.equal(second.state.records["Bash/Dateien"].runs, 2);
  assert.deepEqual(second.state.flaggedCards, ["c2", "c4", "c3"]);

  const parsed = parseRankedState(JSON.stringify(second.state));
  assert.deepEqual(parsed, second.state);

  const cleared = clearFlaggedCards(parsed, ["c2"]);
  assert.deepEqual(cleared.flaggedCards, ["c4", "c3"]);
});

test("vorgemerkte Ranked-Karten erscheinen in dueCards ganz vorne, ohne FSRS zu ändern", () => {
  const now = new Date("2026-12-13T10:00:00.000Z");
  // Alle Karten waren heute schon gewusst (FSRS plant sie für zukünftige Tage)
  const progress = Object.fromEntries(
    shortCards.map((card) => [card.id, { front: review(undefined, true, now) }]),
  );
  assert.equal(dueCards(shortCards, progress, "front", now).length, 0);

  const flagged = new Set(["c3", "c1"]);
  const due = dueCards(shortCards, progress, "front", now, flagged);
  assert.deepEqual(due.map((c) => c.id), ["c1", "c3"]);
});
