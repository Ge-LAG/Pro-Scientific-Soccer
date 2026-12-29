// Carrière (RPG) : maîtrise, missions du jour, ateliers, progression solo plafonnée, reprise d'invité, routes d'API, réglages synchronisés.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "../server/index.js";
import { applyMatchResult, applySoloResult, applyDrillResult, defaultStats } from "../shared/progression.js";
import { emptyCareer, cleanCareer, cleanSoloEntry, missionsOfDay, MISSIONS, dayKey, importGuest, hasProgress, SOLO_XP_DAY } from "../shared/career.js";
import { MASTERY_XP, masteryLevel } from "../shared/data/builds.js";
import { DRILLS, medalOf, DRILL_SECONDS } from "../shared/data/drills.js";
import { Lobby } from "../shared/lobby.js";
import { ArenaSim, TICK_HZ } from "../shared/action/sim.js";
import { ArenaBrain } from "../shared/action/bot.js";
import { Drill } from "../shared/action/drills.js";
import { PLAYERS } from "../shared/data/content.js";

const user = () => ({ xp: 0, achievements: [], stats: defaultStats(), history: [] });
const win = (o = {}) => ({ mode: "arena", result: "W", goalsFor: 3, goalsAgainst: 1, goals: 2, assists: 1, saves: 0, tackles: 3, shots: 5, steals: 2, perfect: 2, skills: 4, combo: 2, signatures: 1, sigGoals: 1, aerial: 1, aerialGoals: 0, charId: "loic", date: "2026-05-04T10:00:00Z", ...o });

test("maîtrise : le scientifique joué progresse, les paliers débloquent des choix ; ancien compte sans carrière accepté", () => {
  const u = user(); let up = 0, unlocks = 0;
  for (let i = 0; i < 12; i++) { const r = applyMatchResult(u, win()); assert.equal(r.career.mastery.charId, "loic"); if (r.career.mastery.levelUp) { up++; unlocks += r.career.mastery.unlocks.length; } }
  assert.ok(up >= 3 && unlocks >= 3, `${up} niveaux, ${unlocks} déblocages`); assert.ok(u.career.mastery.loic > 500); assert.equal(u.career.mastery.david, undefined);
  assert.equal(u.career.totals.sigGoals, 12); assert.ok(u.achievements.includes("eureka_10"), "succès Eurêka"); assert.equal(u.career.bestCombo, 2);
  assert.equal(masteryLevel(MASTERY_XP[4]), 5);
  const old = { ...user(), career: { mastery: { loic: 90, pirate: 5, david: -3 }, builds: { loic: { boots: "claws" } }, missions: "x" } }; applyMatchResult(old, win({ charId: "david" })); assert.deepEqual(Object.keys(old.career.mastery).sort(), ["david", "loic"]);
  assert.equal(old.career.builds.loic.boots, "standard", "crampons non débloqués retirés");
});

test("missions : trois par jour, identiques pour tous, remises à zéro le lendemain, série de jours", () => {
  const day = "2026-05-04"; const ms = missionsOfDay(day); assert.equal(ms.length, 3); assert.deepEqual(ms, missionsOfDay(day)); assert.equal(new Set(ms.map(m => m.id)).size, 3);
  assert.equal(new Set(Array.from({ length: 60 }, (_, i) => missionsOfDay(dayKey(new Date(Date.UTC(2026, 0, 1 + i)))).map(m => m.id).join())).size > 30, true, "variété");
  const all = Object.fromEntries(MISSIONS.map(m => [m.key, 9])); const full = d => { const u = full.u; const r = applyMatchResult(u, win({ ...all, goals: 9, goalsFor: 9, date: d + "T10:00:00Z" })); applyMatchResult(u, win({ date: d + "T11:00:00Z" })); applyDrillResult(u, "green", 16, { now: new Date(d + "T12:00:00Z") }); return r; }; full.u = user();
  full("2026-05-04"); assert.equal(full.u.career.missions.done.length, 3); assert.equal(full.u.career.missions.streak, 1); const xp = full.u.xp;
  const again = applyMatchResult(full.u, win({ ...all, date: "2026-05-04T13:00:00Z" })); assert.equal(again.career.missionXp, 0, "une mission ne paie qu'une fois"); assert.ok(full.u.xp > xp);
  full("2026-05-05"); assert.equal(full.u.career.missions.streak, 2); full("2026-05-08"); assert.equal(full.u.career.missions.streak, 1, "série interrompue"); assert.equal(full.u.career.missions.total, 9);
});

