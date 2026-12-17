// Kapitelseite (Layout v2) – gilt auch für Unterthema und Thema (zeigt alles darunter):
// Pfad, Titel, Etikett, Menü «…», 2×4 Modus-Kacheln, interaktive Karten-Vorschau, Beherrschung, Kartenliste.
import { showAudio } from "./audio-view.ts";
import { showCards } from "./cards-view.ts";
import { buildClozeItems } from "./cloze.ts";
import { button, choice, element, pageTitle, plural } from "./dom.ts";
import { showEdit } from "./editor-view.ts";
import { showExam } from "./exam-view.ts";
import { showExport } from "./export-view.ts";
import type { Card, Chapter } from "./format.ts";
import { showCloze, showMemory } from "./games-view.ts";
import { lessonIds } from "./lessons.ts";
import {
  CHAPTER_DEPTH,
  countContent,
  folderAt,
  foldersIn,
  formatPath,
  isExampleFolder,
  titles,
  topicOrigin,
  type Folder,
  type Library,
} from "./library.ts";
import { deleteControl, showMove, showRename } from "./manage-view.ts";
import { countMastery, isDifficultCard, type MasteryCounts } from "./mastery.ts";
import { materialPanel } from "./material-view.ts";
import { showMix } from "./mix-view.ts";
import { startTimer, timerPanel } from "./pomodoro-view.ts";
import type { CardProgress } from "./progress.ts";
import { readProgress, resetCardProgress } from "./progress-store.ts";
import { showQuiz } from "./quiz-view.ts";
import { clearFlagged, getFlaggedCards } from "./ranked-store.ts";
import { showRanked } from "./ranked-view.ts";
import { richText } from "./render.ts";
import { resetControl } from "./reset.ts";
import { showPage } from "./shell.ts";
import { buildTypingLines } from "./typing.ts";
import { showTyping } from "./typing-view.ts";

/** Was die Ordnerseiten von der App brauchen */
export interface Place {
  /** Immer der aktuelle Stand, auch nach dem Verschieben */
  library: () => Library;
  reload: () => Promise<void>;
  home: () => void;
}

const VISIBLE_SUBFOLDERS = 4;
const CARD_PAGE_SIZE = 100;
const BADGES = { "Selbst erstellt": "eigen", Vorinstalliert: "vorinstalliert", Importiert: "" };

/** Merkt sich pro Ordnerpfad, ob „Mehr“ aufgeklappt ist. */
const expandedFolders = new Set<string>();

/** Kachel für ein Thema, Unterthema oder Kapitel */
export function folderTile(folder: Folder, open: () => void, ...extra: Node[]): HTMLElement {
  const tile = button("", open, "kachel");
  tile.append(
    element("span", folder.name, "kachel-name"),
    element("span", countContent(folder).join(" · "), "kachel-info"),
    ...extra,
  );
  return tile;
}

