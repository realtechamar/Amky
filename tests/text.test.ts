import assert from "node:assert/strict";
import { test } from "node:test";
import { tokenize } from "../src/text.ts";

const text = (text: string) => ({ type: "text", text });

test("Code, Formel und Text werden getrennt", () => {
  assert.deepEqual(tokenize("Nutze `ls -a` und $x^2$."), [
    text("Nutze "),
    { type: "code", text: "ls -a" },
    text(" und "),
    { type: "formula", text: "x^2" },
    text("."),
  ]);
});

test("Dollarzeichen in Code und Beträgen sind keine Formel", () => {
  assert.deepEqual(tokenize("`echo $HOME $PATH`"), [{ type: "code", text: "echo $HOME $PATH" }]);
  assert.deepEqual(tokenize("5 $ und 6 $"), [text("5 $ und 6 $")]);
  assert.deepEqual(tokenize("$5 und $6"), [text("$5 und $6")]);
});

test("Codeblock mit und ohne Sprache", () => {
  assert.deepEqual(tokenize("```bash\necho `date`\n```"), [
    { type: "block", text: "echo `date`", language: "bash" },
  ]);
  assert.deepEqual(tokenize("```\na\nb\n```"), [{ type: "block", text: "a\nb", language: "" }]);
});

test("doppelte Backticks erlauben Backticks im Code", () => {
  assert.deepEqual(tokenize("`` `date` ``"), [{ type: "code", text: "`date`" }]);
});

test("Bilder als Markdown oder als blosser Pfad", () => {
  assert.deepEqual(tokenize("![Netz](bilder/mein netz.png)"), [
    { type: "image", path: "bilder/mein netz.png", alt: "Netz" },
  ]);
  assert.deepEqual(tokenize("Siehe bilder/übersicht.png"), [
    text("Siehe "),
    { type: "image", path: "bilder/übersicht.png", alt: "" },
  ]);
});

test("Pfad-Ausbrüche in Bildpfaden werden nicht als Bild erkannt", () => {
  assert.deepEqual(tokenize("![Test](bilder/../fortschritt/a.png)"), [
    text("![Test](bilder/../fortschritt/a.png)"),
  ]);
  assert.deepEqual(tokenize("bilder/../geheim.png"), [
    text("bilder/../geheim.png"),
  ]);
});
