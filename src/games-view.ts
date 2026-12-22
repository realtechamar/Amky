// Minispiele: Memory (Paare finden) und Lückentext aus den bestehenden Lernkarten
import { buildClozeItems, checkClozeAnswer, clozeHint, type ClozeItem } from "./cloze.ts";
import { button, choice, element, pageTitle } from "./dom.ts";
import type { Card } from "./format.ts";
import { t, tPlural } from "./i18n.ts";
import { formatPath, type Folder } from "./library.ts";
import { buildMemoryBoard, isMemoryMatch, MEMORY_PAIR_COUNTS, type MemoryTile } from "./memory.ts";
import { richText } from "./render.ts";
import { showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import { formatTime } from "./stats.ts";

export function showGames(folder: Folder, back: () => void): void {
  const place = t("games.place", { path: formatPath(folder.path) });
  const cards = folder.chapters.flatMap((chapter) => chapter.cards);
  const clozeCount = buildClozeItems(cards, () => 0).length;
  const here = () => showGames(folder, back);

  showPage([
    pageTitle(place, t("games.title"), t("games.subtitle")),
    element("div", [
      choice(
        t("mode.memory"),
        cards.length >= 2 ? t("games.memoryDesc") : t("games.memoryNeedTwo"),
        () => showMemory(folder, cards, here),
        cards.length >= 2,
      ),
      choice(
        t("mode.cloze"),
        clozeCount > 0 ? t("games.clozeDesc") : t("games.clozeEmpty"),
        () => showCloze(folder, cards, here),
        clozeCount > 0,
      ),
    ], "auswahl hervorgehoben"),
  ], back, undefined, { rerender: here });
}

// --- Memory ---

export function showMemory(folder: Folder, cards: Card[], back: () => void): void {
  const place = () => t("memory.place", { path: formatPath(folder.path) });

  function showSetup(): void {
    const buttons: HTMLButtonElement[] = MEMORY_PAIR_COUNTS.map((pairs) => {
      const btn = button(t("memory.pairsBtn", { pairs, cards: pairs * 2 }), () => run(pairs), pairs === 6 ? "primaer" : "");
      btn.disabled = cards.length < pairs;
      return btn;
    });

    if (cards.length < MEMORY_PAIR_COUNTS[0]) {
      const allBtn = button(
        t("memory.pairsBtnSmall", {
          pairs: tPlural(cards.length, "unit.pair.one", "unit.pair.many"),
          cards: cards.length * 2,
        }),
        () => run(cards.length),
        "primaer",
      );
      buttons.unshift(allBtn);
    }

    // Falls der Standard-Knopf (6 Paare) deaktiviert ist, den ersten aktiven als primär markieren.
    const active = buttons.filter((btn) => !btn.disabled);
    if (active.length > 0 && !active.some((btn) => btn.classList.contains("primaer"))) {
      active[0].classList.add("primaer");
    }

    showPage([
      pageTitle(place(), t("memory.howMany"), t("memory.subtitle")),
      element("div", buttons, "knoepfe"),
    ], back, undefined, { rerender: showSetup });
    active[0]?.focus();
  }

  function run(pairCount: number): void {
    const tiles = buildMemoryBoard(cards, pairCount);
    const totalPairs = tiles.length / 2;
    const matched = new Set<string>();
    const startedAt = Date.now();
    let open: { index: number; tile: MemoryTile; node: HTMLButtonElement }[] = [];
    let mismatchTimer = 0;
    let clockTimer = 0;
    let moves = 0;

    const pairsLabel = element("span", t("memory.pairsProgress", { found: 0, total: totalPairs }), "ranked-punkte");
    const movesLabel = element("span", tPlural(0, "unit.move.one", "unit.move.many"), "hinweis");
    const timeLabel = element("span", "0:00", "zeit-wert");
    timeLabel.role = "timer";

    const status = element("p", t("memory.startHint"), "hinweis");
    status.ariaLive = "polite";

    const clearMismatch = () => {
      if (!mismatchTimer) return;
      clearTimeout(mismatchTimer);
      mismatchTimer = 0;
      for (const entry of open) {
        entry.node.classList.remove("memory-offen", "memory-falsch");
        entry.node.setAttribute("aria-pressed", "false");
      }
      open = [];
    };

    const stopAll = () => {
      clearTimeout(mismatchTimer);
      clearInterval(clockTimer);
    };

    const board = element("div", [], "memory-brett");

    tiles.forEach((tile, index) => {
      const backFace = element("span", "?", "memory-ruecken");
      const frontFace = element("span", [
        element("span", tile.side === "front" ? t("memory.sideFront") : t("memory.sideBack"), "memory-typ"),
        richText(tile.text),
      ], "memory-inhalt");
      const tileButton = button("", () => flip(index, tile, tileButton), "memory-karte");
      tileButton.setAttribute("aria-pressed", "false");
      tileButton.append(backFace, frontFace);
      board.append(tileButton);
    });

    const flip = (index: number, tile: MemoryTile, node: HTMLButtonElement) => {
      if (matched.has(tile.tileId)) return;
      // Schnelles Weiterklicken klappt ein falsches Paar sofort wieder zu.
      if (open.length === 2) clearMismatch();
      if (open.some((entry) => entry.index === index)) return;

      node.classList.add("memory-offen");
      node.setAttribute("aria-pressed", "true");
      open.push({ index, tile, node });

      if (open.length < 2) return;
      moves++;
      movesLabel.textContent = tPlural(moves, "unit.move.one", "unit.move.many");

      const [first, second] = open;
      if (isMemoryMatch(first.tile, second.tile)) {
        matched.add(first.tile.tileId);
        matched.add(second.tile.tileId);
        first.node.classList.add("memory-treffer");
        second.node.classList.add("memory-treffer");
        first.node.disabled = second.node.disabled = true;
        open = [];

        const foundPairs = matched.size / 2;
        pairsLabel.textContent = t("memory.pairsProgress", { found: foundPairs, total: totalPairs });
        status.textContent = t("memory.match");
        status.className = "richtig";

        if (foundPairs === totalPairs) {
          const elapsedSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          stopAll();
          window.setTimeout(() => showMemoryResult(totalPairs, moves, elapsedSeconds, pairCount), 450);
        }
      } else {
        first.node.classList.add("memory-falsch");
        second.node.classList.add("memory-falsch");
        status.textContent = t("memory.mismatch");
        status.className = "hinweis";
        mismatchTimer = window.setTimeout(clearMismatch, 850);
      }
    };

    const updateClock = () => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      timeLabel.textContent = formatTime(elapsed);
    };
    clockTimer = window.setInterval(updateClock, 500);

    showPage([
      element("p", place(), "ort"),
      element("div", [pairsLabel, movesLabel, timeLabel], "ranked-leiste"),
      status,
      board,
    ], back, stopAll, { fullscreen: true });
  }

  function showMemoryResult(pairs: number, moves: number, seconds: number, pairCount: number): void {
    const efficiency = moves > 0 ? Math.round((pairs / moves) * 100) : 100;
    const renderResult = () => {
      const again = button(t("common.newRound"), () => run(pairCount), "primaer");
      showPage([
        pageTitle(
          place(),
          t("memory.allFound"),
          t("memory.resultSub", {
            pairs: tPlural(pairs, "unit.pair.one", "unit.pair.many"),
            moves: tPlural(moves, "unit.moveDat.one", "unit.moveDat.many"),
          }),
        ),
        element("section", [
          element("div", [
            statBox(String(pairs), t("memory.statPairs")),
            statBox(String(moves), t("memory.statMoves")),
            statBox(formatTime(seconds), t("memory.statTime")),
            statBox(`${efficiency} %`, t("memory.statRate")),
          ], "werte"),
        ], "bereich"),
        element("div", [again, button(t("common.otherSize"), showSetup)], "knoepfe"),
      ], back, undefined, { rerender: renderResult });
      again.focus();
    };
    renderResult();
  }

  showSetup();
}

