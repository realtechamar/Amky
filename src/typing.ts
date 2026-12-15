// Lernmethode «Tippen» (wie keybr):
// Zeilen aus chapter.typing oder (falls fehlend) aus kurzen Karten (front & back <= 60 Zeichen),
// zeichenweise Bewertung, WPM, Genauigkeit und Fehler-Ranking. Fliesst nie in FSRS ein.
import type { Folder } from "./library.ts";

const MAX_CARD_SIDE_CHARS = 60;

export type CharState = "correct" | "wrong" | "cursor" | "pending";

export interface EvaluatedChar {
  char: string;
  state: CharState;
}

export interface LineEvaluation {
  chars: EvaluatedChar[];
  correctCount: number;
  wrongCount: number;
  completed: boolean;
}

export interface LineErrorRecord {
  line: string;
  errors: number;
}

function cleanCardText(raw: string): string {
  return raw
    .replace(/!\[[^\]]*]\([^)]*\)/g, "") // Bilder entfernen
    .replaceAll("```", " ")
    .replaceAll("`", "")
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Erzeugt die Tippzeilen für einen Ordner:
 * Pro Kapitel bevorzugt `chapter.typing`; fehlt es, werden Karten mit front <= 60 und back <= 60
 * Zeichen als `front = back` aufbereitet.
 */
export function buildTypingLines(
  folder: Folder,
  options: { shuffle?: boolean; rng?: () => number } = {},
): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];

  const pushUnique = (line: string) => {
    const trimmed = line.replace(/\s+/g, " ").trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    lines.push(trimmed);
  };

  for (const chapter of folder.chapters) {
    const explicit = chapter.typing?.map((s) => s.trim()).filter(Boolean) ?? [];
    if (explicit.length > 0) {
      explicit.forEach(pushUnique);
      continue;
    }
    for (const card of chapter.cards) {
      const front = cleanCardText(card.front);
      const back = cleanCardText(card.back);
      if (!front || !back) continue;
      if ([...front].length <= MAX_CARD_SIDE_CHARS && [...back].length <= MAX_CARD_SIDE_CHARS) {
        pushUnique(`${front} = ${back}`);
      }
    }
  }

  return options.shuffle ? shuffle(lines, options.rng ?? Math.random) : lines;
}

/** Vergleicht zwei einzelne Zeichen (optional ohne Gross-/Kleinschreibung). */
export function charsMatch(expected: string, given: string, caseSensitive: boolean): boolean {
  if (caseSensitive) return expected === given;
  return expected.toLocaleLowerCase("de") === given.toLocaleLowerCase("de");
}

/** Bewertet eine Zeile Zeichen für Zeichen (Unicode-sicher) inklusive sichtbarem Cursor. */
export function evaluateTypingLine(
  target: string,
  typed: string,
  caseSensitive = true,
): LineEvaluation {
  const targetChars = [...target];
  const typedChars = [...typed];
  let correctCount = 0;
  let wrongCount = 0;

  const chars: EvaluatedChar[] = targetChars.map((char, idx) => {
    if (idx < typedChars.length) {
      const ok = charsMatch(char, typedChars[idx], caseSensitive);
      if (ok) correctCount++;
      else wrongCount++;
      return { char, state: ok ? "correct" : "wrong" };
    }
    if (idx === typedChars.length) {
      return { char, state: "cursor" };
    }
    return { char, state: "pending" };
  });

  return {
    chars,
    correctCount,
    wrongCount,
    completed: typedChars.length >= targetChars.length && targetChars.length > 0,
  };
}

/** Berechnet Wörter pro Minute (Standard: 5 richtige Zeichen = 1 Wort). */
export function calculateWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0 || elapsedMs <= 0) return 0;
  const minutes = elapsedMs / 60_000;
  return Math.round((correctChars / 5) / minutes);
}

/** Genauigkeit in Prozent (0–100); bei 0 Anschlägen 100 %. */
export function calculateAccuracy(correctKeystrokes: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((correctKeystrokes / totalKeystrokes) * 100)));
}

/** Sortiert Zeilen mit Fehlern absteigend nach Fehlerzahl zum gezielten Wiederholen. */
export function rankErrorLines(records: readonly LineErrorRecord[]): LineErrorRecord[] {
  return records
    .filter((r) => r.errors > 0)
    .sort((a, b) => b.errors - a.errors);
}
