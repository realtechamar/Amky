// Themen, Unterthemen und Kapitel verschieben, umbenennen und löschen. Kapitel ändert der Editor.
// Beim Verschieben und Umbenennen bleiben die ids, also auch der Fortschritt.
import { element, pageTitle } from "./dom.ts";
import { createFolderPicker } from "./folder-picker.ts";
import { t, tPlural } from "./i18n.ts";
import {
  chaptersIn, CHAPTER_DEPTH, formatPath, foldersIn, sameName, samePlace, titles, unusedMedia, type Folder,
} from "./library.ts";
import { materialsAt, materialsUnder, relocateMaterials, unusedMaterialFiles } from "./material.ts";
import { confirmControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import { deleteChapter, deleteMaterial, deleteMedia, moveChapter, saveMaterial } from "./storage.ts";
import type { Place } from "./topic.ts";

const isChapter = (folder: Folder) => folder.path.length === CHAPTER_DEPTH;

/**
 * Gibt jedem Kapitel des Ordners einen neuen Pfad, entweder allen oder keinem: Nach einem Fehler
 * kommt zurück, was schon verschoben ist.
 */
async function relocate(place: Place, folder: Folder, newPath: string[]): Promise<void> {
  const { chapters, paths, materials } = place.library();
  // Frisch geholt: Nach einem gescheiterten Versuch ist die Bibliothek neu geladen.
  const own = chaptersIn(chapters, folder.path);
  const ownMaterials = materialsUnder(materials, folder.path);
  const movedMaterials = relocateMaterials(materials, folder.path, newPath);
  const moves = own.map((chapter) => {
    const [topic, subtopic, name] = [...newPath, ...titles(chapter).slice(newPath.length)];
    return { chapter, to: { topic, subtopic, chapter: name } };
  });
  for (const { to } of moves) {
    const taken = chapters.some((other) => !own.includes(other) && samePlace(other, to));
    if (taken) throw t("manage.alreadyExists", { path: formatPath(titles(to)) });
  }
  const done: typeof moves = [];
  const doneMaterials: typeof ownMaterials = [];
  try {
    for (const move of moves) {
      await moveChapter(paths.get(move.chapter)!, move.to);
      done.push(move);
    }
    for (let i = 0; i < movedMaterials.length; i++) {
      await saveMaterial(movedMaterials[i].id, JSON.stringify(movedMaterials[i], null, 2));
      doneMaterials.push(ownMaterials[i]);
    }
  } catch (error) {
    await place.reload();
    const now = place.library();
    for (const { chapter, to } of done) {
      const moved = now.chapters.find((other) => samePlace(other, to));
      if (moved) await moveChapter(now.paths.get(moved)!, chapter);
    }
    for (const original of doneMaterials) {
      await saveMaterial(original.id, JSON.stringify(original, null, 2)).catch(() => {});
    }
    throw error;
  } finally {
    await place.reload();
  }
}

/** Seite mit einem Feld oder einer Auswahl und einem Knopf. `save` gibt den neuen Pfad zurück. */
function showForm(
  title: HTMLElement,
  heading: string,
  field: HTMLElement,
  label: string,
  save: () => Promise<string[]>,
  back: () => void,
  onSaved: (path: string[]) => void,
  rerender?: () => void,
): void {
  const status = element("div", [], "fehler");
  status.role = "alert";
  const submit = element("button", label, "primaer");
  const form = element("form", [
    element("section", [element("h2", heading), field], "bereich"),
    status,
    element("div", [submit], "knoepfe"),
  ], "erstellen");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
      onSaved(await save());
    } catch (error) {
      status.replaceChildren(element("p", String(error)));
    } finally {
      submit.disabled = false;
    }
  });
  showPage([title, form], back, undefined, { rerender });
}

