// Material-Bereich auf Themen- und Unterthemen-Seiten: Dateien, Links und Notizen/Quellen
import { button, element, pageTitle } from "./dom.ts";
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

const KIND_LABELS: Record<MaterialKind, string> = {
  file: "Datei",
  link: "Link",
  note: "Notiz",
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
    list.append(
      element("p", "Noch kein Material. Füge PDFs, Links (z. B. YouTube) oder eigene Notizen hinzu.", "hinweis"),
    );
  } else {
    for (const item of items) {
      list.append(materialCard(place, item, here, showError));
    }
  }

  return element("section", [
    element("div", [
      element("h2", "Material"),
      button("Hinzufügen", () => showMaterialEditor(place, path, null, here), "umrandet"),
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
      button("Öffnen", () => {
        void openMaterialFile(item.file!).catch((error) => onError(String(error)));
      }, "primaer"),
    );
  } else if (item.kind === "link" && item.url) {
    actions.append(
      button("Im Browser öffnen", () => {
        void openExternalUrl(item.url!).catch((error) => onError(String(error)));
      }, "primaer"),
    );
  }

  actions.append(
    button("Bearbeiten", () => showMaterialEditor(place, item.path, item, here)),
    confirmControl(
      "Löschen",
      `„${item.title}“ löschen?${item.kind === "file" ? " Die kopierte Datei wird ebenfalls entfernt." : ""} Das lässt sich nicht rückgängig machen.`,
      async () => {
        const all = place.library().materials;
        const remaining = all.filter((other) => other.id !== item.id);
        const unused = unusedMaterialFiles([item], remaining);
        await deleteMaterial(item.id);
        for (const file of unused) await deleteMedia(file).catch(() => {});
        await place.reload();
        here();
      },
      { confirm: "Ja, löschen", done: "", failed: "Nicht gelöscht" },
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
      element("span", KIND_LABELS[item.kind], `etikett material-typ-${item.kind}`),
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
  titleInput.placeholder = "z. B. Skript Kapitel 3, Video zu Logikgattern …";
  titleInput.value = existing?.title ?? "";

  const urlInput = element("input", "", "feld");
  urlInput.type = "url";
  urlInput.autocomplete = "off";
  urlInput.placeholder = "https://…";
  urlInput.value = existing?.url ?? "";

  const noteInput = element("textarea", "", "feld");
  noteInput.rows = 4;
  noteInput.placeholder = "Kurze Notiz, Zusammenfassung oder Quellenangabe …";
  noteInput.value = existing?.text ?? "";

  const fileInput = element("input");
  fileInput.type = "file";
  fileInput.hidden = true;
  fileInput.ariaLabel = "Datei wählen";

  const fileLabel = element("p", "", "hinweis");
  const fileError = element("p", "", "fehler");
  fileError.hidden = true;

  const refreshFileLabel = () => {
    fileLabel.textContent = pickedFile
      ? `Ausgewählt: ${pickedFile.name}`
      : keptFileName
        ? `Aktuelle Datei: ${keptFileName}`
        : "Noch keine Datei gewählt (z. B. PDF, Bild, Text, Office-Dokument).";
  };
  refreshFileLabel();

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    if (!isAllowedMaterialFile(file.name)) {
      fileError.textContent =
        `„${file.name}“ ist ein Programm- oder Skript-Dateityp und wird aus Sicherheitsgründen nicht erlaubt.`;
      fileError.hidden = false;
      return;
    }
    if (file.size === 0) {
      fileError.textContent = `„${file.name}“ ist leer.`;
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
      button(keptFile ? "Andere Datei wählen" : "Datei wählen", () => fileInput.click()),
    ], "knoepfe"),
    fileInput,
  ]);

  const urlSection = element("div", [
    element("label", ["Adresse (nur http:// oder https://)", urlInput]),
    element("p", "Links öffnen sich direkt im Browser und werden nicht eingebettet (spart RAM).", "hinweis"),
  ]);

  const noteLabel = element("label", ["", noteInput]);
  const noteHeading = element("span", "");
  noteLabel.prepend(noteHeading);

  const kindButtons = (["file", "link", "note"] as MaterialKind[]).map((value) => {
    const labels: Record<MaterialKind, string> = {
      file: "Datei (PDF, …)",
      link: "Link (Web, YouTube)",
      note: "Notiz / Quelle",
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
    noteHeading.textContent = kind === "note" ? "Notiz oder Quelle" : "Notiz oder Quelle (optional)";
  };

  const status = element("p", "", "fehler");
  status.hidden = true;
  const submit = element("button", "Speichern", "primaer");

  const form = element("form", [
    element("section", [
      element("h2", "Art des Materials"),
      element("div", kindButtons.map(({ btn }) => btn), "knoepfe"),
      element("label", ["Titel", titleInput]),
      fileSection,
      urlSection,
      noteLabel,
    ], "bereich"),
    status,
    element("div", [submit, button("Abbrechen", back)], "knoepfe"),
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

    if (!title) return fail("Bitte einen Titel angeben.");
    if (kind === "file" && !pickedFile && !keptFile) return fail("Bitte zuerst eine Datei wählen.");
    if (kind === "link" && !isSafeUrl(url)) {
      return fail("Bitte eine gültige Adresse mit http:// oder https:// angeben.");
    }
    if (kind === "note" && !text) return fail("Bitte eine Notiz oder Quelle eingeben.");

    status.hidden = true;
    form.inert = true;
    submit.textContent = "Wird gespeichert …";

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
      fail(`Nicht gespeichert: ${error}`);
    } finally {
      form.inert = false;
      submit.textContent = "Speichern";
    }
  });

  syncVisibility();
  showPage([
    pageTitle(
      formatPath(path),
      existing ? "Material bearbeiten" : "Material hinzufügen",
      "Wird im Datenordner gespeichert und mit Syncthing synchronisiert.",
    ),
    form,
  ], back);
  titleInput.focus();
}
