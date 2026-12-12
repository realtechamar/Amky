import { parseChapter, type ParseResult } from "./format.ts";

const input = document.querySelector<HTMLInputElement>("#datei")!;
const output = document.querySelector<HTMLElement>("#ergebnis")!;

// textContent statt innerHTML: Importdateien dürfen kein HTML einschleusen.
function element(tag: string, text: string, className = ""): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function show(result: ParseResult): void {
  if (!result.ok) {
    const list = document.createElement("ul");
    list.append(...result.errors.map((error) => element("li", error)));
    output.replaceChildren(element("h2", "Datei ist ungültig", "fehler"), list);
    return;
  }
  const { topic, subtopic, chapter, cards, quiz } = result.chapter;
  output.replaceChildren(
    element("h2", `${topic} › ${subtopic} › ${chapter}`),
    element("p", `Datei ist gültig. Karten: ${cards.length}, Quizfragen: ${quiz.length}`),
  );
}

input.addEventListener("change", async () => {
  const file = input.files?.[0];
  if (!file) return;
  try {
    show(parseChapter(await file.text()));
  } catch {
    show({ ok: false, errors: ["Die Datei konnte nicht gelesen werden."] });
  }
});
