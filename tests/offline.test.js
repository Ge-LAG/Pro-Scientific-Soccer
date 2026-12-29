// Jeu sans réseau : boîte d'envoi (progression d'un compte jouée hors ligne), liste des fichiers du service worker, 404 réels.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { createOutbox, MAX_RUNS } from "../src/net/outbox.js";
import { writeServiceWorker } from "../scripts/pwa-plugin.mjs";
import { createServer } from "../server/index.js";

const memory = () => { const m = new Map(); return { m, get: k => (m.has(k) ? JSON.parse(m.get(k)) : null), set: (k, v) => (v == null ? m.delete(k) : m.set(k, JSON.stringify(v))) }; };
const fail = status => Object.assign(new Error("x"), status ? { status } : {});

test("boîte d'envoi : tout part dans l'ordre au retour du réseau, une seule fois", async () => {
  const st = memory(), box = createOutbox(st), got = [];
  box.addPatch("u1", { lang: "fr", club: 1 }); box.addPatch("u1", { club: 2 }); box.addRun("u1", { kind: "solo", entry: { a: 1 } }); box.addRun("u1", { kind: "drill", id: "green", score: 5 });
  assert.equal(box.size("u1"), 3); assert.equal(box.size("u2"), 0, "rien n'est mélangé entre deux comptes");
  const r = await box.flush("u1", async (k, x) => got.push([k, x])); assert.deepEqual(got.map(g => g[0]), ["patch", "solo", "drill"]); assert.deepEqual(got[0][1], { lang: "fr", club: 2 });
  assert.deepEqual(r, { sent: 3, left: 0, wait: 0 }); assert.equal(st.m.size, 0); assert.equal((await box.flush("u1", async () => assert.fail())).sent, 0);
});

test("boîte d'envoi : coupure ou limite de débit gardent la suite, un refus définitif est abandonné", async () => {
  const box = createOutbox(memory()); for (let i = 0; i < 4; i++) box.addRun("u", { kind: "solo", i });
  let r = await box.flush("u", async (k, x) => { if (x.i === 1) throw fail(400); if (x.i === 3) throw fail(429); }); assert.equal(r.sent, 2); assert.equal(r.left, 1); assert.ok(r.wait >= 60000);
  r = await box.flush("u", async () => { throw fail(); }); assert.equal(r.left, 1); assert.ok(r.wait > 0 && r.wait < 60000);
  box.addPatch("u", { a: 1 }); await assert.rejects(box.flush("u", async () => { throw fail(401); })); assert.equal(box.size("u"), 2, "session expirée : rien n'est perdu");
  for (let i = 0; i < MAX_RUNS + 10; i++) box.addRun("u", { kind: "solo", i }); assert.equal(box.size("u"), MAX_RUNS + 1);
});

test("boîte d'envoi : un réglage changé pendant l'envoi l'emporte sur l'ancien", async () => {
  const box = createOutbox(memory()); box.addPatch("u", { a: 1, b: 1 }); let sent;
  await box.flush("u", async () => { box.addPatch("u", { a: 2 }); throw fail(); }); await box.flush("u", async (k, x) => { sent = x; }); assert.deepEqual(sent, { a: 2, b: 1 });
});

test("boîte d'envoi : un réglage fait hors ligne n'écrase jamais un choix plus récent fait en ligne", async () => {
  const box = createOutbox(memory()), server = {}; let slow = 0; const send = async (k, x) => { await new Promise(r => setTimeout(r, slow)); Object.assign(server, x); };
  box.addPatch("u", { lang: "en", club: "ancien" }); // hors ligne ; puis le réseau revient et le joueur change encore d'avis
  slow = 30; const first = box.flush("u", send); await new Promise(r => setTimeout(r, 5)); box.addPatch("u", { club: "nouveau" }); slow = 0; await Promise.all([first, box.flushPatch("u", send)]);
  assert.deepEqual(server, { lang: "en", club: "nouveau" }); assert.equal(box.size("u"), 0); await box.flush("u", send); assert.equal(server.club, "nouveau");
  box.addPatch("u", { club: "x" }); assert.equal((await box.flushPatch("u", async () => { throw fail(429); })).wait, 600000); assert.ok(box.hasPatch("u"), "limite de débit : gardé"); await box.flushPatch("u", async () => { throw fail(400); }); assert.ok(!box.hasPatch("u"), "refus définitif : abandonné");
});

