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
