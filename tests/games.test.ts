import assert from "node:assert/strict";
import test from "node:test";
import { buildClozeItems, checkClozeAnswer, clozeHint, createClozeItem } from "../src/cloze.ts";
import type { Card } from "../src/format.ts";
import { buildMemoryBoard, isMemoryMatch } from "../src/memory.ts";

const cards: Card[] = [
  { id: "c1", front: "Dateien auflisten?", back: "`ls`" },
  { id: "c2", front: "Versteckte Dateien zeigen?", back: "`ls -a`" },
  { id: "c3", front: "Was macht der Auto-Modus?", back: "Claude prüft Befehle selbst und blockiert riskante." },
  { id: "c4", front: "Welche Dateien liest Claude Code?", back: "`CLAUDE.md` oder `AGENTS.md`" },
  { id: "c5", front: "Kurze Antwort?", back: "Ja." },
];

test("buildMemoryBoard erstellt exakt zwei zueinander passende Kacheln pro Karte", () => {
  const board = buildMemoryBoard(cards, 4, () => 0.3);
  assert.equal(board.length, 8);

  const byCard = new Map<string, typeof board>();
  for (const tile of board) {
    const list = byCard.get(tile.cardId) ?? [];
    list.push(tile);
    byCard.set(tile.cardId, list);
  }
  assert.equal(byCard.size, 4);

  for (const pair of byCard.values()) {
    assert.equal(pair.length, 2);
    assert.equal(isMemoryMatch(pair[0], pair[1]), true);
    assert.equal(isMemoryMatch(pair[0], pair[0]), false);
  }

  const allPairs = [...byCard.values()];
  assert.equal(isMemoryMatch(allPairs[0][0], allPairs[1][0]), false);
});

test("createClozeItem blendet Code-Teile und Inhaltswörter sauber aus", () => {
  const simpleCode = createClozeItem(cards[0], () => 0)!;
  assert.equal(simpleCode.missing, "ls");
  assert.equal(simpleCode.isCode, true);
  assert.equal(checkClozeAnswer(simpleCode, "ls"), true);
  assert.equal(checkClozeAnswer(simpleCode, "LS"), false);

  const cmdWithFlag = createClozeItem(cards[1], () => 0)!;
  assert.equal(cmdWithFlag.missing, "-a");
  assert.equal(cmdWithFlag.before.includes("ls"), true);
  assert.equal(checkClozeAnswer(cmdWithFlag, "-a"), true);

  const sentence = createClozeItem(cards[2], () => 0)!;
  assert.equal(sentence.isCode, false);
  assert.ok(sentence.missing.length >= 4);
  assert.equal(checkClozeAnswer(sentence, sentence.missing.toLowerCase()), true);
  assert.equal(checkClozeAnswer(sentence, "falsch"), false);

  const shortCard = createClozeItem(cards[4], () => 0)!;
  assert.equal(shortCard.missing, "Ja");
  assert.equal(checkClozeAnswer(shortCard, "ja"), true);
});

test("createClozeItem zerstört keine KaTeX-Formeln", () => {
  const formulaCard: Card = {
    id: "f1",
    front: "Satz des Pythagoras",
    back: "Die Formel lautet $a^2 + b^2 = c^2$ für rechtwinklige Dreiecke.",
  };
  const item = createClozeItem(formulaCard, () => 0)!;
  assert.ok(item.before.includes("$a^2 + b^2 = c^2$") || item.after.includes("$a^2 + b^2 = c^2$"));
  assert.ok(!item.missing.includes("$"));
});

test("buildClozeItems und clozeHint funktionieren für alle Testkarten", () => {
  const items = buildClozeItems(cards, () => 0.2);
  assert.equal(items.length, 5);
  assert.equal(clozeHint("Befehle"), "B _ _ _ _ _ _ (7 Zeichen)");
  assert.equal(clozeHint("a"), "1 Zeichen");
});
