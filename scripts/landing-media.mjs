/**
 * Rechnet Fotos und Filme der Startseite in Web-Formate um und legt sie unter public/landing/<Version> ab.
 * Aufruf: node scripts/landing-media.mjs <Quellordner> [Version]      (braucht ffmpeg für die Filme)
 *
 * Quellen (nicht im Repository, hochaufgelöst): stage.jpg, stage-hoch.jpg, schritt-1…4.jpg,
 * nachbarschaft.jpg, kreise.jpg sowie stage.mp4, stage-hoch.mp4, nachbarschaft.mp4.
 * - Fotos: AVIF und JPEG in den Breiten, die landing.tsx im srcset nennt
 * - Filme: H.264 ohne Ton, «faststart», damit sie beim Laden sofort anlaufen
 * - Ziele, die jünger sind als ihre Quelle, bleiben stehen (ein zweiter Lauf rechnet nur Neues)
 * Neue Motive bekommen eine neue Version (v2 …): die Dateien werden ein Jahr lang zwischengespeichert
 * (next.config.ts), MEDIA in src/app/(main)/landing.tsx zeigt auf die Version.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const [source, version = "v1"] = process.argv.slice(2);
if (!source) {
  console.error("Aufruf: node scripts/landing-media.mjs <Quellordner> [Version]");
  process.exit(1);
}
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "landing", version);
mkdirSync(out, { recursive: true });

/** [Name, Seitenverhältnis (Breite / Höhe), Breiten] */
const photos = [
  ["stage", 16 / 9, [1280, 1920, 2560]],
  ["stage-hoch", 9 / 16, [720, 1080]],
  ["schritt-1", 4 / 5, [720, 1200]],
  ["schritt-2", 4 / 5, [720, 1200]],
  ["schritt-3", 4 / 5, [720, 1200]],
  ["schritt-4", 4 / 5, [720, 1200]],
  ["nachbarschaft", 16 / 9, [1280, 1920, 2560]],
  ["kreise", 3 / 2, [800, 1400]],
];

/** [Quelle, Ziel, Filter, Qualität (CRF: kleiner = besser und grösser)] */
const films = [
  ["stage.mp4", "stage-1080.mp4", "scale=1920:1080", 25],
  ["stage-hoch.mp4", "stage-hoch.mp4", "scale=720:1280", 26],
  ["nachbarschaft.mp4", "nachbarschaft-1080.mp4", "scale=1920:1080", 25],
  ["nachbarschaft.mp4", "nachbarschaft-720.mp4", "scale=1280:720", 26],
];

const kb = (file) => `${Math.round(statSync(file).size / 1024)} kB`;
const fresh = (from, to) => existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs;

for (const [name, ratio, widths] of photos) {
  const file = path.join(source, `${name}.jpg`);
  if (!existsSync(file)) { console.warn(`fehlt: ${name}.jpg`); continue; }
  for (const width of widths) {
    const height = Math.round(width / ratio);
    const base = sharp(file).resize(width, height, { fit: "cover", position: "centre" });
    const avif = path.join(out, `${name}-${width}.avif`);
    const jpg = path.join(out, `${name}-${width}.jpg`);
    if (fresh(file, avif) && fresh(file, jpg)) continue;
    await base.clone().avif({ quality: 50, effort: 6 }).toFile(avif);
    await base.clone().jpeg({ quality: 74, mozjpeg: true }).toFile(jpg);
    console.log(`${name}-${width}  ${width}×${height}  avif ${kb(avif)} · jpg ${kb(jpg)}`);
  }
}

for (const [from, to, filter, crf] of films) {
  const file = path.join(source, from);
  if (!existsSync(file)) { console.warn(`fehlt: ${from}`); continue; }
  const target = path.join(out, to);
  if (fresh(file, target)) continue;
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", file, "-an", "-vf", `${filter}:flags=lanczos,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-crf", String(crf), "-movflags", "+faststart", target], { stdio: "inherit" });
  console.log(`${to}  ${kb(target)}`);
}
