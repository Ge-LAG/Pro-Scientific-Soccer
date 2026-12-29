// Vague 8 : frappe en zone verte, annulation, feinte, piqué, effet Magnus, jeu aérien, passe en une touche,
// gestes enchaînés, jauge Eurêka et frappes signatures, préparations (talents, crampons) sans avantage net.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ArenaSim, FIELD, DT, CHARGE_TIME, sweetSpot, timingOf, maxSpeed } from "../shared/action/sim.js";
import { ArenaBrain } from "../shared/action/bot.js";
import { PLAYERS } from "../shared/data/content.js";
import { SIGNATURES, signatureOffset, flightPos, SIG_WINDUP, SIG_WINDOW } from "../shared/data/signatures.js";
import { TALENT_TIERS, BOOTS, CELEBRATIONS, modsOf, sanitizeBuild, masteryLevel, MASTERY_XP, NEUTRAL } from "../shared/data/builds.js";

const IDS = ["djilani", "lucien", "thibault", "joffrey", "loic", "patrice", "roland", "theo", "aurelien", "mederic"];
const mk = (seed = 3, o = {}) => {
  const s = new ArenaSim({ slots: IDS.map((c, i) => ({ charId: c, human: i === 4, build: i === 4 ? o.build : undefined })), seed, halfSeconds: 60 });
  s.phase = "play"; for (const p of s.players) if (p.slot !== 4) { p.x = -16; p.z = p.slot - 5; } // terrain dégagé autour du joueur 4
  const me = s.players[4]; me.x = o.x ?? 8; me.z = o.z ?? 0; me.facing = 0; me.stamina = 100;
  s.ball.owner = -1; if (o.own !== false) { s.ball.owner = 4; s.ball.x = me.x + 0.5; s.ball.z = me.z; s.ball.last = 4; }
  return { s, me };
};
const tick = (s, inp = {}, n = 1) => { for (let i = 0; i < n; i++) { s.setInput(4, inp); s.step(); } };
const lastOf = (s, type) => s.events.filter(e => e.type === type).at(-1);

test("zone verte : relâcher au bon moment donne une frappe parfaite, plus précise ; trop tôt, non", () => {
  const run = (seed, off, x = 7) => {
    const { s, me } = mk(seed, { x }); const { c } = sweetSpot(me, s); const n = Math.max(2, Math.round((c + off) * CHARGE_TIME / DT));
    tick(s, { shoot: true, aim: 0 }, n); tick(s, { aim: 0 }); return { ev: lastOf(s, "SHOT"), s };
  };
  assert.equal(run(1, 0).ev.timing, "perfect"); assert.equal(run(1, -0.35).ev.timing, undefined);
  let ok = 0, okBad = 0; for (let i = 0; i < 60; i++) { if (run(10 + i, 0, 2).ev.onTarget) ok++; if (run(10 + i, 0.38, 2).ev.onTarget) okBad++; }
  assert.ok(ok >= 55 && ok > okBad + 5, `cadrées : parfaite ${ok}/60, trop chargée ${okBad}/60`);
  // plus on est loin, plus il faut charger
  const a = mk(1, { x: 14 }), b = mk(1, { x: 0 }); assert.ok(sweetSpot(a.me, a.s).c < sweetSpot(b.me, b.s).c);
  assert.equal(timingOf({ c: 0.6, w: 0.08 }, 0.66), "perfect"); assert.equal(timingOf({ c: 0.6, w: 0.08 }, 0.75), "good"); assert.equal(timingOf({ c: 0.6, w: 0.08 }, 0.95), null);
});

