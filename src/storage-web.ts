// Speicher im Browser (PWA): dieselben Befehle wie src-tauri/src/storage.rs, aber in IndexedDB.
// Die Schlüssel sind die Pfade, die die Dateien im Datenordner hätten.
import {
  BACKUP_KEEP_COUNT,
  backupsToDelete,
  createBackupZip,
  isBackupFilename,
  readBackupZip,
} from "./backup.ts";
import { audioType } from "./format.ts";
import type { StoredFile } from "./library.ts";
import { isSafeUrl, isValidMaterialFilePath } from "./material.ts";

const STORE = "dateien";
const DEVICE = "einstellungen/geraetename";
const TTS_PAGE = "https://aistudio.google.com/generate-speech";

let database: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("amky", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error(`Speicher nicht verfügbar: ${request.error?.message}`));
  });
  // Nach einem Fehler beim nächsten Mal neu versuchen
  database.catch(() => (database = undefined));
  return database;
}

/** Erst fertig, wenn die Änderung wirklich gespeichert ist */
async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const transaction = (await open()).transaction(STORE, mode);
  const request = action(transaction.objectStore(STORE));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = transaction.onerror = () =>
      reject(transaction.error ?? request.error ?? new Error("Speichern abgebrochen"));
  });
}

const read = <T>(key: string) => run<T | undefined>("readonly", (store) => store.get(key));
const write = (key: string, value: string | ArrayBuffer) =>
  run("readwrite", (store) => store.put(value, key));

async function list(folder: string): Promise<StoredFile[]> {
  // "0" ist das Zeichen nach "/": alles, was mit „folder/“ beginnt
  const range = IDBKeyRange.bound(`${folder}/`, `${folder}0`, false, true);
  const transaction = (await open()).transaction(STORE);
  const store = transaction.objectStore(STORE);
  const [keys, values] = [store.getAllKeys(range), store.getAll(range)];
  await new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
  return keys.result.map((key, i) => [String(key).slice(folder.length + 1), values.result[i]]);
}

