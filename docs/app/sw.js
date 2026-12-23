// Service Worker der PWA: legt beim ersten Besuch alle Dateien ab, danach läuft Amky offline.
// vite.config.ts setzt beim Bauen Version und Dateiliste ein und schreibt dist/sw.js.
const CACHE = "amky-db8f1c5fda0e";
const FILES = ["apple-touch-icon.png","assets/KaTeX_AMS-Regular-BQhdFMY1.woff2","assets/KaTeX_Caligraphic-Bold-Dq_IR9rO.woff2","assets/KaTeX_Caligraphic-Regular-Di6jR-x-.woff2","assets/KaTeX_Fraktur-Bold-CL6g_b3V.woff2","assets/KaTeX_Fraktur-Regular-CTYiF6lA.woff2","assets/KaTeX_Main-Bold-Cx986IdX.woff2","assets/KaTeX_Main-BoldItalic-DxDJ3AOS.woff2","assets/KaTeX_Main-Italic-NWA7e6Wa.woff2","assets/KaTeX_Main-Regular-B22Nviop.woff2","assets/KaTeX_Math-BoldItalic-CZnvNsCZ.woff2","assets/KaTeX_Math-Italic-t53AETM-.woff2","assets/KaTeX_SansSerif-Bold-D1sUS0GD.woff2","assets/KaTeX_SansSerif-Italic-C3H0VqGB.woff2","assets/KaTeX_SansSerif-Regular-DDBCnlJ7.woff2","assets/KaTeX_Script-Regular-D3wIWfF6.woff2","assets/KaTeX_Size1-Regular-mCD8mA8B.woff2","assets/KaTeX_Size2-Regular-Dy4dx90m.woff2","assets/KaTeX_Size3-Regular-gV2CO0n9.woff2","assets/KaTeX_Size4-Regular-Dl5lxZxV.woff2","assets/KaTeX_Typewriter-Regular-CO6r4hn1.woff2","assets/common-Cpta7Htg.js","assets/constants-BFd8TK4z-DlrzGcdf.js","assets/error-DwLpsZPe.js","assets/fsrs-3-BHwenDq2.js","assets/fsrs-4-B5eLF0F4.js","assets/fsrs-4dot5-DrCDqVJ9.js","assets/fsrs-5-CfwxblAT.js","assets/fsrs-6-C7wAnGHL.js","assets/fsrs-6-CsW_0HyY-B0HPOEBd.js","assets/fsrs-7-BF0JGJN3.js","assets/index-C4l2-QJp.css","assets/index-DqB6po9e.js","assets/katex-DBFTZTWE.js","assets/lesson-files-CZPpoxYy.js","assets/lesson-files-DcubsYmA.js","assets/library-DvOFK4P0.js","assets/powershell-BUe16zE4.js","assets/schema-BcQtDzN0-ZgELwGIg.js","assets/storage-web-CHPwENjk.js","assets/ubuntu-latin-400-normal-CQJ26Fy6.woff2","assets/ubuntu-latin-500-normal-CnjGCQfM.woff2","assets/ubuntu-latin-700-normal-DlYwEzNn.woff2","assets/ubuntu-latin-ext-400-normal-Bb6UNjxu.woff2","assets/ubuntu-latin-ext-500-normal-DzrGfuVI.woff2","assets/ubuntu-latin-ext-700-normal-D3iP7lMw.woff2","icon-192.png","icon-512.png","icon-maskable-512.png","./","manifest.webmanifest"];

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
