// Inhalt der vorinstallierten Lektionen. Eigenes Modul, damit er nur beim Start geladen wird.
export const lessonFiles: Record<string, string> = import.meta.glob("./lektionen/*.json", {
  query: "?raw",
  import: "default",
  eager: true,
});