const FORBIDDEN = /[<>:"/\\|?*\p{Cc}]/gu;

const safe = (title: string) => title.replace(FORBIDDEN, "_").trim();

const chapterKey = ({ topic, subtopic, chapter }: Place) =>
  `inhalte/${safe(topic)}/${safe(subtopic)}/${safe(chapter)}.json`;

const progressKey = (device: string) => `fortschritt/${device}.json`;

interface Place {
  topic: string;
  subtopic: string;
  chapter: string;
}

async function deviceName(): Promise<string> {
  const name = await read<string>(DEVICE);
  if (!name) throw "Dieses Gerät hat noch keinen Namen.";
  return name;
}

export const webCommands = {
  get_data_dir: async () => "Speicher dieser App",

  get_device: async () => {
    const system = /iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1
      ? "iPad"
      : (/iPhone|Android|Windows|Linux|Mac/.exec(navigator.userAgent)?.[0] ?? "Geraet");
    return [(await read<string>(DEVICE)) ?? null, `${system}-Web`, false];
  },

  set_device_name: async ({ name, confirmed }: { name: string; confirmed: boolean }) => {
    const wanted = name.trim();
    if (!wanted) throw "Bitte einen Gerätenamen angeben.";
    if ([...wanted].length > 50) throw "Der Gerätename darf höchstens 50 Zeichen haben.";
    if (safe(wanted) !== wanted || wanted.endsWith(".")) {
      throw 'Nicht erlaubt sind < > : " / \\ | ? * und ein Punkt am Ende.';
    }
    const used = (await read(progressKey(wanted))) !== undefined;
    if (used && !confirmed && (await read<string>(DEVICE)) !== wanted) return null;
    await write(DEVICE, wanted);
    // Bittet den Browser, die Daten bei Platzmangel nicht zu löschen
    await navigator.storage?.persist?.().catch(() => false);
    return wanted;
  },

  list_chapters: () => list("inhalte"),

  load_chapter: async (place: Place) => (await read<string>(chapterKey(place))) ?? null,

  save_chapter: async ({ json, replace, ...place }: Place & { json: string; replace: boolean }) => {
    const key = chapterKey(place);
    if (!replace && (await read(key)) !== undefined) throw "Kapitel existiert bereits";
    await write(key, json);
    return key;
  },

  move_chapter: async ({ path, json, ...place }: Place & { path: string; json: string }) => {
    const [from, to] = [`inhalte/${path}`, chapterKey(place)];
    if (from !== to) {
      if ((await read(to)) !== undefined) throw "Kapitel existiert bereits";
      // In einem Schritt, damit das Kapitel nie doppelt oder gar nicht da ist
      await run("readwrite", (store) => {
        store.delete(from);
        return store.put(json, to);
      });
    } else await write(to, json);
  },

  delete_chapter: async ({ path }: { path: string }) => {
    await run("readwrite", (store) => store.delete(`inhalte/${path}`));
  },

  delete_media: async ({ path }: { path: string }) => {
    await run("readwrite", (store) => store.delete(path));
  },

  list_materials: async () => {
    const entries = await list("material");
    // Nur direkte JSON-Dateien in material/, keine kopierten Dateien aus material/dateien/
    return entries.filter(([path]) => !path.includes("/") && /\.json$/i.test(path));
  },

  save_material: async ({ id, json }: { id: string; json: string }) => {
    await write(`material/${id}.json`, json);
  },

  delete_material: async ({ id }: { id: string }) => {
    await run("readwrite", (store) => store.delete(`material/${id}.json`));
  },

  open_material_file: async ({ path }: { path: string }) => {
    if (!isValidMaterialFilePath(path)) {
      throw "Dieser Dateityp darf aus Sicherheitsgründen nicht direkt geöffnet werden.";
    }
    const bytes = await webCommands.read_media({ path });
    const name = path.split("/").pop()!;
    const ext = name.split(".").pop()?.toLowerCase() ?? "";
    const mime: Record<string, string> = {
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      webp: "image/webp",
      svg: "image/svg+xml",
      txt: "text/plain;charset=utf-8",
      md: "text/plain;charset=utf-8",
      csv: "text/csv;charset=utf-8",
      mp3: "audio/mpeg",
      wav: "audio/wav",
    };
    const type = mime[ext] ?? "application/octet-stream";
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    if (ext in mime) {
      window.open(url, "_blank", "noopener");
    } else {
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  open_url: async ({ url }: { url: string }) => {
    const trimmed = url.trim();
    if (!isSafeUrl(trimmed)) throw "Nur Links mit http:// oder https:// dürfen geöffnet werden.";
    window.open(trimmed, "_blank", "noopener,noreferrer");
  },

  load_progress: async () => {
    const own = `${await deviceName()}.json`;
    const files = await list("fortschritt");
    return [
      files.find(([path]) => path === own)?.[1] ?? null,
      files.filter(([path]) => path !== own),
    ];
  },

  save_progress: async ({ json }: { json: string }) => {
    await write(progressKey(await deviceName()), json);
  },

  read_media: async ({ path }: { path: string }) => {
    const bytes = await read<ArrayBuffer>(path);
    if (!bytes) throw `${path} fehlt`;
    return bytes;
  },

  save_media: async ({ path, bytes }: { path: string; bytes: ArrayBuffer }) => {
    await write(path, bytes);
  },

  /** iPhone: über „Teilen“ in Dateien sichern oder in VLC öffnen. Sonst normaler Download. */
  save_audio: async ({ path }: { path: string }) => {
    const name = path.split("/").pop()!;
    const file = new File([await webCommands.read_media({ path })], name, { type: audioType(name) });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch((error: Error) => {
        if (error.name !== "AbortError") throw error;
      });
      return null; // Das Teilen-Menü zeigt selbst, was geschehen ist.
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    return name;
  },

  /** Export-Datei (ZIP oder CSV) speichern; auf iPhone/Touch über „Teilen“ in die Dateien-App. */
  save_export_file: async ({
    fileName,
    bytes,
    mimeType,
  }: {
    fileName: string;
    bytes: Uint8Array | number[];
    mimeType?: string;
  }) => {
    const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
    const type = mimeType ?? (fileName.endsWith(".csv") ? "text/csv;charset=utf-8" : "application/zip");
    const file = new File([buffer], fileName, { type });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch((error: Error) => {
        if (error.name !== "AbortError") throw error;
      });
      return null;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    return fileName;
  },

  open_tts_page: async () => {
    window.open(TTS_PAGE, "_blank", "noopener");
  },

  list_backups: async (): Promise<[string, [string, number][]]> => {
    const raw = await list("backups");
    const entries: [string, number][] = [];
    for (const [name, value] of raw) {
      if (!isBackupFilename(name)) continue;
      const bytes = value as unknown as ArrayBuffer | Uint8Array | undefined;
      const size = bytes ? bytes.byteLength : 0;
      entries.push([name, size]);
    }
    entries.sort((a, b) => b[0].localeCompare(a[0]));
    return ["Speicher dieser App (backups)", entries];
  },

  create_backup: async ({ name }: { name: string }): Promise<[string, number]> => {
    if (!isBackupFilename(name)) throw `${name}: ungültiger Backup-Dateiname`;
    const files: Record<string, string> = {};
    for (const [path, json] of await list("inhalte")) {
      if (typeof json === "string") files[`inhalte/${path}`] = json;
    }
    for (const [path, json] of await list("fortschritt")) {
      if (typeof json === "string") files[`fortschritt/${path}`] = json;
    }
    const zip = createBackupZip(files);
    const buffer = zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer;
    await write(`backups/${name}`, buffer);
    const [, existing] = await webCommands.list_backups();
    const doomed = backupsToDelete(existing.map(([n]) => n), BACKUP_KEEP_COUNT);
    for (const oldName of doomed) {
      await run("readwrite", (store) => store.delete(`backups/${oldName}`));
    }
    return [name, buffer.byteLength];
  },

  restore_backup: async ({ name, safetyName }: { name: string; safetyName: string }): Promise<[number, string]> => {
    if (!isBackupFilename(name)) throw `${name}: ungültiger Backup-Dateiname`;
    if (!isBackupFilename(safetyName)) throw `${safetyName}: ungültiger Name für Sicherheits-Backup`;
    const raw = await read<ArrayBuffer>(`backups/${name}`);
    if (!raw) throw `Backup fehlt: ${name}`;
    const entries = readBackupZip(new Uint8Array(raw));

    // Zuerst automatisches Backup des aktuellen Stands
    const [savedSafety] = await webCommands.create_backup({ name: safetyName });

    // Alte JSON-Dateien in inhalte/ und fortschritt/ entfernen (Audio & Material bleiben)
    const oldContent = await list("inhalte");
    const oldProgress = await list("fortschritt");
    for (const [path] of oldContent) {
      if (/\.json$/i.test(path)) await run("readwrite", (store) => store.delete(`inhalte/${path}`));
    }
    for (const [path] of oldProgress) {
      if (/\.json$/i.test(path)) await run("readwrite", (store) => store.delete(`fortschritt/${path}`));
    }
    for (const [path, json] of Object.entries(entries)) {
      await write(path, json);
    }
    return [Object.keys(entries).length, savedSafety];
  },
};
