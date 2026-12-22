import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

interface QrApi {
  encodeQr: (text: string) => {
    version: number;
    size: number;
    mask: number;
    modules: boolean[][];
    dataBlocks: number[][];
    ecBlocks: number[][];
  };
  _internal: {
    gfMul: (a: number, b: number) => number;
    formatBits: (mask: number) => number;
  };
}

function loadQrScript(): QrApi {
  const code = readFileSync("docs/qr.js", "utf8");
  const sandbox: Record<string, unknown> = { Uint8Array, Array, Math, Error, TextEncoder };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  return sandbox.AmkyQr as QrApi;
}

const qr = loadQrScript();

const EXPECTED_ASSETS = [
  "Amky-Windows-Setup.exe",
  "Amky-Android.apk",
  "Amky-Linux-Debian-Ubuntu.deb",
  "Amky-Linux-Arch.pkg.tar.zst",
  "Amky-Linux.AppImage",
];

test("lokaler QR-Generator erzeugt gültigen ISO-18004-QR-Code mit fehlerfreien Reed-Solomon-Blöcken", () => {
  // ISO/IEC 18004 Tabelle C.1: EC-Level M (00), Maske 0 -> 0x5412, Maske 2 -> 0x5e7c
  assert.equal(qr._internal.formatBits(0), 0x5412);
  assert.equal(qr._internal.formatBits(2), 0x5e7c);

  const url = "https://github.com/realtechamar/Amky/releases/latest/download/Amky-Android.apk";
  const result = qr.encodeQr(url);
  assert.equal(result.version, 5);
  assert.equal(result.size, 37);
  assert.equal(result.modules.length, 37);

  // Finder-Muster oben links, oben rechts, unten links prüfen (Zentrum 3x3 dunkel, Rand 7x7 dunkel)
  for (const [tr, tc] of [[0, 0], [0, 30], [30, 0]]) {
    assert.equal(result.modules[tr][tc], true);
    assert.equal(result.modules[tr + 3][tc + 3], true);
    assert.equal(result.modules[tr + 1][tc + 1], false);
  }
  // Fester dunkler Punkt (size - 8, 8) und Alignment-Zentrum (30, 30)
  assert.equal(result.modules[result.size - 8][8], true);
  assert.equal(result.modules[30][30], true);
  assert.equal(result.modules[29][30], false);
  assert.equal(result.modules[28][30], true);

  // Mathematische Reed-Solomon-Prüfung: Jedes Codewort-Polynom muss an allen 24 Wurzeln alpha^0..alpha^23 = 0 sein
  const gfExp = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    gfExp[i] = x;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let bi = 0; bi < result.dataBlocks.length; bi++) {
    const codeword = [...result.dataBlocks[bi], ...result.ecBlocks[bi]];
    for (let root = 0; root < result.ecBlocks[bi].length; root++) {
      let evalVal = 0;
      const alpha = gfExp[root];
      for (const coef of codeword) {
        evalVal = qr._internal.gfMul(evalVal, alpha) ^ coef;
      }
      assert.equal(evalVal, 0, `RS-Syndrom ungleich 0 in Block ${bi}, Wurzel ${root}`);
    }
  }
});

test("Download-Seite in docs/ hat strenge CSP, keine externen Skripte, feste Release-Links, iPhone-Link auf ./app/ und Meta-CSP in docs/app", () => {
  const html = readFileSync("docs/index.html", "utf8");
  const js = readFileSync("docs/app.js", "utf8");
  const css = readFileSync("docs/styles.css", "utf8");

  // Strenge CSP per meta-Tag, keine externen Skripte/Styles/Tracker
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /default-src 'self'; script-src 'self'; style-src 'self'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|https?:\/\/[^"'\s]*(cdn|google|fonts|qrserver|chart\.googleapis)/i);
  assert.doesNotMatch(js, /https?:\/\/(?!github\.com\/realtechamar\/Amky|www\.w3\.org\/2000\/svg)/i);
  assert.doesNotMatch(css, /https?:\/\//i);

  // Alle 5 festen Release-Dateinamen verlinkt auf releases/latest/download/
  for (const name of EXPECTED_ASSETS) {
    assert.ok(html.includes(`https://github.com/realtechamar/Amky/releases/latest/download/${name}`), `HTML-Link fehlt: ${name}`);
    assert.ok(js.includes(name), `JS-Link fehlt: ${name}`);
  }

  // Deutsch + Englisch Umschalter, Hinweise, Lizenz GPL-3.0, iPhone-Link auf ./app/ mit 3 Schritten, kein Eszett, kein Karteikarten
  assert.match(html, /id="lang-de"/);
  assert.match(html, /id="lang-en"/);
  assert.match(html, /GPL-3\.0/);
  assert.match(html, /https:\/\/github\.com\/realtechamar\/Amky/);
  assert.match(html, /Weitere Informationen &gt; Trotzdem ausführen/);
  assert.match(html, /Installation aus dieser Quelle erlauben/);
  assert.match(html, /href="\.\/app\/"/);
  assert.match(html, /Amky auf dem iPhone öffnen/);
  assert.match(html, /1\. In Safari öffnen\./);
  assert.match(html, /2\. Auf Teilen tippen\./);
  assert.match(html, /3\. «Zum Home-Bildschirm» wählen\./);
  assert.match(html, /Safari-Tab ist davon getrennt/);
  assert.match(js, /ios:\s*"\.\/app\/"/);
  assert.match(js, /Amky auf dem iPhone öffnen/);
  assert.match(js, /Open Amky on iPhone/);
  assert.match(js, /1\. Open in Safari\./);
  assert.match(js, /2\. Tap Share\./);
  assert.match(js, /Choose “Add to Home Screen”\./);
  assert.doesNotMatch(html + js, /Folgt bald|Coming soon|ß|Karteikart/i);

  // GitHub-Pages-PWA unter docs/app/ existiert und hat PWA_CSP als meta-Tag ohne frame-ancestors
  assert.equal(existsSync("docs/.nojekyll"), true);
  assert.equal(existsSync("docs/app/index.html"), true);
  assert.equal(existsSync("docs/app/sw.js"), true);
  assert.equal(existsSync("docs/app/manifest.webmanifest"), true);

  const appHtml = readFileSync("docs/app/index.html", "utf8");
  const cspMatch = appHtml.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/?>/i);
  assert.ok(cspMatch, "docs/app/index.html fehlt Content-Security-Policy meta-Tag");
  const appCsp = cspMatch[1];
  assert.match(appCsp, /default-src 'self'/);
  assert.match(appCsp, /script-src 'self'/);
  assert.match(appCsp, /style-src 'self' 'unsafe-inline'/);
  assert.match(appCsp, /img-src 'self' blob:/);
  assert.match(appCsp, /media-src 'self' blob:/);
  assert.match(appCsp, /font-src 'self'/);
  assert.match(appCsp, /frame-src 'self' blob:/);
  assert.doesNotMatch(appCsp, /frame-ancestors/i);
});

test("release.yml verwendet die fünf festen Dateinamen ohne Versionsnummer und nur Lernkarten", () => {
  const yml = readFileSync(".github/workflows/release.yml", "utf8");
  for (const name of EXPECTED_ASSETS) {
    assert.ok(yml.includes(name), `release.yml fehlt fester Dateiname: ${name}`);
  }
  assert.doesNotMatch(yml, /Karteikart/i);
  assert.doesNotMatch(yml, /Amky_\$\{?VERSION\}?_/i);
});
