// Timer der Pomodoro-Technik: gross auf seiner eigenen Seite, sonst als Leiste unter der Kopfzeile
import { button, element } from "./dom.ts";
import { PHASES, phaseAt, PomodoroClock, ROUNDS } from "./pomodoro.ts";
import { formatTime } from "./stats.ts";

const TICK_MS = 500;
const DEFAULT_HINT = "Danach 5 Minuten Pause, nach 4 Runden 15 Minuten";

const clock = new PomodoroClock();
let ticker = 0;
let shownPhase = 0;

const phaseLabel = element("span", "", "timer-phase");
const time = element("span", "", "timer-zeit");
time.role = "timer";
const hint = element("span", DEFAULT_HINT, "timer-hinweis");
hint.role = "status";
const toggle = button("", () => (clock.running ? hold() : startTimer()), "primaer");
const stop = button("Beenden", () => {
  reset();
  hint.textContent = DEFAULT_HINT;
});

/** Es gibt nur ein Element. Es wandert zwischen der Pomodoro-Seite und der Leiste. */
export const timerPanel = element("section", [
  element("div", [phaseLabel, time, hint], "timer-anzeige"),
  element("div", [toggle, stop], "knoepfe"),
], "timer");
timerPanel.ariaLabel = "Pomodoro-Timer";

export function startTimer(): void {
  if (clock.running) return;
  if (clock.elapsed(Date.now()) === 0) hint.textContent = DEFAULT_HINT;
  clock.start(Date.now());
  ticker = window.setInterval(render, TICK_MS);
  render();
}

function hold(): void {
  clock.hold(Date.now());
  clearInterval(ticker);
  render();
}

function reset(): void {
  clock.reset();
  clearInterval(ticker);
  shownPhase = 0;
  render();
}

function render(): void {
  const elapsed = clock.elapsed(Date.now());
  const state = phaseAt(elapsed);
  if (!state) {
    reset();
    hint.textContent = "Alle 4 Runden geschafft. Gut gemacht!";
    timerPanel.classList.remove("bereit"); // Hinweis auch in der Leiste stehen lassen
    stop.hidden = false;
    return;
  }
  const phase = PHASES[state.index];
  if (state.index !== shownPhase) {
    shownPhase = state.index;
    hint.textContent = phase.kind === "break"
      ? `Lernphase geschafft. Mach ${phase.minutes} Minuten Pause.`
      : `Pause vorbei. Weiter geht es mit Runde ${phase.round}.`;
  }
  const isBreak = phase.kind === "break";
  phaseLabel.textContent = isBreak
    ? `Pause nach Runde ${phase.round}`
    : `Lernphase ${phase.round} von ${ROUNDS}`;
  time.textContent = formatTime(state.secondsLeft);
  toggle.textContent = clock.running ? "Anhalten" : elapsed === 0 ? "Timer starten" : "Weiter";
  stop.hidden = elapsed === 0 && !clock.running;
  timerPanel.classList.toggle("pause", isBreak);
  // In der Leiste nur sichtbar, wenn der Timer benutzt wird (styles.css)
  timerPanel.classList.toggle("bereit", elapsed === 0 && !clock.running);
}

render();
