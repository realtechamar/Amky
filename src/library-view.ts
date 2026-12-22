// Bibliothek (Layout v2): Unterlagen in Ordnern (YouTube-Links, Dateien, Audio, Websites + eigene Ordner),
// automatisches Einsortieren, «+ Hinzufügen»-Menü, In-App-Vorschau (PDF, Foto, Audio, Notiz) & Offline-Hinweis bei Links.
import { button, element, pageTitle } from "./dom.ts";
import { dateLocale, t, tPlural, type TranslationKey } from "./i18n.ts";
import { checkMaterialFileLimit } from "./limits.ts";
import { audioType } from "./format.ts";
import { sameName } from "./library.ts";
import {
  DEFAULT_LIBRARY_FOLDERS,
  defaultLibraryFolder,
  inAppPreviewKind,
  isAllowedMaterialFile,
  isSafeUrl,
  libraryFolderOf,
  MATERIAL_FOLDER_FORMAT,
  MATERIAL_FORMAT,
  newMaterialFilePath,
  newMaterialFolderId,
  newMaterialId,
  unusedMaterialFiles,
  type MaterialFolder,
  type MaterialItem,
  type MaterialKind,
} from "./material.ts";
import { confirmControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import {
  deleteMaterial,
  deleteMedia,
  openExternalUrl,
  openMaterialFile,
  readMedia,
  saveMaterial,
  saveMedia,
} from "./storage.ts";
import type { Place } from "./topic.ts";

const FOLDER_ICONS: Record<string, string> = {
  "YouTube-Links": "▶",
  Dateien: "▤",
  Audio: "♪",
  Websites: "🔗",
};

const DEFAULT_FOLDER_KEYS: Record<string, TranslationKey> = {
  "YouTube-Links": "library.folder.YouTube-Links",
  Dateien: "library.folder.Dateien",
  Audio: "library.folder.Audio",
  Websites: "library.folder.Websites",
};

function displayFolderName(name: string): string {
  const key = DEFAULT_FOLDER_KEYS[name];
  return key ? t(key) : name;
}

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

/** Merkt sich den zuletzt gewählten Ordner in der Bibliothek. */
let selectedFolder: string = DEFAULT_LIBRARY_FOLDERS[0];

function allFolderNames(customFolders: readonly MaterialFolder[], materials: readonly MaterialItem[]): string[] {
  const names: string[] = [...DEFAULT_LIBRARY_FOLDERS];
  const pushUnique = (name: string) => {
    if (!names.some((existing) => sameName(existing, name))) names.push(name);
  };
  for (const folder of customFolders) pushUnique(folder.name);
  for (const item of materials) pushUnique(libraryFolderOf(item));
  return names;
}

export function showLibraryView(place: Place): void {
  const { materials, materialFolders } = place.library();
  const folderNames = allFolderNames(materialFolders, materials);
  if (!folderNames.some((n) => sameName(n, selectedFolder))) {
    selectedFolder = DEFAULT_LIBRARY_FOLDERS[0];
  } else {
    selectedFolder = folderNames.find((n) => sameName(n, selectedFolder))!;
  }

  const here = () => showLibraryView(place);
  const cleanups: (() => void)[] = [];

  const status = element("p", "", "hinweis");
  status.hidden = true;
  const showNotice = (message: string, isError = false) => {
    status.textContent = message;
    status.className = isError ? "fehler" : "hinweis";
    status.hidden = false;
    status.role = isError ? "alert" : "status";
  };

  // --- Kopf mit «+ Hinzufügen»-Dropdown ---
  const addTrigger = button(t("library.addBtn"), () => {
    addMenu.hidden = !addMenu.hidden;
    addTrigger.setAttribute("aria-expanded", String(!addMenu.hidden));
  }, "primaer pill-knopf");
  addTrigger.setAttribute("aria-haspopup", "menu");
  addTrigger.setAttribute("aria-expanded", "false");

  const addMenu = element("div", [], "aktion-menu");
  addMenu.setAttribute("role", "menu");
  addMenu.hidden = true;

  const closeAddMenu = () => {
    addMenu.hidden = true;
    addTrigger.setAttribute("aria-expanded", "false");
  };

  const addMenuItem = (icon: string, label: string, hint: string, onClick: () => void) => {
    const btn = button("", () => {
      closeAddMenu();
      onClick();
    }, "menu-punkt");
    btn.setAttribute("role", "menuitem");
    btn.append(
      element("span", icon, "menu-icon"),
      element("span", label),
      ...(hint ? [element("span", hint, "menu-hint")] : []),
    );
    return btn;
  };

  const defaultCustomTarget = DEFAULT_LIBRARY_FOLDERS.some((f) => sameName(f, selectedFolder))
    ? undefined
    : selectedFolder;

  addMenu.append(
    addMenuItem("⇪", t("library.uploadDevice"), t("library.uploadHint"), () =>
      showLibraryItemForm(place, "file", defaultCustomTarget, null, here)),
    addMenuItem("🔗", t("library.addLink"), t("library.addLinkHint"), () =>
      showLibraryItemForm(place, "link", defaultCustomTarget, null, here)),
    addMenuItem("✎", t("library.addNote"), "", () =>
      showLibraryItemForm(place, "note", defaultCustomTarget, null, here)),
    element("hr", [], "menu-trenner"),
    addMenuItem("▣", t("library.newFolder"), "", () => showFolderForm(place, null, here)),
  );

  const addWrap = element("div", [addTrigger, addMenu], "menu-wrap");
  const onDocClick = (event: MouseEvent) => {
    if (!addMenu.hidden && !addWrap.contains(event.target as Node)) closeAddMenu();
  };
  const onAddKey = (event: KeyboardEvent) => {
    if (!addMenu.hidden && event.key === "Escape") {
      closeAddMenu();
      addTrigger.focus();
    }
  };
  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onAddKey);
  cleanups.push(() => {
    document.removeEventListener("click", onDocClick);
    document.removeEventListener("keydown", onAddKey);
  });

  const header = element("div", [
    element("div", [
      element("h1", t("nav.library")),
      element("p", t("library.subtitle"), "unterzeile"),
    ]),
    addWrap,
  ], "kopfzeile seitentitel");

  // --- Ordner-Kacheln ---
  const itemsInFolder = (name: string) =>
    materials.filter((item) => sameName(libraryFolderOf(item), name));

  const folderGrid = element("div", [], "bibliothek-ordner");
  for (const name of folderNames) {
    const count = itemsInFolder(name).length;
    const isActive = sameName(name, selectedFolder);
    const tile = button("", () => {
      selectedFolder = name;
      here();
    }, isActive ? "ordner-kachel aktiv" : "ordner-kachel");
    tile.ariaPressed = String(isActive);
    tile.append(
      element("span", FOLDER_ICONS[name] ?? "▣", "ordner-icon"),
      element("strong", displayFolderName(name), "ordner-name"),
      element("span", tPlural(count, "unit.entry.one", "unit.entry.many"), "kachel-info"),
    );
    folderGrid.append(tile);
  }

  const newFolderTile = button("", () => showFolderForm(place, null, here), "ordner-kachel neu");
  newFolderTile.append(
    element("span", "＋", "ordner-icon"),
    element("strong", t("library.newFolder"), "ordner-name"),
  );
  folderGrid.append(newFolderTile);

  // --- Aktiver Ordner: Kopfzeile + optional Umbenennen/Löschen bei eigenen Ordnern ---
  const activeCustomFolder = materialFolders.find((f) => sameName(f.name, selectedFolder)) ?? null;
  const folderActionSlot = element("div", [], "aktion-bestaetigung");
  folderActionSlot.hidden = true;

  const folderHeaderActions: HTMLElement[] = [];
  if (activeCustomFolder) {
    folderHeaderActions.push(
      button(t("common.rename"), () => showFolderForm(place, activeCustomFolder, here), "filter-knopf"),
      button(t("library.deleteFolder"), () => {
        const ctrl = confirmControl(
          t("library.deleteFolder"),
          t("library.deleteFolderWarn", { name: activeCustomFolder.name }),
          async () => {
            const affected = itemsInFolder(activeCustomFolder.name);
            for (const item of affected) {
              const updated: MaterialItem = { ...item };
              delete updated.folder;
              await saveMaterial(item.id, JSON.stringify(updated, null, 2));
            }
            await deleteMaterial(activeCustomFolder.id);
            selectedFolder = DEFAULT_LIBRARY_FOLDERS[0];
            await place.reload();
            here();
          },
          { confirm: t("library.deleteFolderConfirm"), done: "", failed: t("library.deleteFolderFail") },
        );
        folderActionSlot.hidden = false;
        folderActionSlot.replaceChildren(ctrl);
        ctrl.querySelector("button")?.click();
      }, "filter-knopf"),
    );
  }

  const activeItems = itemsInFolder(selectedFolder);
  const itemConfirmSlot = element("div", [], "aktion-bestaetigung");
  itemConfirmSlot.hidden = true;

  const listCard = element("div", [], "bereich bibliothek-liste");
  if (activeItems.length === 0) {
    listCard.append(
      element("p", t("library.emptyFolder", { folder: displayFolderName(selectedFolder) }), "hinweis"),
    );
  } else {
    for (const item of activeItems) {
      const { row, cleanup } = buildLibraryRow(place, item, folderNames, here, showNotice, itemConfirmSlot);
      cleanups.push(cleanup);
      listCard.append(row);
    }
  }

  showPage(
    [
      header,
      status,
      folderGrid,
      element("div", [
        element("h2", displayFolderName(selectedFolder)),
        ...(folderHeaderActions.length > 0 ? [element("div", folderHeaderActions, "knoepfe")] : []),
      ], "kopfzeile abschnitt-titel"),
      folderActionSlot,
      itemConfirmSlot,
      listCard,
    ],
    null,
    () => cleanups.forEach((fn) => fn()),
    { nav: "bibliothek", rerender: here },
  );
}

