// Timer der Pomodoro-Technik: gross auf seiner eigenen Seite, sonst als schlanke Leiste unter der Kopfzeile.
// Unterstützt Fokus-Profile (25/5, 15/3, 50/10), Fortschrittsbalken, Phase überspringen,
// aktive Pausentipps und optionalen sanften WebAudio-Ton.
import { button, element, pageTitle } from "./dom.ts";
import { onLanguageChange, t, type TranslationKey } from "./i18n.ts";
import {
  buildPhases,
  nextPhaseStartMs,
  phaseAtFor,
  POMODORO_PRESET_LIST,
  POMODORO_PRESETS,
  PomodoroClock,
  type Phase,
  type PomodoroPresetId,
} from "./pomodoro.ts";
import { loadPreferences, savePreferences } from "./preferences.ts";
import { showPage } from "./shell.ts";
import { formatTime } from "./stats.ts";

const TICK_MS = 500;

const clock = new PomodoroClock();
let ticker = 0;
let shownPhase = 0;
let activePresetId: PomodoroPresetId = loadPreferences().pomodoroPreset;
let phases: Phase[] = buildPhases(POMODORO_PRESETS[activePresetId]);
let soundEnabled = loadPreferences().pomodoroSound;
let headerButton: HTMLButtonElement | null = null;
let headerText: HTMLElement | null = null;

const PRESET_KEYS: Record<PomodoroPresetId, TranslationKey> = {
  klassisch: "pomodoro.preset.klassisch",
  kurz: "pomodoro.preset.kurz",
  tief: "pomodoro.preset.tief",
};

const BREAK_TIP_KEYS: readonly TranslationKey[] = [
  "pomodoro.tip.0",
  "pomodoro.tip.1",
  "pomodoro.tip.2",
  "pomodoro.tip.3",
  "pomodoro.tip.4",
];

function defaultHintFor(id: PomodoroPresetId): string {
  const p = POMODORO_PRESETS[id];
  return t("pomodoro.defaultHint", { shortBreak: p.shortBreak, rounds: p.rounds, longBreak: p.longBreak });
}

function playGentleChime(): void {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (const [freq, delay] of [[528, 0], [660, 0.14]] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.08, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.7);
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 1000);
  } catch {
    // WebAudio blockiert oder nicht verfügbar: still ignorieren
  }
}

const phaseLabel = element("span", "", "timer-phase");
const time = element("span", "", "timer-zeit");
time.role = "timer";
const hint = element("span", defaultHintFor(activePresetId), "timer-hinweis");
hint.role = "status";

const progressFill = element("span", "", "timer-balken-fuellung");
const progressBar = element("div", [progressFill], "timer-balken");

const presetButtons = new Map<PomodoroPresetId, HTMLButtonElement>();
const presetRow = element(
  "div",
  POMODORO_PRESET_LIST.map((preset) => {
    const btn = button(t(PRESET_KEYS[preset.id]), () => selectPreset(preset.id), "filter-knopf timer-preset");
    presetButtons.set(preset.id, btn);
    return btn;
  }),
  "timer-presets",
);
presetRow.role = "group";
presetRow.ariaLabel = t("pomodoro.presetGroupAria");

const toggle = button("", () => (clock.running ? hold() : startTimer()), "primaer");
const skip = button(t("pomodoro.skipPhase"), () => skipPhase());
const stop = button(t("pomodoro.stop"), () => {
  reset();
  hint.textContent = defaultHintFor(activePresetId);
});
const soundBtn = button("", () => {
  soundEnabled = !soundEnabled;
  savePreferences({ pomodoroSound: soundEnabled });
  if (soundEnabled) playGentleChime();
  render();
}, "filter-knopf timer-ton");

/** Es gibt nur ein Element. Es wandert zwischen der Pomodoro-Seite und der Leiste. */
export const timerPanel = element("section", [
  element("div", [
    presetRow,
    element("div", [phaseLabel, time, hint], "timer-anzeige"),
    progressBar,
  ], "timer-haupt"),
  element("div", [toggle, skip, stop, soundBtn], "knoepfe"),
], "timer");
timerPanel.ariaLabel = t("pomodoro.panelAria");

/** Verbindet den kompakten Timer-Knopf in der oberen Leiste mit dem Live-Countdown. */
export function bindHeaderTimer(btn: HTMLButtonElement): void {
  headerButton = btn;
  headerText = btn.querySelector<HTMLElement>(".kopf-timer-text");
  updateHeaderBadge(clock.elapsed(Date.now()), phaseAtFor(clock.elapsed(Date.now()), phases));
}

/** Übernimmt geändertes Preset/Ton-Profil aus den Einstellungen, solange der Timer ruht. */
export function syncPomodoroPreferences(): void {
  const prefs = loadPreferences();
  soundEnabled = prefs.pomodoroSound;
  if (clock.elapsed(Date.now()) === 0 && !clock.running && prefs.pomodoroPreset !== activePresetId) {
    activePresetId = prefs.pomodoroPreset;
    phases = buildPhases(POMODORO_PRESETS[activePresetId]);
    hint.textContent = defaultHintFor(activePresetId);
  }
  render();
}

export function selectPreset(id: PomodoroPresetId): void {
  activePresetId = id;
  phases = buildPhases(POMODORO_PRESETS[id]);
  savePreferences({ pomodoroPreset: id });
  reset();
  hint.textContent = defaultHintFor(id);
}

