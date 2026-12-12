// Pomodoro-Technik: 4 Runden à 25 Minuten lernen, dazwischen 5 Minuten Pause, am Schluss 15 Minuten

export interface Phase {
  kind: "learn" | "break";
  round: number;
  minutes: number;
}

export const ROUNDS = 4;

export const PHASES: Phase[] = Array.from({ length: ROUNDS }, (_, i): Phase[] => [
  { kind: "learn", round: i + 1, minutes: 25 },
  { kind: "break", round: i + 1, minutes: i + 1 < ROUNDS ? 5 : 15 },
]).flat();

/** Phase und verbleibende Sekunden nach so vielen Millisekunden; null = alle Runden vorbei */
export function phaseAt(elapsed: number): { index: number; secondsLeft: number } | null {
  let end = 0;
  for (const [index, { minutes }] of PHASES.entries()) {
    end += minutes * 60_000;
    if (elapsed < end) return { index, secondsLeft: Math.ceil((end - elapsed) / 1000) };
  }
  return null;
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

  reset(): void {
    this.before = 0;
    this.since = null;
  }
}
