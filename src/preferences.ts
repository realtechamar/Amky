// Lokale Geräteeinstellungen für Lern-Optionen (vier Stufen, Tagesziel, Warm-up, Prüfungsplan).
// Bleibt ausserhalb von amky-fortschritt-v1, damit das Datenformat unverändert bleibt.

export interface Preferences {
  /** Vier Bewertungsstufen (Nochmal/Schwer/Gut/Leicht) statt zwei (Nochmal/Gut). */
  fourStepRating: boolean;
  /** Tagesziel in Karten pro Tag (B3). */
  dailyGoal: number;
  /** Warm-up vor dem Lernen anbieten (B2). */
  warmupEnabled: boolean;
  /** Prüfungsdatum (JJJJ-MM-TT) pro Themenname. */
  examDates: Record<string, string>;
}

const KEY = "amky-einstellungen-v1";

const DEFAULTS: Preferences = {
  fourStepRating: false,
  dailyGoal: 20,
  warmupEnabled: true,
  examDates: {},
};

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
    };
  } catch {
    return { ...DEFAULTS, examDates: {} };
  }
}

export function savePreferences(patch: Partial<Preferences>): Preferences {
  const next: Preferences = {
    ...loadPreferences(),
    ...patch,
    examDates: patch.examDates ? { ...patch.examDates } : loadPreferences().examDates,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Speicher voll oder gesperrt: App bleibt bedienbar
  }
  return next;
}
