// Ansicht «Fortschritt» (Layout v2 + B3 Tagesziel):
// 4 Beherrschungszahlen, Tagesziel, Serie/Lernzeit/Trefferquote, 12-Wochen-Kalender (CSS),
// 30-Tage-Balken (CSS), Wiederholungsübersicht (heute/morgen/diese Woche) & Zeitraumtabelle.
import { showCardBatch } from "./cards-view.ts";
import { button, element, pageTitle, plural } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { masteryBar } from "./home.ts";
import { foldersIn } from "./library.ts";
import { countMastery } from "./mastery.ts";
import { buildCatchUpPlan, buildExamPlan } from "./planner.ts";
import { loadPreferences, savePreferences } from "./preferences.ts";
import { readProgress } from "./progress-store.ts";
import { getFlaggedCards } from "./ranked-store.ts";
import { showPage } from "./shell.ts";
import { loadTypingHistory, summarizeTypingStats } from "./typing-store.ts";
import { showWarmup } from "./warmup-view.ts";
import {
  dailyGoalStatus,
  dailyRepetitions,
  formatDuration,
  formatRate,
  reviewForecast,
  streak,
  summarize,
  type DayRepetition,
} from "./stats.ts";

export async function showStats(chapters: readonly Chapter[], back: () => void): Promise<void> {
  const title = pageTitle("Alle Geräte zusammen", "Fortschritt");
  try {
    const { progress, warnings } = await readProgress();
    const today = new Date();
    const allCards = chapters.flatMap((ch) => ch.cards);
    const mastery = countMastery(allCards, progress.cards);
    const length = streak(progress.days, today);
    const total = summarize(progress.days, today);
    const forecast = reviewForecast(allCards, progress.cards, today, getFlaggedCards());
    const prefs = loadPreferences();
    const goal = dailyGoalStatus(progress.days, today, prefs.dailyGoal);
    const catchUp = buildCatchUpPlan(allCards, progress.cards, today, prefs.dailyGoal, getFlaggedCards());
    const columns = [1, 7, undefined].map((count) => summarize(progress.days, today, count));

    // 1. Beherrschung (4 Zahlen + Balken)
    const masteryCards = element("div", [
      masteryTile("Neu", mastery.new, "seg-neu"),
      masteryTile("Lernen", mastery.learning, "seg-lernen"),
      masteryTile("Sicher", mastery.familiar, "seg-sicher"),
      masteryTile("Gemeistert", mastery.mastered, "seg-gemeistert"),
    ], "beherrschung-raster");

    const masterySection = element("section", [
      element("h2", `Beherrschung (${plural(mastery.total, "Karte", "Karten")})`),
      masteryCards,
      ...(mastery.total > 0 ? [element("div", [masteryBar(mastery)], "fortschritt-balken-wrap")] : []),
    ], "kapitel-abschnitt");

    // 2. B3 Tagesziel & Kernwerte (Serie, Lernzeit, Trefferquote)
    const goalFill = element("span", "", "lern-balken-fuellung");
    goalFill.style.width = `${goal.percent}%`;
    const estMinutes = Math.max(1, Math.ceil((forecast.today * 15) / 60));
    const goalNote = goal.reached
      ? `Tagesziel erreicht! (${goal.done} von ${goal.goal} Karten heute)`
      : `${goal.done} von ${goal.goal} Karten heute · noch ${goal.goal - goal.done} bis zum Tagesziel`;

    const kpiSection = element("section", [
      element("div", [
        element("div", [
          element("h2", "Tagesziel"),
          element("span", `${goal.percent} %`, "wert-klein"),
        ], "kopfzeile"),
        element("div", [goalFill], "lern-balken"),
        element("p", goalNote, "hinweis"),
        element("div", [
          kpiBox(plural(length, "Tag", "Tage"), "Serie"),
          kpiBox(formatDuration(total.seconds), "Lernzeit gesamt"),
          kpiBox(formatRate(total.cardsRate), "Trefferquote Karten"),
          kpiBox(formatRate(total.quizRate), "Trefferquote Quiz"),
        ], "werte"),
      ], "bereich"),
    ], "kapitel-abschnitt");

    // 3. Wiederholungsübersicht (heute, morgen, diese Woche) + Aufholmodus
    const catchUpNodes: Node[] = [];
    if (catchUp.isBacklog) {
      catchUpNodes.push(
        element("p",
          `Aufholmodus: ${catchUp.totalDue} fällige Karten` +
            (catchUp.overdueCount > 0 ? ` (davon ${catchUp.overdueCount} überfällig)` : "") +
            ` – in ruhigen Paketen à ${prefs.dailyGoal} Karten schaffst du das in ca. ${plural(catchUp.estimatedDays, "Tag", "Tagen")}.`,
          "hinweis",
        ),
        element("div", [
          button(
            `Aufhol-Runde starten (${catchUp.batch.length} Karten)`,
            () => void showCardBatch("Aufholmodus", catchUp.batch, () => void showStats(chapters, back)),
            "primaer",
          ),
        ], "knoepfe"),
      );
    }

    const forecastSection = element("section", [
      element("h2", "Wiederholungsübersicht"),
      element("div", [
        kpiBox(
          String(forecast.today),
          forecast.today > 0 ? `Heute fällig (ca. ${estMinutes} min)` : "Heute fällig",
        ),
        kpiBox(String(forecast.tomorrow), "Morgen fällig"),
        kpiBox(String(forecast.week), "Diese Woche (7 Tage)"),
      ], "werte"),
      ...catchUpNodes,
      ...(allCards.length > 0
        ? [
            element("div", [
              button(
                "Kognitives Warm-up starten (2 Min.)",
                () => void showWarmup(allCards, () => void showStats(chapters, back)),
              ),
            ], "knoepfe"),
          ]
        : []),
    ], "bereich kapitel-abschnitt");

    // 3b. Prüfungsplan: Datum pro Thema -> X Karten/Tag
    const topics = foldersIn(chapters as Chapter[], []);
    const examSection = buildExamPlanSection(topics, progress.cards, today, () => void showStats(chapters, back));

    // 3c. Tippen-Statistik (WPM & Genauigkeit pro Tag, getrennt von FSRS)
    const typingSummary = summarizeTypingStats(loadTypingHistory(), today);
    const typingSection = typingSummary.totalSessions > 0
      ? element("section", [
          element("h2", "Tippen (Tempo & Genauigkeit)"),
          element("div", [
            kpiBox(typingSummary.todayWpm !== null ? `${typingSummary.todayWpm} WPM` : "–", "Heute Tempo"),
            kpiBox(typingSummary.todayAccuracy !== null ? `${typingSummary.todayAccuracy} %` : "–", "Heute Genauigkeit"),
            kpiBox(typingSummary.weekWpm !== null ? `${typingSummary.weekWpm} WPM` : "–", "7 Tage Ø Tempo"),
            kpiBox(`${typingSummary.bestWpm} WPM`, `Bestwert (${plural(typingSummary.totalLines, "Zeile", "Zeilen")})`),
          ], "werte"),
        ], "bereich kapitel-abschnitt")
      : null;

    // 4. Kalender 12 Wochen (84 Tage, reines CSS)
    const cal84 = dailyRepetitions(progress.days, today, 84);
    const calendarSection = element("section", [
      element("h2", "Aktivität der letzten 12 Wochen"),
      heatmapGrid(cal84),
      element("div", [
        element("span", "weniger", "hinweis"),
        element("span", "", "heat-zelle stufe-0"),
        element("span", "", "heat-zelle stufe-1"),
        element("span", "", "heat-zelle stufe-2"),
        element("span", "", "heat-zelle stufe-3"),
        element("span", "mehr", "hinweis"),
      ], "heat-legende"),
    ], "bereich kapitel-abschnitt");

    // 5. Balken «Wiederholungen pro Tag» (30 Tage, reines CSS)
    const bars30 = dailyRepetitions(progress.days, today, 30);
    const chartSection = element("section", [
      element("h2", "Wiederholungen pro Tag (30 Tage)"),
      barChart(bars30),
    ], "bereich kapitel-abschnitt");

    // 6. Zeitraum-Übersichtstabelle (Heute / 7 Tage / Gesamt)
    const row = (name: string, values: string[]) => {
      const head = element("th", name);
      head.scope = "row";
      return element("tr", [head, ...values.map((value) => element("td", value))]);
    };
    const heads = ["", "Heute", "7 Tage", "Gesamt"].map((name) => element("th", name));
    const tableSection = element("section", [
      element("h2", "Zusammenfassung"),
      element("table", [
        element("thead", [element("tr", heads)]),
        element("tbody", [
          row("Punkte (Quiz)", columns.map(({ points }) => String(points))),
          row("Trefferquote Quiz", columns.map(({ quizRate }) => formatRate(quizRate))),
          row("Trefferquote Karten", columns.map(({ cardsRate }) => formatRate(cardsRate))),
          row("Lernzeit", columns.map(({ seconds }) => formatDuration(seconds))),
        ]),
      ], "statistik"),
    ], "bereich kapitel-abschnitt");

    showPage([
      title,
      ...warnings.map((warning) => element("p", warning, "fehler")),
      masterySection,
      kpiSection,
      forecastSection,
      ...(typingSection ? [typingSection] : []),
      ...(examSection ? [examSection] : []),
      calendarSection,
      chartSection,
      tableSection,
    ], back, undefined, { nav: "fortschritt" });
  } catch (error) {
    showPage([title, element("p", String(error), "fehler")], back, undefined, { nav: "fortschritt" });
  }
}

