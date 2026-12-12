// Rahmen jeder Seite: Kopfzeile mit Logo, Umschalter (Startseite) oder „Zurück“ (Unterseiten),
// darunter die Leiste mit dem Pomodoro-Timer
import { timerPanel } from "./pomodoro-view.ts";

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

const view = find("ansicht");
const timerBar = find("timer");
const brand = find<HTMLButtonElement>("marke");
const themeSwitch = find("umschalter");
const backButton = find<HTMLButtonElement>("zurueck");

let goBack: (() => void) | null = null;
let onLeave = () => {};

export function setupShell(home: () => void): void {
  brand.addEventListener("click", home);
  backButton.addEventListener("click", () => goBack?.());
}

/**
 * Zeigt eine Seite. `back` führt eine Ebene hoch, null = Startseite.
 * `leave` läuft, bevor die nächste Seite erscheint.
 */
export function showPage(content: Node[], back: (() => void) | null, leave = () => {}): void {
  onLeave();
  onLeave = leave;
  goBack = back;
  themeSwitch.hidden = back !== null;
  backButton.hidden = back === null;
  document.body.classList.toggle("unterseite", back !== null);
  // Enthält die Seite den Timer selbst, hat sie ihn hier schon übernommen.
  if (!content.some((node) => node.contains(timerPanel))) timerBar.append(timerPanel);
  view.replaceChildren(...content);
  window.scrollTo(0, 0);
}
