// Schneller KI-Workflow ohne API-Schlüssel:
// Prompt mit Thema bauen, KI-Link erstellen (inkl. optionalem eigenem KI-Link)
// und JSON-Blöcke aus KI-Antworten extrahieren – Prüfung läuft immer über format.ts.
import { parseChapter, type Chapter, type ParseResult } from "./format.ts";
import { t } from "./i18n.ts";
import { checkTextSizeLimit, IMPORT_LIMITS } from "./limits.ts";
import { isSafeUrl } from "./material.ts";

export type AiProviderId = "chatgpt" | "claude" | "gemini";

export interface AiProvider {
  id: AiProviderId;
  name: string;
  url: string;
}

export const AI_PROVIDERS: readonly AiProvider[] = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "claude", name: "Claude", url: "https://claude.ai/new" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/app" },
];

const PLACEHOLDERS = [
  "[hier dein Thema oder deinen Lernstoff einfügen]",
  "[insert your topic or study notes here]",
] as const;
/** Maximale Länge des URL-codierten ?q=-Parameters für ChatGPT (sicher unter Windows/Browser-Limits). */
const MAX_CHATGPT_QUERY_LEN = 1800;

export interface AiLaunchPlan {
  url: string;
  clipboardText: string;
  usedCustomLink: boolean;
  /** true, wenn ChatGPT den Prompt bereits in der URL (?q=...) übernimmt. */
  prefilledQuery: boolean;
}

/** Setzt das eingegebene Thema oder den Lernstoff in den Prompt-Platzhalter (DE oder EN) ein. */
export function buildPromptWithTopic(template: string, topicOrNotes: string): string {
  const clean = topicOrNotes.trim();
  if (!clean) return template;
  for (const placeholder of PLACEHOLDERS) {
    if (template.includes(placeholder)) {
      return template.replace(placeholder, clean);
    }
  }
  return `${template.trimEnd()}\n\nTHEMA: ${clean}`;
}

/**
 * Bereitet das Öffnen der gewählten KI vor:
 * - Mit gültigem eigenem KI-Link (http/https): öffnet diesen Link und kopiert nur das Thema.
 * - Sonst: kopiert den kompletten Prompt (mit Thema) und öffnet ChatGPT (?q= wenn kurz), Claude oder Gemini.
 */
export function buildAiLaunch(
  providerId: AiProviderId,
  promptTemplate: string,
  topicOrNotes: string,
  customLink = "",
): AiLaunchPlan {
  const cleanCustom = customLink.trim();
  if (cleanCustom && isSafeUrl(cleanCustom)) {
    return {
      url: cleanCustom,
      clipboardText: topicOrNotes.trim(),
      usedCustomLink: true,
      prefilledQuery: false,
    };
  }

  const prompt = buildPromptWithTopic(promptTemplate, topicOrNotes);
  const provider = AI_PROVIDERS.find((p) => p.id === providerId) ?? AI_PROVIDERS[0];

  if (provider.id === "chatgpt") {
    const encoded = encodeURIComponent(prompt);
    if (encoded.length <= MAX_CHATGPT_QUERY_LEN) {
      return {
        url: `https://chatgpt.com/?q=${encoded}`,
        clipboardText: prompt,
        usedCustomLink: false,
        prefilledQuery: true,
      };
    }
  }

  return {
    url: provider.url,
    clipboardText: prompt,
    usedCustomLink: false,
    prefilledQuery: false,
  };
}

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
