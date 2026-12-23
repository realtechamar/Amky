// Ansicht für Audio: Wiedergabe, Herunterladen, direktes Hochladen/Ersetzen (MP3/WAV),
// Vorlesen lassen (speechSynthesis mit Pause & Tempo) sowie «Studio-Audio erstellen».
import { attachChapterAudio, isValidAudioFile, placeAudioAdapter } from "./audio-store.ts";
import { button, element, pageTitle } from "./dom.ts";
import { audioType, type Chapter } from "./format.ts";
import { getLanguage, t } from "./i18n.ts";
import { folderAt, formatPath } from "./library.ts";
import { isAndroid } from "./platform.ts";
import { loadPreferences, savePreferences } from "./preferences.ts";
import { addActivity } from "./progress.ts";
import { updateProgress } from "./progress-store.ts";
import { showPage } from "./shell.ts";
import { withKey, withoutKey } from "./shortcuts.ts";
import { dayKey, formatTime, Stopwatch } from "./stats.ts";
import { openTtsPage, readMedia, saveAudio } from "./storage.ts";
import type { Place } from "./topic.ts";
import { detectSpeechLang, pickBestVoice, sortVoicesForLang } from "./tts-voice.ts";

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
  fileInput.ariaLabel = t("audio.pickAria");

  async function handleAudioUpload(target: Chapter, file: File): Promise<void> {
    if (!isValidAudioFile(file.name, file.size)) {
      uploadStatus.className = "fehler";
      uploadStatus.textContent = t("audio.invalidFile", { name: file.name });
      return;
    }
    const chapterPath = place.library().paths.get(target);
    if (!chapterPath) {
      uploadStatus.className = "fehler";
      uploadStatus.textContent = t("audio.chapterMissing");
      return;
    }
    uploadStatus.className = "hinweis";
    uploadStatus.textContent = t("audio.uploading", { name: file.name });
    try {
      await attachChapterAudio(placeAudioAdapter(place), chapterPath, target, file);
      unload();
      showAudio(place, path, back);
    } catch (error) {
      uploadStatus.className = "fehler";
      uploadStatus.textContent = t("audio.uploadFailed", { error: String(error) });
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
    seek.ariaLabel = t("audio.positionAria", { name: track.name });
    seek.addEventListener("input", () => (audio.currentTime = Number(seek.value)));
    const play = button(t("audio.play"), () => toggle(index), "primaer");
    const rewind = button(t("audio.rewind", { seconds: SKIP_SECONDS }), () => skip(-SKIP_SECONDS));
    const forward = button(t("audio.forward", { seconds: SKIP_SECONDS }), () => skip(SKIP_SECONDS));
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
        button(t("audio.replace"), () => pickAudioFor(track.chapter)),
        button(t("audio.download"), () => void download(index), "umrandet"),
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
      if ((error as Error).name !== "AbortError") showStatus(index, t("audio.playFailed"), true);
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
      if (current === index) showStatus(index, t("audio.missing", { path: tracks[index].audioPath }), true);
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
    ).catch((error) => showStatus(index, t("audio.timeSaveFailed", { error: String(error) }), true));
  }

  async function download(index: number): Promise<void> {
    try {
      const target = await saveAudio(tracks[index].audioPath);
      if (target !== null) showStatus(index, t("audio.saved", { target }));
    } catch (error) {
      showStatus(index, t("audio.downloadFailed", { error: String(error) }), true);
    }
  }

  function updateControls(index = current): void {
    if (index < 0 || !players[index]) return;
    const { play, rewind, forward, seek, position, duration } = players[index];
    const ready = index === current && Number.isFinite(audio.duration) && audio.duration > 0;
    const time = ready ? audio.currentTime : 0;
    for (const control of [rewind, forward, seek]) control.disabled = !ready;
    play.textContent = ready && !audio.paused ? t("audio.pause") : t("audio.play");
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
    if (current >= 0) showStatus(current, t("audio.unplayable"), true);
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
        ? t("audio.studioCopied")
        : t("audio.studioOpened");
    } catch (error) {
      studioStatus.className = "fehler";
      studioStatus.textContent = copied
        ? t("audio.studioCopiedErr", { error: String(error) })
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
    ? t("audio.subHasTracks")
    : scriptedChapters.length > 0
      ? t("audio.subScriptOnly")
      : t("audio.subEmpty");

  showPage([
    pageTitle(t("audio.place", { path: formatPath(folder.path) }), t("audio.title"), subtitle),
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

  const playBtn = button(t("audio.ttsPlay"), () => toggleSpeak(), "primaer");
  const stopBtn = button(t("audio.ttsStop"), () => {
    stop();
    status.textContent = "";
  });
  stopBtn.hidden = true;

  const rateSelect = element("select", [], "feld tts-tempo");
  rateSelect.ariaLabel = t("audio.ttsSpeedAria");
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

  const voiceSelect = element("select", [], "feld tts-stimme");
  voiceSelect.ariaLabel = t("audio.ttsVoiceAria");

  function populateVoices(): void {
    if (!canSpeak) return;
    const saved = loadPreferences().ttsVoiceName;
    const targetLang = detectSpeechLang(active.script ?? "", getLanguage());
    const voices = sortVoicesForLang(window.speechSynthesis.getVoices(), targetLang);
    voiceSelect.replaceChildren();
    const autoOpt = element("option", t("audio.ttsVoiceAuto"));
    autoOpt.value = "";
    autoOpt.selected = !saved;
    voiceSelect.append(autoOpt);
    for (const v of voices) {
      const opt = element("option", `${v.name} (${v.lang})`);
      opt.value = v.name;
      opt.selected = v.name === saved;
      voiceSelect.append(opt);
    }
  }

  voiceSelect.addEventListener("change", () => {
    savePreferences({ ...loadPreferences(), ttsVoiceName: voiceSelect.value });
    if (speaking) {
      stop();
      startSpeaking();
    }
  });

  if (canSpeak) {
    populateVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", populateVoices);
  }

  function updateButtons(): void {
    if (!speaking) {
      playBtn.textContent = t("audio.ttsPlay");
      stopBtn.hidden = true;
    } else if (paused) {
      playBtn.textContent = t("audio.ttsResume");
      stopBtn.hidden = false;
    } else {
      playBtn.textContent = t("audio.ttsPause");
      stopBtn.hidden = false;
    }
  }

  function startSpeaking(): void {
    if (!canSpeak || !active.script?.trim()) return;
    onBeforeSpeak();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(active.script);
    const targetLang = detectSpeechLang(active.script, getLanguage());
    utterance.lang = targetLang;
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = pickBestVoice(voices, targetLang, loadPreferences().ttsVoiceName);
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.onend = () => {
      speaking = false;
      paused = false;
      status.textContent = t("audio.ttsDone");
      updateButtons();
    };
    utterance.onerror = () => {
      speaking = false;
      paused = false;
      status.textContent = t("audio.ttsStopped");
      updateButtons();
    };
    speaking = true;
    paused = false;
    status.textContent = t("audio.ttsSpeaking", { chapter: active.chapter, rate });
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
      status.textContent = t("audio.ttsResumed", { chapter: active.chapter });
      updateButtons();
    } else {
      window.speechSynthesis.pause();
      paused = true;
      status.textContent = t("audio.ttsPaused");
      updateButtons();
    }
  }

  const chapterControls: Node[] = [];
  if (chapters.length > 1) {
    const picker = element("select", [], "feld");
    picker.ariaLabel = t("audio.ttsChapterAria");
    chapters.forEach((ch, idx) => {
      const opt = element("option", ch.chapter);
      opt.value = String(idx);
      picker.append(opt);
    });
    picker.addEventListener("change", () => {
      stop();
      active = chapters[Number(picker.value)] ?? chapters[0];
      scriptTextEl.textContent = active.script ?? "";
      populateVoices();
    });
    chapterControls.push(element("label", [t("audio.ttsChapterLabel"), picker]));
  }

  const studioBtn = button(t("audio.studioBtn"), () => onStudioAudio(active.script ?? ""), "umrandet");

  const body: Node[] = [
    element("h2", canSpeak ? t("audio.ttsTitle") : t("audio.ttsReadOnlyTitle")),
    ...chapterControls,
  ];

  if (canSpeak) {
    body.push(
      element("div", [
        playBtn,
        stopBtn,
        element("label", [t("audio.ttsSpeed"), rateSelect], "tts-tempo-label"),
        element("label", [t("audio.ttsVoice"), voiceSelect], "tts-stimme-label"),
        studioBtn,
      ], "knoepfe tts-leiste"),
      status,
      element("details", [
        element("summary", t("audio.ttsShowScript")),
        scriptTextEl,
      ]),
    );
  } else {
    body.push(
      element("p", t("audio.ttsUnavailable"), "hinweis"),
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
      element("h2", t("audio.noChapterTitle")),
      element("p", t("audio.noChapterDesc"), "hinweis"),
    ], "bereich audio-upload");
  }

  const single = chapters.length === 1;
  // Bei mehreren Kapiteln bevorzugt das erste ohne Audio vorauswählen
  const defaultIndex = Math.max(0, chapters.findIndex((ch) => !ch.audio));
  let selectedChapter = chapters[defaultIndex];

  const controls: Node[] = [];
  if (!single) {
    const select = element("select", [], "feld");
    select.ariaLabel = t("audio.selectChapterAria");
    chapters.forEach((ch, idx) => {
      const suffix = ch.audio ? t("audio.suffixReplace") : t("audio.suffixEmpty");
      const label = ch.subtopic ? `${ch.subtopic} › ${ch.chapter}${suffix}` : `${ch.chapter}${suffix}`;
      const opt = element("option", label);
      opt.value = String(idx);
      opt.selected = idx === defaultIndex;
      select.append(opt);
    });
    select.addEventListener("change", () => {
      selectedChapter = chapters[Number(select.value)] ?? chapters[0];
    });
    controls.push(element("label", [t("audio.selectChapter"), select]));
  }

  const heading = isEmpty
    ? single
      ? t("audio.emptySingle", { chapter: selectedChapter.chapter })
      : t("audio.emptyArea")
    : t("audio.addOrReplace");

  const uploadBtn = button(
    t("audio.uploadBtn"),
    () => onPick(selectedChapter),
    isEmpty ? "primaer" : "",
  );
  const studioBtn = button(t("audio.studioBtn"), onStudioAudio, "umrandet");

  const section = element("section", [
    element("h2", heading),
    element("p", t("audio.uploadHint"), "hinweis"),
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
