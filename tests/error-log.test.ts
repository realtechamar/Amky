import assert from "node:assert/strict";
import test from "node:test";
import {
  appendErrorLogEntry,
  formatErrorReport,
  MAX_ERROR_LOG_ENTRIES,
  sanitizeLogMessage,
  type ErrorLogEntry,
} from "../src/error-log.ts";

test("sanitizeLogMessage entfernt Benutzernamen aus Windows-, Linux- und macOS-Pfaden und kürzt lange Texte", () => {
  assert.equal(
    sanitizeLogMessage("Fehler beim Lesen von C:\\Users\\beispiel\\LernApp\\inhalte\\test.json"),
    "Fehler beim Lesen von <BENUTZER>/LernApp/inhalte/test.json",
  );
  assert.equal(
    sanitizeLogMessage("Kann /home/beispiel/LernApp/fortschritt.json nicht öffnen"),
    "Kann <BENUTZER>/LernApp/fortschritt.json nicht öffnen",
  );
  assert.equal(
    sanitizeLogMessage("Pfad /Users/maxmuster/Documents/a.mp3 fehlt"),
    "Pfad <BENUTZER>/Documents/a.mp3 fehlt",
  );

  const huge = "A".repeat(600);
  const cleaned = sanitizeLogMessage(huge);
  assert.ok(cleaned.length <= 301);
});

test("appendErrorLogEntry begrenzt das Protokoll auf höchstens 200 Einträge (FIFO)", () => {
  assert.equal(MAX_ERROR_LOG_ENTRIES, 200);
  let entries: ErrorLogEntry[] = [];
  for (let i = 1; i <= 215; i++) {
    entries = appendErrorLogEntry(entries, {
      source: "test",
      message: `Fehler #${i}`,
      time: `2026-12-15T12:00:${String(i % 60).padStart(2, "0")}Z`,
    });
  }
  assert.equal(entries.length, 200);
  assert.equal(entries[0].message, "Fehler #16");
  assert.equal(entries[199].message, "Fehler #215");
});

test("formatErrorReport erzeugt lesbaren Bericht ohne Benutzernamen und ohne Lerninhalte", () => {
  const entries = appendErrorLogEntry([], {
    source: "runtime",
    message: "Konnte C:\\Users\\beispiel\\LernApp\\x.json nicht speichern",
    time: "2026-12-15T13:00:00.000Z",
  });
  const report = formatErrorReport(entries, { version: "1.1.0-rc.1", platform: "Web/PWA" });
  assert.match(report, /Amky 1\.1\.0-rc\.1/);
  assert.match(report, /Web\/PWA/);
  assert.match(report, /<BENUTZER>\/LernApp\/x\.json/);
  assert.ok(!report.includes("beispiel"));

  const empty = formatErrorReport([], { version: "1.1.0-rc.1", platform: "Web/PWA" });
  assert.match(empty, /Keine Fehler protokolliert/);
});
