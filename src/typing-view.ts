// Ansicht für die Lernmethode «Tippen» (wie keybr):
// Vollbild-Tippen Zeichen für Zeichen, Live-WPM, Genauigkeit, Backspace,
// iOS/Mobile-sicheres Eingabefeld (>= 16 px) und Fehlerzeilen-Wiederholung.
// Fliesst nie in FSRS ein; speichert WPM & Genauigkeit pro Tag lokal in typing-store.ts.
import { renderFullscreenProgress } from "./cards-view.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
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
  const place = `${formatPath(folder.path)} · Tippen`;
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
      `Tippen starten (${plural(lines.length, "Zeile", "Zeilen")})`,
      () => {
        const current = loadPreferences();
        const ready = buildTypingLines(folder, { shuffle: current.typingShuffle });
        runSession(ready, current.typingCaseSensitive);
      },
      "primaer",
    );
    startBtn.disabled = lines.length === 0;

    const sourceHint = hasExplicit
      ? "Verwendet die Tippzeilen des Kapitels (ergänzt durch kurze Karten, wo keine eigenen Zeilen stehen)."
      : "Gebildet aus deinen kurzen Karten (Vorder- und Rückseite je höchstens 60 Zeichen).";

    showPage([
      pageTitle(place, "Tippen", "Merksätze und Definitionen Zeichen für Zeichen abtippen und einprägen."),
      element("section", [
        element("p", sourceHint, "hinweis"),
        element("label", [
          caseBox,
          " Gross-/Kleinschreibung streng prüfen",
        ], "option"),
        element("label", [
          shuffleBox,
          " Reihenfolge der Zeilen mischen",
        ], "option"),
        element("div", [startBtn], "knoepfe"),
      ], "bereich"),
    ], back);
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
    input.placeholder = "Einfach lostippen …";
    input.ariaLabel = "Aktuelle Zeile abtippen";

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
      nextPreview.textContent = upcoming ? `Danach: ${upcoming}` : "Letzte Zeile dieser Runde";

      fullscreenMeta().replaceChildren(
        renderFullscreenProgress(lineIndex, lines.length, `${folder.name} · Tippen`),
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
            `Fehlerzeilen wiederholen (${worst.length})`,
            () => runSession(worst.map((w) => w.line), caseSensitive),
            "primaer",
          ),
        );
      }
      actions.push(
        button(
          "Nochmal tippen",
          () => runSession(lines, caseSensitive),
          worst.length === 0 ? "primaer" : "",
        ),
      );
      actions.push(button("Optionen ändern", showSetup));
      actions.push(button("Fertig", back));

      const summaryNodes: Node[] = [
        pageTitle(
          place,
          `${finalWpm} WPM · ${finalAcc} % Genauigkeit`,
          `${plural(lines.length, "Zeile", "Zeilen")} in ${formatDuration(elapsedSec)} abgeschlossen.`,
        ),
        element("section", [
          element("div", [
            metricBox(`${finalWpm} WPM`, "Tempo"),
            metricBox(`${finalAcc} %`, "Genauigkeit"),
            metricBox(String(lines.length), "Zeilen"),
            metricBox(formatDuration(elapsedSec), "Zeit"),
          ], "werte"),
          element("p", "Tippen fliesst nicht in FSRS ein. Deine WPM- und Genauigkeitswerte erscheinen unter «Fortschritt».", "hinweis"),
          element("div", actions, "knoepfe"),
        ], "bereich"),
      ];

      if (worst.length > 0) {
        summaryNodes.push(
          element("section", [
            element("h2", "Zeilen mit den meisten Fehlern"),
            element(
              "ol",
              worst.slice(0, 8).map((entry) =>
                element("li", [
                  element("code", entry.line, "inhalt"),
                  element("span", ` · ${plural(entry.errors, "Fehlanschlag", "Fehlanschläge")}`, "hinweis"),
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

    const skipBtn = button("Zeile überspringen", () => {
      const target = lines[lineIndex];
      if (!target) return;
      const evalNow = evaluateTypingLine(target, input.value, caseSensitive);
      currentLineErrors += Math.max(1, [...target].length - evalNow.correctCount);
      advanceLine(target, evalNow);
    });

    showPage([
      element("div", [
        element("div", [
          metricPill("Tempo", wpmEl),
          metricPill("Genauigkeit", accEl),
          metricPill("Fortschritt", stepEl),
        ], "tippen-metriken"),
        stage,
        input,
        element("div", [
          element("span", caseSensitive ? "Gross-/Kleinschreibung: streng" : "Gross-/Kleinschreibung: egal", "hinweis"),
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