function itemIcon(item: MaterialItem): string {
  if (item.kind === "note") return "✎";
  if (item.kind === "link") {
    return defaultLibraryFolder(item) === "YouTube-Links" ? "▶" : "🔗";
  }
  const ext = (item.fileName ?? item.file ?? "").split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "PDF";
  if (ext === "doc" || ext === "docx") return "W";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return "🖼";
  if (ext === "mp3" || ext === "wav") return "♪";
  return "▤";
}

function itemSubtitle(item: MaterialItem): string {
  const parts: string[] = [];
  if (item.kind === "link" && item.url) {
    try {
      parts.push(new URL(item.url).hostname.replace(/^www\./, ""));
    } catch {
      parts.push(item.url);
    }
  } else if (item.kind === "file" && item.fileName) {
    parts.push(item.fileName);
  } else if (item.kind === "note") {
    parts.push(t("library.noteTag"));
  }
  if (item.path.length > 0) parts.push(item.path.join(" › "));
  const date = new Date(item.createdAt);
  if (!Number.isNaN(date.getTime())) {
    parts.push(date.toLocaleDateString(dateLocale(), { day: "2-digit", month: "2-digit", year: "numeric" }));
  }
  return parts.join(" · ");
}

function openLibraryItem(
  item: MaterialItem,
  back: () => void,
  onNotice: (message: string, isError?: boolean) => void,
): void {
  const preview = inAppPreviewKind(item);
  if (preview !== "external") {
    void showInAppMaterial(item, preview, back);
    return;
  }
  if (item.kind === "link" && item.url) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      onNotice(t("library.offlineLink", { url: item.url }), true);
      return;
    }
    void openExternalUrl(item.url).catch((error) => onNotice(String(error), true));
    return;
  }
  if (item.kind === "file" && item.file) {
    void openMaterialFile(item.file).catch((error) => onNotice(String(error), true));
  }
}

