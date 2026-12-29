// Héros animé du menu : le ballon part bien du corps, les joueurs ne se téléportent pas, chaque programme est varié.
import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_SCENES, programOf, rivalOf, sceneAt, rateAt, local } from "../src/three/heroMoves.js";
import { PLAYERS } from "../shared/data/content.js";
import fr from "../src/i18n/fr.js";
import en from "../src/i18n/en.js";

const TRICKS = ["stepover", "elastico", "roulette", "cut", "fakeshot", "dragback", "sombrero", "rainbow", "nutmeg"], SHOTS = ["kick", "volley", "bicycle"], DEFENCE = ["tackle", "header", "dive"];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("programme : chaque scientifique tire, dribble, défend et finit par sa frappe signature", () => {
  const seen = new Set();
  for (const p of PLAYERS) {
    const list = programOf(p.id); for (const s of list) { assert.ok(HERO_SCENES[s], s); seen.add(s); }
    assert.ok(list.some(s => TRICKS.includes(s)), p.id + " : geste technique"); assert.ok(list.some(s => SHOTS.includes(s)), p.id + " : frappe"); assert.ok(list.some(s => DEFENCE.includes(s)), p.id + " : défense");
    assert.equal(list.at(-1), "signature"); assert.equal(new Set(list).size, list.length, "aucune scène en double"); assert.notEqual(rivalOf(p.id), p.id);
  }
  assert.deepEqual(programOf("inconnu"), []); assert.deepEqual(Object.keys(HERO_SCENES).filter(s => !seen.has(s)), [], "toutes les scènes servent");
  assert.ok(PLAYERS.some(p => programOf(p.id)[0] === "dive"), "un gardien plonge");
});

test("noms des gestes : traduits en français et en anglais", () => {
  for (const s of Object.values(HERO_SCENES)) if (s.label) { assert.ok(fr[s.label], s.label); assert.ok(en[s.label], s.label); }
  assert.ok(fr["home.move.signature"] && en["home.move.signature"]);
});

test("scènes : positions toujours valides, aucun saut du ballon ni des joueurs d'une image à l'autre", () => {
  for (const S of Object.values(HERO_SCENES)) {
    let prev = null; const dt = 1 / 120;
    for (let t = 0; t <= S.dur; t += dt) {
      const s = sceneAt(S, t); for (const v of [...s.ball.p, s.h.x, s.h.z, s.h.a, s.h.actionT]) assert.ok(Number.isFinite(v), `${S.id} à ${t.toFixed(2)} s`);
      assert.ok(s.ball.p[1] >= 0.1, S.id + " : ballon sous la pelouse"); assert.ok(rateAt(S, t) > 0.2 && rateAt(S, t) <= 1);
      if (prev) { assert.ok(dist(prev.ball.p, s.ball.p) < 0.42, `${S.id} : le ballon saute à ${t.toFixed(2)} s (${dist(prev.ball.p, s.ball.p).toFixed(2)} m)`); assert.ok(Math.hypot(prev.h.x - s.h.x, prev.h.z - s.h.z) < 0.09, `${S.id} : le héros saute à ${t.toFixed(2)} s`); }
      prev = s;
    }
  }
});

test("contacts : à l'impact, le ballon est au pied, à la tête, au-dessus du dos ou dans les gants", () => {
  // point de contact mesuré dans les animations du jeu : [gauche, haut, avant] du joueur, en mètres
  const POINT = { kick: [0, 0.2, 0.47], volley: [0.43, 1.13, 0.86], bicycle: [-0.14, 2.16, 0.2], header: [0, 1.95, 0.27], signature: [0.25, 1.05, 0.74], tackle: [0.1, 0.12, 0.6], dive: [1.45, 1.15, 0] };
  for (const [id, p] of Object.entries(POINT)) {
    const S = HERO_SCENES[id], s = sceneAt(S, S.impact - 0.005), who = s.h, d = dist(s.ball.p, local(who.x, who.z, who.a, p));
    assert.ok(d < (id === "tackle" ? 0.75 : 0.22), `${id} : ${d.toFixed(2)} m entre le ballon et le point de contact`);
  }
});

test("frappes face caméra : le ballon file vers le joueur sans quitter l'image trop tôt", () => {
  for (const id of ["kick", "volley", "signature"]) { const S = HERO_SCENES[id], b = sceneAt(S, S.impact + 0.3).ball.p; assert.ok(b[2] > 3.5, id); assert.ok(Math.abs(b[0]) < 1.3, id); }
});
