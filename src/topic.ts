// Kapitelseite (Layout v2) – gilt auch für Unterthema und Thema (zeigt alles darunter):
// Pfad, Titel, Etikett, Menü «…», 2×4 Modus-Kacheln, interaktive Karten-Vorschau, Beherrschung, Kartenliste.
import { showAudio } from "./audio-view.ts";
import { showCards } from "./cards-view.ts";
import { buildClozeItems } from "./cloze.ts";
import { button, choice, element, pageTitle } from "./dom.ts";
import { showEdit } from "./editor-view.ts";
import { showExam } from "./exam-view.ts";
import { showExport } from "./export-view.ts";
import type { Card, Chapter } from "./format.ts";
import { showCloze, showMemory } from "./games-view.ts";
import { t, tPlural } from "./i18n.ts";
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
const ORIGIN_KEYS = {
  "Selbst erstellt": "origin.self",
  Vorinstalliert: "origin.preinstalled",
  Importiert: "origin.imported",
} as const;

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
    tPlural(allCards.length, "unit.card.one", "unit.card.many"),
    tPlural(quizCount, "unit.quiz.one", "unit.quiz.many"),
    ...(audioCount > 0 ? [tPlural(audioCount, "unit.audio.one", "unit.audio.many")] : []),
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
        t("topic.resetProgress"),
        t(cardIds.length === 1 ? "topic.resetWarningOne" : "topic.resetWarningMany", {
          cards: tPlural(cardIds.length, "unit.flashcard.one", "unit.flashcard.many"),
          path: formatPath(path),
        }),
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
      element("span", t(ORIGIN_KEYS[origin]), `etikett ${BADGES[origin]}`),
      ...(isExampleFolder(folder, lessonIds) ? [element("span", t("common.example"), "etikett beispiel")] : []),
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
      modeTile("▭", t("mode.cards"), hasCards, () => void showCards(folder, here)),
      modeTile("✓", t("mode.quiz"), hasQuiz, () => showQuiz(folder, here)),
      modeTile("✎", t("mode.exam"), hasCards || hasQuiz, () => showExam(folder, here)),
      modeTile("⊕", t("mode.mix"), hasCards, () => void showMix(chapters, path, here)),
      modeTile("♪", t("mode.audio"), true, () => showAudio(place, path, here)),
      modeTile("⇄", t("mode.memory"), allCards.length >= 2, () => showMemory(folder, allCards, here)),
      modeTile("__", t("mode.cloze"), clozeCount > 0, () => showCloze(folder, allCards, here)),
      modeTile("⌨", t("mode.typing"), typingCount > 0, () => showTyping(folder, here)),
      modeTile("⏱", t("mode.ranked"), hasCards || hasQuiz, () => showRanked(folder, here)),
      modeTile("◷", t("mode.pomodoro"), hasCards || hasQuiz, () => showPomodoro(folder, here)),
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
    { nav: "start", rerender: here },
  );
}