test("solo : maîtrise et XP plafonnées par jour, aucune statistique classée ; feuilles invraisemblables refusées", () => {
  const u = user(); const now = new Date("2026-05-04T10:00:00Z"); let xp = 0;
  for (let i = 0; i < 40; i++) { const r = applySoloResult(u, cleanSoloEntry(win({ solo: true })), { now }); xp += r.xpGained - r.career.missionXp; }
  assert.equal(xp, SOLO_XP_DAY); assert.ok(u.career.mastery.loic <= 700); assert.deepEqual(u.stats, defaultStats(), "statistiques classées intactes"); assert.equal(u.history[0].solo, true);
  for (const bad of [null, [], "x", {}, win({ result: "X" }), win({ mode: "hack" }), win({ goalsFor: 0, goalsAgainst: 5 })]) assert.equal(cleanSoloEntry(bad), null);
  const e = cleanSoloEntry(win({ goals: 1e9, goalsFor: 4, signatures: 500, combo: 99, charId: "__proto__", vsHuman: true, oppElo: 3000, mvp: true })); assert.equal(e.goals, 4); assert.equal(e.signatures, 12); assert.equal(e.combo, 5); assert.equal(e.charId, null); assert.equal(e.vsHuman, false); assert.equal(e.oppElo, null);
});

test("ateliers : médailles, record, tentative moins bonne sans effet, valeurs hostiles refusées", () => {
  const u = user(), d = DRILLS[0], now = new Date("2026-05-04T10:00:00Z"); let r = applyDrillResult(u, d.id, d.medals[1], { now }); assert.equal(r.medal, 2); assert.equal(r.newMedal, 2); assert.ok(r.record); const xp = u.xp;
  r = applyDrillResult(u, d.id, 1, { now }); assert.equal(r.record, false); assert.equal(r.best, d.medals[1]); assert.equal(u.xp, xp + r.missionXp);
  for (const [id, s] of [["__proto__", 5], ["nope", 5], [d.id, NaN], [d.id, -1], [null, 3]]) assert.equal(applyDrillResult(u, id, s), null);
  for (const x of DRILLS) { assert.ok(x.medals[0] < x.medals[1] && x.medals[1] < x.medals[2]); assert.ok(PLAYERS.some(p => p.id === x.char)); assert.equal(medalOf(x, x.medals[2]), 3); assert.equal(medalOf(x, 0), 0); }
});

test("invité : progression reprise une seule fois à la création du compte, plafonnée", () => {
  const g = { ...emptyCareer(), mastery: { loic: 99999, david: 80 }, builds: { loic: { talents: { shot: "sniper", lab: "genius" }, boots: "claws" } }, drills: { green: { best: 12, tries: 4 } } };
  const c = emptyCareer(); assert.ok(importGuest(c, g)); assert.equal(masteryLevel(c.mastery.loic), 4); assert.equal(c.mastery.david, 80); assert.deepEqual(c.builds.loic.talents, { shot: "sniper" }); assert.equal(c.drills.green.best, 12);
  assert.equal(importGuest(c, g), false); for (const bad of [null, 3, "x", { mastery: { loic: "9" } }]) assert.doesNotThrow(() => cleanCareer(bad));
});

