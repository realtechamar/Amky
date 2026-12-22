import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildAiLaunch,
  buildPromptWithTopic,
  extractJsonFromAiResponse,
  parseAiResponse,
} from "../src/ai-workflow.ts";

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

test("buildPromptWithTopic setzt Thema sauber in den Prompt-Platzhalter ein", () => {
  const template = "Erstelle Inhalte.\nTHEMA: [hier dein Thema oder deinen Lernstoff einfügen]\nEnde.";
  assert.equal(
    buildPromptWithTopic(template, "Logikgatter"),
    "Erstelle Inhalte.\nTHEMA: Logikgatter\nEnde.",
  );
  assert.equal(buildPromptWithTopic("Prompt ohne Platzhalter", "SQL"), "Prompt ohne Platzhalter\n\nTHEMA: SQL");
});

test("buildAiLaunch öffnet ChatGPT mit ?q= bei kurzem Prompt, sonst Startseite + Zwischenablage", () => {
  const short = buildAiLaunch("chatgpt", "Kurz: [hier dein Thema oder deinen Lernstoff einfügen]", "DNS");
  assert.ok(short.url.startsWith("https://chatgpt.com/?q="));
  assert.equal(short.usedCustomLink, false);
  assert.match(short.clipboardText, /DNS/);

  const long = buildAiLaunch("chatgpt", "A".repeat(2500), "DNS");
  assert.equal(long.url, "https://chatgpt.com/");
  assert.ok(long.clipboardText.includes("DNS"));

  const claude = buildAiLaunch("claude", "Prompt [hier dein Thema oder deinen Lernstoff einfügen]", "TCP");
  assert.equal(claude.url, "https://claude.ai/new");
  assert.match(claude.clipboardText, /TCP/);

  const gemini = buildAiLaunch("gemini", "Prompt [hier dein Thema oder deinen Lernstoff einfügen]", "UDP");
  assert.equal(gemini.url, "https://gemini.google.com/app");
  assert.match(gemini.clipboardText, /UDP/);
});

test("buildAiLaunch nutzt optionalen eigenen KI-Link und kopiert dann nur das Thema", () => {
  const custom = buildAiLaunch("chatgpt", "Langer Prompt …", "OSI-Modell", "https://chatgpt.com/g/g-amky");
  assert.equal(custom.url, "https://chatgpt.com/g/g-amky");
  assert.equal(custom.clipboardText, "OSI-Modell");
  assert.equal(custom.usedCustomLink, true);

  // Unsicherer Link wird ignoriert
  const unsafe = buildAiLaunch("claude", "Prompt", "OSI-Modell", "javascript:alert(1)");
  assert.equal(unsafe.url, "https://claude.ai/new");
  assert.equal(unsafe.usedCustomLink, false);
});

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

test("KI-Prompts DE und EN enthalten Denkschritt, typing/script, Platzhalter und keine Merkhilfen in der Rückseite", () => {
  const de = readFileSync("src/ki-anleitung.md", "utf8");
  const en = readFileSync("src/ki-anleitung-en.md", "utf8");
  const dePrompt = de.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();
  const enPrompt = en.replaceAll("\r\n", "\n").split(/^```\n/m)[1].trim();

  assert.doesNotMatch(dePrompt, /ß|Karteikart/i);
  assert.match(dePrompt, /KEINE Merkhilfen.*Rückseite/i);
  assert.match(dePrompt, /"typing"/);
  assert.match(dePrompt, /"script"/);
  assert.ok(buildPromptWithTopic(dePrompt, "Netzwerke").includes("THEMA / LERNSTOFF: Netzwerke"));

  assert.match(enPrompt, /NO mnemonics.*card backs/i);
  assert.match(enPrompt, /"typing"/);
  assert.match(enPrompt, /"script"/);
  assert.ok(buildPromptWithTopic(enPrompt, "Networking").includes("TOPIC / MATERIAL: Networking"));
});
