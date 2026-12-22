// Quiz: Länge, Bewertung, gemeinsame Vergleichslogik (Quiz & Ranked) und Punkte
import type { QuizQuestion, TypingQuestion } from "./format.ts";
import { tokenize } from "./text.ts";

/** Getippter Text, gewählte Optionen oder null für „Weiss ich nicht“ */
export type Answer = string | number[] | null;

export type TypingMatch = "exact" | "typo" | "wrong";

export interface TypingCompareOptions {
  /** Bei normalen Textantworten ab 5 Zeichen 1 Tippfehler (Levenshtein-Distanz 1) erlauben. */
  allowTypo?: boolean;
  /** Klammerzusätze in der Musterlösung ignorieren und Code-/Formel-Marker (`…`, $…$) entpacken. */
  ignoreParentheticals?: boolean;
}

export const QUIZ_LENGTHS = [10, 20];

const COMMAND_QUESTION_RE = /\b(?:befehl|kommando|command|terminal|shell|bash|skript)\b/i;
const CLI_FLAG_RE = /^[a-z][a-z0-9._-]+\s+(?:--?[A-Za-z][A-Za-z0-9-]*|\+[rwxstX]+)(?:\s|$)/;
const CLI_SYNTAX_RE = /^(?:\/|\.\.?\/)|(?:\|\||&&|>>|2>|\|)/;
const FORMULA_CHARS_RE = /[=^<>+*/]|(?:\d\s*-\s*\w|\w\s*-\s*\d|-\s*[a-zA-Z])/;
const PURE_NUMBER_RE = /^[+-]?\d+(?:[.,]\d+)?$/;

/** Erkennt Befehle (Shell/CLI/Slash-Commands), bei denen Gross-/Kleinschreibung und Worttrennung zählen. */
export function isCommandQuestion(question: TypingQuestion): boolean {
  const expected = question.answer.trim();
  if (!expected) return false;
  if (CLI_SYNTAX_RE.test(expected) || CLI_FLAG_RE.test(expected)) return true;
  if (COMMAND_QUESTION_RE.test(question.question) && !/[=^]/.test(expected)) return true;
  return false;
}

/** Erkennt Code (Inline-Backticks oder Befehle), bei dem Gross-/Kleinschreibung und exakte Zeichen zählen. */
export function isCodeAnswer(question: TypingQuestion): boolean {
  if (isCommandQuestion(question)) return true;
  return tokenize(question.answer).some((token) => token.type === "code" || token.type === "block");
}

/** Erkennt mathematische Formeln oder reine Zahlen (hier zählen 0 Tippfehler). */
export function isFormulaOrNumberAnswer(answer: string): boolean {
  const tokens = tokenize(answer);
  if (tokens.some((token) => token.type === "formula")) return true;
  const plain = unwrapInlineMarkup(answer).trim();
  return PURE_NUMBER_RE.test(plain) || FORMULA_CHARS_RE.test(plain);
}

/** Entfernt Klammerzusätze aus Prosa-Textteilen (nicht in Formeln $…$ oder Code `…`). */
export function stripParentheticals(text: string): string {
  const stripped = tokenize(text)
    .map((token) => {
      if (token.type === "image") return `![${token.alt}](${token.path})`;
      if (token.type === "block") return `\`\`\`${token.language}\n${token.text}\n\`\`\``;
      if (token.type === "code") return `\`${token.text}\``;
      if (token.type === "formula") return `$${token.text}$`;
      // Nur Prosa-Klammerzusätze nach Leerzeichen entfernen, keine mathematischen Klammern wie -(x - 3)
      return token.text.replace(/\s+\([^()]*\)/g, "");
    })
    .join("")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return stripped || text.trim();
}

/** Entpackt Inline-Code (`…`) und Inline-Formeln ($…$) zu eintippbarem Klartext. */
export function unwrapInlineMarkup(text: string): string {
  return tokenize(text)
    .map((token) => (token.type === "image" ? token.alt : token.text))
    .join("")
    .trim();
}

