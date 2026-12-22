// Zeigt Kartentexte mit Code, Formeln und Bildern an.
// highlight.js und katex werden erst geladen, wenn wirklich ein Codeblock oder eine Formel vorkommt (spart RAM & Startzeit).
import { element } from "./dom.ts";
import { t } from "./i18n.ts";
import { readMedia } from "./storage.ts";
import { tokenize, type Token } from "./text.ts";

const IMAGE_TYPES: Record<string, string> = { svg: "image/svg+xml", jpg: "image/jpeg" };

let hljsPromise: Promise<typeof import("highlight.js/lib/common").default> | null = null;
let katexPromise: Promise<typeof import("katex").default> | null = null;

function loadHljs() {
  hljsPromise ??= Promise.all([
    import("highlight.js/lib/common"),
    import("highlight.js/lib/languages/powershell"),
  ]).then(([{ default: hljs }, { default: powershell }]) => {
    hljs.registerLanguage("powershell", powershell);
    return hljs;
  });
  return hljsPromise;
}

function loadKatex() {
  katexPromise ??= import("katex").then(({ default: katex }) => katex);
  return katexPromise;
}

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
      if (token.language) {
        void loadHljs().then((hljs) => {
          if (hljs.getLanguage(token.language)) {
            // highlight.js maskiert HTML im Code selbst.
            code.innerHTML = hljs.highlight(token.text, { language: token.language }).value;
          }
        });
      }
      return element("pre", [code]);
    }
    case "formula": {
      const node = element("span", token.text);
      void loadKatex().then((katex) => {
        katex.render(token.text, node, { throwOnError: false });
      });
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
    () => frame.append(element("span", t("err.imageMissing", { path }), "fehler")),
  );
  return frame;
}
