// Zeigt Kartentexte mit Code, Formeln und Bildern an
import hljs from "highlight.js/lib/common";
import powershell from "highlight.js/lib/languages/powershell";
import katex from "katex";
import { element } from "./dom.ts";
import { readMedia } from "./storage.ts";
import { tokenize, type Token } from "./text.ts";

hljs.registerLanguage("powershell", powershell);

const IMAGE_TYPES: Record<string, string> = { svg: "image/svg+xml", jpg: "image/jpeg" };

export function richText(text: string, className = ""): HTMLElement {
  return element("div", tokenize(text).map(renderToken), `inhalt ${className}`.trim());
}

function renderToken(token: Token): Node {
  switch (token.type) {
    case "text":
      return document.createTextNode(token.text);
    case "code":
      return element("code", token.text);
    case "block": {
      const code = element("code", token.text);
      if (hljs.getLanguage(token.language)) {
        // highlight.js maskiert HTML im Code selbst.
        code.innerHTML = hljs.highlight(token.text, { language: token.language }).value;
      }
      return element("pre", [code]);
    }
    case "formula": {
      const node = element("span");
      katex.render(token.text, node, { throwOnError: false });
      return node;
    }
    case "image":
      return image(token.path, token.alt);
  }
}

function image(path: string, alt: string): HTMLElement {
  const frame = element("span");
  readMedia(path).then(
    (bytes) => {
      const extension = path.split(".").pop()!.toLowerCase();
      const type = IMAGE_TYPES[extension] ?? `image/${extension}`;
      const url = URL.createObjectURL(new Blob([bytes], { type }));
      const node = element("img");
      node.alt = alt || path;
      node.onload = node.onerror = () => URL.revokeObjectURL(url);
      node.src = url;
      frame.append(node);
    },
    () => frame.append(element("span", `Bild fehlt: ${path}`, "fehler")),
  );
  return frame;
}
