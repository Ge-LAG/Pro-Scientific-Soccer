// Icônes de l'application installée (PNG) à partir de public/favicon.svg : PLAYWRIGHT=… node scripts/portraits/icons.mjs
import { readFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const svg = readFileSync(path.join(root, "public/favicon.svg"), "utf8"), b = await chromium.launch();
for (const [name, size, pad] of [["icon-180", 180, 0.06], ["icon-192", 192, 0.03], ["icon-512", 512, 0.03], ["icon-maskable", 512, 0.16]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } }); await p.setContent(`<body style="margin:0;background:#050508;display:grid;place-items:center;height:100vh"><div style="width:${size * (1 - 2 * pad)}px">${svg}</div>`);
  await p.screenshot({ path: path.join(root, "public", name + ".png"), omitBackground: false }); await p.close();
}
await b.close();