function buildLibraryRow(
  place: Place,
  item: MaterialItem,
  folderNames: string[],
  here: () => void,
  onNotice: (message: string, isError?: boolean) => void,
  confirmSlot: HTMLElement,
): { row: HTMLElement; cleanup: () => void } {
  const openBtn = button("", () => openLibraryItem(item, here, onNotice), "bibliothek-zeile-haupt");
  openBtn.append(
    element("span", itemIcon(item), "bibliothek-icon"),
    element("span", [
      element("strong", item.title, "bibliothek-titel"),
      element("span", itemSubtitle(item), "kachel-info"),
    ], "bibliothek-text"),
  );

  const menuBtn = button("⋯", () => {
    menu.hidden = !menu.hidden;
    menuBtn.setAttribute("aria-expanded", String(!menu.hidden));
  }, "stift-knopf");
  menuBtn.setAttribute("aria-label", t("library.actionsAria", { title: item.title }));
  menuBtn.setAttribute("aria-haspopup", "menu");
  menuBtn.setAttribute("aria-expanded", "false");

  const menu = element("div", [], "aktion-menu");
  menu.setAttribute("role", "menu");
  menu.hidden = true;

  const close = () => {
    menu.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
  };

  const entry = (label: string, onClick: () => void, danger = false) => {
    const btn = button(label, () => {
      close();
      onClick();
    }, danger ? "menu-punkt gefahr-text" : "menu-punkt");
    btn.setAttribute("role", "menuitem");
    return btn;
  };

  menu.append(
    entry(t("common.open"), () => openLibraryItem(item, here, onNotice)),
    entry(t("library.editRename"), () =>
      showLibraryItemForm(place, item.kind, item.folder, item, here)),
    entry(t("library.moveToFolder"), () => showMoveItemForm(place, item, folderNames, here)),
    element("hr", [], "menu-trenner"),
    entry(t("common.delete"), () => {
      const ctrl = confirmControl(
        t("common.delete"),
        t("library.deleteItemWarn", {
          title: item.title,
          fileHint: item.kind === "file" ? t("library.deleteFileExtra") : "",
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
      );
      confirmSlot.hidden = false;
      confirmSlot.replaceChildren(ctrl);
      ctrl.querySelector("button")?.click();
    }, true),
  );

  const wrap = element("div", [menuBtn, menu], "menu-wrap");
  const onDocClick = (event: MouseEvent) => {
    if (!menu.hidden && !wrap.contains(event.target as Node)) close();
  };
  document.addEventListener("click", onDocClick);

  const row = element("div", [openBtn, wrap], "bibliothek-zeile");
  return {
    row,
    cleanup: () => document.removeEventListener("click", onDocClick),
  };
}

/** Öffnet PDF, Foto, Audio oder Notiz direkt in der App. */
async function showInAppMaterial(
  item: MaterialItem,
  kind: "pdf" | "image" | "audio" | "note",
  back: () => void,
): Promise<void> {
  if (kind === "note") {
    showPage([
      pageTitle(`${t("nav.library")} · ${displayFolderName(libraryFolderOf(item))}`, item.title),
      element("section", [
        element("p", item.text ?? "", "material-notiz"),
      ], "bereich"),
    ], back, undefined, { nav: "bibliothek", rerender: () => void showInAppMaterial(item, kind, back) });
    return;
  }

  if (!item.file) return;
  let objectUrl = "";
  const revoke = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = "";
    }
  };

  try {
    const bytes = await readMedia(item.file);
    const ext = (item.fileName ?? item.file).split(".").pop()?.toLowerCase() ?? "";
    const mime = kind === "audio"
      ? audioType(item.fileName ?? item.file)
      : (MIME_BY_EXT[ext] ?? "application/octet-stream");
    objectUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));

    const bodyNodes: Node[] = [];
    if (kind === "image") {
      const img = document.createElement("img");
      img.src = objectUrl;
      img.alt = item.title;
      img.className = "vorschau-bild";
      bodyNodes.push(element("section", [img], "bereich"));
    } else if (kind === "audio") {
      const audio = document.createElement("audio");
      audio.src = objectUrl;
      audio.controls = true;
      audio.className = "vorschau-audio";
      bodyNodes.push(element("section", [
        element("p", item.fileName ?? item.title, "hinweis"),
        audio,
      ], "bereich"));
    } else if (kind === "pdf") {
      const frame = document.createElement("iframe");
      frame.src = objectUrl;
      frame.title = item.title;
      frame.className = "pdf-vorschau";
      const systemBtn = button(t("library.openExternal"), () => {
        void openMaterialFile(item.file!).catch(() => {});
      });
      bodyNodes.push(
        element("div", [systemBtn], "knoepfe"),
        element("section", [frame], "bereich pdf-rahmen"),
      );
    }

    if (item.text) {
      bodyNodes.push(element("section", [
        element("h2", t("library.noteTag")),
        element("p", item.text, "material-notiz"),
      ], "bereich kapitel-abschnitt"));
    }

    showPage([
      pageTitle(`${t("nav.library")} · ${displayFolderName(libraryFolderOf(item))}`, item.title, item.fileName ?? ""),
      ...bodyNodes,
    ], back, revoke, { nav: "bibliothek", rerender: () => void showInAppMaterial(item, kind, back) });
  } catch (error) {
    revoke();
    showPage([
      pageTitle(`${t("nav.library")} · ${displayFolderName(libraryFolderOf(item))}`, item.title),
      element("p", t("library.openFailed", { error: String(error) }), "fehler"),
      element("div", [
        button(t("library.openExternal"), () => void openMaterialFile(item.file!).catch(() => {}), "primaer"),
      ], "knoepfe"),
    ], back, undefined, { nav: "bibliothek" });
  }
}

