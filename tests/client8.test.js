// Interface (W-049 à W-052) : boutons tactiles selon la situation, navigation à la manette, portraits, application installable,
// fichiers compressés et sans appel extérieur, match immédiat depuis l'accueil.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import http from "node:http"; import { tmpdir } from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { touchLayout } from "../src/pages/arena/touchLayout.js";
import { nearest } from "../src/ui/padNav.js";
import { ACTIONS, controlsOf, resolveBindings } from "../src/three/controls.js";
import { NAV } from "../src/ui/shell.js";
import fr from "../src/i18n/fr.js"; import en from "../src/i18n/en.js";
import { PLAYERS } from "../shared/data/content.js";
import { Lobby } from "../shared/lobby.js";
import { createServer } from "../server/index.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), read = p => readFileSync(path.join(root, p), "utf8");

test("tactile : les boutons suivent la situation, jamais plus de quatre, tous traduits et liés à une action du jeu", () => {
  const H = (poss, extra = {}) => ({ phase: "play", poss, ...extra }); const cases = [H("me"), H("opp"), H("mate"), H(null), H(null, { ballHigh: true }), { phase: "setpiece", setpieceMine: true }, { phase: "setpiece" }];
  for (const h of cases) for (const keeper of [false, true]) {
    const l = Object.values(touchLayout(h, keeper)); assert.ok(l.length <= 4);
    for (const [action, label] of l) { assert.ok(ACTIONS.includes(action), action); assert.ok(fr["touch." + label] && en["touch." + label], label); }
  }
  assert.equal(touchLayout(H("me")).a[0], "shoot"); assert.equal(touchLayout(H("me")).c[0], "skill"); assert.equal(touchLayout(H("me")).d[0], "lob");
  assert.equal(touchLayout(H("opp")).a[0], "tackle"); assert.equal(touchLayout(H("opp"), true).a[1], "dive"); assert.equal(touchLayout(H(null, { ballHigh: true })).a[1], "aerial");
});

test("manette dans les menus : le voisin le plus proche dans la direction demandée, sans sauter de colonne", () => {
  const box = (n, l, t, w = 100, h = 40) => ({ n, rect: { left: l, top: t, right: l + w, bottom: t + h } });
  const A = box("A", 0, 0), B = box("B", 120, 0), C = box("C", 0, 60), D = box("D", 120, 80), go = (f, dx, dy) => nearest(f.rect, [A, B, C, D].filter(x => x !== f), dx, dy)?.n;
  assert.equal(go(A, 1, 0), "B"); assert.equal(go(A, 0, 1), "C"); assert.equal(go(C, 0, -1), "A"); assert.equal(go(B, 0, 1), "D"); assert.equal(go(A, -1, 0), undefined);
});

test("changement de joueur : automatique au tactile, manuel au clavier, choix du joueur toujours respecté", () => {
  assert.equal(resolveBindings(controlsOf({})).autoSwitch, "off"); assert.equal(resolveBindings(controlsOf({ controls: { autoSwitch: "assist" } })).autoSwitch, "assist");
});

test("navigation : cinq onglets sur téléphone, libellés FR et EN", () => {
  assert.equal(NAV.filter(n => n.tab).length, 5); for (const n of NAV) { assert.ok(fr[n.key] && en[n.key], n.key); assert.ok(n.match(n.to), n.to); }
});

test("chaque scientifique a son portrait et son image en pied, légers", () => {
  for (const p of PLAYERS) for (const d of ["portraits", "heroes"]) { const f = path.join(root, "src/assets", d, p.id + ".webp"); assert.ok(existsSync(f), f); assert.ok(statSync(f).size < 40000, f); }
});

