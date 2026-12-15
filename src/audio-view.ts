// Ansicht für Audio: Wiedergabe, Herunterladen, direktes Hochladen/Ersetzen (MP3/WAV),
// Vorlesen lassen (speechSynthesis mit Pause & Tempo) sowie «Studio-Audio erstellen».
import { attachChapterAudio, isValidAudioFile, placeAudioAdapter } from "./audio-store.ts";
import { button, element, pageTitle } from "./dom.ts";
import { audioType, type Chapter } from "./format.ts";
import { folderAt, formatPath } from "./library.ts";
import { isAndroid } from "./platform.ts";
import { addActivity } from "./progress.ts";
import { updateProgress } from "./progress-store.ts";
import { showPage } from "./shell.ts";
import { withKey, withoutKey } from "./shortcuts.ts";
import { dayKey, formatTime, Stopwatch } from "./stats.ts";
import { openTtsPage, readMedia, saveAudio } from "./storage.ts";
import type { Place } from "./topic.ts";

const SKIP_SECONDS = 10;
/** So oft wird die Lernzeit während der Wiedergabe gespeichert. */
const SAVE_INTERVAL_MS = 60_000;
const SPEECH_RATES = [0.85, 1, 1.25, 1.5] as const;

interface Track {
  chapter: Chapter;
  chapterPath: string;
  audioPath: string;
  name: string;
}

interface Player {
  card: HTMLElement;
  play: HTMLButtonElement;
  rewind: HTMLButtonElement;
  forward: HTMLButtonElement;
  seek: HTMLInputElement;
  position: HTMLElement;
  duration: HTMLElement;
  status: HTMLElement;
}

