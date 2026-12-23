// Reine Hilfsfunktionen für die lokale Sprachausgabe (speechSynthesis):
// - Sprache anhand des Sprechtexts erkennen (nicht anhand der UI-Sprache)
// - Beste verfügbare Gerätestimme bevorzugen (Natural, Neural, Enhanced, Google)
// - Gespeicherte Wunschstimme respektieren

export interface VoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
}

const DE_STOPWORDS = new Set([
  "der", "die", "das", "und", "ist", "ein", "eine", "einer", "eines", "einem", "einen",
  "mit", "für", "auf", "von", "zu", "zum", "zur", "bei", "aus", "wie", "was", "wenn",
  "wird", "werden", "sind", "nicht", "auch", "als", "nach", "oder", "aber", "kann",
  "man", "sich", "noch", "nur", "sehr", "über", "unter", "durch", "damit", "dieser",
  "diese", "dieses", "weil", "dass", "hier", "dort", "immer", "zwischen", "Beispiel",
]);

const EN_STOPWORDS = new Set([
  "the", "and", "is", "are", "was", "were", "with", "for", "from", "that", "this",
  "these", "those", "have", "has", "had", "not", "but", "you", "your", "they", "their",
  "them", "which", "when", "where", "what", "why", "how", "can", "will", "would",
  "should", "could", "about", "into", "over", "after", "before", "between", "only",
  "because", "while", "each", "other", "also", "then", "than", "very", "more", "most",
]);

const QUALITY_MARKERS: ReadonlyArray<[RegExp, number]> = [
  [/\bnatural\b/i, 50],
  [/\bneural\b/i, 45],
  [/\benhanced\b/i, 40],
  [/\bgoogle\b/i, 35],
];

/** Erkennt anhand des Sprechtexts, ob Deutsch oder Englisch vorgelesen werden soll. */
export function detectSpeechLang(text: string, fallbackLang: "de" | "en" = "de"): "de-CH" | "en-US" {
  const clean = text.trim();
  if (!clean) return fallbackLang === "en" ? "en-US" : "de-CH";

  let deScore = 0;
  let enScore = 0;

  // Umlaute sind ein sehr starkes Indiz für Deutsch.
  const umlauts = clean.match(/[äöüÄÖÜß]/g);
  if (umlauts) deScore += umlauts.length * 3;

  const words = clean.toLowerCase().match(/[a-zäöüß]+/g) ?? [];
  for (const word of words) {
    if (DE_STOPWORDS.has(word)) deScore += 1;
    if (EN_STOPWORDS.has(word)) enScore += 1;
  }

  if (deScore === 0 && enScore === 0) {
    return fallbackLang === "en" ? "en-US" : "de-CH";
  }
  return enScore > deScore ? "en-US" : "de-CH";
}

/** Bewertet eine Stimme für die gewünschte Zielsprache. Höher = besser. */
export function scoreVoice(voice: VoiceLike, targetLang: string): number {
  const vLang = voice.lang.toLowerCase().replaceAll("_", "-");
  const tLang = targetLang.toLowerCase().replaceAll("_", "-");
  const targetPrefix = tLang.split("-")[0];
  const voicePrefix = vLang.split("-")[0];

  let score = 0;
  if (voicePrefix === targetPrefix) {
    score += 100;
    if (vLang === tLang) score += 15;
  } else {
    return -1;
  }

  for (const [pattern, bonus] of QUALITY_MARKERS) {
    if (pattern.test(voice.name)) {
      score += bonus;
      break;
    }
  }

  if (voice.localService) score += 5;
  return score;
}

/** Wählt die gespeicherte Wunschstimme (falls vorhanden) oder die beste passende Gerätestimme. */
export function pickBestVoice<T extends VoiceLike>(
  voices: readonly T[],
  targetLang: string,
  preferredName = "",
): T | undefined {
  const wanted = preferredName.trim();
  if (wanted) {
    const exact = voices.find((v) => v.name === wanted);
    if (exact) return exact;
  }

  let best: T | undefined;
  let bestScore = -1;
  for (const voice of voices) {
    const s = scoreVoice(voice, targetLang);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return best ?? voices[0];
}

/** Sortiert alle Stimmen (passende Zielsprache zuerst, jeweils nach Qualität absteigend). */
export function sortVoicesForLang<T extends VoiceLike>(
  voices: readonly T[],
  targetLang: string,
): T[] {
  return [...voices].sort((a, b) => {
    const diff = scoreVoice(b, targetLang) - scoreVoice(a, targetLang);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}
