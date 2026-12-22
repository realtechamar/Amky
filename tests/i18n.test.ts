import assert from "node:assert/strict";
import test from "node:test";
import { de, detectSystemLanguage, en, getLanguage, setLanguage, t, tPlural } from "../src/i18n.ts";

test("detectSystemLanguage nutzt Systemsprache (en -> Englisch, sonst Deutsch)", () => {
  assert.equal(detectSystemLanguage("en"), "en");
  assert.equal(detectSystemLanguage("en-US"), "en");
  assert.equal(detectSystemLanguage("en-GB"), "en");
  assert.equal(detectSystemLanguage("de-CH"), "de");
  assert.equal(detectSystemLanguage("de-DE"), "de");
  assert.equal(detectSystemLanguage("fr-CH"), "de");
  assert.equal(detectSystemLanguage(""), "de");
});

test("de und en enthalten exakt dieselben Schlüssel, ohne Eszett und ohne Karteikarten im Deutschen", () => {
  const deKeys = Object.keys(de).sort();
  const enKeys = Object.keys(en).sort();
  assert.deepEqual(enKeys, deKeys);

  for (const key of deKeys as (keyof typeof de)[]) {
    assert.ok(de[key].trim().length > 0, `Leerer DE-Text bei ${key}`);
    assert.ok(en[key].trim().length > 0, `Leerer EN-Text bei ${key}`);
    assert.ok(!de[key].includes("ß"), `Eszett gefunden in DE-Text ${key}: ${de[key]}`);
    assert.ok(!/karteikart/i.test(de[key]), `Karteikarten gefunden in DE-Text ${key}: ${de[key]}`);
  }
});

test("setLanguage wechselt Sprache live inkl. Interpolation und Plural", () => {
  const previous = getLanguage();
  try {
    setLanguage("en", false);
    assert.equal(getLanguage(), "en");
    assert.equal(t("nav.start"), "Home");
    assert.equal(t("home.dueChip", { count: 4 }), "4 due");
    assert.equal(tPlural(1, "unit.card.one", "unit.card.many"), "1 card");
    assert.equal(tPlural(3, "unit.card.one", "unit.card.many"), "3 cards");

    setLanguage("de", false);
    assert.equal(getLanguage(), "de");
    assert.equal(t("mode.cards"), "Lernkarten");
    assert.equal(tPlural(1, "unit.card.one", "unit.card.many"), "1 Karte");
    assert.equal(tPlural(3, "unit.card.one", "unit.card.many"), "3 Karten");
  } finally {
    setLanguage(previous, false);
  }
});
