// Editor für Karten, Quizfragen und Audio: „Thema erstellen“ und „Kapitel bearbeiten“.
// Beim Bearbeiten behält jede Karte und Frage ihre id, also auch den Fortschritt.
import { isValidAudioFile, newAudioPath } from "./audio-store.ts";
import { button, element, pageTitle } from "./dom.ts";
import { createFolderPicker } from "./folder-picker.ts";
import { parseChapter, type Card, type Chapter, type ChoiceQuestion, type QuizQuestion, type TypingQuestion } from "./format.ts";
import { t } from "./i18n.ts";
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

/** Entwürfe bleiben bis zum Speichern, damit beim Verlassen der Seite nichts verloren geht. */
let newDraft: Editor | null = null;
const drafts = new Map<string, Editor>();

export function showCreate(place: Place, onSaved: (chapter: Chapter) => void, back: () => void): void {
  newDraft ??= createEditor(place, null);
  newDraft.onSaved = onSaved;
  newDraft.picker.update(place.library().chapters, [], place.library().materials);
  showPage([pageTitle(t("editor.ownTopics"), t("editor.createTitle"), t("editor.hint")), newDraft.form], back, undefined, {
    rerender: () => {
      if (newDraft && !newDraft.changed) newDraft = null;
      showCreate(place, onSaved, back);
    },
  });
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
    element("p", t("editor.unsaved")),
    confirmControl(t("editor.discard"), t("editor.discardWarn"), async () => {
      drafts.delete(path);
      await showEdit(place, current, onSaved, back);
    }, { confirm: t("editor.discardConfirm"), done: "", failed: t("editor.discardFail") }),
  ], "bereich hinweis-box");
  showPage([
    pageTitle(formatPath(titles(current)), t("topic.editChapter"), t("editor.hint")),
    ...(resumed ? [unsaved] : []),
    editor.form,
  ], back, undefined, {
    rerender: () => {
      if (!editor.changed) drafts.delete(path);
      void showEdit(place, current, onSaved, back);
    },
  });
}

const same = (a: Chapter, b: Chapter) => JSON.stringify(a) === JSON.stringify(b);

function chapterAt(place: Place, path: string): Chapter | undefined {
  const { chapters, paths } = place.library();
  return chapters.find((chapter) => paths.get(chapter) === path);
}