test("pendant la charge : passe, piqué, feinte de frappe ou annulation, sans frappe parasite au relâchement", () => {
  let { s, me } = mk(); tick(s, { shoot: true }, 8); assert.ok(me.charging); tick(s, { shoot: true, tackle: true });
  assert.ok(!me.charging && s.ball.owner === 4, "annulée"); tick(s, { shoot: true }, 3); assert.ok(!me.charging, "le bouton doit être relâché"); tick(s, {}, 3);
  assert.equal(s.stats[4].shots, 0); assert.equal(s.ball.owner, 4);
  ({ s, me } = mk()); tick(s, { shoot: true, aim: 0 }, 6); tick(s, { shoot: true, pass: true, aim: 0 }); assert.equal(s.stats[4].passes, 1); tick(s, {}); assert.equal(s.stats[4].shots, 0);
  ({ s, me } = mk(3, { x: 9 })); const k = s.players[5]; k.x = 15; k.z = 0; tick(s, { shoot: true, aim: 0 }, 6); tick(s, { shoot: true, lob: true, aim: 0 });
  assert.equal(lastOf(s, "SHOT").kind, "chip"); let over = 0; for (let i = 0; i < 40 && s.phase === "play"; i++) { tick(s, {}); if (Math.abs(s.ball.x - 15) < 0.5) over = s.ball.y; }
  assert.ok(over > 2.1, "le ballon passe au-dessus du gardien avancé : " + over.toFixed(2)); assert.equal(s.score[0], 1); assert.equal(lastOf(s, "GOAL").how, "chip");
  let fooled = 0; for (let i = 0; i < 60; i++) { const r = mk(100 + i); const d = r.s.players[6]; d.x = 10; d.z = 0.5; tick(r.s, { shoot: true, aim: 0 }, 6); tick(r.s, { shoot: true, skill: true, aim: 0 }); assert.equal(r.s.ball.owner, 4); if (d.feintedUntil > r.s.time) fooled++; }
  assert.ok(fooled > 25, "défenseurs trompés par la feinte de frappe : " + fooled);
});

test("effet Magnus : le stick dévie le ballon juste après la frappe, du côté demandé, humains seulement", () => {
  const z = (mz, human = true) => { const { s, me } = mk(5, { x: -4 }); me.human = human; s.shoot(me, 0, 0.5, { timing: "perfect" }); for (let i = 0; i < 20; i++) { s.setInput(4, { mx: 0, mz }); s.step(); } return s.ball.z; };
  const base = z(0); assert.ok(z(1) > base + 0.8, "vers +z"); assert.ok(z(-1) < base - 0.8, "vers −z"); assert.ok(Math.abs(z(1, false) - base) < 0.05, "bots : aucun effet");
});

test("jeu aérien : tête, volée et retourné selon la hauteur et l'orientation ; reprise au sol ; l'appui au bon moment compte", () => {
  const strike = (y, facing, hold = 3, seed = 8) => {
    const { s, me } = mk(seed, { x: 13, own: false }); me.facing = facing; s.ball.last = 3; Object.assign(s.ball, { owner: -1, x: 13.6 + hold * 0.1, y: y, z: 0, vx: -3, vy: 9.81 * DT, vz: 0 });
    for (let i = 0; i < hold + 6 && !lastOf(s, "SHOT"); i++) { Object.assign(s.ball, { y, vy: 9.81 * DT }); s.setInput(4, { shoot: true, aim: 0, mx: 0 }); me.vx = 0; me.facing = facing; s.step(); }
    return { ev: lastOf(s, "SHOT"), s };
  };
  assert.equal(strike(1.9, 0).ev.kind, "header"); assert.equal(strike(1, 0).ev.kind, "volley"); assert.equal(strike(1.2, Math.PI).ev.kind, "bicycle"); assert.equal(strike(0.2, 0).ev.kind, "first");
  assert.equal(strike(1.9, 0).ev.timing, "perfect"); assert.notEqual(strike(1.9, 0, 26).ev.timing, "perfect");
  const g = strike(1.9, 0); for (const p of g.s.players) if (p.team === 1) p.x = -15; for (let i = 0; i < 60 && g.s.phase === "play"; i++) tick(g.s, {}); assert.equal(g.s.score[0], 1, "tête cadrée sans gardien = but"); assert.equal(lastOf(g.s, "GOAL").how, "header");
  // sans appuyer sur tir, un ballon aérien d'un coéquipier est amorti de la poitrine
  const { s, me } = mk(4, { x: 0, own: false }); s.ball.last = 3; Object.assign(s.ball, { x: 0.8, y: 1.25, z: 0, vx: -4, vy: 0, vz: 0 }); tick(s, {}, 3); assert.equal(s.ball.owner, 4); assert.equal(me.action, "chest");
});

test("passe en une touche : demandée juste avant la réception, elle part immédiatement", () => {
  const { s } = mk(4, { x: 0, own: false }); const m = s.players[3]; m.x = 6; m.z = 5; s.ball.last = 2; Object.assign(s.ball, { x: 2.6, y: 0.11, z: 0, vx: -9, vy: 0, vz: 0 });
  tick(s, { pass: true, aim: Math.atan2(5, 6) }); let held = 0; for (let i = 0; i < 20; i++) { tick(s, {}); if (s.ball.owner === 4) held++; }
  assert.equal(s.stats[4].passes, 1); assert.ok(held <= 2, "ballon gardé " + held + " ticks"); assert.ok(lastOf(s, "PASS").quick);
});

