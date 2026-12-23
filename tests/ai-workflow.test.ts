import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { extractJsonFromAiResponse, parseAiResponse } from "../src/ai-workflow.ts";

const SAMPLE_JSON = JSON.stringify(
  {
    format: "lernapp-v1",
    topic: "Informatik",
    subtopic: "Netzwerke",
    chapter: "DNS",
    cards: [{ id: "net-dns-001", front: "Wofür steht DNS?", back: "Domain Name System" }],
    quiz: [
      { id: "net-dns-q001", type: "typing", question: "Welcher Standardport gehört zu DNS?", answer: "53" },
    ],
    typing: ["DNS = Domain Name System"],
    script: "DNS übersetzt Domainnamen in IP-Adressen.",
  },
  null,
  2,
);

test("extractJsonFromAiResponse findet JSON im Codeblock und im Fliesstext", () => {
  const fenced = `Hier ist deine Lerndatei:\n\n\`\`\`json\n${SAMPLE_JSON}\n\`\`\`\n\nViel Erfolg beim Lernen!`;
  assert.equal(extractJsonFromAiResponse(fenced)?.trim(), SAMPLE_JSON);

  const plain = `Klar, hier direkt das JSON:\n${SAMPLE_JSON}\nSag Bescheid für mehr!`;
  assert.equal(extractJsonFromAiResponse(plain)?.trim(), SAMPLE_JSON);

  assert.equal(extractJsonFromAiResponse("Kein JSON vorhanden"), null);
});

test("parseAiResponse prüft immer über format.ts (Vertrauensgrenze)", () => {
  const ok = parseAiResponse(`Antwort:\n\`\`\`json\n${SAMPLE_JSON}\n\`\`\``);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.chapter.chapter, "DNS");
    assert.equal(ok.chapter.cards.length, 1);
    assert.equal(ok.chapter.typing?.length, 1);
    assert.equal(ok.chapter.script, "DNS übersetzt Domainnamen in IP-Adressen.");
  }

  const bad = parseAiResponse('```json\n{"format":"lernapp-v1","topic":"A"}\n```');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.ok(bad.errors.length >= 1);

  const empty = parseAiResponse("Hallo Welt");
  assert.equal(empty.ok, false);
});

test("KI-Prompts DE und EN beziehen sich auf den aktuellen Chat ohne Platzhalter", () => {
  const de = readFileSync("src/ki-anleitung.md", "utf8");
  const en = readFileSync("src/ki-anleitung-en.md", "utf8");
  const dePrompt = de.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();
  const enPrompt = en.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();

  assert.doesNotMatch(dePrompt, /ß|Karteikart/i);
  assert.doesNotMatch(dePrompt, /\[hier dein Thema/i);
  assert.match(dePrompt, /diesem Chat/i);
  assert.match(dePrompt, /KEINE Merkhilfen.*Rückseite/i);
  assert.match(dePrompt, /"typing"/);
  assert.match(dePrompt, /"script"/);

  assert.doesNotMatch(enPrompt, /\[insert your topic/i);
  assert.match(enPrompt, /this chat/i);
  assert.match(enPrompt, /NO mnemonics.*card backs/i);
  assert.match(enPrompt, /"typing"/);
  assert.match(enPrompt, /"script"/);
});