function createEditor(place: Place, original: Original | null): Editor {
  const rows: Row[] = [];
  const picker = createFolderPicker(2);
  const name = textField(t("editor.chapterLabel"), original?.chapter.chapter);
  const list = element("div");
  const status = element("div", [], "fehler");
  status.role = "alert";
  const markChanged = () => (editor.changed = true);
  const audio = audioField(original?.chapter.audio, markChanged);

  const add = (row: Row) => {
    row.node.querySelector(".kopfzeile")!.append(confirmControl(
      t("editor.deleteRow", { noun: row.noun }),
      t("editor.deleteRowWarn", { noun: row.noun, onSave: t("editor.onSave") }),
      async () => {
        rows.splice(rows.indexOf(row), 1);
        row.node.remove();
        markChanged();
      },
      { confirm: t("library.deleteConfirm"), done: "", failed: t("library.deleteFail") },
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
    submit.textContent = t("common.saving"); // Grosse Audios brauchen einige Sekunden.
    try {
      await store(place, original, edited, file);
      if (original) drafts.delete(original.path);
      else newDraft = null;
      editor.onSaved(edited);
    } catch (error) {
      status.replaceChildren(element("p", String(error)));
    } finally {
      form.inert = false;
      submit.textContent = t("common.save");
    }
  }

  const submit = element("button", t("common.save"), "primaer");
  const form = element("form", [
    element("section", [
      element("h2", t("editor.whichFolder")),
      picker.node,
      element("div", [name.label], "felder"),
    ], "bereich"),
    audio.node,
    list,
    element("div", [
      button(t("editor.addCard"), () => addAndFocus(cardRow())),
      button(t("editor.addTyping"), () => addAndFocus(typingRow())),
      button(t("editor.addChoice"), () => addAndFocus(choiceRow())),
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
    throw t("editor.changedElsewhere");
  }
  if (place.library().chapters.some((other) => other !== current && samePlace(other, edited))) {
    throw t("editor.chapterExists");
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

/** Audio des Kapitels: hinzufügen, ersetzen oder entfernen. Gespeichert wird es mit dem Kapitel. */
function audioField(saved: string | undefined, onChange: () => void) {
  let path = saved;
  let file: File | null = null;
  const input = element("input");
  input.type = "file";
  input.accept = ".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav";
  input.hidden = true;
  input.ariaLabel = t("audio.pickAria");
  const body = element("div");
  input.addEventListener("change", () => {
    const chosen = input.files?.[0];
    if (!chosen) return;
    const valid = isValidAudioFile(chosen.name, chosen.size);
    if (valid) {
      file = chosen;
      onChange();
    }
    input.value = ""; // damit dieselbe Datei erneut gewählt werden kann
    show(valid ? "" : t("err.audioInvalid", { name: chosen.name }));
  });

  function show(error = ""): void {
    const exists = file !== null || path !== undefined;
    body.replaceChildren(
      element("p", file ? t("editor.audioNew", { name: file.name, onSave: t("editor.onSave") }) : (path?.split("/").pop() ?? t("editor.audioNone")), "hinweis"),
      element("p", error, "fehler"),
      element("div", [
        button(exists ? t("audio.replace") : t("editor.audioAdd"), () => input.click()),
        ...(exists ? [confirmControl(t("editor.audioRemove"), t("editor.audioRemoveWarn", { onSave: t("editor.onSave") }), async () => {
          file = null;
          path = undefined;
          onChange();
          show();
        }, { confirm: t("editor.audioRemoveConfirm"), done: "", failed: t("editor.audioRemoveFail") })] : []),
      ], "knoepfe"),
    );
  }
  show();
  return {
    node: element("section", [element("h2", t("mode.audio")), body, input], "bereich"),
    path: () => path,
    file: () => file,
  };
}

function findErrors(chapter: Chapter): string[] {
  if (chapter.cards.length + chapter.quiz.length === 0 && !chapter.audio) {
    return [t("editor.errEmpty")];
  }
  if (chapter.quiz.some((question) => question.type === "choice" && question.correct.length === 0)) {
    return [t("editor.errChoice")];
  }
  const result = parseChapter(JSON.stringify(chapter));
  // Leere Felder fängt schon der Browser ab, übrig bleiben solche nur mit Leerzeichen.
  return result.ok ? [] : [t("editor.errWhitespace"), ...result.errors];
}

const newId = () => OWN_ID_PREFIX + crypto.randomUUID();

function cardRow(card?: Card): Row {
  const id = card?.id ?? newId();
  const front = textArea(t("editor.front"), card?.front);
  const back = textArea(t("editor.back"), card?.back);
  return {
    node: rowNode(t("unit.card.one").replace(/^./, (c) => c.toUpperCase()), [element("div", [front.label, back.label], "felder")]),
    noun: t("editor.cardNoun"),
    read: () => ({ kind: "card", value: { ...card, id, front: front.read(), back: back.read() } }),
  };
}

function typingRow(saved?: TypingQuestion): Row {
  const id = saved?.id ?? newId();
  const question = textArea(t("unit.question.one").replace(/^./, (c) => c.toUpperCase()), saved?.question);
  const answer = textField(t("editor.typingAnswer"), saved?.answer);
  return {
    node: rowNode(t("editor.typingTitle"), [element("div", [question.label, answer.label], "felder")]),
    noun: t("editor.questionNoun"),
    read: () => ({
      kind: "quiz",
      value: { ...saved, id, type: "typing", question: question.read(), answer: answer.read() },
    }),
  };
}

function choiceRow(saved?: ChoiceQuestion): Row {
  const id = saved?.id ?? newId();
  const question = textArea(t("unit.question.one").replace(/^./, (c) => c.toUpperCase()), saved?.question);
  const options = [0, 1, 2, 3].map((index) => {
    const name = t("editor.optionLabel", { index: index + 1 });
    const correct = element("input");
    correct.type = "checkbox";
    correct.ariaLabel = t("editor.optionCorrectAria", { name });
    correct.checked = saved?.correct.includes(index) ?? false;
    const { input, read } = textField("", saved?.options[index]);
    input.ariaLabel = input.placeholder = name;
    return { correct, input, read };
  });
  return {
    node: rowNode(t("editor.choiceTitle"), [
      question.label,
      element("p", t("editor.checkCorrectHint"), "hinweis"),
      ...options.map(({ correct, input }) => element("div", [correct, input], "antwortzeile")),
    ]),
    noun: t("editor.questionNoun"),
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
