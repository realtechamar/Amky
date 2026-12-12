// Rahmen jeder Seite: Kopfzeile mit Logo, Umschalter (Startseite) oder „Zurück“ (Unterseiten),
// darunter die Leiste mit dem Pomodoro-Timer
import { isAndroidApp } from "./platform.ts";
import { timerPanel } from "./pomodoro-view.ts";

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

const view = find("ansicht");
const timerBar = find("timer");
const brand = find<HTMLButtonElement>("marke");
const themeSwitch = find("umschalter");
const backButton = find<HTMLButtonElement>("zurueck");

let goBack: (() => void) | null = null;
/** Wir nehmen den Eintrag im Verlauf selbst weg, das ist kein „Zurück“ des Nutzers. */
let removingEntry = false;
let onLeave = () => {};

export function setupShell(home: () => void): void {
  brand.addEventListener("click", home);
  backButton.addEventListener("click", () => goBack?.());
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

/**
 * Zeigt eine Seite. `back` führt eine Ebene hoch, null = Startseite.
 * `leave` läuft, bevor die nächste Seite erscheint.
 */
export function showPage(content: Node[], back: (() => void) | null, leave = () => {}): void {
  onLeave();
  onLeave = leave;
  goBack = back;
  updateHistory(back !== null);
  themeSwitch.hidden = back !== null;
  backButton.hidden = back === null;
  document.body.classList.toggle("unterseite", back !== null);
  // Enthält die Seite den Timer selbst, hat sie ihn hier schon übernommen.
  if (!content.some((node) => node.contains(timerPanel))) timerBar.append(timerPanel);
  view.replaceChildren(...content);
  window.scrollTo(0, 0);
}