function buildBreadcrumb(place: Place, parent: string[]): HTMLElement {
  const parts: (HTMLElement | string)[] = [
    button(t("topic.breadcrumbRoot"), place.home, "pfad-link"),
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
  trigger.setAttribute("aria-label", t("topic.moreActions"));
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
    item(options.isChapter ? t("topic.editChapter") : t("common.rename"), options.onEdit),
    ...(options.canMove ? [item(t("topic.moveOther"), options.onMove)] : []),
    item(t("common.export"), options.onExport, { disabled: !options.canExport }),
    item(t("topic.resetProgress"), options.onReset, { disabled: !options.canReset }),
    element("hr", [], "menu-trenner"),
    item(t("common.delete"), options.onDelete, { danger: true }),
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
  sheet.setAttribute("aria-label", t("topic.previewAria"));

  const counter = element("span", "", "vorschau-zaehler");
  const prevBtn = button("‹", () => move(-1), "rund-knopf");
  prevBtn.setAttribute("aria-label", t("topic.prevCard"));
  const nextBtn = button("›", () => move(1), "rund-knopf");
  nextBtn.setAttribute("aria-label", t("topic.nextCard"));
  const fullBtn = button(t("topic.fullscreen"), openFullscreen, "vollbild-knopf");

  const render = () => {
    const card = cards[index];
    sheet.classList.toggle("umgedreht", flipped);
    frontFace.replaceChildren(richText(card.front));
    backFace.replaceChildren(richText(card.back));
    counter.textContent = t("topic.previewCounter", { index: index + 1, total: cards.length });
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
      [t("mastery.new"), counts.new, "seg-neu"],
      [t("mastery.learning"), counts.learning, "seg-lernen"],
      [t("mastery.familiar"), counts.familiar, "seg-sicher"],
      [t("mastery.mastered"), counts.mastered, "seg-gemeistert"],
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
    element("h2", t("mastery.title"), "abschnitt-titel"),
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
      ? t("topic.cardsInChapter", { count: entries.length })
      : t("topic.cardsInFolder", { name: folder.name, count: entries.length }),
  );
  const filterBtn = button(t("topic.onlyDifficult"), () => {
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
          onlyDifficult ? t("topic.noDifficult") : t("topic.noCards"),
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
      editBtn.setAttribute("aria-label", t("topic.editChapterAria", { name: chapter.chapter }));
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
          button(t("topic.showMoreCards", { count: Math.min(rest, CARD_PAGE_SIZE), rest }), () => {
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
  const heading = isTopic ? t("topic.subtopics") : t("topic.chapters");
  const key = formatPath(path);

  const grid = element("div", [], "kacheln unterordner-kacheln");
  const search = element("input", "", "feld suchfeld");
  search.type = "search";
  search.placeholder = t("topic.searchSubPlaceholder", { heading });
  search.ariaLabel = t("topic.searchSubAria", { heading });
  search.autocomplete = "off";

  const render = () => {
    const query = search.value.trim().toLowerCase();
    const filtered = query
      ? parts.filter((part) => part.name.toLowerCase().includes(query))
      : parts;

    if (parts.length === 0) {
      grid.replaceChildren(
        element("p", isTopic ? t("topic.noSubtopics") : t("topic.noChapters"), "hinweis"),
      );
      return;
    }

    if (filtered.length === 0) {
      grid.replaceChildren(element("p", t("topic.noMatch", { query: search.value.trim() }), "hinweis"));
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
        element("span", isExpanded ? t("common.less") : t("common.more"), "kachel-name"),
        element("span", isExpanded
          ? t("topic.showOnlySub", { count: VISIBLE_SUBFOLDERS, heading })
          : tPlural(
              hidden,
              isTopic ? "unit.subtopicMore.one" : "unit.chapterMore.one",
              isTopic ? "unit.subtopicMore.many" : "unit.chapterMore.many",
            ), "kachel-info"),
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
  const rerender = () => showPomodoro(folder, back);
  showPage([
    pageTitle(
      t("topic.pomodoroPlace", { path: formatPath(folder.path) }),
      t("topic.pomodoroTitle"),
      t("topic.pomodoroHint"),
    ),
    timerPanel,
    // Wer eine Methode wählt, will lernen: Der Timer startet dann von selbst.
    methodChoice(folder, rerender, "auswahl", startTimer),
  ], back, undefined, { rerender });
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
    choice(t("mode.cards"), cards
      ? t("topic.methodCardsDesc", { count: tPlural(cards, "unit.card.one", "unit.card.many") })
      : t("topic.methodNoCards"), run(() => void showCards(folder, here)), cards > 0),
    choice(t("mode.quiz"), questions
      ? t("topic.methodQuizDesc", { count: tPlural(questions, "unit.question.one", "unit.question.many") })
      : t("topic.methodNoQuiz"), run(() => showQuiz(folder, here)), questions > 0),
    choice(t("mode.exam"), cards + questions > 0
      ? t("topic.methodExamDesc")
      : t("topic.methodNoContent"), run(() => showExam(folder, here)), cards + questions > 0),
  ], className);
}