test("boîte d'envoi : une préparation part après les matchs qui la débloquent", async () => {
  const box = createOutbox(memory()), got = []; box.addPatch("u", { lang: "fr", builds: { a: 1 } }); box.addRun("u", { kind: "solo" });
  await box.flush("u", async (k, x) => { got.push(k === "patch" ? Object.keys(x).join() : k); }); assert.deepEqual(got, ["lang", "solo", "builds"]); assert.equal(box.size("u"), 0);
});

async function fakeDist() {
  const dir = await mkdtemp(path.join(tmpdir(), "ll-sw-")); await mkdir(path.join(dir, "assets")); const w = (f, t) => writeFile(path.join(dir, f), t);
  await w("index.html", '<!doctype html><script type="module" crossorigin src="/assets/index-abc.js"></script>'); await w("assets/index-abc.js", "1"); await w("assets/view-def.js", "2"); await w("manifest.webmanifest", "{}"); return { dir, w };
}
const TEMPLATE = new URL("../src/pwa/sw.template.js", import.meta.url).pathname;

test("service worker : liste complète, version liée au contenu, sans lui-même", async () => {
  const { dir, w } = await fakeDist(); const a = await writeServiceWorker(dir, TEMPLATE), again = await writeServiceWorker(dir, TEMPLATE); assert.equal(a.version, again.version, "même contenu, même version");
  assert.deepEqual(a.files.sort(), ["/", "/assets/index-abc.js", "/assets/view-def.js", "/manifest.webmanifest"]); assert.equal(a.entry, "/assets/index-abc.js");
  await w("assets/view-def.js", "3"); assert.notEqual((await writeServiceWorker(dir, TEMPLATE)).version, a.version); assert.doesNotMatch(await readFile(path.join(dir, "sw.js"), "utf8"), /__[A-Z]+__/); await rm(dir, { recursive: true, force: true });
});

test("service worker : l'API et le temps réel ne passent jamais par le cache ; sans réseau, la page vient de l'appareil", async () => {
  const { dir } = await fakeDist(); await writeServiceWorker(dir, TEMPLATE); const on = {}, stored = new Map([["/", { ok: true, from: "cache" }], ["/assets/index-abc.js", { from: "cache" }]]); let net = async () => ({ ok: true, from: "réseau" });
  const cache = { match: async p => stored.get(p), put: async () => {} };
  vm.runInNewContext(await readFile(path.join(dir, "sw.js"), "utf8"), { self: { addEventListener: (k, f) => { on[k] = f; }, location: { origin: "https://jeu.test" }, clients: {} }, caches: { open: async () => cache, keys: async () => [] }, fetch: (...a) => net(...a), URL, Set, Promise, setTimeout, clearTimeout, Array, Error });
  const ask = async (url, o = {}) => { let r = null; on.fetch({ request: { method: "GET", mode: "cors", headers: new Headers(), url: "https://jeu.test" + url, ...o }, respondWith: p => { r = p; } }); return r && (await r).from; };
  for (const u of ["/api/me", "/api/health", "/ws", "/inconnu.txt"]) assert.equal(await ask(u), null, u); assert.equal(await ask("/", { method: "POST" }), null); assert.equal(await ask("", { url: "https://ailleurs.test/assets/index-abc.js" }), null);
  assert.equal(await ask("/assets/index-abc.js"), "cache"); assert.equal(await ask("/", { mode: "navigate" }), "réseau", "avec du réseau : dernière version");
  net = async () => { throw new Error("coupé"); }; assert.equal(await ask("/", { mode: "navigate" }), "cache"); net = async () => ({ ok: false, status: 503 }); assert.equal(await ask("/", { mode: "navigate" }), "cache", "hébergement en panne");
  await rm(dir, { recursive: true, force: true });
});

test("serveur : un script absent renvoie 404, une page inconnue renvoie l'application", async () => {
  const { dir } = await fakeDist(); const app = await createServer({ port: 0, host: "127.0.0.1", dataFile: path.join(dir, "d.json"), distDir: dir, log: () => {} }); const g = p => fetch(`http://127.0.0.1:${app.port}${p}`);
  assert.equal((await g("/assets/ancien-xyz.js")).status, 404); assert.equal((await g("/sw.js")).status, 404); const r = await g("/nimporte/quoi"); assert.equal(r.status, 200); assert.match(await r.text(), /index-abc/); assert.equal((await g("/assets/view-def.js")).status, 200);
  await app.close(); await rm(dir, { recursive: true, force: true });
});
