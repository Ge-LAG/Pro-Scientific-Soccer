// Son : livraison des fichiers audio (par morceaux, hors ligne), corne des temps forts, commentaire des frappes signatures, Manager.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { createServer, parseRange } from "../server/index.js";
import { writeServiceWorker } from "../scripts/pwa-plugin.mjs";
import { lineForEvent } from "../src/audio/commentaryLines.js";
import { PRIO } from "../src/audio/commentary.js";
import { createManagerAdapter } from "../src/three/managerAdapter.js";
import fr from "../src/i18n/fr.js";
import en from "../src/i18n/en.js";
import { tOf } from "./fake-speech.js";

const MP3 = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 251)), BIG = Buffer.alloc(1_200_000, 7);
async function site() {
  const dir = await mkdtemp(path.join(tmpdir(), "pss-son-")); await mkdir(path.join(dir, "assets"));
  await writeFile(path.join(dir, "index.html"), '<script type="module" src="/assets/index-a.js"></script>'); await writeFile(path.join(dir, "assets/index-a.js"), "1"); await writeFile(path.join(dir, "assets/clic-a.mp3"), MP3); await writeFile(path.join(dir, "assets/menu-a.mp3"), BIG); return dir;
}

test("plages d'octets : demandes valides, bornées, impossibles ou illisibles", () => {
  assert.deepEqual(parseRange("bytes=0-99", 1000), [0, 99]); assert.deepEqual(parseRange("bytes=900-", 1000), [900, 999]); assert.deepEqual(parseRange("bytes=-100", 1000), [900, 999]); assert.deepEqual(parseRange("bytes=0-99999", 1000), [0, 999]);
  assert.equal(parseRange("bytes=1000-", 1000), false); assert.equal(parseRange("bytes=-0", 1000), false); for (const h of [undefined, "", "bytes=-", "bytes=5-2", "bytes=0-1,4-5", "octets=0-1"]) assert.equal(parseRange(h, 1000), null, String(h));
});

test("serveur : un son se lit en entier ou par morceaux (indispensable sur iPhone), un son absent renvoie 404", async () => {
  const dir = await site(), app = await createServer({ port: 0, host: "127.0.0.1", dataFile: path.join(dir, "d.json"), distDir: dir, log: () => {} }), g = (p, range) => fetch(`http://127.0.0.1:${app.port}${p}`, range ? { headers: { range } } : {});
  const all = await g("/assets/clic-a.mp3"); assert.equal(all.status, 200); assert.equal(all.headers.get("content-type"), "audio/mpeg"); assert.equal(all.headers.get("accept-ranges"), "bytes"); assert.deepEqual(Buffer.from(await all.arrayBuffer()), MP3);
  const part = await g("/assets/clic-a.mp3", "bytes=100-199"); assert.equal(part.status, 206); assert.equal(part.headers.get("content-range"), "bytes 100-199/1000"); assert.deepEqual(Buffer.from(await part.arrayBuffer()), MP3.subarray(100, 200));
  assert.equal((await g("/assets/clic-a.mp3", "bytes=5000-")).status, 416); assert.equal((await g("/assets/absent-b.mp3")).status, 404);
  await app.close(); await rm(dir, { recursive: true, force: true });
});

test("jeu hors ligne : la grosse musique n'alourdit pas l'installation ; une copie locale se lit aussi par morceaux", async () => {
  const dir = await site(), w = await writeServiceWorker(dir, new URL("../src/pwa/sw.template.js", import.meta.url).pathname); assert.deepEqual(w.lazy, ["/assets/menu-a.mp3"]); assert.ok(w.files.includes("/assets/clic-a.mp3") && !w.files.includes("/assets/menu-a.mp3"));
  const on = {}, stored = new Map([["/assets/clic-a.mp3", MP3]]), kept = [], waits = []; let net = 0;
  const cache = { match: async p => (stored.has(p) ? new Response(stored.get(p), { headers: { "content-type": "audio/mpeg" } }) : undefined), put: async p => { kept.push(p); } };
  vm.runInNewContext(await readFile(path.join(dir, "sw.js"), "utf8"), { self: { addEventListener: (k, f) => { on[k] = f; }, location: { origin: "https://jeu.test" }, clients: {} }, caches: { open: async () => cache, keys: async () => [] }, fetch: async () => { net++; return new Response(BIG, { headers: { "content-type": "audio/mpeg" } }); }, URL, Set, Map, Promise, Response, Array, Error, String, Math, clearTimeout, setTimeout: f => setTimeout(f, 0) });
  const ask = async (p, range) => { let r = null; on.fetch({ request: { method: "GET", mode: "no-cors", url: "https://jeu.test" + p, headers: new Headers(range ? { range } : {}) }, respondWith: x => { r = x; }, waitUntil: x => waits.push(x) }); return r; };
  const part = await ask("/assets/clic-a.mp3", "bytes=10-19"); assert.equal(part.status, 206); assert.equal(part.headers.get("content-range"), "bytes 10-19/1000"); assert.deepEqual(Buffer.from(await part.arrayBuffer()), MP3.subarray(10, 20)); assert.equal(net, 0, "aucune requête : copie locale");
  assert.equal((await ask("/assets/menu-a.mp3")).status, 200); await Promise.all(waits); assert.deepEqual(kept, ["/assets/menu-a.mp3"], "gardée après la première écoute");
  await rm(dir, { recursive: true, force: true });
});

test("commentaire : l'armement d'une frappe signature est annoncé en français et en anglais, avec le nom du coup", () => {
  for (const [lang, dict] of [["fr", fr], ["en", en]]) { const l = lineForEvent({ id: 4, type: "SIGNATURE", slot: 2, team: 0 }, { t: tOf(dict), lang, nameOf: () => "Romain", sigName: () => "Court-circuit" }); assert.equal(l.prio, PRIO.SIGNATURE); assert.match(l.text, /Romain/); assert.match(l.text, /Court-circuit/); }
  assert.ok(PRIO.SIGNATURE < PRIO.GOAL);
});

test("Manager : le coup d'envoi est sifflé à chaque reprise, les tirs manqués et contrés sont transmis au son et au commentaire", () => {
  const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"], team = l => ({ lineup: l }), s = (phase, score = [0, 0]) => ({ t: 1, phase, half: 1, score, ball: { x: 50, y: 30, o: "a", k: "held" }, pu: [], p: Object.fromEntries(ids.map((id, i) => [id, [i * 9, 30, 100]])), teams: { home: team(ids.slice(0, 5)), away: team(ids.slice(5)) } });
  const m = createManagerAdapter(), ph = (p, ev = [], sc) => m.convert(s(p, sc), ev, 0.1);
  assert.deepEqual(["play", "play", "goal", "play", "play", "halftime", "play"].map(p => ph(p).snap.ph), ["kickoff", "play", "goal", "kickoff", "play", "halftime", "kickoff"]);
  const r = ph("play", [{ type: "MISS", pid: "b", side: "home" }, { type: "BLOCK", pid: "g", side: "away" }, { type: "GOAL", pid: "c", pid2: "b", side: "home" }], [1, 0]);
  assert.deepEqual(r.events.map(e => e.type), ["MISS", "BLOCK", "GOAL"]); assert.deepEqual(r.lines.map(l => [l.type, l.slot, l.team]), [["MISS", 1, 0], ["BLOCK", 6, 1], ["GOAL", 2, 0]]); assert.equal(r.lines[2].assist, 1); assert.deepEqual(r.lines[2].score, [1, 0]);
});
