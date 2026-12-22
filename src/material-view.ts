// Material-Bereich auf Themen- und Unterthemen-Seiten: Dateien, Links und Notizen/Quellen
import { button, element, pageTitle } from "./dom.ts";
import { t, type TranslationKey } from "./i18n.ts";
import { checkMaterialFileLimit } from "./limits.ts";
import { formatPath } from "./library.ts";
import {
  isAllowedMaterialFile,
  isSafeUrl,
  MATERIAL_FORMAT,
  materialsAt,
  newMaterialFilePath,
  newMaterialId,
  unusedMaterialFiles,
  type MaterialItem,
  type MaterialKind,
} from "./material.ts";
import { confirmControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import { deleteMaterial, deleteMedia, openExternalUrl, openMaterialFile, saveMaterial, saveMedia } from "./storage.ts";
import type { Place } from "./topic.ts";

const KIND_KEYS: Record<MaterialKind, TranslationKey> = {
  file: "material.kind.file",
  link: "material.kind.link",
  note: "material.kind.note",
};

/** Rechter Bereich auf einer Themen- oder Unterthemen-Seite: Liste aller Materialien dieser Ebene. */
export function materialPanel(place: Place, path: string[], here: () => void): HTMLElement {
  const items = materialsAt(place.library().materials, path);
  const status = element("p", "", "fehler");
  status.hidden = true;

  const showError = (message: string) => {
    status.textContent = message;
    status.hidden = false;
    status.role = "alert";
  };

  const list = element("div", [], "material-liste");
  if (items.length === 0) {
    list.append(element("p", t("material.empty"), "hinweis"));
  } else {
    for (const item of items) {
      list.append(materialCard(place, item, here, showError));
    }
  }

  return element("section", [
    element("div", [
      element("h2", t("material.title")),
      button(t("material.add"), () => showMaterialEditor(place, path, null, here), "umrandet"),
    ], "kopfzeile"),
    status,
    list,
  ], "bereich material-bereich");
}

function materialCard(
  place: Place,
  item: MaterialItem,
  here: () => void,
  onError: (message: string) => void,
): HTMLElement {
  const actions = element("div", [], "material-aktionen");

  if (item.kind === "file" && item.file) {
    actions.append(
      button(t("common.open"), () => {
        void openMaterialFile(item.file!).catch((error) => onError(String(error)));
      }, "primaer"),
    );
  } else if (item.kind === "link" && item.url) {
    actions.append(
      button(t("material.openBrowser"), () => {
        void openExternalUrl(item.url!).catch((error) => onError(String(error)));
      }, "primaer"),
    );
  }

  actions.append(
    button(t("common.edit"), () => showMaterialEditor(place, item.path, item, here)),
    confirmControl(
      t("common.delete"),
      t("library.deleteItemWarn", {
        title: item.title,
        fileHint: item.kind === "file" ? t("material.deleteFileExtra") : "",
      }),
      async () => {
        const all = place.library().materials;
        const remaining = all.filter((other) => other.id !== item.id);
        const unused = unusedMaterialFiles([item], remaining);
        await deleteMaterial(item.id);
        for (const file of unused) await deleteMedia(file).catch(() => {});
        await place.reload();
        here();
      },
      { confirm: t("library.deleteConfirm"), done: "", failed: t("library.deleteFail") },
    ),
  );

  const details: Node[] = [];
  if (item.kind === "file" && item.fileName) {
    details.push(element("p", item.fileName, "hinweis"));
  }
  if (item.kind === "link" && item.url) {
    const urlText = element("p", item.url, "hinweis material-url");
    urlText.title = item.url;
    details.push(urlText);
  }
  if (item.text) {
    details.push(element("p", item.text, "material-notiz"));
  }

  return element("article", [
    element("div", [
      element("span", t(KIND_KEYS[item.kind]), `etikett material-typ-${item.kind}`),
      element("h3", item.title),
    ], "material-kopf"),
    ...details,
    actions,
  ], "material-eintrag");
}

/** Formular zum Hinzufügen oder Bearbeiten eines Materials. */
function showMaterialEditor(
  place: Place,
  path: string[],
  existing: MaterialItem | null,
  back: () => void,
): void {
  let kind: MaterialKind = existing?.kind ?? "file";
  let pickedFile: File | null = null;
  let keptFile = existing?.file;
  let keptFileName = existing?.fileName;

  const titleInput = element("input", "", "feld");
  titleInput.type = "text";
  titleInput.required = true;
  titleInput.autocomplete = "off";
  titleInput.placeholder = t("material.titlePlaceholder");
  titleInput.value = existing?.title ?? "";

  const urlInput = element("input", "", "feld");
  urlInput.type = "url";
  urlInput.autocomplete = "off";
  urlInput.placeholder = "https://…";
  urlInput.value = existing?.url ?? "";

  const noteInput = element("textarea", "", "feld");
  noteInput.rows = 4;
  noteInput.placeholder = t("material.notePlaceholder");
  noteInput.value = existing?.text ?? "";

  const fileInput = element("input");
  fileInput.type = "file";
  fileInput.hidden = true;
  fileInput.ariaLabel = t("library.chooseFileAria");

  const fileLabel = element("p", "", "hinweis");
  const fileError = element("p", "", "fehler");
  fileError.hidden = true;

  const refreshFileLabel = () => {
    fileLabel.textContent = pickedFile
      ? t("library.selectedFile", { name: pickedFile.name })
      : keptFileName
        ? t("library.currentFile", { name: keptFileName })
        : t("material.fileHint");
  };
  refreshFileLabel();

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    if (!isAllowedMaterialFile(file.name)) {
      fileError.textContent = t("material.fileBlocked", { name: file.name });
      fileError.hidden = false;
      return;
    }
    if (file.size === 0) {
      fileError.textContent = t("library.fileEmpty", { name: file.name });
      fileError.hidden = false;
      return;
    }
    const sizeErr = checkMaterialFileLimit(file.name, file.size);
    if (sizeErr) {
      fileError.textContent = sizeErr;
      fileError.hidden = false;
      return;
    }
    fileError.textContent = "";
    fileError.hidden = true;
    pickedFile = file;
    if (!titleInput.value.trim()) {
      titleInput.value = file.name.replace(/\.[^.]+$/, "");
    }
    refreshFileLabel();
  });

  const fileSection = element("div", [
    fileLabel,
    fileError,
    element("div", [
      button(keptFile ? t("library.chooseOtherFile") : t("library.chooseFile"), () => fileInput.click()),
    ], "knoepfe"),
    fileInput,
  ]);

  const urlSection = element("div", [
    element("label", [t("material.urlLabel"), urlInput]),
    element("p", t("material.urlHint"), "hinweis"),
  ]);

  const noteLabel = element("label", ["", noteInput]);
  const noteHeading = element("span", "");
  noteLabel.prepend(noteHeading);

  const kindButtons = (["file", "link", "note"] as MaterialKind[]).map((value) => {
    const labels: Record<MaterialKind, string> = {
      file: t("material.kindChoice.file"),
      link: t("material.kindChoice.link"),
      note: t("material.kindChoice.note"),
    };
    const btn = button(labels[value], () => {
      kind = value;
      syncVisibility();
    });
    return { value, btn };
  });

  const syncVisibility = () => {
    for (const { value, btn } of kindButtons) {
      const active = value === kind;
      btn.className = active ? "primaer" : "";
      btn.ariaPressed = String(active);
    }
    fileSection.hidden = kind !== "file";
    urlSection.hidden = kind !== "link";
    urlInput.required = kind === "link";
    noteInput.required = kind === "note";
    noteHeading.textContent = kind === "note" ? t("material.noteReq") : t("material.noteOpt");
  };

  const status = element("p", "", "fehler");
  status.hidden = true;
  const submit = element("button", t("common.save"), "primaer");

  const form = element("form", [
    element("section", [
      element("h2", t("material.typeHeading")),
      element("div", kindButtons.map(({ btn }) => btn), "knoepfe"),
      element("label", [t("library.titleLabel"), titleInput]),
      fileSection,
      urlSection,
      noteLabel,
    ], "bereich"),
    status,
    element("div", [submit, button(t("common.cancel"), back)], "knoepfe"),
  ], "erstellen");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    const url = urlInput.value.trim();
    const text = noteInput.value.trim();

    const fail = (message: string) => {
      status.textContent = message;
      status.hidden = false;
      status.role = "alert";
    };

    if (!title) return fail(t("library.errTitle"));
    if (kind === "file" && !pickedFile && !keptFile) return fail(t("library.errFile"));
    if (kind === "link" && !isSafeUrl(url)) {
      return fail(t("library.errUrl"));
    }
    if (kind === "note" && !text) return fail(t("material.errNote"));

    status.hidden = true;
    form.inert = true;
    submit.textContent = t("common.saving");

    const id = existing?.id ?? newMaterialId();
    let newFilePath: string | undefined;
    try {
      if (kind === "file" && pickedFile) {
        newFilePath = newMaterialFilePath(pickedFile.name);
        await saveMedia(newFilePath, pickedFile);
      }

      const item: MaterialItem = {
        format: MATERIAL_FORMAT,
        id,
        path,
        ...(existing?.folder ? { folder: existing.folder } : {}),
        kind,
        title,
        ...(kind === "file"
          ? {
              file: newFilePath ?? keptFile,
              fileName: pickedFile?.name ?? keptFileName,
            }
          : {}),
        ...(kind === "link" ? { url } : {}),
        ...(text ? { text } : {}),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };

      await saveMaterial(id, JSON.stringify(item, null, 2));

      // Alte Datei aufräumen, falls sie ersetzt wurde oder der Typ gewechselt hat
      if (existing?.file && existing.file !== item.file) {
        await deleteMedia(existing.file).catch(() => {});
      }

      await place.reload();
      back();
    } catch (error) {
      if (newFilePath) await deleteMedia(newFilePath).catch(() => {});
      fail(t("library.saveFail", { error: String(error) }));
    } finally {
      form.inert = false;
      submit.textContent = t("common.save");
    }
  });

  syncVisibility();
  showPage([
    pageTitle(
      formatPath(path),
      existing ? t("material.editTitle") : t("material.addTitle"),
      t("material.syncHint"),
    ),
    form,
  ], back);
  titleInput.focus();
}
