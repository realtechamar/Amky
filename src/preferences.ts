// Lokale Geräteeinstellungen für Lern-Optionen (vier Stufen, Tagesziel, Warm-up, Prüfungsplan,
// FSRS-Ziel-Behaltensquote, Active-Recall-Tippen, Pomodoro-Profil und sanfter Pausenton).
// Bleibt ausserhalb von amky-fortschritt-v1, damit das Datenformat unverändert bleibt.
import { RETENTION_LEVELS, type TargetRetention } from "./cards.ts";
import { POMODORO_PRESETS, type PomodoroPresetId } from "./pomodoro.ts";

export interface Preferences {
  /** Vier Bewertungsstufen (Nochmal/Schwer/Gut/Leicht) statt zwei (Nochmal/Gut). */
  fourStepRating: boolean;
  /** Tagesziel in Karten pro Tag (B3). */
  dailyGoal: number;
  /** Warm-up vor dem Lernen anbieten (B2). */
  warmupEnabled: boolean;
  /** Prüfungsdatum (JJJJ-MM-TT) pro Themenname. */
  examDates: Record<string, string>;
  /** FSRS-Ziel-Behaltensquote (empfohlen 85–90 %; Standard 90 %). */
  targetRetention: TargetRetention;
  /** Active-Recall-Schreibmodus bei Lernkarten (Antwort vor dem Aufdecken eintippen). */
  activeRecallTyping: boolean;
  /** Gewähltes Pomodoro-Profil. */
  pomodoroPreset: PomodoroPresetId;
  /** Optionaler sanfter Signalton beim Phasenwechsel (Standard aus). */
  pomodoroSound: boolean;
  /** Gespeicherter Name der bevorzugten Vorlesestimme (leer = beste Stimme automatisch). */
  ttsVoiceName: string;
  /** Tippen: Gross-/Kleinschreibung streng prüfen. */
  typingCaseSensitive: boolean;
  /** Tippen: Reihenfolge der Zeilen mischen. */
  typingShuffle: boolean;
}

const KEY = "amky-einstellungen-v1";

const DEFAULTS: Preferences = {
  fourStepRating: false,
  dailyGoal: 20,
  warmupEnabled: true,
  examDates: {},
  targetRetention: 0.9,
  activeRecallTyping: false,
  pomodoroPreset: "klassisch",
  pomodoroSound: false,
  ttsVoiceName: "",
  typingCaseSensitive: true,
  typingShuffle: false,
};

function isValidRetention(value: unknown): value is TargetRetention {
  return typeof value === "number" && (RETENTION_LEVELS as readonly number[]).includes(value);
}

function isValidPreset(value: unknown): value is PomodoroPresetId {
  return typeof value === "string" && value in POMODORO_PRESETS;
}

export function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, examDates: {} };
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      fourStepRating: Boolean(parsed.fourStepRating),
      dailyGoal: typeof parsed.dailyGoal === "number" && parsed.dailyGoal >= 5 && parsed.dailyGoal <= 500
        ? Math.round(parsed.dailyGoal)
        : DEFAULTS.dailyGoal,
      warmupEnabled: parsed.warmupEnabled !== undefined ? Boolean(parsed.warmupEnabled) : DEFAULTS.warmupEnabled,
      examDates: parsed.examDates && typeof parsed.examDates === "object"
        ? { ...parsed.examDates }
        : {},
      targetRetention: isValidRetention(parsed.targetRetention)
        ? parsed.targetRetention
        : DEFAULTS.targetRetention,
      activeRecallTyping: Boolean(parsed.activeRecallTyping),
      pomodoroPreset: isValidPreset(parsed.pomodoroPreset)
        ? parsed.pomodoroPreset
        : DEFAULTS.pomodoroPreset,
      pomodoroSound: Boolean(parsed.pomodoroSound),
      ttsVoiceName: typeof parsed.ttsVoiceName === "string" ? parsed.ttsVoiceName.trim() : "",
      typingCaseSensitive:
        parsed.typingCaseSensitive !== undefined ? Boolean(parsed.typingCaseSensitive) : DEFAULTS.typingCaseSensitive,
      typingShuffle: Boolean(parsed.typingShuffle),
    };
  } catch {
    return { ...DEFAULTS, examDates: {} };
  }
}

export function savePreferences(patch: Partial<Preferences>): Preferences {
  const current = loadPreferences();
  const next: Preferences = {
    ...current,
    ...patch,
    examDates: patch.examDates ? { ...patch.examDates } : current.examDates,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Speicher voll oder gesperrt: App bleibt bedienbar
  }
  return next;
}