/** „Zurück“ führt immer in den Ordner darüber, vom Thema zur Startseite. */
export function showFolder(place: Place, path: string[]): void {
  const { chapters, materials } = place.library();
  const folder = folderAt(chapters, path);
  const parent = path.slice(0, -1);
  const here = () => showFolder(place, path);
  const back = parent.length > 0 ? () => showFolder(place, parent) : place.home;
  const isChapter = path.length === CHAPTER_DEPTH;

  const allCardEntries: { card: Card; chapter: Chapter }[] = folder.chapters.flatMap((chapter) =>
    chapter.cards.map((card) => ({ card, chapter })),
  );
  const allCards = allCardEntries.map((entry) => entry.card);
  const cardIds = allCards.map((c) => c.id);
  const quizCount = folder.chapters.reduce((sum, ch) => sum + ch.quiz.length, 0);
  const audioCount = folder.chapters.filter((ch) => Boolean(ch.audio)).length;
  const clozeCount = buildClozeItems(allCards, () => 0).length;
  const typingCount = buildTypingLines(folder).length;
  const hasCards = allCards.length > 0;
  const hasQuiz = quizCount > 0;

  // --- 1. Kopf mit Pfad, Titel, Etikett, Kurzinfo und Menü «…» ---
  const breadcrumb = buildBreadcrumb(place, parent);
  const origin = topicOrigin(folder, lessonIds);
  const infoParts = [
    plural(allCards.length, "Karte", "Karten"),
    plural(quizCount, "Quizfrage", "Quizfragen"),
    ...(audioCount > 0 ? [plural(audioCount, "Audio", "Audios")] : []),
  ];

  const confirmSlot = element("div", [], "aktion-bestaetigung");
  confirmSlot.hidden = true;

  const open = (moved: string[]) => showFolder(place, moved);
  const { wrap: menuWrap, cleanup: cleanupMenu } = buildActionMenu({
    isChapter,
    canMove: parent.length > 0,
    canExport: folder.chapters.length > 0,
    canReset: hasCards,
    onEdit: () => {
      if (isChapter) void showEdit(place, folder.chapters[0], (saved) => open(titles(saved)), here);
      else showRename(place, folder, here, open);
    },
    onMove: () => showMove(place, folder, here, open),
    onExport: () => showExport(folder.chapters, formatPath(path), here),
    onReset: () => {
      const ctrl = resetControl(
        "Fortschritt zurücksetzen",
        `${plural(cardIds.length, "Lernkarte", "Lernkarten")} von „${formatPath(path)}“ ` +
          `${cardIds.length === 1 ? "gilt" : "gelten"} danach auf allen Geräten wieder als neu. ` +
          "Punkte, Lernzeit und Serie bleiben. Das lässt sich nicht rückgängig machen.",
        async () => {
          await resetCardProgress(cardIds);
          clearFlagged(cardIds);
          here();
        },
        hasCards,
      );
      confirmSlot.hidden = false;
      confirmSlot.replaceChildren(ctrl);
      ctrl.querySelector("button")?.click();
    },
    onDelete: () => {
      const ctrl = deleteControl(place, folder, back);
      confirmSlot.hidden = false;
      confirmSlot.replaceChildren(ctrl);
      ctrl.querySelector("button")?.click();
    },
  });

  const header = element("header", [
    breadcrumb,
    element("div", [
      element("h1", folder.name),
      element("span", origin, `etikett ${BADGES[origin]}`),
      ...(isExampleFolder(folder, lessonIds) ? [element("span", "Beispiel", "etikett beispiel")] : []),
      menuWrap,
    ], "kapitel-titelzeile"),
    element("p", infoParts.join(" · "), "unterzeile"),
    confirmSlot,
  ], "kapitel-kopf");

  // --- Unterordner + Material (nur auf Thema und Unterthema) ---
  const subSection = isChapter
    ? []
    : [
        element("div", [
          subfolderSection(place, path, foldersIn(chapters, path, materials)),
          materialPanel(place, path, here),
        ], "ordner-geteilt"),
      ];

  // --- 2. Modus-Kacheln (3×3 auf Desktop) ---
  const modeTile = (icon: string, label: string, enabled: boolean, onClick: () => void): HTMLButtonElement => {
    const btn = button("", onClick, enabled ? "modus-kachel" : "modus-kachel aus");
    btn.disabled = !enabled;
    btn.append(
      element("span", icon, "modus-icon"),
      element("span", label, "modus-name"),
    );
    return btn;
  };

  const modesGrid = element("section", [
    element("div", [
      modeTile("▭", "Karteikarten", hasCards, () => void showCards(folder, here)),
      modeTile("✓", "Quiz", hasQuiz, () => showQuiz(folder, here)),
      modeTile("✎", "Prüfung", hasCards || hasQuiz, () => showExam(folder, here)),
      modeTile("⊕", "Mix", hasCards, () => void showMix(chapters, path, here)),
      modeTile("♪", "Audio", true, () => showAudio(place, path, here)),
      modeTile("⇄", "Memory", allCards.length >= 2, () => showMemory(folder, allCards, here)),
      modeTile("__", "Lückentext", clozeCount > 0, () => showCloze(folder, allCards, here)),
      modeTile("⌨", "Tippen", typingCount > 0, () => showTyping(folder, here)),
      modeTile("⏱", "Ranked", hasCards || hasQuiz, () => showRanked(folder, here)),
      modeTile("◷", "Pomodoro", hasCards || hasQuiz, () => showPomodoro(folder, here)),
    ], "modi-raster"),
  ], "kapitel-abschnitt");

  // --- 3. Grosse Karten-Vorschau auf der Seite ---
  let cleanupPreview = () => {};
  const previewNodes: Node[] = [];
  if (hasCards) {
    const preview = buildCardPreview(allCards, () => void showCards(folder, here));
    previewNodes.push(preview.node);
    cleanupPreview = preview.cleanup;
  }

  // --- 4. Beherrschung + 5. Kartenliste ---
  const masteryNodes: Node[] = [];
  const cardListNodes: Node[] = [];
  if (hasCards) {
    const masterySection = buildMasterySection(allCards);
    const listSection = buildCardListSection(place, folder, allCardEntries, isChapter, here);
    masteryNodes.push(masterySection.node);
    cardListNodes.push(listSection.node);

    void readProgress().then(({ progress }) => {
      if (!masterySection.node.isConnected) return;
      masterySection.update(countMastery(allCards, progress.cards));
      listSection.updateProgress(progress.cards);
    }, () => {});
  }

  showPage(
    [
      header,
      ...subSection,
      modesGrid,
      ...previewNodes,
      ...masteryNodes,
      ...cardListNodes,
    ],
    back,
    () => {
      cleanupMenu();
      cleanupPreview();
    },
    { nav: "start" },
  );
}

