// Rahmen jeder Seite: Kopfzeile mit Logo, Umschalter (Startseite) oder „Zurück“ (Unterseiten)

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

const view = find("ansicht");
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
  view.replaceChildren(...content);
  window.scrollTo(0, 0);
}
