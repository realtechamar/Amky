// Inhalt von src/vorinstalliert/ (Standardthemen beim ersten Start) und lerninhalte/ (optional).
// Eigenes Modul, damit diese Daten nur beim Start geladen werden.
export const preinstalledFiles: Record<string, string> = import.meta.glob("/src/vorinstalliert/*.{json,JSON}", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const preinstalledEnFiles: Record<string, string> = import.meta.glob("/src/vorinstalliert/en/*.{json,JSON}", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const lessonFiles: Record<string, string> = import.meta.glob("/lerninhalte/**/*.{json,JSON}", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Audios und Bilder: Pfad im Projekt → Adresse in der gebauten App */
export const lessonMedia: Record<string, string> = import.meta.glob(
  "/lerninhalte/**/*.{mp3,MP3,wav,WAV,png,PNG,jpg,JPG,jpeg,JPEG,gif,GIF,webp,WEBP,svg,SVG}",
  { query: "?url", import: "default", eager: true },
);
