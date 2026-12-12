// Erzeugt alle App-Icons aus design/logo-auf-burgunderrot.svg: Windows, Linux, Android und iPhone-PWA.
// Aufruf: npm run icons. Ist das Android-Projekt schon angelegt, kommen seine Icons direkt dorthin.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const RED = "#7a1f33";
const LIGHT = "#f4e6ea";
const work = "src-tauri/target/icons";
mkdirSync(work, { recursive: true });

const logo = readFileSync("design/logo-auf-burgunderrot.svg", "utf8")
  .replace(/^.*?<svg[^>]*>/s, "")
  .replace(/<metadata>.*<\/metadata>/s, "")
  .replace("</svg>", "");

const ground = (radius: number) => `<rect width="120" height="120" rx="${radius}" fill="${RED}"/>`;
const scaled = (scale: number, content = logo) =>
  `<g transform="translate(60 60) scale(${scale}) translate(-60 -60)">${content}</g>`;

function write(name: string, content: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${content}</svg>`;
  writeFileSync(`${work}/${name}.svg`, svg);
  return `${work}/${name}.svg`;
}

const tauriIcon = (...args: string[]) =>
  execFileSync(process.execPath, ["node_modules/@tauri-apps/cli/tauri.js", "icon", ...args], { stdio: "inherit" });

// Android schneidet das Icon selbst zu (rund, abgerundet …). Nur die Mitte ist immer sichtbar.
const SAFE = 0.64;
write("normal", ground(26) + scaled(0.9));
write("android-grund", ground(0));
write("android-logo", scaled(SAFE));
// Einfarbig, Android färbt es passend zum Hintergrundbild ein. Die inneren Federn bleiben Löcher.
const stencil = logo.replaceAll(LIGHT, "#ffffff").replaceAll(RED, "#000000");
write("android-einfarbig",
  `<mask id="m" maskUnits="userSpaceOnUse" width="120" height="120">${scaled(SAFE, stencil)}</mask>` +
  `<rect width="120" height="120" fill="#ffffff" mask="url(#m)"/>`);
writeFileSync(`${work}/icon.json`, JSON.stringify({
  default: "normal.svg",
  bg_color: RED,
  android_bg: "android-grund.svg",
  android_fg: "android-logo.svg",
  android_fg_scale: 100,
  android_monochrome: "android-einfarbig.svg",
}));
tauriIcon(`${work}/icon.json`);

// PWA: Das iPhone rundet die Ecken selbst, darum dort ohne eigene Rundung.
const png = (source: string, size: number, target: string) => {
  tauriIcon(source, "--output", work, "--png", String(size));
  copyFileSync(`${work}/${size}x${size}.png`, `public/${target}`);
};
png(write("iphone", ground(0) + scaled(0.9)), 180, "apple-touch-icon.png");
png(write("maskable", ground(0) + scaled(0.72)), 512, "icon-maskable-512.png");
png(`${work}/normal.svg`, 512, "icon-512.png");
png(`${work}/normal.svg`, 192, "icon-192.png");
