// Ansicht «Fortschritt» (Layout v2 + B3 Tagesziel):
// 4 Beherrschungszahlen, Tagesziel, Serie/Lernzeit/Trefferquote, 12-Wochen-Kalender (CSS),
// 30-Tage-Balken (CSS), Wiederholungsübersicht (heute/morgen/diese Woche) & Zeitraumtabelle.
import { showCardBatch } from "./cards-view.ts";
import { button, element, pageTitle } from "./dom.ts";
import type { Chapter } from "./format.ts";
import { masteryBar } from "./home.ts";
import { t, tPlural } from "./i18n.ts";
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
  const title = pageTitle(t("stats.allDevices"), t("nav.progress"));
  const rerender = () => void showStats(chapters, back);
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
      masteryTile(t("mastery.new"), mastery.new, "seg-neu"),
      masteryTile(t("mastery.learning"), mastery.learning, "seg-lernen"),
      masteryTile(t("mastery.familiar"), mastery.familiar, "seg-sicher"),
      masteryTile(t("mastery.mastered"), mastery.mastered, "seg-gemeistert"),
    ], "beherrschung-raster");

    const masterySection = element("section", [
      element("h2", t("stats.masteryCount", { count: tPlural(mastery.total, "unit.card.one", "unit.card.many") })),
      masteryCards,
      ...(mastery.total > 0 ? [element("div", [masteryBar(mastery)], "fortschritt-balken-wrap")] : []),
    ], "kapitel-abschnitt");

    // 2. B3 Tagesziel & Kernwerte (Serie, Lernzeit, Trefferquote)
    const goalFill = element("span", "", "lern-balken-fuellung");
    goalFill.style.width = `${goal.percent}%`;
    const estMinutes = Math.max(1, Math.ceil((forecast.today * 15) / 60));
    const goalNote = goal.reached
      ? t("stats.goalReached", { done: goal.done, goal: goal.goal })
      : t("stats.goalOpen", { done: goal.done, goal: goal.goal, left: goal.goal - goal.done });

    const kpiSection = element("section", [
      element("div", [
        element("div", [
          element("h2", t("stats.goalTitle")),
          element("span", `${goal.percent} %`, "wert-klein"),
        ], "kopfzeile"),
        element("div", [goalFill], "lern-balken"),
        element("p", goalNote, "hinweis"),
        element("div", [
          kpiBox(tPlural(length, "unit.day.one", "unit.day.many"), t("stats.streak")),
          kpiBox(formatDuration(total.seconds), t("stats.totalTime")),
          kpiBox(formatRate(total.cardsRate), t("stats.cardsRate")),
          kpiBox(formatRate(total.quizRate), t("stats.quizRate")),
        ], "werte"),
      ], "bereich"),
    ], "kapitel-abschnitt");

    // 3. Wiederholungsübersicht (heute, morgen, diese Woche) + Aufholmodus
    const catchUpNodes: Node[] = [];
    if (catchUp.isBacklog) {
      catchUpNodes.push(
        element("p",
          t("stats.catchUpHint", {
            due: catchUp.totalDue,
            overdue: catchUp.overdueCount > 0 ? t("stats.catchUpOverdue", { count: catchUp.overdueCount }) : "",
            goal: prefs.dailyGoal,
            days: tPlural(catchUp.estimatedDays, "unit.dayDat.one", "unit.dayDat.many"),
          }),
          "hinweis",
        ),
        element("div", [
          button(
            t("stats.catchUpBtn", { count: catchUp.batch.length }),
            () => void showCardBatch(t("stats.catchUpTitle"), catchUp.batch, rerender),
            "primaer",
          ),
        ], "knoepfe"),
      );
    }

    const forecastSection = element("section", [
      element("h2", t("stats.forecastTitle")),
      element("div", [
        kpiBox(
          String(forecast.today),
          forecast.today > 0 ? t("stats.dueTodayEst", { min: estMinutes }) : t("stats.dueToday"),
        ),
        kpiBox(String(forecast.tomorrow), t("stats.dueTomorrow")),
        kpiBox(String(forecast.week), t("stats.dueWeek")),
      ], "werte"),
      ...catchUpNodes,
      ...(allCards.length > 0
        ? [
            element("div", [
              button(t("stats.startWarmup"), () => void showWarmup(allCards, rerender)),
            ], "knoepfe"),
          ]
        : []),
    ], "bereich kapitel-abschnitt");

    // 3b. Prüfungsplan: Datum pro Thema -> X Karten/Tag
    const topics = foldersIn(chapters as Chapter[], []);
    const examSection = buildExamPlanSection(topics, progress.cards, today, rerender);

    // 3c. Tippen-Statistik (WPM & Genauigkeit pro Tag, getrennt von FSRS)
    const typingSummary = summarizeTypingStats(loadTypingHistory(), today);
    const typingSection = typingSummary.totalSessions > 0
      ? element("section", [
          element("h2", t("stats.typingTitle")),
          element("div", [
            kpiBox(typingSummary.todayWpm !== null ? `${typingSummary.todayWpm} WPM` : "–", t("stats.typingTodayWpm")),
            kpiBox(typingSummary.todayAccuracy !== null ? `${typingSummary.todayAccuracy} %` : "–", t("stats.typingTodayAcc")),
            kpiBox(typingSummary.weekWpm !== null ? `${typingSummary.weekWpm} WPM` : "–", t("stats.typingWeekWpm")),
            kpiBox(`${typingSummary.bestWpm} WPM`, t("stats.typingBest", { lines: tPlural(typingSummary.totalLines, "unit.line.one", "unit.line.many") })),
          ], "werte"),
        ], "bereich kapitel-abschnitt")
      : null;

    // 4. Kalender 12 Wochen (84 Tage, reines CSS)
    const cal84 = dailyRepetitions(progress.days, today, 84);
    const calendarSection = element("section", [
      element("h2", t("stats.calendarTitle")),
      heatmapGrid(cal84),
      element("div", [
        element("span", t("stats.less"), "hinweis"),
        element("span", "", "heat-zelle stufe-0"),
        element("span", "", "heat-zelle stufe-1"),
        element("span", "", "heat-zelle stufe-2"),
        element("span", "", "heat-zelle stufe-3"),
        element("span", t("stats.more"), "hinweis"),
      ], "heat-legende"),
    ], "bereich kapitel-abschnitt");

    // 5. Balken «Wiederholungen pro Tag» (30 Tage, reines CSS)
    const bars30 = dailyRepetitions(progress.days, today, 30);
    const chartSection = element("section", [
      element("h2", t("stats.barsTitle")),
      barChart(bars30),
    ], "bereich kapitel-abschnitt");

    // 6. Zeitraum-Übersichtstabelle (Heute / 7 Tage / Gesamt)
    const row = (name: string, values: string[]) => {
      const head = element("th", name);
      head.scope = "row";
      return element("tr", [head, ...values.map((value) => element("td", value))]);
    };
    const heads = ["", t("stats.colToday"), t("stats.col7Days"), t("stats.colTotal")].map((name) => element("th", name));
    const tableSection = element("section", [
      element("h2", t("stats.summaryTitle")),
      element("table", [
        element("thead", [element("tr", heads)]),
        element("tbody", [
          row(t("stats.rowQuizPoints"), columns.map(({ points }) => String(points))),
          row(t("stats.quizRate"), columns.map(({ quizRate }) => formatRate(quizRate))),
          row(t("stats.cardsRate"), columns.map(({ cardsRate }) => formatRate(cardsRate))),
          row(t("stats.rowStudyTime"), columns.map(({ seconds }) => formatDuration(seconds))),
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
    ], back, undefined, { nav: "fortschritt", rerender });
  } catch (error) {
    showPage([title, element("p", String(error), "fehler")], back, undefined, { nav: "fortschritt", rerender });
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
    dateInput.ariaLabel = t("stats.examDateAria", { topic: topic.name });
    dateInput.addEventListener("change", () => {
      const nextDates = { ...loadPreferences().examDates };
      if (dateInput.value) nextDates[topic.name] = dateInput.value;
      else delete nextDates[topic.name];
      savePreferences({ examDates: nextDates });
      refresh();
    });

    let infoText = t("stats.examNone");
    if (savedDate) {
      const plan = buildExamPlan(topic.name, cards, cardProgress, savedDate, today);
      if (plan.status === "past") infoText = t("stats.examPast");
      else if (plan.status === "today") infoText = t("stats.examToday", { cards: tPlural(plan.remainingCards, "unit.card.one", "unit.card.many") });
      else {
        infoText = t("stats.examFuture", {
          days: tPlural(plan.daysLeft, "unit.day.one", "unit.day.many"),
          perDay: tPlural(plan.cardsPerDay, "unit.card.one", "unit.card.many"),
          open: plan.remainingCards,
        });
      }
    }

    const controls: HTMLElement[] = [dateInput];
    if (savedDate) {
      controls.push(button(t("common.remove"), () => {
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
    element("h2", t("stats.examPlanTitle")),
    element("p", t("stats.examPlanDesc"), "hinweis"),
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
    cell.title = `${day.date}: ${tPlural(day.total, "unit.rep.one", "unit.rep.many")}`;
    cell.setAttribute("aria-label", cell.title);
    return cell;
  });
  return element("div", cells, "heat-raster");
}

function barChart(days: DayRepetition[]): HTMLElement {
  const max = Math.max(1, ...days.map((d) => d.total));
  const hasAny = days.some((d) => d.total > 0);
  if (!hasAny) {
    return element("p", t("stats.noBars"), "hinweis");
  }
  const bars = days.map((day) => {
    const pct = Math.round((day.total / max) * 100);
    const bar = element("span", "", "balken-saeule");
    bar.style.height = day.total > 0 ? `${Math.max(8, pct)}%` : "2px";
    bar.classList.toggle("leer", day.total === 0);
    const col = element("div", [bar], "balken-spalte");
    col.title = t("stats.barTitle", { date: day.date, cards: day.cards, quiz: day.quiz });
    col.setAttribute("aria-label", col.title);
    return col;
  });
  const axis = element("div", [
    element("span", days[0].date, "hinweis"),
    element("span", t("stats.maxPerDay", { max }), "hinweis"),
    element("span", days[days.length - 1].date, "hinweis"),
  ], "balken-achse");
  return element("div", [element("div", bars, "balken-diagramm"), axis], "balken-wrap");
}