function supportsSpeechSynthesis(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function showAudio(place: Place, path: string[], back: () => void): void {
  const library = place.library();
  const folder = folderAt(library.chapters, path);
  const chapters = folder.chapters;
  const tracks: Track[] = chapters.flatMap((chapter) => {
    const chapterPath = library.paths.get(chapter);
    return chapter.audio && chapterPath
      ? [{ chapter, chapterPath, audioPath: chapter.audio, name: chapter.chapter }]
      : [];
  });
  const scriptedChapters = chapters.filter((ch) => Boolean(ch.script?.trim()));

  // Ein Audio-Element für alle Karten, damit immer nur eine Datei im Speicher liegt.
  const audio = new Audio();
  let current = -1;
  let url = "";
  let listening: { stopwatch: Stopwatch; since: number } | null = null;
  let uploadTarget: Chapter | null = null;
  let stopSpeech = () => {};

  const uploadStatus = element("p", "", "hinweis");
  uploadStatus.role = "status";

  const fileInput = element("input");
  fileInput.type = "file";
  // Android kennt MIME-Filter teils nicht zuverlässig; daher dort nicht zu streng einschränken.
  fileInput.accept = isAndroid() ? "audio/*,.mp3,.wav" : ".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav";
  fileInput.hidden = true;
  fileInput.ariaLabel = "MP3- oder WAV-Datei wählen";

  async function handleAudioUpload(target: Chapter, file: File): Promise<void> {
    if (!isValidAudioFile(file.name, file.size)) {
      uploadStatus.className = "fehler";
      uploadStatus.textContent = `${file.name} ist keine gültige MP3- oder WAV-Datei oder leer.`;
      return;
    }
    const chapterPath = place.library().paths.get(target);
    if (!chapterPath) {
      uploadStatus.className = "fehler";
      uploadStatus.textContent = "Kapitel nicht mehr gefunden.";
      return;
    }
    uploadStatus.className = "hinweis";
    uploadStatus.textContent = `«${file.name}» wird hochgeladen …`;
    try {
      await attachChapterAudio(placeAudioAdapter(place), chapterPath, target, file);
      unload();
      showAudio(place, path, back);
    } catch (error) {
      uploadStatus.className = "fehler";
      uploadStatus.textContent = `Hochladen fehlgeschlagen: ${error}`;
    }
  }

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file || !uploadTarget) return;
    void handleAudioUpload(uploadTarget, file);
  });

  function pickAudioFor(chapter: Chapter): void {
    uploadTarget = chapter;
    fileInput.click();
  }

  const players = tracks.map(createPlayer);

  function createPlayer(track: Track, index: number): Player {
    const position = element("span", "0:00");
    const duration = element("span", "–");
    const seek = element("input", "", "spulen");
    seek.type = "range";
    seek.min = seek.max = seek.value = "0";
    seek.step = "any";
    seek.ariaLabel = `Position in ${track.name}`;
    seek.addEventListener("input", () => (audio.currentTime = Number(seek.value)));
    const play = button("Abspielen", () => toggle(index), "primaer");
    const rewind = button(`${SKIP_SECONDS} s zurück`, () => skip(-SKIP_SECONDS));
    const forward = button(`${SKIP_SECONDS} s vor`, () => skip(SKIP_SECONDS));
    const status = element("p");
    status.role = "status";
    const card = element("section", [
      element("div", [
        element("h2", track.name),
        element("span", track.audioPath.split("/").pop()!, "hinweis"),
      ], "kopfzeile"),
      seek,
      element("div", [position, duration], "zeiten"),
      element("div", [
        rewind,
        play,
        forward,
        button("Audio ersetzen", () => pickAudioFor(track.chapter)),
        button("Herunterladen", () => void download(index), "umrandet"),
      ], "knoepfe"),
      status,
    ], "bereich audio");
    card.ariaLabel = track.name;
    return { card, play, rewind, forward, seek, position, duration, status };
  }

  function showStatus(index: number, message: string, failed = false): void {
    const { status } = players[index];
    status.textContent = message;
    status.className = failed ? "fehler" : "";
  }

  function toggle(index: number): void {
    stopSpeech();
    // Ohne Dauer ist die Datei noch nicht geladen oder fehlte beim letzten Versuch.
    if (index !== current || !Number.isFinite(audio.duration)) void load(index, true);
    else if (audio.paused) void start();
    else audio.pause();
  }

  async function start(): Promise<void> {
    const index = current;
    try {
      await audio.play();
    } catch (error) {
      // Unterbrochen, weil inzwischen pausiert oder ein anderes Audio gewählt wurde
      if ((error as Error).name !== "AbortError") showStatus(index, "Wiedergabe nicht möglich.", true);
    }
  }

  function skip(seconds: number): void {
    audio.currentTime = Math.min(Math.max(audio.currentTime + seconds, 0), audio.duration || 0);
  }

  async function load(index: number, autoplay: boolean): Promise<void> {
    unload();
    current = index;
    withKey(players[index].play, " ");
    showStatus(index, "");
    try {
      const bytes = await readMedia(tracks[index].audioPath);
      if (current !== index) return; // inzwischen anderes Audio gewählt oder Ansicht verlassen
      url = URL.createObjectURL(new Blob([bytes], { type: audioType(tracks[index].audioPath) }));
      audio.src = url;
    } catch {
      if (current === index) showStatus(index, `Audio fehlt: ${tracks[index].audioPath}`, true);
      return;
    }
    if (autoplay) await start();
  }

  /** Gibt die geladene Datei frei und beendet laufendes Vorlesen. */
  function unload(): void {
    stopSpeech();
    saveListening();
    listening = null;
    const index = current;
    current = -1;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
    if (index >= 0 && players[index]) {
      withoutKey(players[index].play);
      updateControls(index);
    }
  }

  function saveListening(): void {
    if (!listening) return;
    const index = current;
    const seconds = listening.stopwatch.lap();
    listening.since = Date.now();
    updateProgress((own) =>
      addActivity(own.days, dayKey(new Date()), "audio", { correct: 0, total: 0, seconds }),
    ).catch((error) => showStatus(index, `Lernzeit nicht gespeichert: ${error}`, true));
  }

  async function download(index: number): Promise<void> {
    try {
      const target = await saveAudio(tracks[index].audioPath);
      if (target !== null) showStatus(index, `Gespeichert: ${target}`);
    } catch (error) {
      showStatus(index, `Herunterladen fehlgeschlagen: ${error}`, true);
    }
  }

  function updateControls(index = current): void {
    if (index < 0 || !players[index]) return;
    const { play, rewind, forward, seek, position, duration } = players[index];
    const ready = index === current && Number.isFinite(audio.duration) && audio.duration > 0;
    const time = ready ? audio.currentTime : 0;
    for (const control of [rewind, forward, seek]) control.disabled = !ready;
    play.textContent = ready && !audio.paused ? "Anhalten" : "Abspielen";
    if (ready) {
      seek.max = String(audio.duration);
      duration.textContent = formatTime(audio.duration);
    }
    seek.value = String(time);
    position.textContent = formatTime(time);
    seek.setAttribute("aria-valuetext", position.textContent);
    // Füllt den Balken bis zur Position (styles.css)
    seek.style.setProperty("--gespielt", `${ready ? (time / audio.duration) * 100 : 0}%`);
  }

  for (const event of ["loadedmetadata", "durationchange", "seeked"]) {
    audio.addEventListener(event, () => updateControls());
  }
  // WebKitGTK (Linux) meldet bei MP3 ohne Längenangabe zuerst 0 und danach still die richtige Dauer.
  audio.addEventListener("loadedmetadata", () => {
    if (audio.duration === 0) awaitDuration();
  });
  const awaitDuration = (attempts = 40) => setTimeout(() => {
    updateControls();
    if (audio.duration === 0 && attempts > 1) awaitDuration(attempts - 1);
  }, 500);
  audio.addEventListener("timeupdate", () => {
    updateControls();
    if (listening && Date.now() - listening.since > SAVE_INTERVAL_MS) saveListening();
  });
  audio.addEventListener("play", () => {
    listening = { stopwatch: new Stopwatch(), since: Date.now() };
    updateControls();
  });
  audio.addEventListener("pause", () => {
    saveListening();
    listening = null;
    updateControls();
  });
  audio.addEventListener("ended", () => {
    if (current + 1 < tracks.length) void load(current + 1, true);
  });
  audio.addEventListener("error", () => {
    if (current >= 0) showStatus(current, "Die Datei lässt sich nicht abspielen.", true);
  });

  // --- 2d: Vorlesen lassen (speechSynthesis) / Sprechtext & Studio-Audio erstellen ---
  const studioStatus = element("p", "", "hinweis");
  studioStatus.role = "status";

  async function openStudioAudio(scriptText?: string): Promise<void> {
    let copied = false;
    if (scriptText?.trim()) {
      try {
        await navigator.clipboard.writeText(scriptText.trim());
        copied = true;
      } catch {
        copied = false;
      }
    }
    try {
      await openTtsPage();
      studioStatus.className = "hinweis";
      studioStatus.textContent = copied
        ? "Sprechtext kopiert & Google AI Studio geöffnet. Lade das Audio herunter und zieh es hierher oder klicke «Audio hochladen»."
        : "Google AI Studio geöffnet. Lade das fertige Audio herunter und füge es über «Audio hochladen» hinzu.";
    } catch (error) {
      studioStatus.className = "fehler";
      studioStatus.textContent = copied
        ? `Sprechtext kopiert. ${error}`
        : String(error);
    }
  }

  const speechNodes: HTMLElement[] = [];
  if (scriptedChapters.length > 0) {
    const built = buildSpeechSection(
      scriptedChapters,
      () => {
        if (!audio.paused) audio.pause();
      },
      (text) => void openStudioAudio(text),
    );
    speechNodes.push(built.node);
    stopSpeech = built.stop;
  }

  // --- Bereich zum Hochladen (auf Kapitelebene direkt, auf Thema-/Unterthema-Ebene mit Kapitelwahl) ---
  const defaultScript = scriptedChapters[0]?.script;
  const uploadPanel = buildUploadSection(
    chapters,
    tracks.length === 0,
    pickAudioFor,
    handleAudioUpload,
    () => void openStudioAudio(defaultScript),
    uploadStatus,
  );

  players.forEach((_, index) => updateControls(index));

  const subtitle = tracks.length > 0
    ? "Spiel das Audio ab, lade es herunter oder lade direkt ein neues hoch."
    : scriptedChapters.length > 0
      ? "Lass dir den Sprechtext direkt vorlesen oder lade eine eigene MP3-/WAV-Datei hoch."
      : "Lade eine MP3- oder WAV-Datei hoch oder erstelle ein Studio-Audio.";

  showPage([
    pageTitle(`${formatPath(folder.path)} · Audio`, "Anhören", subtitle),
    ...players.map(({ card }) => card),
    ...speechNodes,
    uploadPanel,
    studioStatus,
    fileInput,
  ], back, unload, { fullscreen: true });

  if (tracks.length > 0) void load(0, false);
}

