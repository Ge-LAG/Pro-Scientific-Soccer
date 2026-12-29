// Après « vite build » : écrit dist/sw.js avec la liste des fichiers du jeu et un numéro de version calculé sur leur contenu.
import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export async function writeServiceWorker(dist, templateFile) {
  const rel = (await readdir(dist, { recursive: true, withFileTypes: true })).filter(d => d.isFile()).map(d => path.relative(dist, path.join(d.parentPath, d.name)).split(path.sep).join("/")).filter(f => f !== "sw.js" && !f.endsWith(".map")).sort();
  const template = await readFile(templateFile, "utf8"), hash = createHash("sha256").update(template);
  for (const f of rel) hash.update(f).update(await readFile(path.join(dist, f)));
  const entry = (await readFile(path.join(dist, "index.html"), "utf8")).match(/<script[^>]+src="(\/assets\/[^"]+\.js)"/)?.[1];
  if (!entry) throw new Error("PWA : script principal introuvable dans index.html");
  // musique du menu (2 Mo) : hors de l'installation, gardée sur l'appareil après la première écoute
  const lazy = []; for (const f of rel) if (f.endsWith(".mp3") && (await stat(path.join(dist, f))).size > 1e6) lazy.push("/" + f);
  const files = rel.map(f => (f === "index.html" ? "/" : "/" + f)).filter(f => !lazy.includes(f)), version = hash.digest("hex").slice(0, 12);
  await writeFile(path.join(dist, "sw.js"), template.replace("__VERSION__", () => version).replace("__ENTRY__", () => entry).replace("__FILES__", () => JSON.stringify(files)).replace("__LAZY__", () => JSON.stringify(lazy)));
  return { version, entry, files, lazy };
}

export default function pwa() {
  let root, out;
  return { name: "lab-league-pwa", apply: "build", configResolved(c) { root = c.root; out = path.resolve(c.root, c.build.outDir); }, async closeBundle() { await writeServiceWorker(out, path.join(root, "src/pwa/sw.template.js")); } };
}
