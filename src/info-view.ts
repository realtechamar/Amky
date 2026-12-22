// Info-Seite (Layout v2): Erste Schritte, Lernmethoden/FSRS, Prüfung/Active Recall, Pomodoro,
// Warm-up, Bibliothek, KI-Erstellung & sokratischer Tutor, Datenschutz, Backups, Tastenkürzel & Lizenzen.
import pkg from "../package.json";
import { button, element, pageTitle } from "./dom.ts";
import { errorLogSection } from "./error-log.ts";
import { t } from "./i18n.ts";
import { showPage } from "./shell.ts";

interface InfoActions {
  openCreate: () => void;
  openSettings: () => void;
}

export function showInfo(actions: InfoActions): void {
  const rerender = () => showInfo(actions);

  const intro = element("section", [
    element("h2", t("info.whatTitle")),
    element("p", t("info.whatBody")),
    element("p", t("info.version", { version: pkg.version }), "hinweis"),
    element("div", [
      button(t("info.openCreate"), actions.openCreate, "primaer"),
      button(t("nav.settings"), actions.openSettings),
    ], "knoepfe"),
  ], "bereich");

  const firstSteps = element("section", [
    element("h2", t("info.firstStepsTitle")),
    element("ol", [
      element("li", t("info.step1")),
      element("li", t("info.step2")),
      element("li", t("info.step3")),
      element("li", t("info.step4")),
    ], "schritte"),
  ], "bereich");

  const learning = element("section", [
    element("h2", t("info.howTitle")),
    element("ul", [
      element("li", [element("strong", t("info.howCardsStrong")), t("info.howCardsBody")]),
      element("li", [element("strong", t("info.howExamStrong")), t("info.howExamBody")]),
      element("li", [element("strong", t("info.howTypingStrong")), t("info.howTypingBody")]),
      element("li", [element("strong", t("info.howPomodoroStrong")), t("info.howPomodoroBody")]),
      element("li", [element("strong", t("info.howMasteryStrong")), t("info.howMasteryBody")]),
      element("li", [element("strong", t("info.howWarmupStrong")), t("info.howWarmupBody")]),
      element("li", [element("strong", t("info.howLibraryStrong")), t("info.howLibraryBody")]),
    ]),
  ], "bereich");

  const ai = element("section", [
    element("h2", t("info.aiTitle")),
    element("p", t("info.aiBody")),
    element("p", t("info.aiManual"), "hinweis"),
  ], "bereich");

  const privacy = element("section", [
    element("h2", t("info.privacyTitle")),
    element("p", t("info.privacyIntro")),
    element("ul", [
      element("li", [element("strong", t("info.privacyDesktopStrong")), t("info.privacyDesktopBody")]),
      element("li", [element("strong", t("info.privacyIosStrong")), t("info.privacyIosBody")]),
    ]),
  ], "bereich");

  const backups = element("section", [
    element("h2", t("info.backupsTitle")),
    element("ul", [
      element("li", [element("strong", t("info.backupsAutoStrong")), t("info.backupsAutoBody")]),
      element("li", [element("strong", t("info.backupsExportStrong")), t("info.backupsExportBody")]),
    ]),
  ], "bereich");

  const shortcuts = element("section", [
    element("h2", t("info.shortcutsTitle")),
    element("ul", [
      element("li", [element("kbd", "/"), t("info.keySearch")]),
      element("li", [element("kbd", t("info.keySpace")), t("info.keySpaceDesc")]),
      element("li", [element("kbd", "1"), " / ", element("kbd", "2"), t("info.keyRateDesc")]),
      element("li", [element("kbd", "←"), " / ", element("kbd", "→"), t("info.keyNavDesc")]),
      element("li", [element("kbd", "Enter"), t("info.keyEnterDesc")]),
      element("li", [element("kbd", "Esc"), t("info.keyEscDesc")]),
    ]),
  ], "bereich");

  const licenses = element("section", [
    element("h2", t("info.licensesTitle")),
    element("p", t("info.licensesAmky")),
    element("p", t("info.licensesNote"), "hinweis"),
    element("details", [
      element("summary", t("info.licensesShow")),
      element("ul", [
        element("li", [element("strong", "Ubuntu Font Family: "), t("info.licUbuntu")]),
        element("li", [element("strong", "ts-fsrs (FSRS-6 Spaced Repetition): "), t("info.licFsrs")]),
        element("li", [element("strong", "Tauri: "), t("info.licTauri")]),
        element("li", [element("strong", "KaTeX: "), t("info.licKatex")]),
        element("li", [element("strong", "highlight.js: "), t("info.licHljs")]),
        element("li", [element("strong", "fflate: "), t("info.licFflate")]),
      ]),
    ]),
  ], "bereich ki");

  showPage([
    pageTitle(t("info.place"), t("nav.info")),
    element("div", [intro, firstSteps, learning, ai, privacy, backups, shortcuts, errorLogSection(pkg.version), licenses], "bereiche"),
  ], null, undefined, { nav: "info", rerender });
}
