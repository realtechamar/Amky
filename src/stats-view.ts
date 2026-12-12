// Ansicht der Statistiken
import { button, element } from "./dom.ts";
import { readProgress } from "./progress-store.ts";
import { formatDuration, streak, summarize } from "./stats.ts";

const formatRate = (rate: number | null) => (rate === null ? "–" : `${Math.round(rate * 100)} %`);

export async function showStats(view: HTMLElement, exit: () => void): Promise<void> {
  const title = element("h2", "Statistik");
  const back = button("Zurück", exit);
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
    view.replaceChildren(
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
      back,
    );
  } catch (error) {
    view.replaceChildren(title, element("p", String(error), "fehler"), back);
  }
}