function buildSpeechSection(
  chapters: Chapter[],
  onBeforeSpeak: () => void,
  onStudioAudio: (script: string) => void,
): { node: HTMLElement; stop: () => void } {
  let active = chapters[0];
  let rate = 1;
  let speaking = false;
  let paused = false;

  const canSpeak = supportsSpeechSynthesis();
  const status = element("p", "", "hinweis");
  status.role = "status";

  const scriptTextEl = element("p", active.script ?? "", "audio-sprechtext");

  const stop = () => {
    if (canSpeak) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignorieren
      }
    }
    speaking = false;
    paused = false;
    updateButtons();
  };

  const playBtn = button("Vorlesen lassen", () => toggleSpeak(), "primaer");
  const stopBtn = button("Stopp", () => {
    stop();
    status.textContent = "";
  });
  stopBtn.hidden = true;

  const rateSelect = element("select", [], "feld tts-tempo");
  rateSelect.ariaLabel = "Vorlese-Tempo";
  for (const r of SPEECH_RATES) {
    const opt = element("option", `${r.toFixed(r === 1 ? 1 : 2).replace(/0$/, "")}×`);
    opt.value = String(r);
    opt.selected = r === rate;
    rateSelect.append(opt);
  }
  rateSelect.addEventListener("change", () => {
    rate = Number(rateSelect.value) || 1;
    if (speaking) {
      stop();
      startSpeaking();
    }
  });

  function updateButtons(): void {
    if (!speaking) {
      playBtn.textContent = "Vorlesen lassen";
      stopBtn.hidden = true;
    } else if (paused) {
      playBtn.textContent = "Weiter vorlesen";
      stopBtn.hidden = false;
    } else {
      playBtn.textContent = "Pause";
      stopBtn.hidden = false;
    }
  }

  function startSpeaking(): void {
    if (!canSpeak || !active.script?.trim()) return;
    onBeforeSpeak();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(active.script);
    utterance.lang = "de-CH";
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const germanVoice =
      voices.find((v) => /^de(-CH|-DE|-AT)?/i.test(v.lang)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith("de"));
    if (germanVoice) utterance.voice = germanVoice;
    utterance.onend = () => {
      speaking = false;
      paused = false;
      status.textContent = "Vorlesen beendet.";
      updateButtons();
    };
    utterance.onerror = () => {
      speaking = false;
      paused = false;
      status.textContent = "Vorlesen wurde unterbrochen.";
      updateButtons();
    };
    speaking = true;
    paused = false;
    status.textContent = `Liest «${active.chapter}» vor (${rate}×) …`;
    updateButtons();
    window.speechSynthesis.speak(utterance);
  }

  function toggleSpeak(): void {
    if (!canSpeak) return;
    if (!speaking) {
      startSpeaking();
    } else if (paused) {
      window.speechSynthesis.resume();
      paused = false;
      status.textContent = `Liest «${active.chapter}» weiter …`;
      updateButtons();
    } else {
      window.speechSynthesis.pause();
      paused = true;
      status.textContent = "Vorlesen pausiert.";
      updateButtons();
    }
  }

  const chapterControls: Node[] = [];
  if (chapters.length > 1) {
    const picker = element("select", [], "feld");
    picker.ariaLabel = "Kapitel-Sprechtext wählen";
    chapters.forEach((ch, idx) => {
      const opt = element("option", ch.chapter);
      opt.value = String(idx);
      picker.append(opt);
    });
    picker.addEventListener("change", () => {
      stop();
      active = chapters[Number(picker.value)] ?? chapters[0];
      scriptTextEl.textContent = active.script ?? "";
    });
    chapterControls.push(element("label", ["Sprechtext-Kapitel", picker]));
  }

  const studioBtn = button("Studio-Audio erstellen", () => onStudioAudio(active.script ?? ""), "umrandet");

  const body: Node[] = [
    element("h2", canSpeak ? "Vorlesen lassen (Sprechtext)" : "Sprechtext zum Mitlesen"),
    ...chapterControls,
  ];

  if (canSpeak) {
    body.push(
      element("div", [
        playBtn,
        stopBtn,
        element("label", ["Tempo", rateSelect], "tts-tempo-label"),
        studioBtn,
      ], "knoepfe tts-leiste"),
      status,
      element("details", [
        element("summary", "Sprechtext anzeigen"),
        scriptTextEl,
      ]),
    );
  } else {
    body.push(
      element("p", "Direktes Vorlesen ist auf diesem Gerät nicht verfügbar. Du kannst den Sprechtext hier lesen oder als Studio-Audio vertonen.", "hinweis"),
      scriptTextEl,
      element("div", [studioBtn], "knoepfe"),
    );
  }

  return {
    node: element("section", body, "bereich audio-tts"),
    stop,
  };
}