test("gestes : sombrero et grand pont en course, enchaînement sans attente, élastique, geste tactile au glissement", () => {
  const go = (dx, seed) => { const { s, me } = mk(seed, { x: 0 }); const d = s.players[6]; d.x = dx; d.z = 0; me.vx = 6; me.sprinting = true; s.skillMove(me, { mx: 1, mz: 0 }); return { s, me, d, ev: lastOf(s, "SKILL") }; };
  assert.equal(go(1.8, 1).ev.move, "sombrero"); assert.equal(go(3.4, 1).ev.move, "grandpont");
  let up = 0; for (let i = 0; i < 30; i++) { const r = go(1.8, 40 + i); if (!r.ev.ok) { assert.equal(r.s.ball.owner, 6); continue; } let y = 0; for (let k = 0; k < 20; k++) { tick(r.s, { mx: 1 }); y = Math.max(y, r.s.ball.y); } assert.ok(y > 0.8, "ballon levé"); up++; }
  assert.ok(up > 5);
  const { s, me } = mk(2, { x: 0 }); tick(s, { skill: true, mx: 0, mz: 1 }); assert.equal(lastOf(s, "SKILL").move, "cut"); assert.equal(me.combo, 1);
  tick(s, {}, 10); assert.ok(me.skillCd > s.time, "recharge en cours"); tick(s, { skill: true, sa: me.facing + Math.PI / 2 });
  const e = lastOf(s, "SKILL"); assert.equal(e.move, "elastico"); assert.equal(e.combo, 2); assert.ok(me.eureka > 10, "l'enchaînement nourrit la jauge");
  tick(s, {}, 90); assert.equal(s.snapshot().p[4][14], 0, "enchaînement expiré");
});

test("frappe signature : jauge pleine, armement protégé, appui parfait, trajectoire continue jusqu'au but", () => {
  for (const c of PLAYERS) assert.ok(SIGNATURES[c.id]?.fr.name && SIGNATURES[c.id]?.en.name, c.id);
  let goals = 0, perfectGoals = 0; const N = 40;
  for (let i = 0; i < N; i++) for (const perfect of [false, true]) {
    const { s, me } = mk(500 + i, { x: 7, z: 2 }); s.setSlot(4, { charId: PLAYERS[i % 16].id, human: true }); const p = s.players[4]; s.players[5].x = 19; s.players[5].z = 0; void me;
    tick(s, { ult: true }); assert.equal(p.sig, null, "jauge vide : rien"); p.eureka = 100; tick(s, { ult: true }); assert.ok(p.sig); assert.equal(p.eureka, 0);
    const d = s.players[6]; d.x = p.x + 0.9; d.z = p.z; s.tackle(d, {}); assert.equal(s.ball.owner, 4, "intouchable pendant l'armement"); d.x = 0; assert.ok(maxSpeed(d, s) < 3, "adversaires ralentis");
    const at = Math.round((SIG_WINDOW[0] + SIG_WINDOW[1]) / 2 / DT); let prev = null, jump = 0;
    for (let k = 1; k < 90 && s.phase === "play" && !s.events.some(e => e.type === "SAVE"); k++) { tick(s, { shoot: perfect && k >= at && k < at + 3 }); const b = s.ball; if (s.flight && prev) jump = Math.max(jump, Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z)); prev = s.flight ? { x: b.x, y: b.y, z: b.z } : null; if (s.flight) assert.ok(b.y >= 0.1 && Math.abs(b.z) <= FIELD.HZ); }
    const kick = lastOf(s, "SIG_KICK"); assert.equal(kick.perfect, perfect); assert.ok(jump < 7.5, "saut " + jump);
    if (s.score[0]) { if (perfect) perfectGoals++; else goals++; assert.equal(lastOf(s, "GOAL").how, "signature"); } else assert.ok(s.events.some(e => e.type === "SAVE"), "arrêt ou but, rien d'autre (" + p.char.id + ")");
  }
  assert.ok(perfectGoals > goals && goals > N * 0.25 && perfectGoals < N, `buts : ${goals}/${N}, geste parfait ${perfectGoals}/${N}`);
  for (const id in SIGNATURES) { const a = signatureOffset(SIGNATURES[id].path, 0), b = signatureOffset(SIGNATURES[id].path, 1); assert.ok(Math.abs(a.s) + Math.abs(a.y) + a.f < 1e-6 && Math.abs(b.s) + Math.abs(b.y) + Math.abs(b.f - 1) < 1e-6, id); }
  const f = { x0: 0, y0: 1, z0: 0, x1: 20, y1: 1, z1: 1, T: 1, side: 1, path: "bank", bx: 10, bz: -11.8 }; assert.ok(flightPos(f, 0.5).z < -9, "ricochet sur la paroi");
  // trop loin ou sans ballon : refus expliqué, jauge conservée ; gardien : sauvetage
  const far = mk(1, { x: -12 }); far.me.eureka = 100; tick(far.s, { ult: true }); assert.ok(lastOf(far.s, "SIG_FAR")); assert.ok(far.me.eureka >= 99);
  const gk = mk(1); gk.s.players[0].x = -18; gk.s.players[0].z = 0; gk.s.players[0].eureka = 100; gk.s.setInput(0, { ult: true }); gk.s.step(); assert.ok(lastOf(gk.s, "SIG_SAVE")); assert.ok(gk.s.auras.some(a => a.kind === "keeper"));
  assert.ok(SIG_WINDUP > SIG_WINDOW[1]);
});

