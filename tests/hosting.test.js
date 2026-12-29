// Mise en ligne chez un hébergeur Node.js : chargement par require(), deux versions qui se croisent, adresse derrière des relais.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createServer as net } from "node:net";
import { openDb } from "../server/db.js";
import { clientIp } from "../server/api.js";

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
  const code = new Promise(r => p.once("exit", r)); p.kill("SIGTERM"); assert.equal(await code, 0); assert.match(out, /Relais annoncés dans X-Forwarded-For : 0/); assert.doesNotMatch(out, /127\.0\.0\.1:\d+.*X-Forwarded/);
});

test("mise à jour en ligne : l'ancien serveur n'écrase pas les comptes créés sur le nouveau", async t => {
  const file = path.join(await tmp(t), "ll.json"); let gone = 0;
  const old = await openDb(file, { onSuperseded: () => gone++, ownerCheckMs: 40 }); old.createUser(user("Ancienne")); await old.flush();
  const neuf = await openDb(file, { onSuperseded: () => assert.fail("le plus récent garde la main"), ownerCheckMs: 40 }); assert.ok(neuf.getUserByPseudo("Ancienne")); neuf.createUser(user("Nouvelle")); await neuf.flush();
  assert.ok(await until(() => gone === 1), "l'ancien serveur est prévenu sans attendre une écriture"); old.createUser(user("Tardive")); await old.flush(); await old.close(); assert.equal(gone, 1);
  await neuf.close(); const { users } = JSON.parse(await readFile(file, "utf8")); assert.deepEqual(Object.values(users).map(u => u.pseudo).sort(), ["Ancienne", "Nouvelle"]);
});

test("adresse du joueur selon le nombre de relais ; jamais celle qu'il annonce lui-même", t => {
  const was = process.env.TRUST_PROXY; t.after(() => { if (was === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = was; });
  const ip = (hops, xff) => { if (hops === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = hops; return clientIp({ headers: { "x-forwarded-for": xff }, socket: { remoteAddress: "10.0.0.9" } }); };
  assert.equal(ip(undefined, "6.6.6.6, 1.2.3.4"), "1.2.3.4"); assert.equal(ip("1", "1.2.3.4"), "1.2.3.4"); assert.equal(ip("2", "6.6.6.6, 1.2.3.4, 9.9.9.9"), "1.2.3.4"); assert.equal(ip("2", "1.2.3.4"), "1.2.3.4");
  assert.equal(ip("0", "1.2.3.4"), "10.0.0.9"); assert.equal(ip("n'importe quoi", "6.6.6.6, 1.2.3.4"), "1.2.3.4"); assert.equal(ip("1", ""), "10.0.0.9");
});