test("application installable : manifeste et icônes présents, aucune ressource d'un service extérieur", () => {
  const m = JSON.parse(read("public/manifest.webmanifest")); assert.equal(m.orientation, "any"); assert.ok(m.icons.some(i => i.purpose === "maskable"));
  for (const i of m.icons) { const b = readFileSync(path.join(root, "public", i.src)); assert.equal(b.toString("latin1", 1, 4), "PNG"); assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes); }
  assert.match(read("index.html"), /rel="manifest"/); for (const f of ["index.html", "src/fonts.css", "src/styles.css", "src/theme.css", "server/index.js"]) assert.doesNotMatch(read(f), /googleapis|gstatic/, f);
});

test("bouton Jouer : le match démarre sans passer par le salon, avec le scientifique choisi (en local seulement)", () => {
  const l = new Lobby(); l.connect({ id: "a", pseudo: "Moi", guestId: "g1234567", send: () => {} }); l.handle("a", { t: "room.create", mode: "arena", opts: { autostart: true, charId: "franck", botLevel: "easy", halfSeconds: 120 } });
  const r = [...l.rooms.values()][0], mine = r.slots.find(s => s.memberId); assert.equal(r.phase, "playing"); assert.equal(mine.charId, "franck"); assert.equal(new Set(r.slots.map(s => s.charId)).size, 10); assert.equal(r.opts.botLevel, "easy"); l.shutdown();
  const s = new Lobby({ onResults: async () => [] }); s.connect({ id: "b", pseudo: "B", guestId: "g7654321", send: () => {} }); s.handle("b", { t: "room.create", mode: "arena", opts: { autostart: true } }); assert.equal([...s.rooms.values()][0].phase, "lobby"); s.shutdown();
});

let app, dir; const CODE = "/* laboratoire */ export const x = 1;\n".repeat(200);
before(async () => { dir = await mkdtemp(path.join(tmpdir(), "ll-client-")); const dist = path.join(dir, "dist"); await mkdir(path.join(dist, "assets"), { recursive: true }); await writeFile(path.join(dist, "index.html"), "<!doctype html>"); await writeFile(path.join(dist, "assets/a.js"), CODE); await writeFile(path.join(dist, "assets/b.webp"), Buffer.alloc(3000)); await writeFile(path.join(dist, "m.webmanifest"), "{}"); app = await createServer({ port: 0, host: "127.0.0.1", dataFile: path.join(dir, "d.json"), distDir: dist, log: () => {} }); });
after(async () => { await app.close(); await rm(dir, { recursive: true, force: true }); });
const raw = (p, enc) => new Promise((ok, ko) => http.get({ host: "127.0.0.1", port: app.port, path: p, headers: enc ? { "accept-encoding": enc } : {} }, r => { const c = []; r.on("data", x => c.push(x)); r.on("end", () => ok({ h: r.headers, body: Buffer.concat(c) })); }).on("error", ko));

test("serveur : code compressé (brotli, gzip, ou tel quel), fichier modifié relu, images intactes, manifeste typé", async () => {
  const br = await raw("/assets/a.js", "gzip, br"), gz = await raw("/assets/a.js", "gzip"), no = await raw("/assets/a.js");
  assert.equal(br.h["content-encoding"], "br"); assert.equal(brotliDecompressSync(br.body).toString(), CODE); assert.equal(gz.h["content-encoding"], "gzip"); assert.equal(gunzipSync(gz.body).toString(), CODE); assert.equal(no.h["content-encoding"], undefined); assert.equal(no.body.toString(), CODE);
  assert.ok(br.body.length < CODE.length / 5); assert.equal(br.h.vary, "accept-encoding"); assert.equal(+br.h["content-length"], br.body.length);
  assert.equal((await raw("/assets/b.webp", "br")).h["content-encoding"], undefined); assert.match((await raw("/m.webmanifest")).h["content-type"], /manifest\+json/);
  await new Promise(r => setTimeout(r, 15)); await writeFile(path.join(dir, "dist/assets/a.js"), CODE + "// v2"); assert.match(brotliDecompressSync((await raw("/assets/a.js", "br")).body).toString(), /v2$/);
  assert.doesNotMatch(br.h["content-security-policy"], /https:/);
});
