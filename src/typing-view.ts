// Ansicht für die Lernmethode «Tippen» (wie keybr):
// Vollbild-Tippen Zeichen für Zeichen, Live-WPM, Genauigkeit, Backspace,
// iOS/Mobile-sicheres Eingabefeld (>= 16 px) und Fehlerzeilen-Wiederholung.
// Fliesst nie in FSRS ein; speichert WPM & Genauigkeit pro Tag lokal in typing-store.ts.
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle } from "./dom.ts";
import { t, tPlural } from "./i18n.ts";
import { formatPath, type Folder } from "./library.ts";
import { loadPreferences, savePreferences } from "./preferences.ts";
import { fullscreenMeta, showPage } from "./shell.ts";
import { dayKey, formatDuration } from "./stats.ts";
import {
  buildTypingLines,
  calculateAccuracy,
  calculateWpm,
  charsMatch,
  evaluateTypingLine,
  rankErrorLines,
  type LineErrorRecord,
} from "./typing.ts";
import { saveTypingRun } from "./typing-store.ts";

export function showTyping(folder: Folder, back: () => void): void {
  const place = () => t("typing.place", { path: formatPath(folder.path) });
  const hasExplicit = folder.chapters.some((ch) => (ch.typing?.length ?? 0) > 0);

  function showSetup(): void {
    const prefs = loadPreferences();
    const lines = buildTypingLines(folder, { shuffle: false });

    const caseBox = element("input");
    caseBox.type = "checkbox";
    caseBox.checked = prefs.typingCaseSensitive;
    caseBox.addEventListener("change", () => {
      savePreferences({ typingCaseSensitive: caseBox.checked });
    });

    const shuffleBox = element("input");
    shuffleBox.type = "checkbox";
    shuffleBox.checked = prefs.typingShuffle;
    shuffleBox.addEventListener("change", () => {
      savePreferences({ typingShuffle: shuffleBox.checked });
    });

    const startBtn = button(
      t("typing.startBtn", { count: tPlural(lines.length, "unit.line.one", "unit.line.many") }),
      () => {
        const current = loadPreferences();
        const ready = buildTypingLines(folder, { shuffle: current.typingShuffle });
        runSession(ready, current.typingCaseSensitive);
      },
      "primaer",
    );
    startBtn.disabled = lines.length === 0;

    const sourceHint = hasExplicit ? t("typing.sourceExplicit") : t("typing.sourceCards");

    showPage([
      pageTitle(place(), t("typing.title"), t("typing.subtitle")),
      element("section", [
        element("p", sourceHint, "hinweis"),
        element("label", [
          caseBox,
          t("typing.caseSensitive"),
        ], "option"),
        element("label", [
          shuffleBox,
          t("typing.shuffle"),
        ], "option"),
        element("div", [startBtn], "knoepfe"),
      ], "bereich"),
    ], back, undefined, { rerender: showSetup });
    if (!startBtn.disabled) startBtn.focus();
  }

  function runSession(lines: string[], caseSensitive: boolean): void {
    if (lines.length === 0) {
      showSetup();
      return;
    }

    let lineIndex = 0;
    let startedAt: number | null = null;
    let completedCorrectChars = 0;
    let totalKeystrokes = 0;
    let correctKeystrokes = 0;
    let currentLineErrors = 0;
    let prevInputValue = "";
    const errorRecords: LineErrorRecord[] = [];
    let ticker = 0;

    const stopTicker = () => clearInterval(ticker);

    const wpmEl = element("strong", "0 WPM", "tippen-metrik-wert");
    const accEl = element("strong", "100 %", "tippen-metrik-wert");
    const stepEl = element("strong", `1 / ${lines.length}`, "tippen-metrik-wert");

    const lineDisplay = element("div", [], "tippen-zeile");
    lineDisplay.setAttribute("aria-live", "off");
    const nextPreview = element("p", "", "tippen-naechste");

    // Echtes Eingabefeld mit >= 16 px Schriftgrösse (kein iOS-Auto-Zoom, Bildschirmtastatur öffnet zuverlässig).
    const input = element("input", "", "feld tippen-eingabe");
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("enterkeyhint", "next");
    input.placeholder = t("typing.placeholder");
    input.ariaLabel = t("typing.inputAria");

    const stage = element("div", [
      lineDisplay,
      nextPreview,
    ], "tippen-buehne");
    stage.addEventListener("click", () => input.focus());

    const liveMetrics = () => {
      const target = lines[lineIndex] ?? "";
      const evalNow = evaluateTypingLine(target, input.value, caseSensitive);
      const elapsed = startedAt ? Date.now() - startedAt : 0;
      const wpm = calculateWpm(completedCorrectChars + evalNow.correctCount, elapsed);
      const acc = calculateAccuracy(correctKeystrokes, totalKeystrokes);
      wpmEl.textContent = `${wpm} WPM`;
      accEl.textContent = `${acc} %`;
      stepEl.textContent = `${Math.min(lineIndex + 1, lines.length)} / ${lines.length}`;
    };

    const renderLine = () => {
      const target = lines[lineIndex];
      const evaluation = evaluateTypingLine(target, input.value, caseSensitive);

      lineDisplay.replaceChildren(
        ...evaluation.chars.map(({ char, state }) => {
          const span = element("span", char === " " ? "\u00A0" : char, `tippen-z tippen-z-${state}`);
          if (char === " " && state === "wrong") span.classList.add("tippen-z-leer-fehler");
          return span;
        }),
      );

      const upcoming = lines[lineIndex + 1];
      nextPreview.textContent = upcoming ? t("typing.nextPreview", { line: upcoming }) : t("typing.lastLine");

      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(lineIndex, lines.length, `${folder.name} · ${t("typing.title")}`),
      );
      liveMetrics();
    };

    const finishSession = () => {
      stopTicker();
      const elapsedMs = startedAt ? Math.max(1000, Date.now() - startedAt) : 1000;
      const finalWpm = calculateWpm(completedCorrectChars, elapsedMs);
      const finalAcc = calculateAccuracy(correctKeystrokes, totalKeystrokes);
      const elapsedSec = Math.max(1, Math.round(elapsedMs / 1000));

      saveTypingRun({
        date: dayKey(new Date()),
        wpm: finalWpm,
        accuracy: finalAcc,
        lines: lines.length,
      });

      const worst = rankErrorLines(errorRecords);
      const actions: HTMLElement[] = [];
      if (worst.length > 0) {
        actions.push(
          button(
            t("typing.repeatErrors", { count: worst.length }),
            () => runSession(worst.map((w) => w.line), caseSensitive),
            "primaer",
          ),
        );
      }
      actions.push(
        button(
          t("typing.again"),
          () => runSession(lines, caseSensitive),
          worst.length === 0 ? "primaer" : "",
        ),
      );
      actions.push(button(t("typing.changeOptions"), showSetup));
      actions.push(button(t("common.done"), back));

      const summaryNodes: Node[] = [
        pageTitle(
          place(),
          t("typing.resultTitle", { wpm: finalWpm, acc: finalAcc }),
          t("typing.resultSub", {
            lines: tPlural(lines.length, "unit.line.one", "unit.line.many"),
            duration: formatDuration(elapsedSec),
          }),
        ),
        element("section", [
          element("div", [
            metricBox(`${finalWpm} WPM`, t("typing.speed")),
            metricBox(`${finalAcc} %`, t("typing.accuracy")),
            metricBox(String(lines.length), t("typing.lines")),
            metricBox(formatDuration(elapsedSec), t("typing.time")),
          ], "werte"),
          element("p", t("typing.fsrsNote"), "hinweis"),
          element("div", actions, "knoepfe"),
        ], "bereich"),
      ];

      if (worst.length > 0) {
        summaryNodes.push(
          element("section", [
            element("h2", t("typing.mostErrors")),
            element(
              "ol",
              worst.slice(0, 8).map((entry) =>
                element("li", [
                  element("code", entry.line, "inhalt"),
                  element("span", ` · ${tPlural(entry.errors, "unit.typo.one", "unit.typo.many")}`, "hinweis"),
                ]),
              ),
              "auswertung",
            ),
          ], "bereich"),
        );
      }

      showPage(summaryNodes, back, undefined, { fullscreen: true });
      (actions[0] as HTMLButtonElement).focus({ preventScroll: true });
    };

    const advanceLine = (target: string, evalDone: ReturnType<typeof evaluateTypingLine>) => {
      completedCorrectChars += evalDone.correctCount;
      errorRecords.push({ line: target, errors: currentLineErrors });
      lineIndex++;
      currentLineErrors = 0;
      prevInputValue = "";
      input.value = "";
      if (lineIndex >= lines.length) {
        finishSession();
        return;
      }
      renderLine();
      input.focus();
    };

    input.addEventListener("input", () => {
      const target = lines[lineIndex];
      if (!target) return;

      const targetChars = [...target];
      let typedChars = [...input.value];
      if (typedChars.length > targetChars.length) {
        typedChars = typedChars.slice(0, targetChars.length);
        input.value = typedChars.join("");
      }

      if (startedAt === null && typedChars.length > 0) {
        startedAt = Date.now();
        ticker = window.setInterval(liveMetrics, 500);
      }

      const prevChars = [...prevInputValue];
      if (typedChars.length > prevChars.length) {
        for (let pos = prevChars.length; pos < typedChars.length; pos++) {
          totalKeystrokes++;
          if (pos < targetChars.length && charsMatch(targetChars[pos], typedChars[pos], caseSensitive)) {
            correctKeystrokes++;
          } else {
            currentLineErrors++;
          }
        }
      }
      prevInputValue = input.value;

      const evaluation = evaluateTypingLine(target, input.value, caseSensitive);
      if (evaluation.completed) {
        advanceLine(target, evaluation);
        return;
      }
      renderLine();
    });

    const skipBtn = button(t("typing.skipLine"), () => {
      const target = lines[lineIndex];
      if (!target) return;
      const evalNow = evaluateTypingLine(target, input.value, caseSensitive);
      currentLineErrors += Math.max(1, [...target].length - evalNow.correctCount);
      advanceLine(target, evalNow);
    });

    showPage([
      element("div", [
        element("div", [
          metricPill(t("typing.speed"), wpmEl),
          metricPill(t("typing.accuracy"), accEl),
          metricPill(t("typing.progress"), stepEl),
        ], "tippen-metriken"),
        stage,
        input,
        element("div", [
          element("span", caseSensitive ? t("typing.caseStrict") : t("typing.caseLoose"), "hinweis"),
          skipBtn,
        ], "kopfzeile tippen-fuss"),
      ], "fragen tippen-runde"),
    ], back, stopTicker, { fullscreen: true });

    renderLine();
    input.focus();
  }

  showSetup();
}

function metricPill(label: string, valueEl: HTMLElement): HTMLElement {
  return element("div", [element("span", label, "hinweis"), valueEl], "tippen-metrik");
}

function metricBox(value: string, label: string): HTMLElement {
  return element("div", [element("span", value, "wert"), element("span", label)], "kennzahl");
}
