// Editor für Karten, Quizfragen und Audio: „Thema erstellen“ und „Kapitel bearbeiten“.
// Beim Bearbeiten behält jede Karte und Frage ihre id, also auch den Fortschritt.
import { button, element, pageTitle } from "./dom.ts";
import { createFolderPicker } from "./folder-picker.ts";
import { parseChapter, type Card, type Chapter, type ChoiceQuestion, type QuizQuestion, type TypingQuestion } from "./format.ts";
import { formatPath, OWN_ID_PREFIX, samePlace, titles, unusedMedia } from "./library.ts";
import { confirmControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import { deleteMedia, saveChapter, saveMedia, updateChapter } from "./storage.ts";
import type { Place } from "./topic.ts";

type Entry = { kind: "card"; value: Card } | { kind: "quiz"; value: QuizQuestion };

interface Row {
  node: HTMLElement;
  /** Für den Löschknopf: „Karte“ oder „Frage“ */
  noun: string;
  read: () => Entry;
}

/** Das gespeicherte Kapitel, das bearbeitet wird, und seine Datei relativ zu `inhalte/` */
interface Original {
  chapter: Chapter;
  path: string;
}

interface Editor {
  form: HTMLFormElement;
  picker: ReturnType<typeof createFolderPicker>;
  original: Original | null;
  changed: boolean;
  onSaved: (chapter: Chapter) => void;
}

const HINT = "Code steht zwischen `…`, Formeln zwischen $…$. Dein Entwurf bleibt erhalten, bis du die App schliesst.";
const ON_SAVE = "Wirksam wird es erst mit „Speichern“.";

/** Entwürfe bleiben bis zum Speichern, damit beim Verlassen der Seite nichts verloren geht. */
let newDraft: Editor | null = null;
const drafts = new Map<string, Editor>();

export function showCreate(place: Place, onSaved: (chapter: Chapter) => void, back: () => void): void {
  newDraft ??= createEditor(place, null);
  newDraft.onSaved = onSaved;
  newDraft.picker.update(place.library().chapters, [], place.library().materials);
  showPage([pageTitle("Eigene Themen", "Thema erstellen", HINT), newDraft.form], back);
}

export async function showEdit(
  place: Place,
  chapter: Chapter,
  onSaved: (chapter: Chapter) => void,
  back: () => void,
): Promise<void> {
  const path = place.library().paths.get(chapter)!;
  await place.reload(); // Vielleicht hat die Synchronisation es inzwischen geändert.
  const current = chapterAt(place, path);
  if (!current) {
    place.home();
    return;
  }
  const draft = drafts.get(path);
  const resumed = draft?.changed && same(draft.original!.chapter, current) ? draft : null;
  const editor = resumed ?? createEditor(place, { chapter: current, path });
  drafts.set(path, editor);
  editor.onSaved = onSaved;
  editor.picker.update(place.library().chapters, resumed ? [] : titles(current), place.library().materials);

  const unsaved = element("section", [
    element("p", "Du hast dieses Kapitel schon bearbeitet, aber noch nicht gespeichert."),
    confirmControl("Änderungen verwerfen", "Alle Änderungen seit dem letzten Speichern gehen verloren.", async () => {
      drafts.delete(path);
      await showEdit(place, current, onSaved, back);
    }, { confirm: "Ja, verwerfen", done: "", failed: "Nicht verworfen" }),
  ], "bereich hinweis-box");
  showPage([
    pageTitle(formatPath(titles(current)), "Kapitel bearbeiten", HINT),
    ...(resumed ? [unsaved] : []),
    editor.form,
  ], back);
}

const same = (a: Chapter, b: Chapter) => JSON.stringify(a) === JSON.stringify(b);

function chapterAt(place: Place, path: string): Chapter | undefined {
  const { chapters, paths } = place.library();
  return chapters.find((chapter) => paths.get(chapter) === path);
}

function createEditor(place: Place, original: Original | null): Editor {
  const rows: Row[] = [];
  const picker = createFolderPicker(2);
  const name = textField("Kapitel", original?.chapter.chapter);
  const list = element("div");
  const status = element("div", [], "fehler");
  status.role = "alert";
  const markChanged = () => (editor.changed = true);
  const audio = audioField(original?.chapter.audio, markChanged);

  const add = (row: Row) => {
    row.node.querySelector(".kopfzeile")!.append(confirmControl(
      `${row.noun} löschen`,
      `Diese ${row.noun} löschen? ${ON_SAVE}`,
      async () => {
        rows.splice(rows.indexOf(row), 1);
        row.node.remove();
        markChanged();
      },
      { confirm: "Ja, löschen", done: "", failed: "Nicht gelöscht" },
    ));
    rows.push(row);
    list.append(row.node);
  };
  const addAndFocus = (row: Row) => {
    add(row);
    markChanged();
    row.node.querySelector<HTMLElement>(".feld")!.focus();
  };

  function read(): Chapter {
    const entries = rows.map((row) => row.read());
    const [topic, subtopic] = picker.read();
    return {
      ...original?.chapter,
      format: "lernapp-v1",
      topic,
      subtopic,
      chapter: name.read(),
      cards: entries.flatMap((entry) => (entry.kind === "card" ? [entry.value] : [])),
      quiz: entries.flatMap((entry) => (entry.kind === "quiz" ? [entry.value] : [])),
      audio: audio.path(),
    };
  }

  async function save(): Promise<void> {
    const edited = read();
    const file = audio.file();
    if (file) edited.audio = newAudioPath(edited, file.name);
    const errors = findErrors(edited);
    if (errors.length > 0) {
      status.replaceChildren(...errors.map((error) => element("p", error)));
      return;
    }
    status.replaceChildren();
    form.inert = true;
    submit.textContent = "Wird gespeichert …"; // Grosse Audios brauchen einige Sekunden.
    try {
      await store(place, original, edited, file);
      if (original) drafts.delete(original.path);
      else newDraft = null;
      editor.onSaved(edited);
    } catch (error) {
      status.replaceChildren(element("p", String(error)));
    } finally {
      form.inert = false;
      submit.textContent = "Speichern";
    }
  }

  const submit = element("button", "Speichern", "primaer");
  const form = element("form", [
    element("section", [
      element("h2", "In welchen Ordner?"),
      picker.node,
      element("div", [name.label], "felder"),
    ], "bereich"),
    audio.node,
    list,
    element("div", [
      button("Karte hinzufügen", () => addAndFocus(cardRow())),
      button("Tippfrage hinzufügen", () => addAndFocus(typingRow())),
      button("Auswahlfrage hinzufügen", () => addAndFocus(choiceRow())),
    ], "knoepfe"),
    element("div", [status, submit], "speicherleiste"),
  ], "erstellen");
  form.addEventListener("input", markChanged);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void save();
  });

  if (original) {
    original.chapter.cards.forEach((card) => add(cardRow(card)));
    original.chapter.quiz.forEach((question) =>
      add(question.type === "typing" ? typingRow(question) : choiceRow(question)));
  } else add(cardRow());
  const editor: Editor = { form, picker, original, changed: false, onSaved: () => {} };
  return editor;
}

