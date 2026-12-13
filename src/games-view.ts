// Minispiele: Memory (Paare finden) und Lückentext aus den bestehenden Lernkarten
import { buildClozeItems, checkClozeAnswer, clozeHint, type ClozeItem } from "./cloze.ts";
import { button, choice, element, pageTitle, plural } from "./dom.ts";
import type { Card } from "./format.ts";
import { formatPath, type Folder } from "./library.ts";
import { buildMemoryBoard, isMemoryMatch, MEMORY_PAIR_COUNTS, type MemoryTile } from "./memory.ts";
import { richText } from "./render.ts";
import { showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import { formatTime } from "./stats.ts";

export function showGames(folder: Folder, back: () => void): void {
  const place = `${formatPath(folder.path)} · Minispiele`;
  const cards = folder.chapters.flatMap((chapter) => chapter.cards);
  const clozeCount = buildClozeItems(cards, () => 0).length;
  const here = () => showGames(folder, back);

  showPage([
    pageTitle(
      place,
      "Minispiele",
      "Spielerisch üben mit deinen bestehenden Karten – dein FSRS-Plan bleibt unverändert.",
    ),
    element("div", [
      choice(
        "Memory",
        cards.length >= 2
          ? "Finde passende Paare aus Vorder- und Rückseite"
          : "Braucht mindestens 2 Karten",
        () => showMemory(folder, cards, here),
        cards.length >= 2,
      ),
      choice(
        "Lückentext",
        clozeCount > 0
          ? "Tippe das fehlende Wort aus der Antwort selbst ein"
          : "Keine passenden Karten vorhanden",
        () => showCloze(folder, cards, here),
        clozeCount > 0,
      ),
    ], "auswahl hervorgehoben"),
  ], back);
}

// --- Memory ---

export function showMemory(folder: Folder, cards: Card[], back: () => void): void {
  const place = `${formatPath(folder.path)} · Memory`;

  function showSetup(): void {
    const buttons: HTMLButtonElement[] = MEMORY_PAIR_COUNTS.map((pairs) => {
      const btn = button(`${pairs} Paare (${pairs * 2} Karten)`, () => run(pairs), pairs === 6 ? "primaer" : "");
      btn.disabled = cards.length < pairs;
      return btn;
    });

    if (cards.length < MEMORY_PAIR_COUNTS[0]) {
      const allBtn = button(
        `${plural(cards.length, "Paar", "Paare")} (${cards.length * 2} Karten)`,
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
      pageTitle(place, "Wie viele Paare?", "Ordne jede Vorderseite der passenden Rückseite zu."),
      element("div", buttons, "knoepfe"),
    ], back);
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

    const pairsLabel = element("span", `0 von ${totalPairs} Paaren`, "ranked-punkte");
    const movesLabel = element("span", "0 Züge", "hinweis");
    const timeLabel = element("span", "0:00", "zeit-wert");
    timeLabel.role = "timer";

    const status = element("p", "Decke zwei Karten auf.", "hinweis");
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
        element("span", tile.side === "front" ? "Frage" : "Antwort", "memory-typ"),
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
      movesLabel.textContent = plural(moves, "Zug", "Züge");

      const [first, second] = open;
      if (isMemoryMatch(first.tile, second.tile)) {
        matched.add(first.tile.tileId);
        matched.add(second.tile.tileId);
        first.node.classList.add("memory-treffer");
        second.node.classList.add("memory-treffer");
        first.node.disabled = second.node.disabled = true;
        open = [];

        const foundPairs = matched.size / 2;
        pairsLabel.textContent = `${foundPairs} von ${totalPairs} Paaren`;
        status.textContent = "✓ Paar gefunden!";
        status.className = "richtig";

        if (foundPairs === totalPairs) {
          const elapsedSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          stopAll();
          window.setTimeout(() => showMemoryResult(totalPairs, moves, elapsedSeconds, pairCount), 450);
        }
      } else {
        first.node.classList.add("memory-falsch");
        second.node.classList.add("memory-falsch");
        status.textContent = "Passt nicht – probiere es nochmals.";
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
      element("p", place, "ort"),
      element("div", [pairsLabel, movesLabel, timeLabel], "ranked-leiste"),
      status,
      board,
    ], back, stopAll, { fullscreen: true });
  }

  function showMemoryResult(pairs: number, moves: number, seconds: number, pairCount: number): void {
    const efficiency = moves > 0 ? Math.round((pairs / moves) * 100) : 100;
    const again = button("Neue Runde", () => run(pairCount), "primaer");
    showPage([
      pageTitle(place, "Alle Paare gefunden!", `${plural(pairs, "Paar", "Paare")} in ${plural(moves, "Zug", "Zügen")}.`),
      element("section", [
        element("div", [
          statBox(String(pairs), "Paare"),
          statBox(String(moves), "Züge"),
          statBox(formatTime(seconds), "Zeit"),
          statBox(`${efficiency} %`, "Trefferquote"),
        ], "werte"),
      ], "bereich"),
      element("div", [again, button("Andere Grösse", showSetup)], "knoepfe"),
    ], back);
    again.focus();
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
  const place = `${formatPath(folder.path)} · Lückentext`;
  const totalAvailable = buildClozeItems(cards, () => 0).length;

  function showSetup(): void {
    const lengths = CLOZE_LENGTHS.map((length) => {
      const btn = button(`${length} Karten`, () => run(length));
      btn.disabled = totalAvailable < length;
      return btn;
    });
    const startAll = button(`Alle (${totalAvailable})`, () => run(totalAvailable), "primaer");
    showPage([
      pageTitle(
        place,
        "Lückentext",
        "Ergänze das fehlende Wort aus der Antwort. Bei Code zählt Gross- und Kleinschreibung.",
      ),
      element("div", [...lengths, startAll], "knoepfe"),
    ], back);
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
      input.ariaLabel = "Fehlendes Wort";
      input.placeholder = "Fehlendes Wort eintippen …";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("autocapitalize", "off");
      input.setAttribute("autocorrect", "off");

      const hintLine = element("p", "", "hinweis");
      const feedback = element("div", [], "ranked-feedback");
      feedback.ariaLive = "polite";

      const submit = element("button", "Prüfen", "primaer");
      submit.dataset.hint = "Enter";

      const tipBtn = button("Tipp", () => {
        usedHint = true;
        hintLine.textContent = `Tipp: ${clozeHint(item.missing)}`;
        tipBtn.disabled = true;
        input.focus();
      });

      const skipBtn = button("Überspringen", () => evaluate(null));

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

        const nextBtn = withKey(button(index + 1 < items.length ? "Weiter" : "Auswertung", () => {
          index++;
          showItem();
        }, "primaer"), "Enter");

        const message = correct
          ? "✓ Richtig!"
          : given === null
            ? `Übersprungen · Gesucht war: ${item.missing}`
            : `✗ Falsch · Gesucht war: ${item.missing}`;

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
          element("p", place, "ort"),
          element("p", `Karte ${index + 1} von ${items.length}`, "hinweis"),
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
    const again = button("Neue Runde", () => run(limit), "primaer");

    showPage([
      pageTitle(place, `${correct} von ${rows.length} richtig`, `Trefferquote ${percent} %`),
      element("section", [
        element("div", [
          statBox(`${correct} / ${rows.length}`, "Richtig"),
          statBox(String(withoutHint), "Ohne Tipp"),
          statBox(`${percent} %`, "Trefferquote"),
        ], "werte"),
      ], "bereich"),
      element("div", [again, button("Andere Länge", showSetup)], "knoepfe"),
      element("ol", rows.map((row) => {
        const li = element("li", [
          richText(row.item.prompt),
          element("p", row.correct ? "✓ Richtig" : "✗ Falsch", row.correct ? "richtig" : "fehler"),
        ]);
        if (!row.correct) {
          li.append(element("p", `Deine Antwort: ${row.given ?? "übersprungen"}`));
        }
        li.append(
          element("p", `Gesuchtes Wort: ${row.item.missing}`),
          richText(row.item.fullBack),
        );
        return li;
      }), "auswertung"),
    ], back);
    again.focus({ preventScroll: true });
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
