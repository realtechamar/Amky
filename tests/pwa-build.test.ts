import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCloudflareHeaders,
  buildMetaCsp,
  findPrivateLessonFiles,
  injectMetaCsp,
  PWA_CSP,
} from "../scripts/build-pwa.ts";

test("buildCloudflareHeaders enthält passende PWA-CSP und alle Pflicht-Sicherheitsheader", () => {
  const headers = buildCloudflareHeaders();
  assert.match(headers, /Content-Security-Policy:/);
  assert.match(PWA_CSP, /default-src 'self'/);
  assert.match(PWA_CSP, /frame-ancestors 'none'/);
  assert.match(PWA_CSP, /img-src 'self' blob:/);
  assert.match(PWA_CSP, /media-src 'self' blob:/);
  assert.match(headers, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headers, /Referrer-Policy:\s*no-referrer/);
  assert.match(headers, /Permissions-Policy:.*camera=\(\).*microphone=\(\).*geolocation=\(\)/);
  assert.match(headers, /\/sw\.js[\s\S]*Cache-Control:\s*no-cache/);
});

test("buildMetaCsp entfernt nur frame-ancestors und injectMetaCsp fügt genau ein meta-Tag ein", () => {
  const metaCsp = buildMetaCsp();
  assert.doesNotMatch(metaCsp, /frame-ancestors/i);
  assert.match(metaCsp, /default-src 'self'/);
  assert.match(metaCsp, /frame-src 'self' blob:/);
  assert.match(metaCsp, /media-src 'self' blob:/);
  assert.match(metaCsp, /style-src 'self' 'unsafe-inline'/);

  const sample = '<!doctype html><html><head>\n    <meta charset="UTF-8" />\n    <title>Amky</title></head></html>';
  const once = injectMetaCsp(sample, metaCsp);
  assert.equal(once.match(/Content-Security-Policy/g)?.length, 1);
  const twice = injectMetaCsp(once, metaCsp);
  assert.equal(twice.match(/Content-Security-Policy/g)?.length, 1);
});

test("findPrivateLessonFiles erlaubt nur Anleitung/Systemdateien und meldet private Dateien in lerninhalte/", () => {
  assert.deepEqual(
    findPrivateLessonFiles([
      "ANLEITUNG.md",
      ".gitkeep",
    ]),
    [],
  );
  assert.deepEqual(
    findPrivateLessonFiles(["ANLEITUNG.md", "privat/mathe.json", "privat/ton.mp3"]),
    ["privat/mathe.json", "privat/ton.mp3"],
  );
});