async function store(place: Place, original: Original | null, edited: Chapter, file: File | null): Promise<void> {
  await place.reload();
  const current = original && chapterAt(place, original.path);
  if (original && !(current && same(current, original.chapter))) {
    throw "Das Kapitel wurde inzwischen geändert oder gelöscht, vielleicht auf einem anderen Gerät. " +
      "Kopiere dir deine Änderungen heraus und öffne es neu.";
  }
  if (place.library().chapters.some((other) => other !== current && samePlace(other, edited))) {
    throw "Dieses Kapitel gibt es in diesem Ordner schon. Wähle einen anderen Namen.";
  }

  if (file) await saveMedia(edited.audio!, file);
  try {
    if (original) await updateChapter(original.path, edited);
    else await saveChapter(edited, JSON.stringify(edited, null, 2), false);
  } catch (error) {
    if (file) await deleteMedia(edited.audio!).catch(() => {});
    throw error;
  }

  await place.reload();
  if (!original) return;
  // Gespeichert ist schon. Bleibt eine alte Datei liegen, stört das nicht.
  for (const path of unusedMedia(place.library(), [original.chapter], place.library().chapters)) {
    await deleteMedia(path).catch(() => {});
  }
}

/**
 * Immer ein neuer Name: Das alte Audio kann auch zu anderen Kapiteln gehören, und eine neue Fassung
 * der mitgelieferten Audios würde ein gleichnamiges eigenes überschreiben.
 */
