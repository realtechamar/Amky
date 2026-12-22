// Auswahl eines Ordners: ein bestehendes Thema und Unterthema oder ein neuer Ordner
import { element } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { t } from "./i18n.ts";
import { foldersIn, sameName } from "./library.ts";
import type { MaterialItem } from "./material.ts";

const NEW = "neu";

interface Level {
  node: HTMLElement;
  /** Name des gewählten oder neuen Ordners, leer = noch nichts gewählt */
  read: () => string;
  /** Setzt die Auswahlliste neu. Die Wahl bleibt, wenn es sie noch gibt. */
  update: (names: string[]) => void;
  /** Wählt diesen Ordner vor. Gibt es ihn noch nicht, steht er als neuer Ordner da. */
  choose: (folder: string) => void;
}

function level(label: string, onChange: () => void): Level {
  const select = element("select", "", "feld");
  select.required = true;
  select.ariaLabel = label;
  const name = element("input", "", "feld");
  name.type = "text";
  name.autocomplete = "off";
  name.placeholder = t("picker.newPlaceholder", { label });
  name.ariaLabel = name.placeholder;
  let folders: string[] = [];

  const showName = () => {
    name.hidden = select.value !== NEW;
    name.required = !name.hidden;
  };
  select.addEventListener("change", () => {
    showName();
    if (!name.hidden) name.focus();
    onChange();
  });
  name.addEventListener("input", onChange);

  return {
    node: element("div", [element("label", [label, select]), name]),
    read: () => {
      if (select.value !== NEW) return folders[Number(select.value)] ?? "";
      const typed = name.value.trim();
      // „bash“ und „Bash“ wären unter Windows derselbe Ordner.
      return folders.find((folder) => sameName(folder, typed)) ?? typed;
    },
    update: (names) => {
      const chosen = select.value === NEW ? (name.value.trim() && NEW) : folders[Number(select.value || NaN)];
      folders = names;
      const option = (text: string, value: string) => {
        const node = element("option", text);
        node.value = value;
        return node;
      };
      select.replaceChildren(
        option(t("picker.pleaseChoose"), ""),
        ...names.map((folder, i) => option(folder, String(i))),
        option(t("picker.newFolder"), NEW),
      );
      const index = names.indexOf(chosen ?? "");
      select.value = names.length === 0 || chosen === NEW ? NEW : index < 0 ? "" : String(index);
      showName();
    },
    choose: (folder) => {
      const index = folders.findIndex((existing) => sameName(existing, folder));
      select.value = index < 0 ? NEW : String(index);
      if (index < 0) name.value = folder;
      showName();
    },
  };
}

/** `depth` 1 = nur das Thema, 2 = Thema und Unterthema */
export function createFolderPicker(depth: 1 | 2) {
  let chapters: Chapter[] = [];
  let materials: readonly MaterialItem[] = [];
  const names = (path: string[]) => foldersIn(chapters, path, materials).map((folder) => folder.name);
  const updateSubtopics = () => subtopic.update(topic.read() ? names([topic.read()]) : []);
  const topic = level(t("search.level0"), updateSubtopics);
  const subtopic = level(t("search.level1"), () => {});
  return {
    node: element("div", depth === 1 ? [topic.node] : [topic.node, subtopic.node], "felder"),
    /** [Thema] oder [Thema, Unterthema] */
    read: () => (depth === 1 ? [topic.read()] : [topic.read(), subtopic.read()]),
    /** `preset`: [Thema, Unterthema], das vorausgewählt ist */
    update: (current: Chapter[], preset: string[] = [], currentMaterials: readonly MaterialItem[] = []) => {
      chapters = current;
      materials = currentMaterials;
      topic.update(names([]));
      if (preset[0]) topic.choose(preset[0]);
      updateSubtopics();
      if (preset[1]) subtopic.choose(preset[1]);
    },
  };
}