/** Formular zum Hinzufügen oder Bearbeiten eines Bibliotheks-Eintrags. */
function showLibraryItemForm(
  place: Place,
  initialKind: MaterialKind,
  initialFolder: string | undefined,
  existing: MaterialItem | null,
  back: () => void,
): void {
  const kind: MaterialKind = existing?.kind ?? initialKind;
  let pickedFile: File | null = null;
  const keptFile = existing?.file;
  const keptFileName = existing?.fileName;

  const titleInput = element("input", "", "feld");
  titleInput.type = "text";
  titleInput.required = true;
  titleInput.autocomplete = "off";
  titleInput.placeholder = kind === "link"
    ? t("library.titlePlaceholderLink")
    : kind === "note"
      ? t("library.titlePlaceholderNote")
      : t("library.titlePlaceholderFile");
  titleInput.value = existing?.title ?? "";

  const urlInput = element("input", "", "feld");
  urlInput.type = "url";
  urlInput.autocomplete = "off";
  urlInput.placeholder = "https://…";
  urlInput.value = existing?.url ?? "";

  const noteInput = element("textarea", "", "feld");
  noteInput.rows = kind === "note" ? 8 : 3;
  noteInput.placeholder = kind === "note" ? t("library.notePlaceholder") : t("library.noteOptionalPlaceholder");
  noteInput.value = existing?.text ?? "";

  const folderNames = allFolderNames(place.library().materialFolders, place.library().materials);
  const folderSelect = element("select", [], "feld");
  folderSelect.ariaLabel = t("library.folderAria");
  const autoOption = element("option", t("library.folderAuto"));
  autoOption.value = "";
  folderSelect.append(autoOption);
  for (const name of folderNames) {
    const opt = element("option", displayFolderName(name));
    opt.value = name;
    folderSelect.append(opt);
  }
  folderSelect.value = existing?.folder ?? initialFolder ?? "";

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
        : t("library.fileTypesHint");
  };
  refreshFileLabel();

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    if (!isAllowedMaterialFile(file.name)) {
      fileError.textContent = t("library.fileBlocked", { name: file.name });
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
    fileError.hidden = true;
    pickedFile = file;
    if (!titleInput.value.trim()) titleInput.value = file.name.replace(/\.[^.]+$/, "");
    refreshFileLabel();
  });

  const fields: Node[] = [element("label", [t("library.titleLabel"), titleInput])];
  if (kind === "file") {
    fields.push(
      fileLabel,
      fileError,
      element("div", [button(keptFile ? t("library.chooseOtherFile") : t("library.chooseFile"), () => fileInput.click())], "knoepfe"),
      fileInput,
    );
  }
  if (kind === "link") {
    urlInput.required = true;
    fields.push(
      element("label", [t("library.urlLabel"), urlInput]),
      element("p", t("library.urlAutoHint"), "hinweis"),
    );
  }
  if (kind === "note") noteInput.required = true;
  fields.push(
    element("label", [kind === "note" ? t("library.textContent") : t("library.noteOptional"), noteInput]),
    element("label", [t("library.folderLabel"), folderSelect]),
  );

  const status = element("p", "", "fehler");
  status.hidden = true;
  const submit = element("button", t("common.save"), "primaer");

  const form = element("form", [
    element("section", fields, "bereich"),
    status,
    element("div", [submit, button(t("common.cancel"), back)], "knoepfe"),
  ], "erstellen");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    const url = urlInput.value.trim();
    const text = noteInput.value.trim();
    const chosenFolder = folderSelect.value.trim() || undefined;

    const fail = (message: string) => {
      status.textContent = message;
      status.hidden = false;
      status.role = "alert";
    };

    if (!title) return fail(t("library.errTitle"));
    if (kind === "file" && !pickedFile && !keptFile) return fail(t("library.errFile"));
    if (kind === "link" && !isSafeUrl(url)) return fail(t("library.errUrl"));
    if (kind === "note" && !text) return fail(t("library.errNote"));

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
        path: existing?.path ?? [],
        ...(chosenFolder ? { folder: chosenFolder } : {}),
        kind,
        title,
        ...(kind === "file"
          ? { file: newFilePath ?? keptFile, fileName: pickedFile?.name ?? keptFileName }
          : {}),
        ...(kind === "link" ? { url } : {}),
        ...(text ? { text } : {}),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };

      await saveMaterial(id, JSON.stringify(item, null, 2));
      if (existing?.file && existing.file !== item.file) {
        await deleteMedia(existing.file).catch(() => {});
      }
      selectedFolder = libraryFolderOf(item);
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

  const heading = existing
    ? t("library.editEntry")
    : kind === "file"
      ? t("library.uploadDevice")
      : kind === "link"
        ? t("library.addLink")
        : t("library.addNote");

  showPage([pageTitle(t("nav.library"), heading), form], back, undefined, { nav: "bibliothek" });
  titleInput.focus();
}

