// Datenformat lernapp-v1, siehe AGENTS.md

export interface Card {
  id: string;
  front: string;
  back: string;
}

export interface TypingQuestion {
  id: string;
  type: "typing";
  question: string;
  answer: string;
}

export interface ChoiceQuestion {
  id: string;
  type: "choice";
  question: string;
  options: string[];
  correct: number[];
}

export type QuizQuestion = TypingQuestion | ChoiceQuestion;

export interface Chapter {
  format: "lernapp-v1";
  topic: string;
  subtopic: string;
  chapter: string;
  cards: Card[];
  quiz: QuizQuestion[];
  /** Relativer Pfad zu einer MP3- oder WAV-Datei im Datenordner */
  audio?: string;
  /** Optionaler Sprechtext als Fliesstext (3–5 Min., höchstens 8000 Zeichen) */
  script?: string;
  /** Optionale kurze Merksätze/Definitionen zum Abtippen (je höchstens 120 Zeichen) */
  typing?: string[];
}

export type ParseResult =
  | { ok: true; chapter: Chapter }
  | { ok: false; errors: string[] };

type JsonObject = Record<string, unknown>;

const OPTION_COUNT = 4;
const MAX_SCRIPT_CHARS = 8000;
const MAX_TYPING_CHARS = 120;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isAudioPath(value: unknown): boolean {
  return isText(value) && /^audio\/.+\.(mp3|wav)$/i.test(value) && !value.split(/[\\/]/).includes("..");
}

/** MIME-Typ eines Audios. Google AI Studio liefert WAV. */
export const audioType = (path: string) => (/\.wav$/i.test(path) ? "audio/wav" : "audio/mpeg");

/** Prüft eine Importdatei und sammelt alle Fehler, statt beim ersten abzubrechen. */
export function parseChapter(json: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(json.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, errors: ["Die Datei ist kein gültiges JSON."] };
  }
  if (!isObject(data)) {
    return { ok: false, errors: ["Die Datei enthält kein JSON-Objekt."] };
  }
  if (data.format !== "lernapp-v1") {
    return { ok: false, errors: ["„format“ muss „lernapp-v1“ sein."] };
  }

  const errors: string[] = [];
  const ids = new Set<string>();

  const requireTexts = (object: JsonObject, keys: string[], place: string) => {
    for (const key of keys) {
      if (!isText(object[key])) errors.push(`${place}: „${key}“ fehlt oder ist leer.`);
    }
  };

  const checkList = (key: string, check: (entry: JsonObject, place: string) => void) => {
    const list = data[key];
    if (!Array.isArray(list)) {
      errors.push(`Datei: „${key}“ muss eine Liste sein.`);
      return;
    }
    list.forEach((entry: unknown, index) => {
      const place = `${key}[${index}]`;
      if (!isObject(entry)) {
        errors.push(`${place}: kein JSON-Objekt.`);
        return;
      }
      requireTexts(entry, ["id"], place);
      if (isText(entry.id)) {
        if (ids.has(entry.id)) errors.push(`${place}: id „${entry.id}“ ist doppelt.`);
        ids.add(entry.id);
      }
      check(entry, place);
    });
  };

  requireTexts(data, ["topic", "subtopic", "chapter"], "Datei");
  if (data.audio !== undefined && !isAudioPath(data.audio)) {
    errors.push("Datei: „audio“ muss ein Pfad wie „audio/bash/grundbefehle.mp3“ sein.");
  }
  if (data.script !== undefined) {
    if (!isText(data.script)) {
      errors.push("Datei: „script“ muss ein nicht-leerer Text sein.");
    } else if ([...data.script].length > MAX_SCRIPT_CHARS) {
      errors.push(`Datei: „script“ darf höchstens ${MAX_SCRIPT_CHARS} Zeichen lang sein.`);
    }
  }
  if (data.typing !== undefined) {
    if (!Array.isArray(data.typing)) {
      errors.push("Datei: „typing“ muss eine Liste von Texten sein.");
    } else {
      data.typing.forEach((line: unknown, index) => {
        if (!isText(line)) {
          errors.push(`typing[${index}]: Zeile fehlt oder ist leer.`);
        } else if ([...line.trim()].length > MAX_TYPING_CHARS) {
          errors.push(`typing[${index}]: darf höchstens ${MAX_TYPING_CHARS} Zeichen lang sein.`);
        }
      });
    }
  }

  checkList("cards", (card, place) => requireTexts(card, ["front", "back"], place));

  checkList("quiz", (question, place) => {
    requireTexts(question, ["question"], place);
    if (question.type === "typing") {
      requireTexts(question, ["answer"], place);
    } else if (question.type === "choice") {
      checkChoice(question, place, errors);
    } else {
      errors.push(`${place}: „type“ muss „typing“ oder „choice“ sein.`);
    }
  });

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, chapter: data as unknown as Chapter };
}

function checkChoice(question: JsonObject, place: string, errors: string[]): void {
  const { options, correct } = question;
  if (!Array.isArray(options) || options.length !== OPTION_COUNT || !options.every(isText)) {
    errors.push(`${place}: „options“ braucht genau ${OPTION_COUNT} Texte.`);
  }
  const validIndex = (value: unknown) =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) < OPTION_COUNT;
  if (
    !Array.isArray(correct) ||
    correct.length === 0 ||
    !correct.every(validIndex) ||
    new Set(correct).size !== correct.length
  ) {
    errors.push(
      `${place}: „correct“ braucht mindestens einen Index von 0 bis ${OPTION_COUNT - 1}, ohne Wiederholung.`,
    );
  }
}