function masteryTile(label: string, value: number, dotCls: string): HTMLElement {
  return element("div", [
    element("span", [element("span", "", `punkt ${dotCls}`), label], "beherrschung-label"),
    element("strong", String(value), "beherrschung-zahl"),
  ], "beherrschung-karte");
}

function kpiBox(value: string, label: string): HTMLElement {
  return element("div", [element("span", value, "wert"), element("span", label)], "kennzahl");
}

function buildExamPlanSection(
  topics: ReturnType<typeof foldersIn>,
  cardProgress: Awaited<ReturnType<typeof readProgress>>["progress"]["cards"],
  today: Date,
  refresh: () => void,
): HTMLElement | null {
  if (topics.length === 0) return null;
  const prefs = loadPreferences();
  const rows = topics.map((topic) => {
    const cards = topic.chapters.flatMap((ch) => ch.cards);
    const savedDate = prefs.examDates[topic.name] ?? "";

    const dateInput = element("input", "", "feld pruefung-datum");
    dateInput.type = "date";
    dateInput.value = savedDate;
    dateInput.ariaLabel = `Prüfungsdatum für ${topic.name}`;
    dateInput.addEventListener("change", () => {
      const nextDates = { ...loadPreferences().examDates };
      if (dateInput.value) nextDates[topic.name] = dateInput.value;
      else delete nextDates[topic.name];
      savePreferences({ examDates: nextDates });
      refresh();
    });

    let infoText = "Kein Prüfungsdatum gewählt";
    if (savedDate) {
      const plan = buildExamPlan(topic.name, cards, cardProgress, savedDate, today);
      if (plan.status === "past") infoText = "Prüfungsdatum liegt in der Vergangenheit";
      else if (plan.status === "today") infoText = `Prüfung heute · ${plural(plan.remainingCards, "Karte", "Karten")} offen`;
      else infoText = `Noch ${plural(plan.daysLeft, "Tag", "Tage")} · ${plural(plan.cardsPerDay, "Karte", "Karten")}/Tag (${plan.remainingCards} offen)`;
    }

    const controls: HTMLElement[] = [dateInput];
    if (savedDate) {
      controls.push(button("Entfernen", () => {
        const nextDates = { ...loadPreferences().examDates };
        delete nextDates[topic.name];
        savePreferences({ examDates: nextDates });
        refresh();
      }, "filter-knopf"));
    }

    return element("div", [
      element("div", [
        element("strong", topic.name),
        element("span", infoText, "kachel-info"),
      ], "pruefung-info"),
      element("div", controls, "pruefung-aktion"),
    ], "pruefung-zeile");
  });

  return element("section", [
    element("h2", "Prüfungsplan"),
    element("p", "Wähle ein Prüfungsdatum pro Thema – Amky berechnet die nötigen Karten pro Tag.", "hinweis"),
    element("div", rows, "pruefung-liste"),
  ], "bereich kapitel-abschnitt");
}