/** Verschiebt einen Bibliotheks-Eintrag in einen anderen Ordner. */
function showMoveItemForm(
  place: Place,
  item: MaterialItem,
  folderNames: string[],
  back: () => void,
): void {
  const select = element("select", [], "feld");
  select.ariaLabel = t("library.targetFolderAria");
  for (const name of folderNames) {
    const opt = element("option", displayFolderName(name));
    opt.value = name;
    select.append(opt);
  }
  select.value = libraryFolderOf(item);

  const status = element("p", "", "fehler");
  status.hidden = true;
  const submit = element("button", t("common.move"), "primaer");

  const form = element("form", [
    element("section", [
      element("label", [t("library.movePrompt"), select]),
    ], "bereich"),
    status,
    element("div", [submit, button(t("common.cancel"), back)], "knoepfe"),
  ], "erstellen");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const target = select.value.trim();
    if (!target) return;
    form.inert = true;
    try {
      const updated: MaterialItem = { ...item, folder: target };
      await saveMaterial(item.id, JSON.stringify(updated, null, 2));
      selectedFolder = target;
      await place.reload();
      back();
    } catch (error) {
      status.textContent = t("library.moveFail", { error: String(error) });
      status.hidden = false;
      status.role = "alert";
    } finally {
      form.inert = false;
    }
  });

  showPage([
    pageTitle(t("nav.library"), t("library.moveTitle", { title: item.title })),
    form,
  ], back, undefined, { nav: "bibliothek" });
  select.focus();
}

