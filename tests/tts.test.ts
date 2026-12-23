import assert from "node:assert/strict";
import test from "node:test";
import { detectSpeechLang, pickBestVoice, scoreVoice, sortVoicesForLang } from "../src/tts-voice.ts";

test("detectSpeechLang erkennt Sprache anhand des Sprechtexts", () => {
  assert.equal(
    detectSpeechLang("Die SPS liest zuerst alle Eingänge ein und führt dann das Programm aus."),
    "de-CH",
  );
  assert.equal(
    detectSpeechLang("The PLC reads all inputs first and then executes the program before writing outputs."),
    "en-US",
  );
  // Neutraler Text fällt auf die UI-Sprache zurück
  assert.equal(detectSpeechLang("12345", "en"), "en-US");
  assert.equal(detectSpeechLang("12345", "de"), "de-CH");
});

test("pickBestVoice bevorzugt Natural/Neural/Enhanced/Google und respektiert gespeicherte Wahl", () => {
  const voices = [
    { name: "Microsoft Hedda - German (Germany)", lang: "de-DE", localService: true },
    { name: "Google Deutsch", lang: "de-DE", localService: false },
    { name: "Microsoft Katja Online (Natural) - German (Germany)", lang: "de-DE", localService: false },
    { name: "Microsoft David - English (United States)", lang: "en-US", localService: true },
    { name: "Samantha (Enhanced)", lang: "en-US", localService: true },
  ];

  assert.equal(
    pickBestVoice(voices, "de-CH")?.name,
    "Microsoft Katja Online (Natural) - German (Germany)",
  );
  assert.equal(pickBestVoice(voices, "en-US")?.name, "Samantha (Enhanced)");
  assert.equal(
    pickBestVoice(voices, "de-CH", "Google Deutsch")?.name,
    "Google Deutsch",
  );
  // Nicht mehr vorhandene Wunschstimme fällt sauber auf beste Stimme zurück
  assert.equal(
    pickBestVoice(voices, "de-CH", "Alte Stimme")?.name,
    "Microsoft Katja Online (Natural) - German (Germany)",
  );
});

test("scoreVoice und sortVoicesForLang sortieren passende Sprache und Qualität nach oben", () => {
  const voices = [
    { name: "Zed EN", lang: "en-US", localService: true },
    { name: "Hedda DE", lang: "de-DE", localService: true },
    { name: "Natural DE", lang: "de-DE", localService: false },
  ];
  assert.ok(scoreVoice(voices[2], "de-CH") > scoreVoice(voices[1], "de-CH"));
  assert.equal(scoreVoice(voices[0], "de-CH"), -1);
  assert.equal(sortVoicesForLang(voices, "de-CH")[0].name, "Natural DE");
});
