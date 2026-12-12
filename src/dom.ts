// Kleine Helfer zum Aufbauen der Oberfläche.
// textContent statt innerHTML: Importdateien dürfen kein HTML einschleusen.

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  content: string | (string | Node)[] = [],
  className = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (typeof content === "string") node.textContent = content;
  else node.append(...content);
  if (className) node.className = className;
  return node;
}

export function button(text: string, onClick: () => void, className = ""): HTMLButtonElement {
  const node = element("button", text, className);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

/** Seitentitel: klein, wo man ist, gross die Frage, darunter ein Hinweis */
export function pageTitle(place: string, title: string, hint = ""): HTMLElement {
  return element("div", [
    element("p", place, "ort"),
    element("h1", title),
    ...(hint ? [element("p", hint, "unterzeile")] : []),
  ], "seitentitel");
}

/** Grosse Auswahlkarte. Ohne Inhalt ausgegraut, nicht versteckt (AGENTS.md). */
export function choice(title: string, text: string, onClick: () => void, enabled = true): HTMLButtonElement {
  const node = button("", onClick, "wahl");
  node.append(element("span", title, "wahl-titel"), element("span", text));
  node.disabled = !enabled;
  return node;
}

export const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;
