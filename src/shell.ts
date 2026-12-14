// Rahmen jeder Seite (Layout v2):
// Desktop/Tablet (>= 760 px): Seitenleiste links, obere Leiste mit Suche und Hell/Dunkel.
// Handy (< 760 px): Tabs unten, kompakte obere Leiste.
// Lernmodi: Vollbild ohne Leisten mit «✕» oben links.
import { isAndroidApp } from "./platform.ts";
import { bindHeaderTimer, timerPanel } from "./pomodoro-view.ts";

export type NavSection = "start" | "bibliothek" | "fortschritt" | "erstellen" | "info" | "einstellungen";

export interface PageOptions {
  /** Welcher Navigationspunkt als aktiv markiert wird (undefined = unverändert). */
  nav?: NavSection | null;
  /** Vollbild ohne Seitenleiste, obere Leiste und Handy-Tabs (für Lernmodi). */
  fullscreen?: boolean;
}

export interface ShellHandlers {
  navigate: (section: NavSection) => void;
  search: (query: string) => void;
  openTimer: () => void;
}

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

const view = find("ansicht");
const timerBar = find("timer");
const brand = find<HTMLButtonElement>("marke");
const mobileBrand = find<HTMLButtonElement>("mobil-marke");
const backButton = find<HTMLButtonElement>("zurueck");
const deviceLabel = find("geraet-anzeige");
const searchForm = find<HTMLFormElement>("suche-form");
const searchInput = find<HTMLInputElement>("globale-suche");
const fullscreenHeader = find("vollbild-kopf");
const fullscreenClose = find<HTMLButtonElement>("vollbild-schliessen");
const fullscreenMetaSlot = find("vollbild-meta");
const headerTimerBtn = find<HTMLButtonElement>("kopf-pomodoro");
const offlineBadge = find("offline-status");

let goBack: (() => void) | null = null;
/** Wir nehmen den Eintrag im Verlauf selbst weg, das ist kein „Zurück“ des Nutzers. */
let removingEntry = false;
let onLeave = () => {};

export function setupShell(handlers: ShellHandlers): void {
  const navButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-nav]")];
  const openSection = (section: NavSection) => {
    clearSearchInput();
    handlers.navigate(section);
  };

  brand.addEventListener("click", () => openSection("start"));
  mobileBrand.addEventListener("click", () => openSection("start"));
  for (const btn of navButtons) {
    const section = btn.dataset.nav as NavSection;
    btn.addEventListener("click", () => openSection(section));
  }

  backButton.addEventListener("click", () => goBack?.());
  fullscreenClose.addEventListener("click", () => goBack?.());
  bindHeaderTimer(headerTimerBtn);
  headerTimerBtn.addEventListener("click", () => {
    clearSearchInput();
    handlers.openTimer();
  });

  const syncOnline = () => {
    offlineBadge.hidden = navigator.onLine !== false;
  };
  syncOnline();
  window.addEventListener("online", syncOnline);
  window.addEventListener("offline", syncOnline);

  // Escape beendet den Vollbild-Lernmodus, wenn kein Eingabefeld fokussiert ist.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !document.body.classList.contains("vollbild")) return;
    const target = event.target as HTMLElement | null;
    if (target?.matches("input, textarea, select") || target?.isContentEditable) return;
    event.preventDefault();
    goBack?.();
  });

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    handlers.search(searchInput.value);
  });
  searchInput.addEventListener("input", () => {
    handlers.search(searchInput.value);
  });
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      searchInput.blur();
      if (searchInput.value) {
        clearSearchInput();
        handlers.search("");
      }
    }
  });

  // Android fragt hier bei jedem „Zurück“ nach, false = App schliessen (src-tauri/android/MainActivity.kt).
  (window as { amkyBack?: () => boolean }).amkyBack = () => {
    if (!goBack) return false;
    goBack();
    return true;
  };
  // Zurück-Taste der Maus, Wischen auf dem iPhone
  addEventListener("popstate", () => {
    if (!removingEntry) goBack?.();
    removingEntry = false;
  });
}

/** Fokussiert die globale Suche (Tastenkürzel «/»), ausser im Vollbild oder bei der Ersteinrichtung. */
export function focusGlobalSearch(): void {
  if (document.body.classList.contains("vollbild") || document.body.classList.contains("einrichtung")) return;
  searchInput.focus();
  searchInput.select();
}

export function clearSearchInput(): void {
  searchInput.value = "";
}

/** Zeigt den Gerätenamen in der Seitenleiste und blendet während der Ersteinrichtung die Navigation aus. */
export function setShellDevice(name: string | null): void {
  deviceLabel.textContent = name ? `Gerät: ${name}` : "";
  document.body.classList.toggle("einrichtung", name === null);
}

/** Kopfbereich im Vollbild-Lernmodus neben dem «✕»-Knopf (z. B. Fortschrittsbalken). */
export function fullscreenMeta(): HTMLElement {
  return fullscreenMetaSlot;
}

/** Auf Unterseiten liegt genau ein Eintrag im Verlauf. Auf der Startseite schliesst „Zurück“ die App. */
function updateHistory(subpage: boolean): void {
  // Dort reicht der Verlauf nicht: Chromium überspringt Einträge, die ohne Antippen entstanden sind.
  if (isAndroidApp()) return;
  if (subpage && !history.state) history.pushState("unterseite", "");
  else if (!subpage && history.state && !removingEntry) {
    removingEntry = true;
    history.back();
  }
}

function setActiveNav(active: NavSection | null): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-nav]");
  for (const btn of buttons) {
    const isCurrent = active !== null && btn.dataset.nav === active;
    btn.classList.toggle("aktiv", isCurrent);
    if (isCurrent) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  }
}

/**
 * Zeigt eine Seite. `back` führt eine Ebene hoch, null = Hauptbereich.
 * `leave` läuft, bevor die nächste Seite erscheint.
 */
export function showPage(
  content: Node[],
  back: (() => void) | null,
  leave = () => {},
  options: PageOptions = {},
): void {
  onLeave();
  onLeave = leave;
  goBack = back;
  updateHistory(back !== null);

  const isFullscreen = Boolean(options.fullscreen);
  backButton.hidden = back === null || isFullscreen;
  fullscreenHeader.hidden = !isFullscreen;
  fullscreenMetaSlot.replaceChildren();
  document.body.classList.toggle("unterseite", back !== null);
  document.body.classList.toggle("vollbild", isFullscreen);
  if (options.nav !== undefined) setActiveNav(options.nav);

  // Enthält die Seite den Timer selbst, hat sie ihn hier schon übernommen.
  if (!content.some((node) => node.contains(timerPanel))) timerBar.append(timerPanel);
  view.replaceChildren(...content);
  window.scrollTo(0, 0);
}