test("déroulement des ateliers : 60 s, sans blocage ; un robot marque des points dans chacun", () => {
  for (const d of DRILLS) {
    const ids = [d.char, ...PLAYERS.map(p => p.id).filter(id => id !== d.char)].slice(0, 10); [ids[0], ids[4]] = [ids[4], ids[0]];
    const s = new ArenaSim({ seed: 4, halfSeconds: DRILL_SECONDS, slots: ids.map((c, i) => ({ charId: c, human: i === 4 })) }), br = new ArenaBrain(s, "normal"), dr = new Drill(s, d.id); const me = s.players[4]; let n = 0;
    while (true) {
      br.update(); dr.before(); me.human = false; const inp = br.think(me); me.human = true;
      if (d.id === "dribble" && s.ball.owner === 4) { const near = s.defenderAhead(me, 2.6); inp.mx = 1; inp.mz = 0; inp.shoot = inp.pass = inp.lob = false; inp.sprint = false; inp.skill = !!near; me.charging = false; }
      if (d.id === "aerial") { const b = s.ball, dd = Math.hypot(b.x - me.x, b.z - me.z); inp.shoot = s.ball.owner === 4 ? n % 20 < 12 : dd < 2.4; inp.aim = 0; if (dd < 6) { inp.mx = (b.x - me.x) * 0.5; inp.mz = (b.z - me.z) * 0.5; } inp.skill = inp.pass = inp.lob = false; }
      if (d.id === "signature" && s.ball.owner === 4) { inp.ult = !me.sig; if (!me.sig) inp.shoot = false; }
      s.setInput(4, inp); if (!s.step()) break; dr.after(); assert.ok(++n < TICK_HZ * 200, d.id + " : bloqué");
      for (const p of s.players) if (p.out) assert.ok(p.x > 50, "absent hors du terrain");
    }
    assert.ok(dr.score >= 1, `${d.id} : ${dr.score} point(s)`); assert.equal(s.half, 1);
  }
});

test("salle d'atelier locale : démarre seule, score transmis ; refusée côté serveur", async () => {
  const got = []; const l = new Lobby(); l.connect({ id: "a", pseudo: "Moi", guestId: "g1234567", send: m => got.push(m) }); l.handle("a", { t: "room.create", mode: "arena", opts: { drill: "green" } });
  const room = [...l.rooms.values()][0]; assert.equal(room.phase, "playing"); assert.equal(room.opts.drill, "green"); assert.equal(room.slots.filter(s => s.memberId).length, 1); assert.equal(room.slots[4].charId, "loic");
  room.drill.score = 7; await room.end(); const end = got.find(m => m.t === "a.end"); assert.deepEqual(end.drill, { id: "green", score: 7 }); assert.deepEqual(end.guest, {}); l.shutdown();
  const srv = new Lobby({ onResults: async () => [] }); srv.connect({ id: "b", pseudo: "B", guestId: "g7654321", send: () => {} }); srv.handle("b", { t: "room.create", mode: "arena", opts: { drill: "green" } }); assert.equal([...srv.rooms.values()][0].opts.drill, undefined); srv.shutdown();
});