function buildBreadcrumb(place: Place, parent: string[]): HTMLElement {
  const parts: (HTMLElement | string)[] = [
    button("Themen", place.home, "pfad-link"),
  ];
  parent.forEach((segment, index) => {
    parts.push(" › ");
    parts.push(button(segment, () => showFolder(place, parent.slice(0, index + 1)), "pfad-link"));
  });
  return element("nav", parts, "pfad-leiste");
}

interface ActionMenuOptions {
  isChapter: boolean;
  canMove: boolean;
  canExport: boolean;
  canReset: boolean;
  onEdit: () => void;
  onMove: () => void;
  onExport: () => void;
  onReset: () => void;
  onDelete: () => void;
}

function buildActionMenu(options: ActionMenuOptions): { wrap: HTMLElement; cleanup: () => void } {
  const trigger = button("⋯", () => toggle(), "menu-ausloeser");
  trigger.setAttribute("aria-label", "Weitere Aktionen");
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");

  const menu = element("div", [], "aktion-menu");
  menu.setAttribute("role", "menu");
  menu.hidden = true;

  const close = () => {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  };
  const toggle = () => {
    menu.hidden = !menu.hidden;
    trigger.setAttribute("aria-expanded", String(!menu.hidden));
  };

  const item = (label: string, onClick: () => void, opts?: { disabled?: boolean; danger?: boolean }) => {
    const btn = button(label, () => {
      close();
      onClick();
    }, opts?.danger ? "menu-punkt gefahr-text" : "menu-punkt");
    btn.setAttribute("role", "menuitem");
    if (opts?.disabled) btn.disabled = true;
    return btn;
  };

  menu.append(
    item(options.isChapter ? "Kapitel bearbeiten" : "Umbenennen", options.onEdit),
    ...(options.canMove ? [item("In anderen Ordner verschieben", options.onMove)] : []),
    item("Exportieren", options.onExport, { disabled: !options.canExport }),
    item("Fortschritt zurücksetzen", options.onReset, { disabled: !options.canReset }),
    element("hr", [], "menu-trenner"),
    item("Löschen", options.onDelete, { danger: true }),
  );

  const wrap = element("div", [trigger, menu], "menu-wrap");
  const onDocClick = (event: MouseEvent) => {
    if (!menu.hidden && !wrap.contains(event.target as Node)) close();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!menu.hidden && event.key === "Escape") {
      close();
      trigger.focus();
    }
  };
  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onKeyDown);

  return {
    wrap,
    cleanup: () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    },
  };
}

function buildCardPreview(cards: Card[], openFullscreen: () => void): { node: HTMLElement; cleanup: () => void } {
  let index = 0;
  let flipped = false;

  const frontFace = element("div", [], "vorschau-seite");
  const backFace = element("div", [], "vorschau-seite vorschau-rueckseite");
  const sheet = element("div", [frontFace, backFace], "vorschau-blatt");
  sheet.tabIndex = 0;
  sheet.setAttribute("role", "button");
  sheet.setAttribute("aria-label", "Karten-Vorschau, zum Umdrehen klicken oder Leertaste drücken");

  const counter = element("span", "", "vorschau-zaehler");
  const prevBtn = button("‹", () => move(-1), "rund-knopf");
  prevBtn.setAttribute("aria-label", "Vorherige Karte");
  const nextBtn = button("›", () => move(1), "rund-knopf");
  nextBtn.setAttribute("aria-label", "Nächste Karte");
  const fullBtn = button("⛶ Vollbild", openFullscreen, "vollbild-knopf");

  const render = () => {
    const card = cards[index];
    sheet.classList.toggle("umgedreht", flipped);
    frontFace.replaceChildren(richText(card.front));
    backFace.replaceChildren(richText(card.back));
    counter.textContent = `${index + 1} / ${cards.length} · Leertaste dreht`;
    prevBtn.disabled = cards.length <= 1;
    nextBtn.disabled = cards.length <= 1;
  };

  const flip = () => {
    flipped = !flipped;
    sheet.classList.toggle("umgedreht", flipped);
  };

  const move = (delta: number) => {
    index = (index + delta + cards.length) % cards.length;
    flipped = false;
    render();
  };

  sheet.addEventListener("click", flip);
  sheet.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      flip();
    }
  });

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (target.matches("input, textarea, select") || target.isContentEditable) return;
    if (event.key === " " && !target.closest("button, a, .vorschau-blatt")) {
      event.preventDefault();
      flip();
    } else if (event.key === "ArrowLeft" && cards.length > 1) {
      event.preventDefault();
      move(-1);
    } else if (event.key === "ArrowRight" && cards.length > 1) {
      event.preventDefault();
      move(1);
    }
  };
  document.addEventListener("keydown", onKeyDown);

  render();

  const node = element("section", [
    element("div", [sheet], "vorschau-buehne"),
    element("div", [prevBtn, counter, nextBtn, fullBtn], "vorschau-steuerung"),
  ], "kapitel-abschnitt");

  return {
    node,
    cleanup: () => document.removeEventListener("keydown", onKeyDown),
  };
}