const collapseSpaces = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ");
const normalizeLenient = (value: string) => value.normalize("NFC").replace(/\s+/g, "").toLowerCase();

/** Levenshtein-Distanz auf Unicode-Codepoints (für 1-Tippfehler-Toleranz). */
export function levenshtein(a: string, b: string): number {
  const sa = [...a];
  const sb = [...b];
  if (sa.length === 0) return sb.length;
  if (sb.length === 0) return sa.length;
  if (Math.abs(sa.length - sb.length) > 1 && sa.length + sb.length > 80) {
    return Math.abs(sa.length - sb.length);
  }
  let prev = Array.from({ length: sb.length + 1 }, (_, i) => i);
  let curr = new Array<number>(sb.length + 1);
  for (let i = 1; i <= sa.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= sb.length; j++) {
      const cost = sa[i - 1] === sb[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[sb.length];
}

/**
 * Gemeinsame Tippantwort-Auswertung für Quiz und Ranked:
 * - Code/Befehle: Gross-/Kleinschreibung und Trennung zählen exakt (0 Tippfehler).
 * - Formeln/Zahlen: Leerzeichen und Gross-/Kleinschreibung egal, aber exakt (0 Tippfehler).
 * - Normale Wörter/Begriffe: Leerzeichen und Gross-/Kleinschreibung egal; mit `allowTypo`
 *   zählt ab 5 Zeichen 1 Tippfehler (Levenshtein-Distanz 1) als `"typo"`.
 */
export function evaluateTypingAnswer(
  question: TypingQuestion,
  given: string,
  options: TypingCompareOptions = {},
): TypingMatch {
  if (typeof given !== "string" || given.trim() === "") return "wrong";
  const strictCode = options.ignoreParentheticals
    ? isCodeAnswer(question)
    : isCommandQuestion(question);

  const candidates = options.ignoreParentheticals
    ? [...new Set([
        unwrapInlineMarkup(stripParentheticals(question.answer)),
        unwrapInlineMarkup(question.answer),
      ].filter(Boolean))]
    : [question.answer];

  if (strictCode) {
    const cleanGiven = collapseSpaces(given);
    return candidates.some((expected) => cleanGiven === collapseSpaces(expected))
      ? "exact"
      : "wrong";
  }

  const normGiven = normalizeLenient(given);
  if (candidates.some((expected) => normGiven === normalizeLenient(expected))) {
    return "exact";
  }

  if (options.allowTypo && !isFormulaOrNumberAnswer(question.answer)) {
    const cleanGiven = collapseSpaces(given).toLowerCase();
    for (const expected of candidates) {
      const cleanExpected = collapseSpaces(expected).toLowerCase();
      if ([...cleanExpected].length >= 5 && levenshtein(cleanGiven, cleanExpected) === 1) {
        return "typo";
      }
      const normExpected = normalizeLenient(expected);
      if ([...normExpected].length >= 5 && levenshtein(normGiven, normExpected) === 1) {
        return "typo";
      }
    }
  }

  return "wrong";
}

/**
 * Tippantworten:
 * - Bei Befehlen zählen Gross-/Kleinschreibung und Worttrennung (mehrfache Leerzeichen sind egal).
 * - Bei Formeln und Begriffen werden Leerzeichen sowie Gross-/Kleinschreibung ignoriert (z. B. «-x + 3» == «-x+3»).
 * Auswahlfragen zählen nur mit genau den richtigen Optionen.
 */
export function isCorrect(question: QuizQuestion, answer: Answer): boolean {
  if (question.type === "typing") {
    if (typeof answer !== "string" || answer.trim() === "") return false;
    return evaluateTypingAnswer(question, answer) === "exact";
  }
  return (
    Array.isArray(answer) &&
    answer.length === question.correct.length &&
    question.correct.every((index) => answer.includes(index))
  );
}

/** 1 Punkt pro richtige Antwort */
export const countPoints = (questions: QuizQuestion[], answers: Answer[]) =>
  questions.filter((question, i) => isCorrect(question, answers[i])).length;