export function startTimer(): void {
  if (clock.running) return;
  if (clock.elapsed(Date.now()) === 0) hint.textContent = defaultHintFor(activePresetId);
  clock.start(Date.now());
  ticker = window.setInterval(render, TICK_MS);
  render();
}

function hold(): void {
  clock.hold(Date.now());
  clearInterval(ticker);
  render();
}

function skipPhase(): void {
  const now = Date.now();
  const next = nextPhaseStartMs(clock.elapsed(now), phases);
  if (next === null) return;
  clock.jumpTo(next, now);
  render();
}

function reset(): void {
  clock.reset();
  clearInterval(ticker);
  shownPhase = 0;
  render();
}

function updateHeaderBadge(
  elapsed: number,
  state: { index: number; secondsLeft: number; progress: number } | null,
): void {
  if (!headerButton) return;
  const active = Boolean(state && (clock.running || elapsed > 0));
  const isBreak = Boolean(active && state && phases[state.index]?.kind === "break");
  headerButton.classList.toggle("laufend", active && !isBreak);
  headerButton.classList.toggle("pause", isBreak);
  if (headerText) {
    headerText.textContent = active && state ? formatTime(state.secondsLeft) : t("nav.focus");
  }
  headerButton.setAttribute(
    "aria-label",
    active && state
      ? t("nav.focusAriaRunning", { time: formatTime(state.secondsLeft) })
      : t("nav.focusAriaOpen"),
  );
}

function render(): void {
  const elapsed = clock.elapsed(Date.now());
  const state = phaseAtFor(elapsed, phases);
  const preset = POMODORO_PRESETS[activePresetId];

  presetRow.ariaLabel = t("pomodoro.presetGroupAria");
  timerPanel.ariaLabel = t("pomodoro.panelAria");
  skip.textContent = t("pomodoro.skipPhase");
  stop.textContent = t("pomodoro.stop");

  for (const [id, btn] of presetButtons.entries()) {
    const selected = id === activePresetId;
    btn.textContent = t(PRESET_KEYS[id]);
    btn.classList.toggle("primaer", selected);
    btn.ariaPressed = String(selected);
  }
  soundBtn.textContent = soundEnabled ? t("pomodoro.soundOn") : t("pomodoro.soundOff");
  soundBtn.ariaPressed = String(soundEnabled);

  if (!state) {
    reset();
    playGentleChime();
    hint.textContent = t("pomodoro.allDone", { rounds: preset.rounds, short: preset.shortLabel });
    timerPanel.classList.remove("bereit");
    stop.hidden = false;
    progressFill.style.width = "100%";
    updateHeaderBadge(0, null);
    return;
  }

  const phase = phases[state.index];
  if (state.index !== shownPhase) {
    shownPhase = state.index;
    playGentleChime();
    if (phase.kind === "break") {
      const tip = t(BREAK_TIP_KEYS[(phase.round - 1) % BREAK_TIP_KEYS.length]);
      hint.textContent = t("pomodoro.breakHint", { minutes: phase.minutes, tip });
    } else {
      hint.textContent = t("pomodoro.focusBack", { round: phase.round, rounds: preset.rounds });
    }
  }

  const isBreak = phase.kind === "break";
  const idle = elapsed === 0 && !clock.running;
  if (idle) hint.textContent = defaultHintFor(activePresetId);
  phaseLabel.textContent = isBreak
    ? t("pomodoro.breakPhase", { round: phase.round, minutes: phase.minutes })
    : t("pomodoro.focusPhase", { round: phase.round, rounds: preset.rounds });
  time.textContent = formatTime(state.secondsLeft);
  progressFill.style.width = `${Math.round(state.progress * 100)}%`;
  toggle.textContent = clock.running ? t("audio.pause") : elapsed === 0 ? t("pomodoro.start") : t("common.next");
  skip.hidden = idle;
  stop.hidden = idle;
  timerPanel.classList.toggle("pause", isBreak);
  // In der Leiste nur sichtbar, wenn der Timer benutzt wird (styles.css)
  timerPanel.classList.toggle("bereit", idle);
  updateHeaderBadge(elapsed, state);
}

/** Globale Fokus-Timer-Seite, erreichbar von überall über die obere Leiste. */
export function showFocusTimer(back: () => void, openStart: () => void): void {
  syncPomodoroPreferences();
  const rerender = () => showFocusTimer(back, openStart);
  showPage([
    pageTitle(
      t("pomodoro.pagePlace"),
      t("pomodoro.pageTitle"),
      t("pomodoro.pageSubtitle"),
    ),
    timerPanel,
    element("div", [
      element("section", [
        element("h2", t("pomodoro.blocksHeading")),
        element("ul", [
          element("li", [element("strong", t("pomodoro.blockClassic")), t("pomodoro.blockClassicDesc")]),
          element("li", [element("strong", t("pomodoro.blockSprint")), t("pomodoro.blockSprintDesc")]),
          element("li", [element("strong", t("pomodoro.blockDeep")), t("pomodoro.blockDeepDesc")]),
        ]),
      ], "bereich"),
      element("section", [
        element("h2", t("pomodoro.breaksHeading")),
        element("p", t("pomodoro.breaksIntro")),
        element("ul", BREAK_TIP_KEYS.slice(0, 3).map((key) => element("li", t(key)))),
        element("div", [
          button(t("pomodoro.chooseTopicBtn"), openStart, "primaer"),
        ], "knoepfe"),
      ], "bereich"),
    ], "bereiche"),
  ], back, undefined, { nav: null, rerender });
}

onLanguageChange(() => render());
render();
