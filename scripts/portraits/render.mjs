// Rend les portraits (visage) et silhouettes (héros) des scientifiques à partir de leurs avatars 3D :
//   node scripts/portraits/render.mjs [identifiants séparés par des virgules]
// Sortie : src/assets/portraits/*.webp et src/assets/heroes/*.webp. À relancer si l'apparence par défaut change.
// Outil de développement : demande Playwright (non installé par défaut) ; le jeu, lui, n'utilise que les images.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
import { createServer } from "vite"; import { PLAYERS } from "../../shared/data/content.js";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
// pose du héros : [geste, avancement, rotation, ballon éventuel, décalage du cadre [x, y]]
const POSE = {
  roland: ["c:dab", 0.5, 0.35], loic: ["volley", 0.5, 0.9, [1.02, 1.02, 0.35], [0.36, 0]], david: ["idle", 0.4, 0.4, [0.42, 0.11, 0.35]], thibault: ["c:eureka", 0.6, 0.2, null, [0, 0.3]], henry: ["c:robot", 0.4, 0.3], romain: ["sigkick", 0.35, 1.0, [1.0, 1.0, 0.1], [0.24, 0.16]], theo: ["c:archer", 0.6, 0.9], franck: ["c:jumpPump", 0.5, 0.2, null, [0, 0.34]],
  aurelien: ["c:microscope", 0.6, 0.5], lucien: ["idle", 0.6, -0.4, [-0.4, 0.11, 0.35]], joffrey: ["c:eureka", 0.4, -0.3, null, [0, 0.3]], yacine: ["windup", 0.8, 0.8, [0.55, 0.11, 0.5], [0, 0.12]], djilani: ["c:archer", 0.8, -0.8], mederic: ["elastico", 0.4, 0.4, [0.3, 0.11, 0.5]], guillaume: ["c:archer", 0.35, 0.7], patrice: ["windup", 0.75, 0.7, [0.55, 0.11, 0.5], [0, 0.1]],
};
const only = process.argv[2]?.split(","), list = PLAYERS.filter(p => !only || only.includes(p.id));
const vite = await createServer({ root: ROOT, logLevel: "error", server: { port: 5198, strictPort: true } }); await vite.listen();
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }); const page = await browser.newPage();
try {
  await page.goto("http://localhost:5198/scripts/portraits/studio.html"); await page.waitForFunction(() => window.ready);
  for (const d of ["portraits", "heroes"]) await mkdir(path.join(ROOT, "src/assets", d), { recursive: true });
  const save = async (dir, id, o) => { const url = await page.evaluate(x => window.shot(x), o); const buf = Buffer.from(url.split(",")[1], "base64"); await writeFile(path.join(ROOT, "src/assets", dir, id + ".webp"), buf); return buf.length; };
  for (const p of list) {
    const H = p.taille || 1.8, [pose, t, yaw, ball, off = [0, 0]] = POSE[p.id] || ["idle", 0.5, 0.3];
    const a = await save("portraits", p.id, { id: p.id, w: 240, h: 240, pose: "idle", t: 0.4, yaw: 0.42, look: [0, H * 0.905], dist: 2.05, fov: 17, q: 0.84, mood: "happy" });
    const b = await save("heroes", p.id, { id: p.id, w: 620, h: 860, pose, t, yaw, ball, look: [off[0], H * 0.53 + off[1]], dist: 6.3, fov: 24, up: 0.1, q: 0.82, mood: "happy" });
    console.log(p.id, Math.round(a / 1024) + " Ko", Math.round(b / 1024) + " Ko");
  }
} finally { await browser.close(); await vite.close(); }
