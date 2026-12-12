// Service Worker der PWA: legt beim ersten Besuch alle Dateien ab, danach läuft Amky offline.
// vite.config.ts setzt beim Bauen Version und Dateiliste ein und schreibt dist/sw.js.
const CACHE = "amky-__VERSION__";
const FILES = __FILES__;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))),
    ),
  );
});

// Eine neue Version übernimmt erst, wenn die alte geschlossen ist. So mischen sie sich nie.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names.filter((name) => name.startsWith("amky-") && name !== CACHE).map((name) => caches.delete(name)),
      ),
    ),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const key = request.mode === "navigate" ? "./" : request;
  event.respondWith(
    caches.open(CACHE)
      // ignoreVary: Manche Server senden „Vary: Origin“, dann fände offline kein Skript mehr seine Datei.
      .then((cache) => cache.match(key, { ignoreSearch: true, ignoreVary: true }))
      .then((saved) => saved ?? fetch(request)),
  );
});
