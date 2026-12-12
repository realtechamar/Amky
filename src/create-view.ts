// Thema von Hand erstellen: Karten und Quizfragen, gespeichert als lernapp-v1
import { button, element, pageTitle } from "./dom.ts";
import { parseChapter, type Card, type Chapter, type QuizQuestion } from "./format.ts";
import { foldersIn, OWN_ID_PREFIX } from "./library.ts";
import { showPage } from "./shell.ts";
import { loadChapter, saveChapter } from "./storage.ts";

type Entry = { kind: "card"; value: Card } | { kind: "quiz"; value: QuizQuestion };

interface Row {
  node: HTMLElement;
  read: () => Entry;
}

/** Bleibt bis zum Speichern erhalten, damit beim Verlassen der Seite nichts verloren geht. */
let draft: { form: HTMLFormElement; topics: HTMLDataListElement } | null = null;
let onSaved: (chapter: Chapter) => Promise<void>;

export function showCreate(
  chapters: Chapter[],
  saved: (chapter: Chapter) => Promise<void>,
  back: () => void,
): void {
  onSaved = saved;
  draft ??= createForm();
  draft.topics.replaceChildren(
    ...foldersIn(chapters, []).map(({ name }) => {
      const option = element("option");
      option.value = name;
      return option;
    }),
  );
  showPage([
    pageTitle("Eigene Themen", "Thema erstellen",
      "Code steht zwischen `…`, Formeln zwischen $…$. Dein Entwurf bleibt erhalten, bis du die App schliesst."),
    draft.form,
  ], back);
}

function createForm(): NonNullable<typeof draft> {
  const rows: Row[] = [];
  const topics = element("datalist");
  topics.id = "themen";
  const topic = textField("Thema");
  topic.input.setAttribute("list", topics.id);
  const subtopic = textField("Unterthema");
  const chapter = textField("Kapitel");
  const list = element("div");
  const status = element("div", [], "fehler");
  status.role = "alert";

  const add = (row: Row) => {
    const remove = button("Entfernen", () => {
      rows.splice(rows.indexOf(row), 1);
      row.node.remove();
    }, "link");
    row.node.querySelector(".kopfzeile")!.append(remove);
    rows.push(row);
    list.append(row.node);
  };
  const addAndFocus = (row: Row) => {
    add(row);
    row.node.querySelector<HTMLElement>(".feld")!.focus();
  };

  function read(): Chapter {
    const entries = rows.map((row) => row.read());
    return {
      format: "lernapp-v1",
      topic: topic.input.value.trim(),
      subtopic: subtopic.input.value.trim(),
      chapter: chapter.input.value.trim(),
      cards: entries.flatMap((entry) => (entry.kind === "card" ? [entry.value] : [])),
      quiz: entries.flatMap((entry) => (entry.kind === "quiz" ? [entry.value] : [])),
    };
  }

  async function save(): Promise<void> {
    const created = read();
    const errors = findErrors(created);
    if (errors.length > 0) {
      status.replaceChildren(...errors.map((error) => element("p", error)));
      return;
    }
    submit.disabled = true;
    try {
      if ((await loadChapter(created)) !== null) {
        throw "Dieses Kapitel gibt es schon. Wähle einen anderen Kapitelnamen.";
      }
      await saveChapter(created, JSON.stringify(created, null, 2), false);
      draft = null;
      await onSaved(created);
    } catch (error) {
      status.replaceChildren(element("p", String(error)));
    } finally {
      submit.disabled = false;
    }
  }

  const submit = element("button", "Speichern", "primaer");
  const form = element("form", [
    element("section", [
      element("div", [topic.label, subtopic.label, chapter.label], "felder"),
      topics,
    ], "bereich"),
    list,
    element("div", [
      button("Karte hinzufügen", () => addAndFocus(cardRow())),
      button("Tippfrage hinzufügen", () => addAndFocus(typingRow())),
      button("Auswahlfrage hinzufügen", () => addAndFocus(choiceRow())),
    ], "knoepfe"),
    status,
    element("div", [submit], "knoepfe"),
  ], "erstellen");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void save();
  });
  add(cardRow());
  return { form, topics };
}

function findErrors(chapter: Chapter): string[] {
  if (chapter.cards.length + chapter.quiz.length === 0) {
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

function cardRow(): Row {
  const id = newId();
  const front = textArea("Vorderseite");
  const back = textArea("Rückseite (nur die Antwort)");
  return {
    node: rowNode("Karte", [element("div", [front.label, back.label], "felder")]),
    read: () => ({
      kind: "card",
      value: { id, front: front.input.value.trim(), back: back.input.value.trim() },
    }),
  };
}

function typingRow(): Row {
  const id = newId();
  const question = textArea("Frage");
  const answer = textField("Antwort (zählt genau so, auch Gross-/Kleinschreibung)");
  return {
    node: rowNode("Tippfrage", [element("div", [question.label, answer.label], "felder")]),
    read: () => ({
      kind: "quiz",
      value: {
        id,
        type: "typing",
        question: question.input.value.trim(),
        answer: answer.input.value.trim(),
      },
    }),
  };
}

function choiceRow(): Row {
  const id = newId();
  const question = textArea("Frage");
  const options = [1, 2, 3, 4].map((number) => {
    const correct = element("input");
    correct.type = "checkbox";
    correct.ariaLabel = `Antwort ${number} ist richtig`;
    const text = element("input", "", "feld");
    text.type = "text";
    text.required = true;
    text.autocomplete = "off";
    text.ariaLabel = `Antwort ${number}`;
    text.placeholder = `Antwort ${number}`;
    return { correct, text };
  });
  return {
    node: rowNode("Auswahlfrage", [
      question.label,
      element("p", "Kreuze alle richtigen Antworten an.", "hinweis"),
      ...options.map(({ correct, text }) => element("div", [correct, text], "antwortzeile")),
    ]),
    read: () => ({
      kind: "quiz",
      value: {
        id,
        type: "choice",
        question: question.input.value.trim(),
        options: options.map(({ text }) => text.value.trim()),
        correct: options.flatMap(({ correct }, i) => (correct.checked ? [i] : [])),
      },
    }),
  };
}

function rowNode(title: string, content: Node[]): HTMLElement {
  return element("section", [element("div", [element("h2", title)], "kopfzeile"), ...content], "bereich");
}

function textField(text: string) {
  const input = element("input", "", "feld");
  input.type = "text";
  input.autocomplete = "off";
  input.required = true;
  return { input, label: element("label", [text, input]) };
}

function textArea(text: string) {
  const input = element("textarea", "", "feld");
  input.rows = 2;
  input.required = true;
  return { input, label: element("label", [text, input]) };
}
