// Ansicht der Lernkarten: Auswahl, Runde, Ergebnis
import { CardRound, dueCards, review } from "./cards.ts";
import { button, element } from "./dom.ts";
import type { Card } from "./format.ts";
import { formatPath, type Folder } from "./library.ts";
import {
  formatProgress,
  mergeProgress,
  parseProgress,
  setSchedule,
  type CardProgress,
  type Direction,
} from "./progress.ts";
import { richText } from "./render.ts";
import { loadProgress, saveProgress } from "./storage.ts";

let direction: Direction = "front";

/** Nacheinander speichern, damit nie eine ältere Fassung die neuere überschreibt. */
let saving: Promise<unknown> = Promise.resolve();

export async function showCards(view: HTMLElement, folder: Folder, exit: () => void): Promise<void> {
  const title = element("h2", formatPath(folder.path));
  const cards = folder.chapters.flatMap((chapter) => chapter.cards);
  let own: CardProgress;
  let merged: CardProgress;
  const warnings: string[] = [];

  try {
    await saving.catch(() => {});
    const [ownJson, files] = await loadProgress();
    const parsed = ownJson === null ? {} : parseProgress(ownJson);
    // Nicht überschreiben: Vielleicht lässt sich die Datei noch retten.
    if (!parsed) throw "Die Fortschrittsdatei dieses Geräts ist beschädigt (Ordner „fortschritt“).";
    own = parsed;
    const all = [own];
    for (const [path, json] of files) {
      const other = json === null ? null : parseProgress(json);
      if (other) all.push(other);
      else warnings.push(`Fortschritt nicht lesbar: ${path}`);
    }
    merged = mergeProgress(all);
  } catch (error) {
    view.replaceChildren(title, element("p", String(error), "fehler"), button("Zurück", exit));
    return;
  }

  function showSetup(): void {
    const due = dueCards(cards, merged, direction, new Date());
    const startDue = button(`Fällige lernen (${due.length})`, () => run(due));
    startDue.disabled = due.length === 0;
    view.replaceChildren(
      title,
      ...warnings.map((warning) => element("p", warning, "fehler")),
      element("fieldset", [
        element("legend", "Was wird zuerst gezeigt?"),
        directionChoice("front", "Vorderseite"),
        directionChoice("back", "Rückseite"),
      ]),
      ...(due.length === 0 ? [element("p", "Heute ist nichts mehr fällig.")] : []),
      element("div", [
        startDue,
        button(`Alle lernen (${cards.length})`, () => run(cards)),
        button("Zurück", exit),
      ], "knoepfe"),
    );
    if (!startDue.disabled) startDue.focus();
  }

  function directionChoice(value: Direction, text: string): HTMLElement {
    const input = element("input");
    input.type = "radio";
    input.name = "richtung";
    input.checked = direction === value;
    input.addEventListener("change", () => {
      direction = value;
      showSetup();
      view.querySelector<HTMLInputElement>("input:checked")?.focus();
    });
    return element("label", [input, ` ${text}`]);
  }

  function run(selected: Card[]): void {
    const round = new CardRound(selected);
    const status = element("p", "", "fehler");
    status.role = "alert";

    const rate = (known: boolean) => {
      const card = round.answer(known);
      if (card) {
        const schedule = review(merged[card.id]?.[direction], known, new Date());
        setSchedule(merged, card.id, direction, schedule);
        setSchedule(own, card.id, direction, schedule);
        const json = formatProgress(own);
        saving = saving
          .catch(() => {})
          .then(() => saveProgress(json))
          .then(
            () => (status.textContent = ""),
            (error) => (status.textContent = `Fortschritt nicht gespeichert: ${error}`),
          );
      }
      showCard();
    };

    const showCard = () => {
      const card = round.current;
      if (!card) {
        view.replaceChildren(
          title,
          element("p", `Fertig. ${round.knownAtOnce} von ${round.total} beim ersten Mal gewusst.`),
          status,
          element("div", [button("Weiter", showSetup), button("Zurück", exit)], "knoepfe"),
        );
        return;
      }
      const [question, answer] =
        direction === "front" ? [card.front, card.back] : [card.back, card.front];
      const controls = element("div", [], "knoepfe");
      const face = element("div", [richText(question)], "karte");
      const flip = button("Umdrehen", () => {
        face.append(element("hr"), richText(answer));
        controls.replaceChildren(
          button("Nicht gewusst", () => rate(false)),
          button("Gewusst", () => rate(true)),
        );
      });
      controls.append(flip);
      view.replaceChildren(
        title,
        element("p", `Noch ${round.remaining} von ${round.total}`),
        face,
        controls,
        status,
        button("Beenden", showSetup, "beenden"),
      );
      flip.focus();
    };
    showCard();
  }

  showSetup();
}