let app, dir, base; const j = async (m, p, body, token) => { const r = await fetch(base + p, { method: m, headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; };
before(async () => { dir = await mkdtemp(path.join(tmpdir(), "ll-career-")); app = await createServer({ port: 0, host: "127.0.0.1", dataFile: path.join(dir, "d.json"), log: () => {} }); base = `http://127.0.0.1:${app.port}`; });
after(async () => { await app.close(); await rm(dir, { recursive: true, force: true }); });

test("API : la carrière est enregistrée par compte (solo, atelier, préparation, réglages) et retrouvée à la reconnexion", async () => {
  const reg = await j("POST", "/api/auth/register", { pseudo: "Marie_C", password: "radium226" }); const tk = reg.json.token;
  assert.equal((await j("POST", "/api/me/solo", { entry: win() })).status, 401);
  let r = await j("POST", "/api/me/import", { career: { mastery: { loic: 200 } } }, tk); assert.equal(r.json.ok, true); r = await j("POST", "/api/me/import", { career: { mastery: { loic: 260 } } }, tk); assert.equal(r.json.ok, false);
  r = await j("POST", "/api/me/solo", { entry: win() }, tk); assert.equal(r.status, 200); assert.ok(r.json.career.mastery.gained > 0 && r.json.user.career.mastery.loic > 200); assert.equal(r.json.user.stats.arena.played, 0);
  assert.equal((await j("POST", "/api/me/solo", { entry: { result: "W" } }, tk)).status, 400); assert.equal((await j("POST", "/api/me/drill", { id: "green", score: 1.5 }, tk)).status, 400); assert.equal((await j("POST", "/api/me/drill", { id: "constructor", score: 1 }, tk)).status, 400);
  r = await j("POST", "/api/me/drill", { id: "green", score: 12 }, tk); assert.equal(r.json.medal, 2);
  r = await j("PATCH", "/api/me", { builds: { loic: { talents: { shot: "cannon", lab: "genius" }, boots: "velcro", celebration: "eureka" } }, settings: { volume: 0.3, camera: "far" } }, tk);
  assert.deepEqual(r.json.user.career.builds.loic, { talents: { shot: "cannon" }, boots: "velcro", celebration: "random" }, "seuls les choix débloqués sont gardés");
  const cheat = await j("PATCH", "/api/me", { career: { mastery: { loic: 9e9 } } }, tk); assert.equal(cheat.status, 400);
  const back = await j("POST", "/api/auth/login", { pseudo: "marie_c", password: "radium226" }); assert.equal(back.json.user.career.drills.green.best, 12); assert.equal(back.json.user.settings.camera, "far"); assert.equal(back.json.user.career.builds.loic.boots, "velcro");
  const pub = await j("GET", "/api/users/Marie_C"); assert.ok(pub.json.user.career.mastery.loic > 0); assert.equal(pub.json.user.career.missions, undefined); assert.equal(pub.json.user.settings, undefined);
  let last; for (let i = 0; i < 14; i++) last = await j("POST", "/api/me/drill", { id: "green", score: 1 }, tk); assert.equal(last.status, 429, "rafale limitée");
});

test("invité : des missions entamées suffisent pour que la progression soit reprise à l'inscription", () => {
  assert.equal(hasProgress(emptyCareer()), false); assert.equal(hasProgress(null), false);
  const day = dayKey(new Date()), id = missionsOfDay(day)[0].id;
  const g = emptyCareer(); g.missions.day = day; g.missions.prog[id] = 1; assert.equal(hasProgress(g), true);
  const c = emptyCareer(); assert.ok(importGuest(c, g)); assert.equal(c.missions.prog[id], 1);
  const d = emptyCareer(); d.drills.green = { best: 5, tries: 1, day }; assert.equal(hasProgress(d), true);
});

test("API : l'XP gagnée en invité est reprise une seule fois, plafonnée, et les valeurs invalides sont ignorées", async () => {
  const mk = async pseudo => (await j("POST", "/api/auth/register", { pseudo, password: "radium226" })).json.token;
  const a = await mk("Invite_A"); let r = await j("POST", "/api/me/import", { career: {}, xp: 90.7 }, a); assert.equal(r.json.user.xp, 90);
  r = await j("POST", "/api/me/import", { career: {}, xp: 90 }, a); assert.equal(r.json.ok, false); assert.equal(r.json.user.xp, 90, "pas de seconde reprise");
  const b = await mk("Invite_B"); r = await j("POST", "/api/me/import", { career: {}, xp: 1e9 }, b); assert.equal(r.json.user.xp, SOLO_XP_DAY);
  const c = await mk("Invite_C"); r = await j("POST", "/api/me/import", { career: {}, xp: "400" }, c); assert.equal(r.json.user.xp, 0);
  const d = await mk("Invite_D"); r = await j("POST", "/api/me/import", { career: {}, xp: -50 }, d); assert.equal(r.json.user.xp, 0);
});
