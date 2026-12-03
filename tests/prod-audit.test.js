// Audit de mise en production (décembre 2026) : correctifs sur les livraisons T-004 à T-011.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ArenaRoom } from "../shared/rooms/arenaRoom.js";
import { createTournament, recordTournamentMatch } from "../shared/tournament.js";
import { quickPlayPlan } from "../src/ui/quickPlay.js";

const client = (id, extra = {}) => { const msgs = []; return { id, pseudo: id, guestId: "g" + id.padEnd(8, "0"), send: m => msgs.push(m), msgs, ...extra }; };

test("Arène : un match gagné aux tirs au but est enregistré W / L (pas D) côté serveur", async () => {
  let entries = null;
  const lobby = { onResults: async e => { entries = e; return []; }, closeRoom() {}, scheduleClose() {} };
  const room = new ArenaRoom({ code: "SO", opts: { halfSeconds: 60, tiebreak: "golden" }, lobby });
  const a = client("ana", { userId: "u-ana" }), b = client("ben", { userId: "u-ben" });
  room.join(a); room.handle("ana", { t: "a.slot", slot: 0 });
  room.join(b); room.handle("ben", { t: "a.slot", slot: 5 });
  room.handle("ana", { t: "a.start" });
  try {
    const ta = room.slots[0].team, tb = room.slots[5].team;
    assert.notEqual(ta, tb);
    room.sim.score = [1, 1];
    room.sim.shootout = { kicks: [], score: [4, 3], winner: tb };
    await room.end();
    const ea = entries.find(x => x.userId === "u-ana").entry, eb = entries.find(x => x.userId === "u-ben").entry;
    assert.equal(eb.result, "W"); assert.equal(ea.result, "L");
    assert.equal(ea.shootout, true);
  } finally { room.close(); }
});


test("Tournoi : modifier un quart invalide la demie ET la finale concernées (pas de champion périmé)", () => {
  let t = createTournament({ format: "cup8", teams: ["A", "B", "C", "D", "E", "F", "G", "H"] });
  t = recordTournamentMatch(t, "r0m0", 1, 0); // A
  t = recordTournamentMatch(t, "r0m1", 1, 0); // C
  t = recordTournamentMatch(t, "r0m2", 1, 0); // E
  t = recordTournamentMatch(t, "r0m3", 1, 0); // G
  t = recordTournamentMatch(t, "r1m0", 1, 0); // A
  t = recordTournamentMatch(t, "r1m1", 1, 0); // E
  t = recordTournamentMatch(t, "r2m0", 1, 0); // A champion
  assert.equal(t.champion, "A");
  t = recordTournamentMatch(t, "r0m0", 0, 1); // B bat A en quart
  assert.equal(t.rounds[1][0].a, "B"); assert.equal(t.rounds[1][0].winner, null);
  assert.equal(t.rounds[2][0].a, null); assert.equal(t.champion, null, "plus de champion tant que la demie n'est pas rejouée");
  assert.equal(t.rounds[1][1].winner, "E", "l'autre demie garde son résultat");
  // corriger un score sans changer le vainqueur ne touche pas l'aval
  t = recordTournamentMatch(t, "r1m0", 2, 0); t = recordTournamentMatch(t, "r2m0", 1, 0);
  t = recordTournamentMatch(t, "r0m3", 3, 0);
  assert.equal(t.champion, "B");
});

test("Tournoi : égalité départagée par le vainqueur choisi ; noms en double rendus uniques (BO3)", () => {
  let t = createTournament({ format: "cup4", teams: ["A", "B", "C", "D"] });
  t = recordTournamentMatch(t, "r0m0", 2, 2, 1);
  assert.equal(t.rounds[0][0].winner, "B");
  let s = createTournament({ format: "bo3", teams: ["Labo", "Labo"] });
  assert.deepEqual(s.teams, ["Labo", "Labo 2"]);
  s = recordTournamentMatch(s, "m1", 1, 0); s = recordTournamentMatch(s, "m2", 0, 1);
  assert.deepEqual(s.series.wins, [1, 1]); assert.equal(s.champion, null);
});

test("Tournoi → Arène : le départage « But en or » est bien transmis au salon", () => {
  const plan = quickPlayPlan({ mode: "arena", halfSeconds: 120, tiebreak: "golden" });
  assert.equal(plan.opts.tiebreak, "golden");
  assert.equal("tiebreak" in quickPlayPlan({ mode: "arena" }).opts, false, "partie rapide : inchangée");
});

test("Temps forts : horodatés à la minute de jeu (sans les pauses)", () => {
  const room = new ArenaRoom({ code: "HL", opts: { halfSeconds: 60 }, lobby: { closeRoom() {}, scheduleClose() {} } });
  room.join(client("ana")); room.handle("ana", { t: "a.slot", slot: 0 }); room.handle("ana", { t: "a.start" });
  try {
    const sim = room.sim; sim.time = 95; sim.playClock = 70;
    const ev = sim.event("GOAL", 0, { score: [1, 0] });
    assert.equal(ev.pc, 70); assert.equal(ev.t, 95);
  } finally { room.close(); }
});
