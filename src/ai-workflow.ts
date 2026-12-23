// Schneller KI-Workflow ohne API-Schlüssel:
// JSON-Blöcke aus KI-Antworten extrahieren – Prüfung läuft immer über format.ts.
import { parseChapter, type Chapter, type ParseResult } from "./format.ts";
import { t } from "./i18n.ts";
import { checkTextSizeLimit, IMPORT_LIMITS } from "./limits.ts";

/**
 * Extrahiert einen JSON-Objekt-Block aus einer kopierten KI-Antwort
 * (erkennt ```json … ```, ``` … ``` sowie rohes JSON mit Begleittext davor/danach).
 */
export function extractJsonFromAiResponse(raw: string): string | null {
  const text = raw.replace(/^\uFEFF/, "").trim();
  if (!text) return null;

  // 1. Codeblöcke (```json ... ``` oder ``` ... ```) prüfen
  const fenceRe = /```(?:json)?\s*\r?\n?([\s\S]*?)```/gi;
  const fencedCandidates: string[] = [];
  for (const match of text.matchAll(fenceRe)) {
    const body = match[1]?.trim();
    if (body && body.startsWith("{") && body.endsWith("}")) {
      fencedCandidates.push(body);
    }
  }
  const preferred = fencedCandidates.find((block) => block.includes("lernapp-v1"));
  if (preferred) return preferred;
  if (fencedCandidates.length > 0) return fencedCandidates[0];

  // 2. Ausgewogenes JSON-Objekt { ... } direkt im Text finden (String-Escape-sicher)
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

export type AiParseResult =
  | { ok: true; chapter: Chapter; json: string }
  | { ok: false; errors: string[] };

/** Extrahiert JSON aus einer KI-Antwort und prüft es strikt über parseChapter (Vertrauensgrenze). */
export function parseAiResponse(raw: string): AiParseResult {
  const sizeError = checkTextSizeLimit(raw, IMPORT_LIMITS.maxAiPasteBytes, t("ai.pastedResponse"));
  if (sizeError) return { ok: false, errors: [sizeError] };

  const extracted = extractJsonFromAiResponse(raw);
  if (!extracted) {
    return {
      ok: false,
      errors: [t("ai.noJsonFound")],
    };
  }
  const parsed: ParseResult = parseChapter(extracted);
  if (!parsed.ok) return parsed;
  return { ok: true, chapter: parsed.chapter, json: extracted };
}