/** Neuen Bibliotheks-Ordner anlegen oder bestehenden eigenen Ordner umbenennen. */
function showFolderForm(
  place: Place,
  existing: MaterialFolder | null,
  back: () => void,
): void {
  const nameInput = element("input", "", "feld");
  nameInput.type = "text";
  nameInput.required = true;
  nameInput.maxLength = 80;
  nameInput.autocomplete = "off";
  nameInput.placeholder = t("library.folderPlaceholder");
  nameInput.value = existing?.name ?? "";

  const status = element("p", "", "fehler");
  status.hidden = true;
  const submit = element("button", existing ? t("common.rename") : t("library.createFolderBtn"), "primaer");

  const form = element("form", [
    element("section", [
      element("label", [t("library.folderNameLabel"), nameInput]),
    ], "bereich"),
    status,
    element("div", [submit, button(t("common.cancel"), back)], "knoepfe"),
  ], "erstellen");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) return;
    const allNames = allFolderNames(place.library().materialFolders, place.library().materials);
    const conflict = allNames.some(
      (other) => sameName(other, name) && (!existing || !sameName(other, existing.name)),
    );
    if (conflict) {
      status.textContent = t("library.folderExists", { name });
      status.hidden = false;
      status.role = "alert";
      return;
    }

    form.inert = true;
    try {
      const id = existing?.id ?? newMaterialFolderId();
      const folder: MaterialFolder = {
        format: MATERIAL_FOLDER_FORMAT,
        id,
        name,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      await saveMaterial(id, JSON.stringify(folder, null, 2));
      if (existing && !sameName(existing.name, name)) {
        for (const item of place.library().materials) {
          if (item.folder && sameName(item.folder, existing.name)) {
            await saveMaterial(item.id, JSON.stringify({ ...item, folder: name }, null, 2));
          }
        }
      }
      selectedFolder = name;
      await place.reload();
      back();
    } catch (error) {
      status.textContent = t("library.saveFail", { error: String(error) });
      status.hidden = false;
      status.role = "alert";
    } finally {
      form.inert = false;
    }
  });

  showPage([
    pageTitle("Bibliothek", existing ? "Ordner umbenennen" : "Neuer Ordner"),
    form,
  ], back, undefined, { nav: "bibliothek" });
  nameInput.focus();
  nameInput.select();
}