function newAudioPath({ topic, chapter }: Chapter, fileName: string): string {
  const safe = (title: string) =>
    [...title.normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-")].slice(0, 40).join("").replace(/^-|-$/g, "") || "eigen";
  return `audio/${safe(topic)}/${safe(chapter)}-${crypto.randomUUID().slice(0, 8)}.${fileName.split(".").pop()!.toLowerCase()}`;
}

/** Audio des Kapitels: hinzufügen, ersetzen oder entfernen. Gespeichert wird es mit dem Kapitel. */
function audioField(saved: string | undefined, onChange: () => void) {
  let path = saved;
  let file: File | null = null;
  const input = element("input");
  input.type = "file";
  input.accept = ".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav";
  input.hidden = true;
  input.ariaLabel = "MP3- oder WAV-Datei wählen";
  const body = element("div");
  input.addEventListener("change", () => {
    const chosen = input.files?.[0];
    if (!chosen) return;
    const valid = /\.(mp3|wav)$/i.test(chosen.name) && chosen.size > 0;
    if (valid) {
      file = chosen;
      onChange();
    }
    input.value = ""; // damit dieselbe Datei erneut gewählt werden kann
    show(valid ? "" : `${chosen.name} ist keine MP3- oder WAV-Datei oder leer.`);
  });

  function show(error = ""): void {
    const exists = file !== null || path !== undefined;
    body.replaceChildren(
      element("p", file ? `Neu: ${file.name}. ${ON_SAVE}` : (path?.split("/").pop() ?? "Kein Audio vorhanden"), "hinweis"),
      element("p", error, "fehler"),
      element("div", [
        button(exists ? "Audio ersetzen" : "Audio hinzufügen", () => input.click()),
        ...(exists ? [confirmControl("Audio entfernen", `Audio entfernen? ${ON_SAVE}`, async () => {
          file = null;
          path = undefined;
          onChange();
          show();
        }, { confirm: "Ja, entfernen", done: "", failed: "Nicht entfernt" })] : []),
      ], "knoepfe"),
    );
  }
  show();
  return {
    node: element("section", [element("h2", "Audio"), body, input], "bereich"),
    path: () => path,
    file: () => file,
  };
}

function findErrors(chapter: Chapter): string[] {
  if (chapter.cards.length + chapter.quiz.length === 0 && !chapter.audio) {
    return ["Füge mindestens eine Karte oder Frage hinzu."];
  }
  if (chapter.quiz.some((question) => question.type === "choice" && question.correct.length === 0)) {
    return ["Kreuze bei jeder Auswahlfrage mindestens eine richtige Antwort an."];
  }
  const result = parseChapter(JSON.stringify(chapter));
  // Leere Felder fängt schon der Browser ab, übrig bleiben solche nur mit Leerzeichen.
  return result.ok ? [] : ["Ein Feld enthält nur Leerzeichen.", ...result.errors];
}

const newId = () => OWN_ID_PREFIX + crypto.randomUUID();

function cardRow(card?: Card): Row {
  const id = card?.id ?? newId();
  const front = textArea("Vorderseite", card?.front);
  const back = textArea("Rückseite (nur die Antwort)", card?.back);
  return {
    node: rowNode("Karte", [element("div", [front.label, back.label], "felder")]),
    noun: "Karte",
    read: () => ({ kind: "card", value: { ...card, id, front: front.read(), back: back.read() } }),
  };
}

function typingRow(saved?: TypingQuestion): Row {
  const id = saved?.id ?? newId();
  const question = textArea("Frage", saved?.question);
  const answer = textField("Antwort (zählt genau so, auch Gross-/Kleinschreibung)", saved?.answer);
  return {
    node: rowNode("Tippfrage", [element("div", [question.label, answer.label], "felder")]),
    noun: "Frage",
    read: () => ({
      kind: "quiz",
      value: { ...saved, id, type: "typing", question: question.read(), answer: answer.read() },
    }),
  };
}

function choiceRow(saved?: ChoiceQuestion): Row {
  const id = saved?.id ?? newId();
  const question = textArea("Frage", saved?.question);
  const options = [0, 1, 2, 3].map((index) => {
    const name = `Antwort ${index + 1}`;
    const correct = element("input");
    correct.type = "checkbox";
    correct.ariaLabel = `${name} ist richtig`;
    correct.checked = saved?.correct.includes(index) ?? false;
    const { input, read } = textField("", saved?.options[index]);
    input.ariaLabel = input.placeholder = name;
    return { correct, input, read };
  });
  return {
    node: rowNode("Auswahlfrage", [
      question.label,
      element("p", "Kreuze alle richtigen Antworten an.", "hinweis"),
      ...options.map(({ correct, input }) => element("div", [correct, input], "antwortzeile")),
    ]),
    noun: "Frage",
    read: () => ({
      kind: "quiz",
      value: {
        ...saved,
        id,
        type: "choice",
        question: question.read(),
        options: options.map(({ read }) => read()),
        correct: options.flatMap(({ correct }, i) => (correct.checked ? [i] : [])),
      },
    }),
  };
}

function rowNode(title: string, content: Node[]): HTMLElement {
  return element("section", [element("div", [element("h2", title)], "kopfzeile"), ...content], "bereich");
}

function textField(text: string, saved?: string) {
  const input = element("input", "", "feld");
  input.type = "text";
  input.autocomplete = "off";
  return field(text, input, saved);
}

function textArea(text: string, saved?: string) {
  const input = element("textarea", "", "feld");
  input.rows = 2;
  return field(text, input, saved);
}

function field<T extends HTMLInputElement | HTMLTextAreaElement>(text: string, input: T, saved = "") {
  input.required = true;
  input.value = saved;
  // Ein Feld kann Zeilenumbrüche verändern. Was niemand anfasst, bleibt Zeichen für Zeichen gleich.
  const shown = input.value;
  return {
    input,
    label: element("label", [text, input]),
    read: () => (saved && input.value === shown ? saved : input.value.trim()),
  };
}