function heatmapLevel(day: DayRepetition, max: number): number {
  if (!day.active) return 0;
  if (day.total === 0) return 1; // Nur Audio gehört
  if (max <= 3) return day.total >= 2 ? 3 : 2;
  const ratio = day.total / max;
  if (ratio >= 0.66) return 3;
  if (ratio >= 0.33) return 2;
  return 1;
}

function heatmapGrid(days: DayRepetition[]): HTMLElement {
  const max = Math.max(1, ...days.map((d) => d.total));
  const cells = days.map((day) => {
    const level = heatmapLevel(day, max);
    const cell = element("span", "", `heat-zelle stufe-${level}`);
    cell.title = `${day.date}: ${plural(day.total, "Wiederholung", "Wiederholungen")}`;
    cell.setAttribute("aria-label", cell.title);
    return cell;
  });
  return element("div", cells, "heat-raster");
}

function barChart(days: DayRepetition[]): HTMLElement {
  const max = Math.max(1, ...days.map((d) => d.total));
  const hasAny = days.some((d) => d.total > 0);
  if (!hasAny) {
    return element("p", "Noch keine Wiederholungen in den letzten 30 Tagen.", "hinweis");
  }
  const bars = days.map((day) => {
    const pct = Math.round((day.total / max) * 100);
    const bar = element("span", "", "balken-saeule");
    bar.style.height = day.total > 0 ? `${Math.max(8, pct)}%` : "2px";
    bar.classList.toggle("leer", day.total === 0);
    const col = element("div", [bar], "balken-spalte");
    col.title = `${day.date}: ${day.cards} Karten · ${day.quiz} Quiz`;
    col.setAttribute("aria-label", col.title);
    return col;
  });
  const axis = element("div", [
    element("span", days[0].date, "hinweis"),
    element("span", `Max. ${max} / Tag`, "hinweis"),
    element("span", days[days.length - 1].date, "hinweis"),
  ], "balken-achse");
  return element("div", [element("div", bars, "balken-diagramm"), axis], "balken-wrap");
}