function buildUploadSection(
  chapters: Chapter[],
  isEmpty: boolean,
  onPick: (chapter: Chapter) => void,
  onDropFile: (chapter: Chapter, file: File) => Promise<void>,
  onStudioAudio: () => void,
  status: HTMLElement,
): HTMLElement {
  if (chapters.length === 0) {
    return element("section", [
      element("h2", "Noch kein Kapitel vorhanden"),
      element("p", "Lege zuerst ein Kapitel an, bevor du ein Audio hochlädst.", "hinweis"),
    ], "bereich audio-upload");
  }

  const single = chapters.length === 1;
  // Bei mehreren Kapiteln bevorzugt das erste ohne Audio vorauswählen
  const defaultIndex = Math.max(0, chapters.findIndex((ch) => !ch.audio));
  let selectedChapter = chapters[defaultIndex];

  const controls: Node[] = [];
  if (!single) {
    const select = element("select", [], "feld");
    select.ariaLabel = "Kapitel für das Audio wählen";
    chapters.forEach((ch, idx) => {
      const suffix = ch.audio ? " (Audio ersetzen)" : " (ohne Audio)";
      const label = ch.subtopic ? `${ch.subtopic} › ${ch.chapter}${suffix}` : `${ch.chapter}${suffix}`;
      const opt = element("option", label);
      opt.value = String(idx);
      opt.selected = idx === defaultIndex;
      select.append(opt);
    });
    select.addEventListener("change", () => {
      selectedChapter = chapters[Number(select.value)] ?? chapters[0];
    });
    controls.push(element("label", ["Kapitel wählen", select]));
  }

  const heading = isEmpty
    ? single
      ? `Noch kein Audio für «${selectedChapter.chapter}»`
      : "Noch kein Audio in diesem Bereich"
    : "Audio hinzufügen oder ersetzen";

  const uploadBtn = button(
    "Audio hochladen",
    () => onPick(selectedChapter),
    isEmpty ? "primaer" : "",
  );
  const studioBtn = button("Studio-Audio erstellen", onStudioAudio, "umrandet");

  const section = element("section", [
    element("h2", heading),
    element("p", "Unterstützt MP3 und WAV. Zieh eine fertige Audiodatei einfach hierher oder wähle sie aus.", "hinweis"),
    ...controls,
    element("div", [uploadBtn, studioBtn], "knoepfe"),
    status,
  ], "bereich audio-upload");

  // Drag & Drop für heruntergeladene Studio-Audios
  section.addEventListener("dragover", (event) => {
    event.preventDefault();
    section.classList.add("audio-drop-aktiv");
  });
  section.addEventListener("dragleave", () => {
    section.classList.remove("audio-drop-aktiv");
  });
  section.addEventListener("drop", (event) => {
    event.preventDefault();
    section.classList.remove("audio-drop-aktiv");
    const file = event.dataTransfer?.files?.[0];
    if (file) void onDropFile(selectedChapter, file);
  });

  return section;
}