// --- Lückentext ---

const CLOZE_LENGTHS = [10, 20] as const;

interface ClozeResultRow {
  item: ClozeItem;
  given: string | null;
  correct: boolean;
  usedHint: boolean;
}

export function showCloze(folder: Folder, cards: Card[], back: () => void): void {
  const place = () => t("cloze.place", { path: formatPath(folder.path) });
  const totalAvailable = buildClozeItems(cards, () => 0).length;

  function showSetup(): void {
    const lengths = CLOZE_LENGTHS.map((length) => {
      const btn = button(t("cloze.cardsBtn", { count: length }), () => run(length));
      btn.disabled = totalAvailable < length;
      return btn;
    });
    const startAll = button(t("common.all", { count: totalAvailable }), () => run(totalAvailable), "primaer");
    showPage([
      pageTitle(place(), t("mode.cloze"), t("cloze.subtitle")),
      element("div", [...lengths, startAll], "knoepfe"),
    ], back, undefined, { rerender: showSetup });
    startAll.focus();
  }

  function run(limit: number): void {
    const items = buildClozeItems(cards).slice(0, limit);
    const results: ClozeResultRow[] = [];
    let index = 0;

    const showItem = () => {
      const item = items[index];
      if (!item) {
        showClozeResult(results, limit);
        return;
      }

      let solved = false;
      let usedHint = false;

      const sentence = element("div", [], "lueckentext");
      if (item.before) sentence.append(inlineRich(item.before));
      const blank = element("span", "_____", "luecke");
      sentence.append(blank);
      if (item.after) sentence.append(inlineRich(item.after));

      const cardBox = element("div", [
        richText(item.prompt, "frage"),
        sentence,
      ], "karte");

      const input = element("input", "", "antwort");
      input.type = "text";
      input.ariaLabel = t("cloze.inputAria");
      input.placeholder = t("cloze.inputPlaceholder");
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("autocapitalize", "off");
      input.setAttribute("autocorrect", "off");

      const hintLine = element("p", "", "hinweis");
      const feedback = element("div", [], "ranked-feedback");
      feedback.ariaLive = "polite";

      const submit = element("button", t("common.check"), "primaer");
      submit.dataset.hint = "Enter";

      const tipBtn = button(t("cloze.tipBtn"), () => {
        usedHint = true;
        hintLine.textContent = t("cloze.tipText", { hint: clozeHint(item.missing) });
        tipBtn.disabled = true;
        input.focus();
      });

      const skipBtn = button(t("common.skip"), () => evaluate(null));

      const evaluate = (given: string | null) => {
        if (solved) return;
        solved = true;
        const correct = given !== null && checkClozeAnswer(item, given);
        results.push({ item, given, correct, usedHint });

        input.disabled = true;
        submit.disabled = true;
        tipBtn.disabled = true;
        skipBtn.disabled = true;

        blank.textContent = item.missing;
        blank.classList.add(correct ? "luecke-richtig" : "luecke-falsch");

        const nextBtn = withKey(button(index + 1 < items.length ? t("common.next") : t("cloze.resultsBtn"), () => {
          index++;
          showItem();
        }, "primaer"), "Enter");

        const message = correct
          ? t("cloze.correct")
          : given === null
            ? t("cloze.skipped", { word: item.missing })
            : t("cloze.wrong", { word: item.missing });

        feedback.replaceChildren(
          element("p", message, correct ? "richtig" : "fehler"),
          element("div", [nextBtn], "knoepfe"),
        );
        nextBtn.focus();
      };

      const form = element("form", [
        input,
        hintLine,
        element("div", [submit, tipBtn, skipBtn], "knoepfe"),
      ]);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const value = input.value.trim();
        if (value.length > 0) evaluate(value);
      });

      showPage([
        element("div", [
          element("p", place(), "ort"),
          element("p", t("cloze.cardProgress", { index: index + 1, total: items.length }), "hinweis"),
          cardBox,
          form,
          feedback,
        ], "fragen"),
      ], back, undefined, { fullscreen: true });
      input.focus();
    };

    showItem();
  }

  function showClozeResult(rows: ClozeResultRow[], limit: number): void {
    const correct = rows.filter((row) => row.correct).length;
    const withoutHint = rows.filter((row) => row.correct && !row.usedHint).length;
    const percent = rows.length > 0 ? Math.round((correct / rows.length) * 100) : 0;
    const renderResult = () => {
      const again = button(t("common.newRound"), () => run(limit), "primaer");

      showPage([
        pageTitle(place(), t("cloze.resultTitle", { correct, total: rows.length }), t("quiz.hitRate", { percent })),
        element("section", [
          element("div", [
            statBox(`${correct} / ${rows.length}`, t("cloze.statCorrect")),
            statBox(String(withoutHint), t("cloze.statNoTip")),
            statBox(`${percent} %`, t("memory.statRate")),
          ], "werte"),
        ], "bereich"),
        element("div", [again, button(t("common.otherLength"), showSetup)], "knoepfe"),
        element("ol", rows.map((row) => {
          const li = element("li", [
            richText(row.item.prompt),
            element("p", row.correct ? t("common.correctMark") : t("common.wrongMark"), row.correct ? "richtig" : "fehler"),
          ]);
          if (!row.correct) {
            li.append(element("p", t("cloze.yourAnswerLine", { answer: row.given ?? t("common.skippedWord") })));
          }
          li.append(
            element("p", t("cloze.targetWordLine", { word: row.item.missing })),
            richText(row.item.fullBack),
          );
          return li;
        }), "auswertung"),
      ], back, undefined, { rerender: renderResult });
      again.focus({ preventScroll: true });
    };
    renderResult();
  }

  showSetup();
}

function inlineRich(text: string): HTMLElement {
  const box = richText(text);
  box.classList.add("inline-inhalt");
  return box;
}

function statBox(value: string, label: string): HTMLElement {
  return element("div", [element("span", value, "wert"), element("span", label)], "kennzahl");
}
