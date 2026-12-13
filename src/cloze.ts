// Minispiel Lückentext: erstellt Lücken aus bestehenden Lernkarten, ohne Formeln/Bilder zu zerstören
import type { Card } from "./format.ts";
import { shuffle } from "./ranked.ts";
import { tokenize } from "./text.ts";

export interface ClozeItem {
  cardId: string;
  prompt: string;
  /** Text vor der Lücke (Markdown/Text wie im Original) */
  before: string;
  /** Text nach der Lücke */
  after: string;
  /** Gesuchtes Wort bzw. gesuchter Code-Teil */
  missing: string;
  /** Code-Lücken prüfen Gross-/Kleinschreibung exakt, Text-Lücken sind toleranter */
  isCode: boolean;
  fullBack: string;
}

const STOPWORDS = new Set([
  "aber", "alle", "alles", "also", "auch", "beim", "dann", "dass", "dein", "deine", "deinem",
  "deinen", "deiner", "diese", "diesem", "diesen", "dieser", "dieses", "doch", "durch", "eine",
  "einem", "einen", "einer", "eines", "für", "gibt", "haben", "hier", "ihre", "ihrem", "ihren",
  "ihrer", "immer", "kann", "kein", "keine", "macht", "mehr", "mein", "meine", "nach", "nicht",
  "noch", "oder", "ohne", "sehr", "sein", "seine", "sich", "sind", "über", "unter", "vom", "was",
  "weil", "wenn", "werden", "wird", "wirst", "with", "that", "this", "from", "have", "into",
  "they", "them", "then", "than", "when", "what", "which", "your",
]);

interface Candidate {
  before: string;
  after: string;
  missing: string;
  isCode: boolean;
  priority: number;
}

/** Erstellt aus einer Lernkarte eine Lückentext-Aufgabe (null, wenn kein geeignetes Wort existiert). */
export function createClozeItem(
  card: Card,
  random: () => number = Math.random,
): ClozeItem | null {
  const tokens = tokenize(card.back);
  const rawParts = tokens.map(serializeToken);
  const candidates: Candidate[] = [];

  tokens.forEach((token, index) => {
    const prefix = rawParts.slice(0, index).join("");
    const suffix = rawParts.slice(index + 1).join("");

    if (token.type === "code") {
      const parts = token.text.trim().split(/\s+/).filter(Boolean);
      if (parts.length > 1) {
        // Bei Befehlen mit Argumenten (z. B. `claude --continue`, `ls -a`) ein sinnvolles Stück ausblenden
        const targetIndex = parts.length - 1;
        const missing = parts[targetIndex];
        const beforeParts = parts.slice(0, targetIndex).join(" ");
        const afterParts = parts.slice(targetIndex + 1).join(" ");
        candidates.push({
          before: prefix + (beforeParts ? `\`${beforeParts}\` ` : ""),
          after: (afterParts ? ` \`${afterParts}\`` : "") + suffix,
          missing,
          isCode: true,
          priority: 3,
        });
      } else if (parts.length === 1) {
        candidates.push({
          before: prefix,
          after: suffix,
          missing: parts[0],
          isCode: true,
          priority: 3,
        });
      }
      return;
    }

    if (token.type === "text") {
      for (const match of token.text.matchAll(/[\p{L}\p{N}_-]+/gu)) {
        const word = match[0];
        const start = match.index;
        const end = start + word.length;
        const lower = word.toLowerCase();
        const isContentWord = word.length >= 4 && !STOPWORDS.has(lower);
        candidates.push({
          before: prefix + token.text.slice(0, start),
          after: token.text.slice(end) + suffix,
          missing: word,
          isCode: false,
          priority: isContentWord ? 2 : 1,
        });
      }
    }
  });

  if (candidates.length === 0) return null;
  const maxPriority = Math.max(...candidates.map((c) => c.priority));
  const best = candidates.filter((c) => c.priority === maxPriority);
  // Bei normalen Textwörtern eher aussagekräftige (längere) Wörter bevorzugen
  const pool =
    maxPriority === 2
      ? [...best].sort((a, b) => b.missing.length - a.missing.length).slice(0, Math.min(3, best.length))
      : best;
  const chosen = pool[Math.floor(random() * pool.length)];

  return {
    cardId: card.id,
    prompt: card.front,
    before: chosen.before,
    after: chosen.after,
    missing: chosen.missing,
    isCode: chosen.isCode,
    fullBack: card.back,
  };
}

/** Erzeugt eine gemischte Liste aus Lückentext-Aufgaben für alle passenden Karten. */
export function buildClozeItems(
  cards: readonly Card[],
  random: () => number = Math.random,
): ClozeItem[] {
  return shuffle(cards, random)
    .map((card) => createClozeItem(card, random))
    .filter((item): item is ClozeItem => item !== null);
}

/** Code-Lücken verlangen exakte Schreibweise, Text-Lücken ignorieren Gross-/Kleinschreibung. */
export function checkClozeAnswer(item: ClozeItem, given: string): boolean {
  const clean = given.trim();
  if (!clean) return false;
  return item.isCode
    ? clean === item.missing
    : clean.toLowerCase() === item.missing.toLowerCase();
}

/** Dezenter Tipp: Anfangsbuchstabe und Zeichenanzahl, z. B. „B _ _ _ _ _ _ (7 Zeichen)“. */
export function clozeHint(missing: string): string {
  const chars = [...missing];
  if (chars.length <= 1) return "1 Zeichen";
  return `${chars[0]} ${"_ ".repeat(chars.length - 1).trim()} (${chars.length} Zeichen)`;
}

function serializeToken(token: ReturnType<typeof tokenize>[number]): string {
  switch (token.type) {
    case "text":
      return token.text;
    case "code":
      return `\`${token.text}\``;
    case "block":
      return `\`\`\`${token.language}\n${token.text}\n\`\`\``;
    case "formula":
      return `$${token.text}$`;
    case "image":
      return token.alt ? `![${token.alt}](${token.path})` : token.path;
  }
}
