// B2 Warm-up: Teil 1 = bis zu 5 Karten vom Vortag (überspringen, wenn keine),
// Teil 2 = 1 zufälliges Mini-Denkspiel (Stroop 15, Kopfrechnen 8, Schulte 5×5; kein Sudoku).
// Warm-up-Antworten fliessen nie in FSRS ein.
import type { Card } from "./format.ts";
import type { CardProgress } from "./progress.ts";
import { dayKey } from "./stats.ts";

export type WarmupGameKind = "stroop" | "math" | "schulte";

export type WarmupFocus = "auto" | "logic" | "reading";

export interface StroopColor {
  id: string;
  label: string;
  css: string;
}

export const STROOP_COLORS: readonly StroopColor[] = [
  { id: "rot", label: "Rot", css: "#c62828" },
  { id: "blau", label: "Blau", css: "#1565c0" },
  { id: "gruen", label: "Grün", css: "#2e7d32" },
  { id: "gelb", label: "Gelb", css: "#b86e00" },
];

export interface StroopItem {
  word: string;
  inkId: string;
  inkCss: string;
  inkLabel: string;
}

export interface MathTask {
  prompt: string;
  answer: number;
}

const WARMUP_DONE_KEY = "amky-warmup-tag";

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Holt bis zu `limit` (Standard 5) Karten, die gestern (Ortszeit) gelernt wurden. */
export function yesterdayCards(
  cards: readonly Card[],
  progress: CardProgress,
  now: Date,
  limit = 5,
  rng: () => number = Math.random,
): Card[] {
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const target = dayKey(y);
  const matching = cards.filter((card) => {
    const entry = progress[card.id];
    if (!entry) return false;
    return [entry.front, entry.back].some((sched) => {
      if (!sched?.lastReviewAt) return false;
      const d = new Date(sched.lastReviewAt);
      return !Number.isNaN(d.getTime()) && dayKey(d) === target;
    });
  });
  return shuffle(matching, rng).slice(0, limit);
}

/** Wählt zufällig eines der drei zugelassenen Mini-Denkspiele (kein Sudoku). */
export function pickWarmupGame(rng: () => number = Math.random): WarmupGameKind {
  const kinds: WarmupGameKind[] = ["stroop", "math", "schulte"];
  const index = Math.min(kinds.length - 1, Math.floor(rng() * kinds.length));
  return kinds[index];
}

/** Situationsabhängige Auswahl passend zur Lernaufgabe (Logik/Code vs. Lesen/Texte). */
export function pickWarmupGameForFocus(
  focus: WarmupFocus,
  rng: () => number = Math.random,
): WarmupGameKind {
  if (focus === "reading") return "schulte";
  if (focus === "logic") return rng() < 0.5 ? "stroop" : "math";
  return pickWarmupGame(rng);
}

/** Realistische Einordnung der Schulte-5×5-Zeit (ohne Druck, nur zur Orientierung). */
export function evaluateSchulteTime(seconds: number): { label: string; detail: string } {
  if (seconds < 25) {
    return {
      label: "Sehr fokussiert",
      detail: "Unter 25 s – wacher Blick, top bereit zum Lernen.",
    };
  }
  if (seconds <= 40) {
    return {
      label: "Guter Fokus",
      detail: "25–40 s – solider, ruhiger Rhythmus.",
    };
  }
  return {
    label: "Ruhiger Start",
    detail: "Über 40 s – dein Blick kommt gerade in Schwung.",
  };
}

/** Erzeugt `count` (Standard 15) Stroop-Aufgaben: Farbe des Wortes wählen, nicht den Text. */
export function generateStroopRounds(
  count = 15,
  rng: () => number = Math.random,
): StroopItem[] {
  const rounds: StroopItem[] = [];
  for (let i = 0; i < count; i++) {
    const inkIdx = Math.floor(rng() * STROOP_COLORS.length);
    const congruent = rng() < 0.25;
    let wordIdx = inkIdx;
    if (!congruent) {
      wordIdx = (inkIdx + 1 + Math.floor(rng() * (STROOP_COLORS.length - 1))) % STROOP_COLORS.length;
    }
    const ink = STROOP_COLORS[inkIdx];
    const word = STROOP_COLORS[wordIdx];
    rounds.push({
      word: word.label.toUpperCase(),
      inkId: ink.id,
      inkCss: ink.css,
      inkLabel: ink.label,
    });
  }
  return rounds;
}

/** Erzeugt `count` (Standard 8) kurze Kopfrechenaufgaben (+, -, ×). */
export function generateMathTasks(
  count = 8,
  rng: () => number = Math.random,
): MathTask[] {
  const tasks: MathTask[] = [];
  const int = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  for (let i = 0; i < count; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const a = int(12, 49);
      const b = int(7, 38);
      tasks.push({ prompt: `${a} + ${b}`, answer: a + b });
    } else if (mode === 1) {
      const a = int(25, 79);
      const b = int(6, a - 5);
      tasks.push({ prompt: `${a} − ${b}`, answer: a - b });
    } else {
      const a = int(3, 12);
      const b = int(3, 9);
      tasks.push({ prompt: `${a} × ${b}`, answer: a * b });
    }
  }
  return tasks;
}

/** Erzeugt ein gemischtes 5×5-Schulte-Raster mit den Zahlen 1 bis 25. */
export function generateSchulteGrid(rng: () => number = Math.random): number[] {
  const numbers = Array.from({ length: 25 }, (_, i) => i + 1);
  return shuffle(numbers, rng);
}

export function isWarmupDoneToday(now = new Date()): boolean {
  try {
    return localStorage.getItem(WARMUP_DONE_KEY) === dayKey(now);
  } catch {
    return false;
  }
}

export function markWarmupDoneToday(now = new Date()): void {
  try {
    localStorage.setItem(WARMUP_DONE_KEY, dayKey(now));
  } catch {
    // ignorieren
  }
}
