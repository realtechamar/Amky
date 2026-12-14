// Pomodoro-Technik: flexible Fokus-/Pausenblöcke (Standard 25/5/15, Sprint 15/3/10, Deep Focus 50/10/20)

export interface Phase {
  kind: "learn" | "break";
  round: number;
  minutes: number;
}

export type PomodoroPresetId = "klassisch" | "kurz" | "tief";

export interface PomodoroPreset {
  id: PomodoroPresetId;
  label: string;
  shortLabel: string;
  learn: number;
  shortBreak: number;
  longBreak: number;
  rounds: number;
}

export const POMODORO_PRESETS: Record<PomodoroPresetId, PomodoroPreset> = {
  klassisch: {
    id: "klassisch",
    label: "Klassisch · 25 / 5",
    shortLabel: "25 / 5",
    learn: 25,
    shortBreak: 5,
    longBreak: 15,
    rounds: 4,
  },
  kurz: {
    id: "kurz",
    label: "Sprint · 15 / 3",
    shortLabel: "15 / 3",
    learn: 15,
    shortBreak: 3,
    longBreak: 10,
    rounds: 4,
  },
  tief: {
    id: "tief",
    label: "Deep Focus · 50 / 10",
    shortLabel: "50 / 10",
    learn: 50,
    shortBreak: 10,
    longBreak: 20,
    rounds: 3,
  },
};

export const POMODORO_PRESET_LIST: readonly PomodoroPreset[] = [
  POMODORO_PRESETS.klassisch,
  POMODORO_PRESETS.kurz,
  POMODORO_PRESETS.tief,
];

/** Aktive Pausenideen (Bewegung/Augen statt passivem Handy-Scrollen). */
export const BREAK_TIPS: readonly string[] = [
  "Kurz aufstehen, Schultern kreisen und einen Schluck Wasser trinken.",
  "20-20-20-Regel: Schau 20 Sekunden lang aus dem Fenster in die Ferne.",
  "Kurz durchlüften und 5 tiefe, ruhige Atemzüge nehmen.",
  "Weg vom Bildschirm: Kurz strecken, statt aufs Handy zu schauen.",
  "Hände ausschütteln, Nacken sanft lockern und Augen kurz schliessen.",
];

export const ROUNDS = 4;

export function buildPhases(
  config: Pick<PomodoroPreset, "learn" | "shortBreak" | "longBreak" | "rounds">,
): Phase[] {
  return Array.from({ length: config.rounds }, (_, i): Phase[] => [
    { kind: "learn", round: i + 1, minutes: config.learn },
    { kind: "break", round: i + 1, minutes: i + 1 < config.rounds ? config.shortBreak : config.longBreak },
  ]).flat();
}

export const PHASES: Phase[] = buildPhases(POMODORO_PRESETS.klassisch);

/** Phase, Restsekunden und Fortschritt (0..1) für eine beliebige Phasenliste; null = beendet. */
export function phaseAtFor(
  elapsed: number,
  phases: readonly Phase[],
): { index: number; secondsLeft: number; progress: number } | null {
  let start = 0;
  for (const [index, { minutes }] of phases.entries()) {
    const duration = minutes * 60_000;
    const end = start + duration;
    if (elapsed < end) {
      const doneInPhase = Math.max(0, elapsed - start);
      return {
        index,
        secondsLeft: Math.ceil((end - elapsed) / 1000),
        progress: duration > 0 ? Math.min(1, doneInPhase / duration) : 1,
      };
    }
    start = end;
  }
  return null;
}

/** Startzeitpunkt (in ms) der nächsten Phase zum Überspringen; null, wenn bereits beendet. */
export function nextPhaseStartMs(elapsed: number, phases: readonly Phase[]): number | null {
  let end = 0;
  for (const { minutes } of phases) {
    end += minutes * 60_000;
    if (elapsed < end) return end;
  }
  return null;
}

/** Phase und verbleibende Sekunden (Standard-Preset 25/5/15); null = alle Runden vorbei. */
export function phaseAt(elapsed: number): { index: number; secondsLeft: number } | null {
  const result = phaseAtFor(elapsed, PHASES);
  return result ? { index: result.index, secondsLeft: result.secondsLeft } : null;
}

/** Rechnet mit der Uhrzeit statt mit Ticks, damit nichts verloren geht, wenn das Fenster ruht. */
export class PomodoroClock {
  private before = 0;
  private since: number | null = null;

  get running(): boolean {
    return this.since !== null;
  }

  elapsed(now: number): number {
    return this.before + (this.since === null ? 0 : Math.max(now - this.since, 0));
  }

  start(now: number): void {
    this.since ??= now;
  }

  hold(now: number): void {
    this.before = this.elapsed(now);
    this.since = null;
  }

  /** Springt direkt zu einem bestimmten Stand (z. B. beim Überspringen einer Phase). */
  jumpTo(elapsedMs: number, now: number): void {
    this.before = Math.max(0, elapsedMs);
    if (this.since !== null) this.since = now;
  }

  reset(): void {
    this.before = 0;
    this.since = null;
  }
}
