// Ansicht der Statistiken
import { element, pageTitle } from "./dom.ts";
import { readProgress } from "./progress-store.ts";
import { showPage } from "./shell.ts";
import { formatDuration, formatRate, streak, summarize } from "./stats.ts";

export async function showStats(back: () => void): Promise<void> {
  const title = pageTitle("Alle Geräte zusammen", "Statistik");
  try {
    const { progress, warnings } = await readProgress();
    const today = new Date();
    const length = streak(progress.days, today);
    const columns = [1, 7, undefined].map((count) => summarize(progress.days, today, count));
    const row = (name: string, values: string[]) => {
      const head = element("th", name);
      head.scope = "row";
      return element("tr", [head, ...values.map((value) => element("td", value))]);
    };
    const heads = ["", "Heute", "7 Tage", "Gesamt"].map((name) => element("th", name));
    showPage([
      title,
      ...warnings.map((warning) => element("p", warning, "fehler")),
      element("p", ["Serie: ", element("strong", `${length} ${length === 1 ? "Tag" : "Tage"}`)]),
      element("table", [
        element("thead", [element("tr", heads)]),
        element("tbody", [
          row("Punkte", columns.map(({ points }) => String(points))),
          row("Trefferquote Quiz", columns.map(({ quizRate }) => formatRate(quizRate))),
          row("Trefferquote Karten", columns.map(({ cardsRate }) => formatRate(cardsRate))),
          row("Lernzeit", columns.map(({ seconds }) => formatDuration(seconds))),
        ]),
      ], "statistik"),
    ], back, undefined, { nav: "fortschritt" });
  } catch (error) {
    showPage([title, element("p", String(error), "fehler")], back, undefined, { nav: "fortschritt" });
  }
}
