// Mise en ligne chez un hébergeur Node.js : chargement par require(), deux versions qui se croisent, adresse derrière des relais.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, utimes } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createServer as net } from "node:net";
import { openDb } from "../server/db.js";
import { clientIp, relayShape } from "../server/api.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const freePort = () => new Promise(r => { const s = net().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => r(port)); }); });
const tmp = async t => { const d = await mkdtemp(path.join(os.tmpdir(), "ll-host-")); t.after(() => rm(d, { recursive: true, force: true })); return d; };
const user = pseudo => ({ pseudo, passHash: "x", salt: "y" });
const until = async (ok, ms = 4000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await ok()) return true; await new Promise(r => setTimeout(r, 25)); } return false; };

test("app.cjs démarre le serveur quand l'hébergeur le charge avec require(), et s'arrête proprement", async t => {
  const dir = await tmp(t), port = await freePort();
  const p = spawn(process.execPath, ["-e", `require(${JSON.stringify(path.join(ROOT, "app.cjs"))})`], { env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", DATA_DIR: path.join(dir, "donnees") }, stdio: "pipe" }); t.after(() => p.kill("SIGKILL"));
  let out = ""; p.stdout.on("data", d => { out += d; }); p.stderr.on("data", d => { out += d; });
  assert.ok(await until(() => fetch(`http://127.0.0.1:${port}/api/health`).then(r => r.ok, () => false)), out);
  assert.deepEqual(Object.keys(JSON.parse(await readFile(path.join(dir, "donnees", "lableague.json"), "utf8")).users), []);
  const code = new Promise(r => p.once("exit", r)); p.kill("SIGTERM"); assert.equal(await code, 0); assert.match(out, /Relais dans X-Forwarded-For : aucun/); assert.doesNotMatch(out, /127\.0\.0\.1:\d+.*X-Forwarded/);
});

const names = async f => Object.values(JSON.parse(await readFile(f, "utf8")).users).map(u => u.pseudo).sort();

test("mise à jour en ligne : le nouveau serveur attend que l'ancien ait tout enregistré ; aucun compte perdu", async t => {
  const file = path.join(await tmp(t), "ll.json"); let gone = 0;
  const old = await openDb(file, { onSuperseded: () => { gone++; old.createUser(user("Derniere_seconde")); old.close(); }, ownerCheckMs: 40 }); old.createUser(user("Pas_encore_ecrite"));
  const neuf = await openDb(file, { onSuperseded: () => assert.fail("le plus récent garde la main"), ownerCheckMs: 40 }); assert.equal(gone, 1);
  assert.ok(neuf.getUserByPseudo("Pas_encore_ecrite")); assert.ok(neuf.getUserByPseudo("Derniere_seconde")); neuf.createUser(user("Nouvelle")); await neuf.flush();
  await new Promise(r => setTimeout(r, 150)); await neuf.close(); assert.deepEqual(await names(file), ["Derniere_seconde", "Nouvelle", "Pas_encore_ecrite"]);
  assert.deepEqual((await readdir(path.dirname(file))).filter(f => /\.(owner|next)$/.test(f)), [], "la main est rendue à l'arrêt");
});

test("mise à jour en ligne : un ancien serveur qui tarde trop perd la main et n'écrase plus rien", async t => {
  const file = path.join(await tmp(t), "ll.json"); let gone = 0;
  const old = await openDb(file, { onSuperseded: () => gone++, ownerCheckMs: 40 }); old.createUser(user("Ancienne"));
  const neuf = await openDb(file, { onSuperseded: () => assert.fail("le plus récent garde la main"), ownerCheckMs: 40, handoverMs: 400 }); assert.equal(gone, 1); assert.ok(neuf.getUserByPseudo("Ancienne"), "déjà enregistrée dès le signal"); neuf.createUser(user("Nouvelle")); await neuf.flush();
  old.createUser(user("Tardive")); await old.flush(); await old.close(); assert.deepEqual(await names(file), ["Ancienne", "Nouvelle"]); await neuf.close();
});

test("mise à jour en ligne : un serveur dépassé ne reprend jamais la main, même si son successeur s'est arrêté", async t => {
  const file = path.join(await tmp(t), "ll.json");
  const old = await openDb(file, { onSuperseded: () => {}, ownerCheckMs: 40 }), neuf = await openDb(file, { onSuperseded: () => {}, ownerCheckMs: 40, handoverMs: 200 }); neuf.createUser(user("Nouvelle")); await neuf.close();
  old.createUser(user("Tardive")); await old.close(); assert.deepEqual(await names(file), ["Nouvelle"]);
});

test("redémarrage après un arrêt brutal : pas d'attente inutile", async t => {
  const file = path.join(await tmp(t), "ll.json"), old = await openDb(file, { onSuperseded: () => {}, ownerCheckMs: 60000 }); old.createUser(user("Ancienne")); await old.flush();
  const past = new Date(Date.now() - 3600e3); await utimes(file + ".owner", past, past); const t0 = Date.now(), neuf = await openDb(file, { onSuperseded: () => {}, ownerCheckMs: 40 });
  assert.ok(Date.now() - t0 < 2000); assert.ok(neuf.getUserByPseudo("Ancienne")); await neuf.close(); await old.close();
});

test("journal des relais : la forme de la chaîne, jamais une adresse", () => {
  assert.equal(relayShape("1.2.3.4, 1.2.3.4, 9.9.9.9"), "a a b"); assert.equal(relayShape("6.6.6.6,1.2.3.4,6.6.6.6,1.2.3.4,9.9.9.9"), "a b a b c"); assert.equal(relayShape(undefined), "aucun"); assert.equal(relayShape("x,".repeat(500)).length, 15);
});

test("adresse du joueur selon le nombre de relais ; jamais celle qu'il annonce lui-même", t => {
  const was = process.env.TRUST_PROXY; t.after(() => { if (was === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = was; });
  const ip = (hops, xff) => { if (hops === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = hops; return clientIp({ headers: { "x-forwarded-for": xff }, socket: { remoteAddress: "10.0.0.9" } }); };
  assert.equal(ip(undefined, "6.6.6.6, 1.2.3.4"), "1.2.3.4"); assert.equal(ip("1", "1.2.3.4"), "1.2.3.4"); assert.equal(ip("2", "6.6.6.6, 1.2.3.4, 9.9.9.9"), "1.2.3.4"); assert.equal(ip("2", "1.2.3.4"), "1.2.3.4");
  assert.equal(ip("0", "1.2.3.4"), "10.0.0.9"); assert.equal(ip("n'importe quoi", "6.6.6.6, 1.2.3.4"), "1.2.3.4"); assert.equal(ip("1", ""), "10.0.0.9");
});
