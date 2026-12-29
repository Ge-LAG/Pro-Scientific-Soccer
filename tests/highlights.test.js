// Temps forts : extraction des buts, plafond, ordre, fin de match.
import test from "node:test";
import assert from "node:assert/strict";
import { createHighlights, cutClip, CLIP } from "../src/three/highlights.js";

// instantanés réguliers (20 par seconde) ; phase(t) donne la phase du jeu
const feed = (hl, from, to, goals = [], phase = () => "play") => {
  const buf = []; let gi = 0;
  for (let i = Math.round(from * 20); i <= Math.round(to * 20); i++) { const t = i / 20; buf.push({ t, ph: phase(t) }); while (buf[0].t < t - 8) buf.shift(); while (gi < goals.length && goals[gi].t <= t) hl.goal(goals[gi++]); hl.push(buf); }
  return buf;
};

test("temps forts : fenêtre de 4 s avant à 1 s après le but", () => {
  const hl = createHighlights(); feed(hl, 0, 30, [{ t: 10, slot: 3 }]);
  assert.equal(hl.clips.length, 1); const c = hl.clips[0]; assert.equal(c.slot, 3); assert.equal(c.start, 6); assert.equal(c.end, 11);
  assert.ok(c.frames.every((f, i, l) => !i || f.t > l[i - 1].t)); assert.ok(c.frames.length <= (CLIP.before + CLIP.after) * 20 + 1);
});

test("temps forts : au plus 8 buts, les plus récents, dans l'ordre du match", () => {
  const goals = Array.from({ length: 11 }, (_, i) => ({ t: 10 + i * 9, slot: i % 10, n: i })); const hl = createHighlights(); feed(hl, 0, 120, goals);
  assert.deepEqual(hl.clips.map(c => c.n), [3, 4, 5, 6, 7, 8, 9, 10]);
});

test("temps forts : un but de la dernière seconde est gardé, une seule fois", () => {
  const hl = createHighlights(), buf = feed(hl, 0, 10.4, [{ t: 10, slot: 1 }]); assert.equal(hl.clips.length, 0);
  assert.equal(hl.finish(buf).length, 1); assert.equal(hl.finish(buf).length, 1); assert.equal(hl.clips[0].end, 10.4);
});

test("temps forts : l'extrait ne remonte pas sur le but précédent ni sur la mi-temps", () => {
  const f = Array.from({ length: 100 }, (_, i) => ({ t: i / 20, ph: i / 20 < 2 ? "goal" : i / 20 < 2.5 ? "kickoff" : "play" }));
  const c = cutClip(f, 4); assert.equal(c[0].t, 2); assert.ok(c.every(x => x.ph !== "goal"));
  assert.equal(cutClip([], 4).length, 0); const hl = createHighlights(); hl.goal({ t: 1 }); assert.equal(hl.finish([]).length, 0, "aucun instantané : pas d'extrait vide");
});