function buildMasterySection(cards: Card[]): {
  node: HTMLElement;
  update: (counts: MasteryCounts) => void;
} {
  const grid = element("div", [], "beherrschung-raster");
  const update = (counts: MasteryCounts) => {
    const entries: [string, number, string][] = [
      ["Neu", counts.new, "seg-neu"],
      ["Lernen", counts.learning, "seg-lernen"],
      ["Sicher", counts.familiar, "seg-sicher"],
      ["Gemeistert", counts.mastered, "seg-gemeistert"],
    ];
    grid.replaceChildren(
      ...entries.map(([label, value, dotCls]) =>
        element("div", [
          element("span", [element("span", "", `punkt ${dotCls}`), label], "beherrschung-label"),
          element("strong", String(value), "beherrschung-zahl"),
        ], "beherrschung-karte"),
      ),
    );
  };
  update({ new: cards.length, learning: 0, familiar: 0, mastered: 0, total: cards.length });

  const node = element("section", [
    element("h2", "Beherrschung", "abschnitt-titel"),
    grid,
  ], "kapitel-abschnitt");

  return { node, update };
}

function buildCardListSection(
  place: Place,
  folder: Folder,
  entries: { card: Card; chapter: Chapter }[],
  isChapter: boolean,
  here: () => void,
): { node: HTMLElement; updateProgress: (progress: CardProgress) => void } {
  let onlyDifficult = false;
  let progress: CardProgress = {};
  let shownLimit = CARD_PAGE_SIZE;
  const flagged = getFlaggedCards();

  const heading = element(
    "h2",
    isChapter
      ? `Karten in diesem Kapitel (${entries.length})`
      : `Karten in «${folder.name}» (${entries.length})`,
  );
  const filterBtn = button("Nur schwierige", () => {
    onlyDifficult = !onlyDifficult;
    shownLimit = CARD_PAGE_SIZE;
    filterBtn.classList.toggle("primaer", onlyDifficult);
    filterBtn.ariaPressed = String(onlyDifficult);
    render();
  }, "filter-knopf");
  filterBtn.ariaPressed = "false";

  const listBox = element("div", [], "bereich karten-liste");

  const render = () => {
    const visible = onlyDifficult
      ? entries.filter(({ card }) => isDifficultCard(card.id, progress, flagged))
      : entries;

    if (visible.length === 0) {
      listBox.replaceChildren(
        element(
          "p",
          onlyDifficult
            ? "Keine schwierigen Karten in diesem Bereich – weiter so!"
            : "Noch keine Karten vorhanden.",
          "hinweis",
        ),
      );
      return;
    }

    const slice = visible.slice(0, shownLimit);
    const rows: HTMLElement[] = slice.map(({ card, chapter }) => {
      const editBtn = button("✎", () => {
        void showEdit(place, chapter, (saved) => showFolder(place, titles(saved)), here);
      }, "stift-knopf");
      editBtn.setAttribute("aria-label", `Kapitel «${chapter.chapter}» bearbeiten`);
      return element("div", [
        element("div", [richText(card.front)], "karten-begriff"),
        element("div", [richText(card.back)], "karten-antwort"),
        editBtn,
      ], "karten-zeile");
    });

    if (visible.length > shownLimit) {
      const rest = visible.length - shownLimit;
      rows.push(
        element("div", [
          button(`Weitere ${Math.min(rest, CARD_PAGE_SIZE)} von ${rest} Karten zeigen`, () => {
            shownLimit += CARD_PAGE_SIZE;
            render();
          }),
        ], "knoepfe"),
      );
    }

    listBox.replaceChildren(...rows);
  };

  render();

  const node = element("section", [
    element("div", [heading, filterBtn], "kopfzeile abschnitt-titel"),
    listBox,
  ], "kapitel-abschnitt");

  return {
    node,
    updateProgress: (loaded) => {
      progress = loaded;
      if (onlyDifficult) render();
    },
  };
}

