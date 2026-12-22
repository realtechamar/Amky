// Lokales Fehlerprotokoll ohne Senden (Schritt 18):
// Höchstens 200 Einträge in localStorage, ohne Lerninhalte, ohne Benutzernamen in Pfaden.
// Kein Netzwerk, keine Telemetrie – Nutzer kopiert das Protokoll nur bei Bedarf selbst.
import { button, element } from "./dom.ts";
import { t, tPlural } from "./i18n.ts";
import { isAndroidApp, isIosWeb, tauri } from "./platform.ts";

export const MAX_ERROR_LOG_ENTRIES = 200;
const MAX_MESSAGE_CHARS = 300;
const STORAGE_KEY = "amky-fehlerprotokoll-v1";

export interface ErrorLogEntry {
  time: string;
  source: string;
  message: string;
}

/** Entfernt Benutzernamen aus Dateipfaden, Zeilenumbrüche und kürzt lange Texte. */
export function sanitizeLogMessage(raw: string): string {
  const oneLine = raw
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Windows-Pfade (C:\Users\<Name>\... oder C:/Users/<Name>/...)
  let cleaned = oneLine.replace(
    /[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s]+([\\/][^\s"'`<>]*)?/gi,
    (_full, rest: string | undefined) => `<BENUTZER>${rest ? rest.replaceAll("\\", "/") : ""}`,
  );
  // Linux- & macOS-Home-Pfade (/home/<Name>/..., /Users/<Name>/...)
  cleaned = cleaned.replace(
    /\/(?:home|Users)\/[^/\s]+(\/[^\s"'`<>]*)?/g,
    (_full, rest: string | undefined) => `<BENUTZER>${rest ?? ""}`,
  );
  // Einheitliche Schrägstriche bei übrigen Windows-Pfaden
  cleaned = cleaned.replace(/[A-Za-z]:\\[^\s"'`<>]+/g, (match) => match.replaceAll("\\", "/"));

  if ([...cleaned].length > MAX_MESSAGE_CHARS) {
    return `${[...cleaned].slice(0, MAX_MESSAGE_CHARS).join("")}…`;
  }
  return cleaned || t("errorLog.unknown");
}

export function appendErrorLogEntry(
  entries: readonly ErrorLogEntry[],
  input: { source: string; message: string; time?: string },
): ErrorLogEntry[] {
  const next: ErrorLogEntry = {
    time: input.time ?? new Date().toISOString(),
    source: sanitizeLogMessage(input.source).slice(0, 40),
    message: sanitizeLogMessage(input.message),
  };
  const combined = [...entries, next];
  return combined.length > MAX_ERROR_LOG_ENTRIES
    ? combined.slice(combined.length - MAX_ERROR_LOG_ENTRIES)
    : combined;
}

export function loadErrorLog(): ErrorLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is ErrorLogEntry =>
          typeof entry === "object" &&
          entry !== null &&
          typeof entry.time === "string" &&
          typeof entry.source === "string" &&
          typeof entry.message === "string",
      )
      .slice(-MAX_ERROR_LOG_ENTRIES);
  } catch {
    return [];
  }
}

export function logError(source: string, error: unknown): void {
  const message =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === "string"
        ? error
        : String(error);
  const next = appendErrorLogEntry(loadErrorLog(), { source, message });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Speicher voll oder gesperrt: ignorieren
  }
}

export function clearErrorLog(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignorieren
  }
}

export function currentPlatformLabel(): string {
  if (isAndroidApp()) return "Android (Tauri)";
  if (tauri()) return "Desktop (Tauri)";
  if (isIosWeb()) return "iPhone/iPad (PWA)";
  return "Web/PWA";
}

export function formatErrorReport(
  entries: readonly ErrorLogEntry[],
  meta: { version: string; platform: string },
): string {
  const header = [
    `Amky ${meta.version} · ${meta.platform}`,
    t("errorLog.reportCreated", { iso: new Date().toISOString() }),
    t("errorLog.reportEntries", { count: entries.length }),
    "---",
  ];
  if (entries.length === 0) {
    return [...header, t("errorLog.reportNone")].join("\n");
  }
  const lines = entries.map((e) => `[${e.time}] (${e.source}) ${e.message}`);
  return [...header, ...lines].join("\n");
}

let handlersInstalled = false;

/** Fängt unbehandelte Laufzeitfehler lokal ab (ohne Netzwerk / ohne Telemetrie). */
export function installErrorLogHandlers(): void {
  if (handlersInstalled || typeof window === "undefined") return;
  handlersInstalled = true;
  window.addEventListener("error", (event) => {
    logError("window.error", event.error ?? event.message ?? "Laufzeitfehler");
  });
  window.addEventListener("unhandledrejection", (event) => {
    logError("promise", event.reason ?? "Unbehandelte Ablehnung");
  });
}

/** Wiederverwendbarer Abschnitt für Einstellungen und Info mit Knopf «Fehler melden». */
export function errorLogSection(appVersion: string, embedded = false): HTMLElement {
  const countLine = element("p", "", "hinweis");
  const status = element("p", "", "hinweis");
  status.role = "status";

  const fallbackArea = element("textarea", "", "feld");
  fallbackArea.readOnly = true;
  fallbackArea.rows = 6;
  fallbackArea.hidden = true;
  fallbackArea.ariaLabel = t("errorLog.title");

  const clearBtn = button(t("errorLog.clearBtn"), () => {
    clearErrorLog();
    fallbackArea.hidden = true;
    status.textContent = t("errorLog.cleared");
    refresh();
  });

  const reportBtn = button(t("errorLog.reportBtn"), async () => {
    const entries = loadErrorLog();
    const report = formatErrorReport(entries, {
      version: appVersion,
      platform: currentPlatformLabel(),
    });
    try {
      await navigator.clipboard.writeText(report);
      fallbackArea.hidden = true;
      status.textContent =
        entries.length > 0
          ? t("errorLog.copiedWithEntries", { count: tPlural(entries.length, "unit.entry.one", "unit.entry.many") })
          : t("errorLog.copiedEmpty");
    } catch {
      fallbackArea.value = report;
      fallbackArea.hidden = false;
      fallbackArea.select();
      const ok = document.execCommand("copy");
      status.textContent = ok
        ? t("errorLog.copiedFallback")
        : t("errorLog.copyManual");
    }
  });

  function refresh(): void {
    const count = loadErrorLog().length;
    countLine.textContent =
      count === 0
        ? t("errorLog.countEmpty")
        : t("errorLog.countSome", {
            count: tPlural(count, "unit.entry.one", "unit.entry.many"),
            max: MAX_ERROR_LOG_ENTRIES,
          });
    clearBtn.hidden = count === 0;
  }

  refresh();

  return element(embedded ? "div" : "section", [
    element(embedded ? "h3" : "h2", t("errorLog.title")),
    element("p", t("errorLog.desc"), "hinweis"),
    countLine,
    element("div", [reportBtn, clearBtn], "knoepfe"),
    status,
    fallbackArea,
  ], embedded ? "einstellungen-unterblock" : "bereich");
}
