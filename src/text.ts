// Zerlegt Kartentexte in Code, Formeln, Bilder und normalen Text

export type Token =
  | { type: "text" | "code" | "formula"; text: string }
  | { type: "block"; text: string; language: string }
  | { type: "image"; path: string; alt: string };

// Die Reihenfolge zählt: In Code sind $ und Bildpfade normaler Text.
// Formeln wie bei Pandoc: kein Leerzeichen innen neben $, keine Ziffer danach („5$ und 6$“).
const PATTERN = new RegExp(
  [
    /```(?<language>[\w+#-]*)[ \t]*\r?\n(?<block>[\s\S]*?)\r?\n?```/u,
    /(?<ticks>`+)(?<code>[\s\S]*?[^`])\k<ticks>(?!`)/u,
    /!\[(?<alt>[^\]]*)\]\((?<image>bilder\/[^)]+)\)/u,
    /(?<path>bilder\/[\p{L}\d_.\/-]+\.(?:png|jpe?g|gif|webp|svg))/u,
    /(?<!\\)\$(?<formula>[^\s$](?:[^$]*[^\s$\\])?)\$(?!\d)/u,
  ]
    .map((part) => part.source)
    .join("|"),
  "gu",
);

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of text.matchAll(PATTERN)) {
    if (match.index > end) tokens.push({ type: "text", text: text.slice(end, match.index) });
    end = match.index + match[0].length;
    const { language, block, code, alt, image, path, formula } = match.groups!;
    if (block !== undefined) tokens.push({ type: "block", text: block, language });
    else if (code !== undefined) tokens.push({ type: "code", text: trimCode(code) });
    else if (formula !== undefined) tokens.push({ type: "formula", text: formula });
    else {
      const target = image ?? path;
      if (isSafeImagePath(target)) tokens.push({ type: "image", path: target, alt: alt ?? "" });
      else tokens.push({ type: "text", text: match[0] });
    }
  }
  if (end < text.length) tokens.push({ type: "text", text: text.slice(end) });
  return tokens;
}

function isSafeImagePath(target: string): boolean {
  if (!target.startsWith("bilder/") || target.includes("\\")) return false;
  const parts = target.split("/");
  return parts.length >= 2 && parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

/** Markdown: `` `ls` `` darf innen je ein Leerzeichen haben, das nicht zum Code gehört. */
function trimCode(code: string): string {
  return /^ .*[^ ].* $/s.test(code) ? code.slice(1, -1) : code;
}
