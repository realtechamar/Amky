// B2 Warm-up (max. 3 Min., überspringbar, in Einstellungen abschaltbar):
// Teil 1: 5 schnelle Karten vom Vortag (überspringen, falls keine).
// Teil 2: max. 90 s ein zufälliges Mini-Denkspiel (Stroop 15, Kopfrechnen 8, Schulte 5×5).
// Antworten im Warm-up fliessen nicht in FSRS ein.
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import type { Card } from "./format.ts";
import { readProgress } from "./progress-store.ts";
import { richText } from "./render.ts";
import { fullscreenMeta, showPage } from "./shell.ts";
import { withKey } from "./shortcuts.ts";
import {
  generateMathTasks,
  generateSchulteGrid,
  generateStroopRounds,
  markWarmupDoneToday,
  pickWarmupGame,
  STROOP_COLORS,
  yesterdayCards,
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

  const finish = () => {
    markWarmupDoneToday();
    onDone();
  };

  const showSummary = (summaryText: string) => {
    markWarmupDoneToday();
    const go = button("Jetzt lernen", onDone, "primaer");
    showPage([
      element("div", [
        pageTitle("Warm-up", "Kopf ist wach!", summaryText),
        element("p", "Warm-up-Antworten verändern deinen FSRS-Lernplan nicht.", "hinweis"),
        element("div", [go], "knoepfe"),
      ], "runde"),
    ], onDone, undefined, { fullscreen: true });
    go.focus();
  };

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

  // --- Teil 2: max. 90 s ein zufälliges Mini-Denkspiel ---
  function runPart2(): void {
    const kind = pickWarmupGame();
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

    // Schulte-Tabelle 5×5 (1 Runde: 1 bis 25 der Reihe nach antippen)
    const grid = generateSchulteGrid();
    let expected = 1;
    const started = Date.now();
    const targetLabel = element("strong", "Gesucht: 1");
    const timerLabel = element("span", `${timeLeft()} s`, "zeit-wert");

    const cells = grid.map((num) => {
      const cell = button(String(num), () => {
        if (num !== expected) return;
        cell.disabled = true;
        cell.classList.add("schulte-treffer");
        expected++;
        if (expected > 25) {
          stopTimer();
          const sec = Math.max(1, Math.round((Date.now() - started) / 1000));
          showSummary(`Schulte-Tabelle 5×5 in ${plural(sec, "Sekunde", "Sekunden")} gelöst!`);
          return;
        }
        targetLabel.textContent = `Gesucht: ${expected}`;
        fullscreenMeta().replaceChildren(
          renderFullscreenProgress(expected - 1, 25, "Warm-up · Schulte 5×5"),
        );
      }, "schulte-zelle");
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
        element("p", "Tippe die Zahlen von 1 bis 25 der Reihe nach an.", "hinweis"),
        element("div", cells, "schulte-brett"),
        element("div", [button("Überspringen", finish)], "knoepfe"),
      ], "runde"),
    ], finish, stopTimer, { fullscreen: true });

    fullscreenMeta().replaceChildren(
      renderFullscreenProgress(0, 25, "Warm-up · Schulte 5×5"),
    );
  }

  runPart1();
}