test("préparations : chaque talent et chaque paire de crampons a un avantage ET un inconvénient ; niveaux requis respectés", () => {
  const better = { green: 1, power: 1, err: -1, curl: 1, aerial: 1, passErr: -1, dodge: 1, tackle: 1, ctrl: 1, speed: 1, accel: 1, stamUse: -1, eureka: 1, puCd: -1, sigWin: 1 };
  for (const o of [...TALENT_TIERS.flatMap(t => t.options), ...BOOTS.filter(b => b.id !== "standard")]) { const d = Object.entries(o.mods).map(([k, v]) => Math.sign(v - NEUTRAL[k]) * better[k]); assert.ok(d.includes(1) && d.includes(-1), o.id); assert.ok(o.fr.plus && o.fr.minus && o.en.plus && o.en.minus); }
  const all = { talents: { shot: "sniper", tech: "artist", body: "burst", lab: "genius" }, boots: "claws", celebration: "eureka" };
  assert.deepEqual(sanitizeBuild(all, 10), all); assert.deepEqual(sanitizeBuild(all, 1), { talents: {}, boots: "standard", celebration: "random" }); assert.deepEqual(sanitizeBuild(all, 4).talents, { shot: "sniper", tech: "artist" });
  for (const bad of [null, [], "x", 3, { talents: { shot: "__proto__", constructor: "x" }, boots: "constructor", celebration: 4 }, JSON.parse('{"__proto__":{"boots":"claws"}}')]) assert.deepEqual(sanitizeBuild(bad, 10), { talents: {}, boots: "standard", celebration: "random" });
  assert.equal(modsOf(null), NEUTRAL); assert.ok(modsOf(all).green > 1 && modsOf(all).dodge > 0);
  assert.equal(masteryLevel(0), 1); assert.equal(masteryLevel(MASTERY_XP[9]), 10); assert.equal(masteryLevel(NaN), 1); assert.equal(new Set(CELEBRATIONS.map(c => c.id)).size, CELEBRATIONS.length);
  const a = mk(1), b = mk(1, { build: sanitizeBuild(all, 10) }); assert.ok(sweetSpot(b.me, b.s).w > sweetSpot(a.me, a.s).w * 1.2, "zone verte élargie par le talent");
});

test("équilibre : matchs de bots avec signatures, ni avalanche ni pénurie de buts, aucun blocage", () => {
  let goals = 0, sig = 0; const N = 5;
  for (let i = 0; i < N; i++) {
    const s = new ArenaSim({ slots: IDS.map(c => ({ charId: c })), seed: 60 + i, halfSeconds: 90 }), br = new ArenaBrain(s, "hard"); let still = 0, key = "";
    while (true) { br.update(); if (!s.step()) break; const k = `${s.ball.x.toFixed(1)}:${s.ball.z.toFixed(1)}`; still = k === key && s.phase === "play" ? still + 1 : 0; key = k; assert.ok(still < 300, "ballon bloqué"); assert.ok([s.ball.x, s.ball.y, s.ball.z].every(Number.isFinite)); }
    goals += s.score[0] + s.score[1]; sig += s.events.filter(e => e.type === "SIG_KICK").length;
  }
  assert.ok(goals / N > 3 && goals / N < 18, "buts par match : " + goals / N); assert.ok(sig < N * 6);
});