/** Unterordner (Unterthemen / Kapitel) mit «Mehr» + Suchfeld bei vielen Einträgen. */
function subfolderSection(place: Place, path: string[], parts: Folder[]): HTMLElement {
  const isTopic = path.length === 1;
  const heading = isTopic ? "Unterthemen" : "Kapitel";
  const singular = isTopic ? "weiteres Unterthema" : "weiteres Kapitel";
  const many = isTopic ? "weitere Unterthemen" : "weitere Kapitel";
  const key = formatPath(path);

  const grid = element("div", [], "kacheln unterordner-kacheln");
  const search = element("input", "", "feld suchfeld");
  search.type = "search";
  search.placeholder = `${heading} durchsuchen …`;
  search.ariaLabel = `${heading} durchsuchen`;
  search.autocomplete = "off";

  const render = () => {
    const query = search.value.trim().toLowerCase();
    const filtered = query
      ? parts.filter((part) => part.name.toLowerCase().includes(query))
      : parts;

    if (parts.length === 0) {
      grid.replaceChildren(
        element("p", isTopic ? "Noch keine Unterthemen vorhanden." : "Noch keine Kapitel vorhanden.", "hinweis"),
      );
      return;
    }

    if (filtered.length === 0) {
      grid.replaceChildren(element("p", `Kein Treffer für „${search.value.trim()}“.`, "hinweis"));
      return;
    }

    const isExpanded = expandedFolders.has(key);
    const shown = query || isExpanded ? filtered : filtered.slice(0, VISIBLE_SUBFOLDERS);
    grid.replaceChildren(
      ...shown.map((part) => folderTile(part, () => showFolder(place, part.path))),
    );

    if (!query && filtered.length > VISIBLE_SUBFOLDERS) {
      const hidden = filtered.length - VISIBLE_SUBFOLDERS;
      const more = button("", () => {
        if (expandedFolders.has(key)) expandedFolders.delete(key);
        else expandedFolders.add(key);
        render();
        grid.querySelector<HTMLElement>(".mehr")?.focus();
      }, "kachel mehr");
      more.ariaExpanded = String(isExpanded);
      more.append(
        element("span", isExpanded ? "Weniger ▴" : "Mehr ▾", "kachel-name"),
        element("span", isExpanded
          ? `Nur ${VISIBLE_SUBFOLDERS} ${heading} zeigen`
          : plural(hidden, singular, many), "kachel-info"),
      );
      grid.append(more);
    }
  };

  search.addEventListener("input", render);
  render();

  return element("section", [
    element("h2", heading),
    ...(parts.length > VISIBLE_SUBFOLDERS ? [search] : []),
    grid,
  ], "unterordner-bereich");
}

function showPomodoro(folder: Folder, back: () => void): void {
  showPage([
    pageTitle(`${formatPath(folder.path)} · Pomodoro-Technik`, "Lernen mit Pomodoro",
      "Wähle eine Methode. Der Timer läuft mit, auch beim Wechseln."),
    timerPanel,
    // Wer eine Methode wählt, will lernen: Der Timer startet dann von selbst.
    methodChoice(folder, () => showPomodoro(folder, back), "auswahl", startTimer),
  ], back);
}

function methodChoice(
  folder: Folder,
  here: () => void,
  className: string,
  onStart = () => {},
): HTMLElement {
  const run = (show: () => void) => () => {
    onStart();
    show();
  };
  const cards = folder.chapters.reduce((sum, chapter) => sum + chapter.cards.length, 0);
  const questions = folder.chapters.reduce((sum, chapter) => sum + chapter.quiz.length, 0);
  return element("div", [
    choice("Lernkarten", cards
      ? `${plural(cards, "Karte", "Karten")} · Umdrehen und bewerten`
      : "Keine Karten vorhanden", run(() => void showCards(folder, here)), cards > 0),
    choice("Quiz", questions
      ? `${plural(questions, "Frage", "Fragen")} · Tippen oder Multiple Choice`
      : "Keine Fragen vorhanden", run(() => showQuiz(folder, here)), questions > 0),
    choice("Prüfung", cards + questions > 0
      ? "Klausur-Simulation mit Zeitlimit & Auswertung"
      : "Keine Inhalte vorhanden", run(() => showExam(folder, here)), cards + questions > 0),
  ], className);
}
