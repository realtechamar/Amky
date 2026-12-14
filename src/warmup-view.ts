// B2 Warm-up (max. 3 Min., überspringbar, in Einstellungen abschaltbar):
// Optionaler Start: Gedanken-Parkplatz (Attention Residue abladen) + Fokus-Wahl (Logik/Lesen/Zufällig).
// Teil 1: bis zu 5 schnelle Karten vom Vortag (überspringen, falls keine).
// Teil 2: max. 90 s ein Mini-Denkspiel (Stroop 15, Kopfrechnen 8 oder Schulte 5×5 mit Fixpunkt).
// Antworten im Warm-up fliessen nicht in FSRS ein.
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import type { Card } from "./format.ts";
import { readProgress } from "./progress-store.ts";
import { richText } from "./render.ts";
import { fullscreenMeta, showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import {
  evaluateSchulteTime,
  generateMathTasks,
  generateSchulteGrid,
  generateStroopRounds,
  markWarmupDoneToday,
  pickWarmupGameForFocus,
  STROOP_COLORS,
  yesterdayCards,
  type WarmupFocus,
} from "./warmup.ts";

const PART2_LIMIT_SECONDS = 90;

export async function showWarmup(allCards: readonly Card[], onDone: () => void): Promise<void> {
  let recalledCards: Card[] = [];
  try {
    const { progress } = await readProgress();
    recalledCards = yesterdayCards(allCards, progress.cards, new Date(), 5);
  } catch {
    recalledCards = [];
  }

  let focus: WarmupFocus = "auto";
  let parkedThought = "";

  const finish = () => {
    markWarmupDoneToday();
    onDone();
  };

  const showSummary = (summaryText: string, extraNote?: string) => {
    markWarmupDoneToday();
    const go = button("Jetzt lernen", onDone, "primaer");
    showPage([
      element("div", [
        pageTitle("Warm-up", "Kopf ist wach!", summaryText),
        ...(extraNote ? [element("p", extraNote, "unterzeile")] : []),
        ...(parkedThought
          ? [element("p", `Geparkter Gedanke (nur für dich nach der Session): «${parkedThought}»`, "hinweis")]
          : []),
        element("p", "Warm-up-Antworten verändern deinen FSRS-Lernplan nicht.", "hinweis"),
        element("div", [go], "knoepfe"),
      ], "runde"),
    ], onDone, undefined, { fullscreen: true });
    go.focus();
  };

  // --- Auftakt: Gedanken-Parkplatz (30 s, optional) & Fokus-Wahl ---
  function showPrep(): void {
    const thoughtInput = element("textarea", parkedThought, "feld warmup-parkplatz");
    thoughtInput.rows = 2;
    thoughtInput.placeholder = "Optional: Was schwirrt dir noch im Kopf herum? Kurz abladen – wird nicht gespeichert …";
    thoughtInput.ariaLabel = "Gedanken-Parkplatz (optional)";

    const focusOptions: [WarmupFocus, string, string][] = [
      ["auto", "Zufällig", "Mix aus allen drei Spielen"],
      ["logic", "Logik & Code", "Stroop oder Kopfrechnen"],
      ["reading", "Lesen & Texte", "Schulte-Tabelle 5×5"],
    ];

    const focusButtons = focusOptions.map(([id, label, desc]) => {
      const btn = button("", () => {
        parkedThought = thoughtInput.value.trim();
        focus = id;
        showPrep();
      }, focus === id ? "filter-knopf primaer" : "filter-knopf");
      btn.ariaPressed = String(focus === id);
      btn.title = desc;
      btn.textContent = label;
      return btn;
    });

    const startBtn = button("Warm-up starten", () => {
      parkedThought = thoughtInput.value.trim();
      runPart1();
    }, "primaer");

    const part1Info = recalledCards.length > 0
      ? `${plural(recalledCards.length, "Karte", "Karten")} von gestern + `
      : "";
    const focusInfo =
      focus === "reading"
        ? "Schulte-Tabelle 5×5 (Blickfeld & Lesefluss)"
        : focus === "logic"
          ? "Stroop oder Kopfrechnen (Arbeitsgedächtnis & Fokus)"
          : "ein kurzes Denkspiel (max. 90 s)";

    showPage([
      element("div", [
        pageTitle(
          "Warm-up · Kopf frei machen",
          "Bereit in 2 Minuten",
          `${part1Info}${focusInfo}.`,
        ),
        element("section", [
          element("h2", "1. Gedanken-Parkplatz (optional)"),
          element("p", "Offene Gedanken blockieren das Arbeitsgedächtnis. Kurz parken und nach dem Lernen erledigen.", "hinweis"),
          thoughtInput,
          element("h2", "2. Passend zu deiner Lernaufgabe"),
          element("div", focusButtons, "knoepfe"),
        ], "bereich warmup-prep"),
        element("div", [
          startBtn,
          button("Überspringen", finish),
        ], "knoepfe"),
      ], "runde"),
    ], finish, undefined, { fullscreen: true });

    fullscreenMeta().replaceChildren(
      element("span", "Warm-up · Vorbereitung", "lern-zaehler"),
    );
    startBtn.focus();
  }

  // --- Teil 1: 5 schnelle Karten vom Vortag ---
  function runPart1(): void {
    if (recalledCards.length === 0) {
      runPart2();
      return;
    }
    let index = 0;

    const showNext = () => {
      if (index >= recalledCards.length) {
        runPart2();
        return;
      }
      const card = recalledCards[index];
      const front = element("div", [richText(card.front)], "seite");
      const reverse = element("div", [richText(card.front, "frage"), richText(card.back)], "seite rueckseite");
      reverse.tabIndex = -1;
      reverse.inert = true;
      const sheet = element("div", [front, reverse], "blatt");
      const controls = element("div", [], "knoepfe");
      let turned = false;

      const advance = () => {
        index++;
        showNext();
      };

      const turn = () => {
        if (turned) return;
        turned = true;
        sheet.classList.add("umgedreht");
        front.inert = true;
        reverse.inert = false;
        controls.replaceChildren(
          withKey(button("Weiter", advance, "primaer"), " "),
          button("Zum Denkspiel", runPart2),
        );
        reverse.focus({ preventScroll: true });
      };

      sheet.addEventListener("click", turn);
      const flip = withKey(button("Antwort zeigen", turn, "primaer"), " ");
      controls.append(flip, button("Überspringen", runPart2));

      showPage([
        element("div", [
          element("p", "Teil 1 · Kurzabruf von gestern (zählt nicht für FSRS)", "hinweis"),
          element("div", [sheet], "lernkarte"),
          controls,
        ], "runde"),
      ], finish, undefined, { fullscreen: true });

      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(index, recalledCards.length, "Warm-up · Gestern"),
      );
      flip.focus();
    };

    showNext();
  }

  // --- Teil 2: max. 90 s ein Mini-Denkspiel ---
  function runPart2(): void {
    const kind = pickWarmupGameForFocus(focus);
    const deadline = Date.now() + PART2_LIMIT_SECONDS * 1000;
    let timerId = 0;
    const stopTimer = () => clearInterval(timerId);

    const timeLeft = () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

    if (kind === "stroop") {
      const rounds = generateStroopRounds(15);
      let index = 0;
      let correct = 0;

      const renderStroop = () => {
        if (index >= rounds.length || timeLeft() <= 0) {
          stopTimer();
          showSummary(`Stroop beendet: ${correct} von ${index} richtig.`);
          return;
        }
        const item = rounds[index];
        const word = element("div", item.word, "stroop-wort");
        word.style.color = item.inkCss;

        const timerLabel = element("span", `${timeLeft()} s`, "zeit-wert");
        const answer = (colorId: string) => {
          if (colorId === item.inkId) correct++;
          index++;
          renderStroop();
        };

        const buttons = STROOP_COLORS.map((color, i) =>
          withKey(button(color.label, () => answer(color.id), "stroop-knopf"), String(i + 1)),
        );

        stopTimer();
        timerId = window.setInterval(() => {
          const left = timeLeft();
          timerLabel.textContent = `${left} s`;
          if (left <= 0) {
            stopTimer();
            showSummary(`Zeit abgelaufen · Stroop: ${correct} von ${index} richtig.`);
          }
        }, 250);

        showPage([
          element("div", [
            element("div", [
              element("span", "Teil 2 · Wähle die FARBE des Wortes (nicht den Text)", "hinweis"),
              timerLabel,
            ], "ranked-leiste"),
            element("div", [word], "karte"),
            element("div", buttons, "stroop-optionen"),
            element("div", [button("Überspringen", finish)], "knoepfe"),
          ], "runde"),
        ], finish, stopTimer, { fullscreen: true });

        fullscreenMeta().replaceChildren(
          renderFullscreenProgress(index, rounds.length, "Warm-up · Stroop"),
        );
      };
      renderStroop();
      return;
    }

    if (kind === "math") {
      const tasks = generateMathTasks(8);
      let index = 0;
      let correct = 0;

      const renderMath = () => {
        if (index >= tasks.length || timeLeft() <= 0) {
          stopTimer();
          showSummary(`Kopfrechnen beendet: ${correct} von ${index} richtig.`);
          return;
        }
        const task = tasks[index];
        const timerLabel = element("span", `${timeLeft()} s`, "zeit-wert");
        const input = element("input", "", "antwort");
        input.type = "number";
        input.inputMode = "numeric";
        input.ariaLabel = `Ergebnis für ${task.prompt}`;
        input.autocomplete = "off";

        const form = element("form", [
          input,
          element("div", [
            element("button", "Prüfen", "primaer"),
            button("Überspringen", finish),
          ], "knoepfe"),
        ]);
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          if (input.value.trim() === "") return;
          if (Number(input.value.trim()) === task.answer) correct++;
          index++;
          renderMath();
        });

        stopTimer();
        timerId = window.setInterval(() => {
          const left = timeLeft();
          timerLabel.textContent = `${left} s`;
          if (left <= 0) {
            stopTimer();
            showSummary(`Zeit abgelaufen · Kopfrechnen: ${correct} von ${index} richtig.`);
          }
        }, 250);

        showPage([
          element("div", [
            element("div", [
              element("span", "Teil 2 · Kopfrechnen", "hinweis"),
              timerLabel,
            ], "ranked-leiste"),
            element("div", [element("strong", `${task.prompt} = ?`, "stroop-wort")], "karte"),
            form,
          ], "runde"),
        ], finish, stopTimer, { fullscreen: true });

        fullscreenMeta().replaceChildren(
          renderFullscreenProgress(index, tasks.length, "Warm-up · Kopfrechnen"),
        );
        input.focus();
      };
      renderMath();
      return;
    }

    // Schulte-Tabelle 5×5 (1 Runde: Blick locker auf dem Mittelpunkt halten, 1 bis 25 antippen)
    const grid = generateSchulteGrid();
    let expected = 1;
    const started = Date.now();
    const targetLabel = element("strong", "Gesucht: 1");
    const timerLabel = element("span", `${timeLeft()} s`, "zeit-wert");

    const cells = grid.map((num, idx) => {
      const isCenter = idx === 12;
      const cls = isCenter ? "schulte-zelle schulte-mitte" : "schulte-zelle";
      const cell = button(String(num), () => {
        if (num !== expected) return;
        cell.disabled = true;
        cell.classList.add("schulte-treffer");
        expected++;
        if (expected > 25) {
          stopTimer();
          const sec = Math.max(1, Math.round((Date.now() - started) / 1000));
          const evalResult = evaluateSchulteTime(sec);
          showSummary(
            `Schulte-Tabelle 5×5 in ${plural(sec, "Sekunde", "Sekunden")} gelöst (${evalResult.label})!`,
            evalResult.detail,
          );
          return;
        }
        targetLabel.textContent = `Gesucht: ${expected}`;
        fullscreenMeta().replaceChildren(
          renderFullscreenProgress(expected - 1, 25, "Warm-up · Schulte 5×5"),
        );
      }, cls);
      if (isCenter) cell.title = "Fixpunkt in der Mitte";
      return cell;
    });

    timerId = window.setInterval(() => {
      const left = timeLeft();
      timerLabel.textContent = `${left} s`;
      if (left <= 0) {
        stopTimer();
        showSummary(`Zeit abgelaufen · Schulte 5×5 bis ${expected - 1} von 25 geschafft.`);
      }
    }, 250);

    showPage([
      element("div", [
        element("div", [
          targetLabel,
          timerLabel,
        ], "ranked-leiste"),
        element(
          "p",
          "Halte den Blick locker auf dem markierten Mittelpunkt und tippe 1 bis 25 aus dem Augenwinkel an.",
          "hinweis",
        ),
        element("div", cells, "schulte-brett"),
        element("div", [button("Überspringen", finish)], "knoepfe"),
      ], "runde"),
    ], finish, stopTimer, { fullscreen: true });

    fullscreenMeta().replaceChildren(
      renderFullscreenProgress(0, 25, "Warm-up · Schulte 5×5"),
    );
  }

  showPrep();
}
