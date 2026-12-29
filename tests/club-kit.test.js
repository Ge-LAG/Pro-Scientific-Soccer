// Tenue du club : portée par l'équipe de l'hôte en partie privée ou solo, adversaire toujours distinct, valeurs contrôlées.
import test from "node:test";
import assert from "node:assert/strict";
import { Lobby } from "../shared/lobby.js";
import { sanitizeClub, colorGap, rivalColor, kitOf } from "../shared/club.js";
import { CLUB_COLORS, COLOR_UNLOCKS } from "../shared/data/content.js";

const open = (club, opts) => { const lobby = new Lobby({ closeDelayMs: 0 }), got = []; lobby.connect({ id: "a", pseudo: "Ada", guestId: "ada00000", club, send: m => got.push(m) }); lobby.handle("a", { t: "room.create", mode: "arena", opts }); const st = got.filter(m => m.t === "room.state").pop(); return { lobby, st, got }; };
const CLUB = { name: "Labo des Pinsons", colors: ["#FFD700", "#f0f0f0"], crest: "🔬" };

test("Arène privée : l'équipe de l'hôte porte son club", () => {
  const { lobby, st } = open(CLUB, { public: false }); assert.deepEqual(st.teams[0], { name: "Labo des Pinsons", color: "#FFD700", color2: "#f0f0f0", crest: "🔬" }); assert.equal(st.teams[1].name, "Labo Oméga"); lobby.shutdown();
});
test("Arène publique ou sans club : couleurs neutres", () => {
  for (const [c, o] of [[CLUB, { public: true }], [null, { public: false }]]) { const { lobby, st } = open(c, o); assert.equal(st.teams[0].name, "Labo Alpha"); assert.equal(st.teams[0].color, "#00F0FF"); lobby.shutdown(); }
});
test("le club suit l'hôte quand il change d'équipe au salon, pas quand un invité bouge", () => {
  const { lobby, got } = open(CLUB, { public: false }), last = () => got.filter(m => m.t === "room.state").pop().teams.map(x => x.name); lobby.handle("a", { t: "a.slot", slot: 7 }); assert.deepEqual(last(), ["Labo Oméga", "Labo des Pinsons"]);
  lobby.connect({ id: "b", pseudo: "Bob", guestId: "bob00000", club: { ...CLUB, name: "Autre" }, send() {} }); lobby.handle("b", { t: "room.join", code: got.find(m => m.t === "room.joined").code }); lobby.handle("b", { t: "a.slot", slot: 8 }); lobby.handle("b", { t: "a.slot", slot: 2 }); assert.deepEqual(last(), ["Labo Oméga", "Labo des Pinsons"]);
  lobby.handle("a", { t: "a.slot", slot: 3 }); assert.deepEqual(last(), ["Labo des Pinsons", "Labo Oméga"]); lobby.shutdown();
});
test("en ligne sans compte : l'invité annonce son club, contrôlé ; un compte garde celui du serveur", () => {
  const go = extra => { const lobby = new Lobby({ closeDelayMs: 0 }), got = []; lobby.connect({ id: "a", pseudo: "Ada", ...extra, send: m => got.push(m) }); lobby.handle("a", { t: "profile", club: { name: "<i>Labo X", colors: ["#39FF14", "rouge"], crest: "🔬" } }); lobby.handle("a", { t: "room.create", mode: "arena", opts: { public: false } }); lobby.shutdown(); return got.filter(m => m.t === "room.state").pop().teams[0]; };
  assert.deepEqual(go({ guestId: "ada00000" }), { name: "iLabo X", color: "#39FF14", color2: "#0A0A12", crest: "🔬" }); assert.equal(go({ userId: "u1", club: CLUB }).name, "Labo des Pinsons");
});
test("match immédiat : les équipes sont habillées dès le coup d'envoi", () => {
  const { lobby, got } = open(CLUB, { public: false, autostart: true, botLevel: "easy" }); const init = got.find(m => m.t === "a.init"); if (init) assert.equal(init.teams[0].color, "#FFD700"); else assert.equal(got.filter(m => m.t === "room.state").pop().teams[0].color, "#FFD700"); lobby.shutdown();
});
test("adversaire toujours distinct, quelle que soit la couleur du club", () => {
  for (const c of [...CLUB_COLORS, ...COLOR_UNLOCKS.map(u => u.color), "#ff10e0", "#000000", "#ffffff"]) { const o = rivalColor(c, "#FF00E5"); assert.ok(colorGap(c, o) > 260, `${c} / ${o} : ${Math.round(colorGap(c, o))}`); }
  assert.equal(rivalColor("#00F0FF", "#FF00E5"), "#FF00E5"); assert.equal(open({ ...CLUB, colors: ["#FF00E5", "#000000"] }, { public: false }).st.teams[1].color, "#FFD700");
});
test("valeurs piégées refusées", () => {
  const f = { name: "X", colors: ["#111111", "#222222"], crest: "🧬" };
  const c = sanitizeClub({ name: "<b>Labo</b>\u0007 trop long pour tenir dans le bandeau", colors: ["red", "#12345"], crest: "ABCDEF" }, f); assert.doesNotMatch(c.name, /[<>\u0007]/); assert.ok(c.name.length <= 24); assert.deepEqual(c.colors, f.colors); assert.equal(c.crest, "AB");
  assert.equal(sanitizeClub(null, f), f); assert.deepEqual(kitOf(f), { name: "X", color: "#111111", color2: "#222222", crest: "🧬" });
});

test("horloge du match : un appareil lent rattrape son retard, sans bond après une longue coupure ni après une pause", () => {
  const { lobby } = open(null, { public: false, autostart: true, botLevel: "easy" }); const room = [...lobby.rooms.values()][0]; if (room.phase !== "playing") room.start(); room.clearTimers();
  const play = (from, gaps) => { let n = 0, t = from; const step = room.step; room.step = () => { n++; }; room.clockAt = from; for (const g of gaps) room.pump(t += g); room.step = step; return n; };
  const rep = (n, g) => Array(n).fill(g);
  assert.ok(Math.abs(play(0, rep(300, 33)) - 297) <= 2, "rythme normal"); assert.ok(Math.abs(play(0, rep(100, 100)) - 300) <= 1, "10 images par seconde : même vitesse de jeu"); assert.equal(play(0, [5000]), 5, "longue coupure : 5 pas, pas 150");
  room.paused = true; assert.equal(play(0, rep(10, 100)), 0); room.paused = false; assert.ok(play(1000, [40]) <= 1); lobby.shutdown();
});
