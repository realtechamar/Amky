import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCloudflareHeaders,
  findPrivateLessonFiles,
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

test("findPrivateLessonFiles erlaubt öffentliche Beispielthemen und meldet private Dateien in lerninhalte/", () => {
  assert.deepEqual(
    findPrivateLessonFiles([
      "ANLEITUNG.md",
      ".gitkeep",
      "codesys-guide.json",
      "algebra-regeln.json",
      "linux-bash-guide.json",
    ]),
    [],
  );
  assert.deepEqual(
    findPrivateLessonFiles(["ANLEITUNG.md", "codesys-guide.json", "privat/mathe.json", "privat/ton.mp3"]),
    ["privat/mathe.json", "privat/ton.mp3"],
  );
});