export function showMove(
  place: Place,
  folder: Folder,
  back: () => void,
  onMoved: (path: string[]) => void,
): void {
  const picker = createFolderPicker(isChapter(folder) ? 2 : 1);
  picker.update(place.library().chapters, [], place.library().materials);
  showForm(
    pageTitle(formatPath(folder.path), t("editor.whichFolder"), isChapter(folder)
      ? t("manage.moveChapterHint")
      : t("manage.moveSubHint", { count: tPlural(folder.chapters.length, "unit.chapterDat.one", "unit.chapterDat.many") })),
    t("manage.newPlace"),
    picker.node,
    t("common.move"),
    async () => {
      const target = picker.read();
      if (target.some((name) => !name)) throw t("manage.errFolderName");
      const path = [...target, ...folder.path.slice(target.length)];
      if (formatPath(path) === formatPath(folder.path)) {
        throw t("manage.errSameFolder");
      }
      await relocate(place, folder, path);
      return path;
    },
    back,
    onMoved,
    () => showMove(place, folder, back, onMoved),
  );
}

/** Ein Thema oder Unterthema hat nur einen Namen. */
export function showRename(
  place: Place,
  folder: Folder,
  back: () => void,
  onRenamed: (path: string[]) => void,
): void {
  const input = element("input", "", "feld");
  input.type = "text";
  input.autocomplete = "off";
  input.required = true;
  input.value = folder.name;
  const parent = folder.path.slice(0, -1);
  showForm(
    pageTitle(formatPath(folder.path), folder.path.length === 1 ? t("manage.editTopic") : t("manage.editSubtopic"),
      t("manage.renameHint")),
    t("manage.nameLabel"),
    element("label", [t("manage.nameLabel"), input]),
    t("common.save"),
    async () => {
      const name = input.value.trim();
      if (!name) throw t("manage.errName");
      const path = [...parent, name];
      if (name === folder.name) return path;
      const taken = foldersIn(place.library().chapters, parent, place.library().materials)
        .some((other) => other.name !== folder.name && sameName(other.name, name));
      if (taken) {
        throw t("manage.nameTaken", {
          name,
          inParent: parent.length > 0 ? t("manage.inParent", { parent: formatPath(parent) }) : "",
        });
      }
      await relocate(place, folder, path);
      return path;
    },
    back,
    onRenamed,
    () => showRename(place, folder, back, onRenamed),
  );
  input.select();
}

/** Knopf „Löschen“ mit Bestätigung. Danach geht es in den Ordner darüber, falls es ihn noch gibt. */
export function deleteControl(place: Place, folder: Folder, back: () => void): HTMLElement {
  const { chapters, materials } = place.library();
  const media = unusedMedia(place.library(), folder.chapters,
    chapters.filter((chapter) => !folder.chapters.includes(chapter)));
  const ownMaterials = isChapter(folder) ? [] : materialsUnder(materials, folder.path);
  const count = (key: "cards" | "quiz") => folder.chapters.reduce((sum, chapter) => sum + chapter[key].length, 0);
  const content = [
    ...(isChapter(folder) ? [] : [tPlural(folder.chapters.length, "unit.chapter.one", "unit.chapter.many")]),
    tPlural(count("cards"), "unit.card.one", "unit.card.many"),
    tPlural(count("quiz"), "unit.quiz.one", "unit.quiz.many"),
    ...(media.length > 0 ? [tPlural(media.length, "unit.media.one", "unit.media.many")] : []),
    ...(ownMaterials.length > 0 ? [tPlural(ownMaterials.length, "unit.material.one", "unit.material.many")] : []),
  ];
  return confirmControl(
    t("common.delete"),
    t("manage.deleteWarn", { path: formatPath(folder.path), content: content.join(", ") }),
    async () => {
      const { chapters, paths, materials } = place.library();
      const doomed = isChapter(folder) ? [] : materialsUnder(materials, folder.path);
      const doomedFiles = unusedMaterialFiles(doomed, materials.filter((item) => !doomed.includes(item)));
      try {
        for (const chapter of chaptersIn(chapters, folder.path)) await deleteChapter(paths.get(chapter)!);
        for (const path of media) await deleteMedia(path);
        for (const item of doomed) await deleteMaterial(item.id);
        for (const file of doomedFiles) await deleteMedia(file);
      } finally {
        await place.reload();
      }
      const parent = folder.path.slice(0, -1);
      const rest = foldersIn(place.library().chapters, parent, place.library().materials);
      const hasParentMaterial = parent.length > 0 && materialsAt(place.library().materials, parent).length > 0;
      if (rest.length > 0 || hasParentMaterial) back();
      else place.home();
    },
    { confirm: t("library.deleteConfirm"), done: "", failed: t("manage.deletePartialFail") },
  );
}
