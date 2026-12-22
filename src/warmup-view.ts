// B2 Warm-up (max. 3 Min., überspringbar, in Einstellungen abschaltbar):
// Optionaler Start: Gedanken-Parkplatz (Attention Residue abladen) + Fokus-Wahl (Logik/Lesen/Zufällig).
// Teil 1: bis zu 5 schnelle Karten vom Vortag (überspringen, falls keine).
// Teil 2: max. 90 s ein Mini-Denkspiel (Stroop 15, Kopfrechnen 8 oder Schulte 5×5 mit Fixpunkt).
// Antworten im Warm-up fliessen nicht in FSRS ein.
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle } from "./dom.ts";
import type { Card } from "./format.ts";
import { t, tPlural, type TranslationKey } from "./i18n.ts";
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

const COLOR_KEYS: Record<string, TranslationKey> = {
  rot: "warmup.color.rot",
  blau: "warmup.color.blau",
  gruen: "warmup.color.gruen",
  gelb: "warmup.color.gelb",
};

const WORD_TO_COLOR_ID: Record<string, string> = {
  ROT: "rot",
  BLAU: "blau",
  GRÜN: "gruen",
  GELB: "gelb",
};

function localizedSchulteEval(seconds: number): { label: string; detail: string } {
  evaluateSchulteTime(seconds);
  if (seconds < 25) return { label: t("warmup.schulteFast"), detail: t("warmup.schulteFastDetail") };
  if (seconds <= 40) return { label: t("warmup.schulteMid"), detail: t("warmup.schulteMidDetail") };
  return { label: t("warmup.schulteSlow"), detail: t("warmup.schulteSlowDetail") };
}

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
    const go = button(t("warmup.learnNow"), onDone, "primaer");
    showPage([
      element("div", [
        pageTitle(t("warmup.title"), t("warmup.awake"), summaryText),
        ...(extraNote ? [element("p", extraNote, "unterzeile")] : []),
        ...(parkedThought
          ? [element("p", t("warmup.parkedNote", { thought: parkedThought }), "hinweis")]
          : []),
        element("p", t("warmup.fsrsNote"), "hinweis"),
        element("div", [go], "knoepfe"),
      ], "runde"),
    ], onDone, undefined, { fullscreen: true });
    go.focus();
  };

  // --- Auftakt: Gedanken-Parkplatz (30 s, optional) & Fokus-Wahl ---
  function showPrep(): void {
    const thoughtInput = element("textarea", parkedThought, "feld warmup-parkplatz");
    thoughtInput.rows = 2;
    thoughtInput.placeholder = t("warmup.thoughtPlaceholder");
    thoughtInput.ariaLabel = t("warmup.thoughtAria");

    const focusOptions: [WarmupFocus, string, string][] = [
      ["auto", t("warmup.focusAuto"), t("warmup.focusAutoDesc")],
      ["logic", t("warmup.focusLogic"), t("warmup.focusLogicDesc")],
      ["reading", t("warmup.focusReading"), t("warmup.focusReadingDesc")],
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

    const startBtn = button(t("home.warmupStart"), () => {
      parkedThought = thoughtInput.value.trim();
      runPart1();
    }, "primaer");

    const part1Info = recalledCards.length > 0
      ? t("warmup.yesterdayPrefix", { count: tPlural(recalledCards.length, "unit.card.one", "unit.card.many") })
      : "";
    const focusInfo =
      focus === "reading"
        ? t("warmup.focusInfoReading")
        : focus === "logic"
          ? t("warmup.focusInfoLogic")
          : t("warmup.focusInfoAuto");

    showPage([
      element("div", [
        pageTitle(t("warmup.prepPlace"), t("warmup.prepTitle"), `${part1Info}${focusInfo}.`),
        element("section", [
          element("h2", t("warmup.step1Title")),
          element("p", t("warmup.step1Desc"), "hinweis"),
          thoughtInput,
          element("h2", t("warmup.step2Title")),
          element("div", focusButtons, "knoepfe"),
        ], "bereich warmup-prep"),
        element("div", [
          startBtn,
          button(t("common.skip"), finish),
        ], "knoepfe"),
      ], "runde"),
    ], finish, undefined, { fullscreen: true });

    fullscreenMeta().replaceChildren(
      element("span", t("warmup.prepMeta"), "lern-zaehler"),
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
          withKey(button(t("common.next"), advance, "primaer"), " "),
          button(t("warmup.toGame"), runPart2),
        );
        reverse.focus({ preventScroll: true });
      };

      sheet.addEventListener("click", turn);
      const flip = withKey(button(t("cards.showAnswer"), turn, "primaer"), " ");
      controls.append(flip, button(t("common.skip"), runPart2));

      showPage([
        element("div", [
          element("p", t("warmup.part1Hint"), "hinweis"),
          element("div", [sheet], "lernkarte"),
          controls,
        ], "runde"),
      ], finish, undefined, { fullscreen: true });

      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(index, recalledCards.length, t("warmup.part1Meta")),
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
          showSummary(t("warmup.stroopDone", { correct, total: index }));
          return;
        }
        const item = rounds[index];
        const wordId = WORD_TO_COLOR_ID[item.word] ?? "rot";
        const displayWord = t(COLOR_KEYS[wordId] ?? "warmup.color.rot").toUpperCase();
        const word = element("div", displayWord, "stroop-wort");
        word.style.color = item.inkCss;

        const timerLabel = element("span", `${timeLeft()} s`, "zeit-wert");
        const answer = (colorId: string) => {
          if (colorId === item.inkId) correct++;
          index++;
          renderStroop();
        };

        const buttons = STROOP_COLORS.map((color, i) =>
          withKey(button(t(COLOR_KEYS[color.id] ?? "warmup.color.rot"), () => answer(color.id), "stroop-knopf"), String(i + 1)),
        );

        stopTimer();
        timerId = window.setInterval(() => {
          const left = timeLeft();
          timerLabel.textContent = `${left} s`;
          if (left <= 0) {
            stopTimer();
            showSummary(t("warmup.stroopTimeout", { correct, total: index }));
          }
        }, 250);

        showPage([
          element("div", [
            element("div", [
              element("span", t("warmup.stroopHint"), "hinweis"),
              timerLabel,
            ], "ranked-leiste"),
            element("div", [word], "karte"),
            element("div", buttons, "stroop-optionen"),
            element("div", [button(t("common.skip"), finish)], "knoepfe"),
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
          showSummary(t("warmup.mathDone", { correct, total: index }));
          return;
        }
        const task = tasks[index];
        const timerLabel = element("span", `${timeLeft()} s`, "zeit-wert");
        const input = element("input", "", "antwort");
        input.type = "number";
        input.inputMode = "numeric";
        input.ariaLabel = t("warmup.mathAria", { prompt: task.prompt });
        input.autocomplete = "off";

        const form = element("form", [
          input,
          element("div", [
            element("button", t("common.check"), "primaer"),
            button(t("common.skip"), finish),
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
            showSummary(t("warmup.mathTimeout", { correct, total: index }));
          }
        }, 250);

        showPage([
          element("div", [
            element("div", [
              element("span", t("warmup.mathHint"), "hinweis"),
              timerLabel,
            ], "ranked-leiste"),
            element("div", [element("strong", `${task.prompt} = ?`, "stroop-wort")], "karte"),
            form,
          ], "runde"),
        ], finish, stopTimer, { fullscreen: true });

        fullscreenMeta().replaceChildren(
          renderFullscreenProgress(index, tasks.length, t("warmup.mathMeta")),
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
    const targetLabel = element("strong", t("warmup.schulteTarget", { num: 1 }));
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
          const evalResult = localizedSchulteEval(sec);
          showSummary(
            t("warmup.schulteDone", {
              seconds: tPlural(sec, "unit.second.one", "unit.second.many"),
              label: evalResult.label,
            }),
            evalResult.detail,
          );
          return;
        }
        targetLabel.textContent = t("warmup.schulteTarget", { num: expected });
        fullscreenMeta().replaceChildren(
          renderFullscreenProgress(expected - 1, 25, "Warm-up · Schulte 5×5"),
        );
      }, cls);
      if (isCenter) cell.title = t("warmup.schulteCenter");
      return cell;
    });

    timerId = window.setInterval(() => {
      const left = timeLeft();
      timerLabel.textContent = `${left} s`;
      if (left <= 0) {
        stopTimer();
        showSummary(t("warmup.schulteTimeout", { reached: expected - 1 }));
      }
    }, 250);

    showPage([
      element("div", [
        element("div", [
          targetLabel,
          timerLabel,
        ], "ranked-leiste"),
        element("p", t("warmup.schulteHint"), "hinweis"),
        element("div", cells, "schulte-brett"),
        element("div", [button(t("common.skip"), finish)], "knoepfe"),
      ], "runde"),
    ], finish, stopTimer, { fullscreen: true });

    fullscreenMeta().replaceChildren(
      renderFullscreenProgress(0, 25, "Warm-up · Schulte 5×5"),
    );
  }

  showPrep();
}
