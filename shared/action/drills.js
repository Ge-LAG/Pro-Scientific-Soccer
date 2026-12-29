// Déroulement des ateliers d'entraînement (60 s) : place les joueurs, sert les ballons, compte les points.
// Les joueurs inutiles sont « absents » (p.out) : ni affichés, ni simulés.
import { FIELD } from "./sim.js";
import { DRILL_BY_ID } from "../data/drills.js";
import { EUREKA_MAX } from "../data/signatures.js";

const FAR = 90;
const CAST = { green: [5], aerial: [5], dribble: [6, 7, 8], defense: [0, 9], signature: [5] };

export class Drill {
  constructor(sim, id, slot = 4) {
    this.sim = sim; this.def = DRILL_BY_ID[id]; this.id = id; this.slot = slot; this.score = 0; this.seen = sim.events.length; this.next = 0; this.lastSkill = -9; this.wasGoal = false;
    sim.single = true; sim.goalPause = 1.3; sim.phase = "play"; sim.phaseUntil = 0;
    const cast = new Set([slot, ...CAST[id]]);
    for (const p of sim.players) if (!cast.has(p.slot)) { p.out = true; p.x = FAR; p.z = FAR; p.vx = p.vz = 0; }
    this.setup();
  }
  get me() { return this.sim.players[this.slot]; }
  rnd(a, b) { return a + this.sim.rng() * (b - a); }
  put(p, x, z, facing) { Object.assign(p, { x, z, vx: 0, vz: 0, facing, body: facing, stunUntil: 0, diveUntil: 0, charging: false, charge: 0, sig: null, buf: null, airUntil: 0, kickCd: 0, feintedUntil: 0, tackleCd: 0 }); }
  ballTo(p) { const s = this.sim; Object.assign(s.ball, { x: p.x + Math.cos(p.facing) * 0.5, y: 0.11, z: p.z + Math.sin(p.facing) * 0.5, vx: 0, vy: 0, vz: 0, owner: p.slot, last: p.slot, prev: -1, curl: 0 }); }

  setup() {
    const s = this.sim, me = this.me; s.phase = "play"; s.pendingShot = null; s.pendingPass = null; s.flight = null; s.focus = null; s.after = null; s.setPiece = null; this.live = s.time; this.next = 0; this.passed = new Set();
    for (const p of s.players) if (p.out) { p.x = FAR; p.z = FAR; }
    const gk = s.players[5]; if (!gk.out) this.put(gk, FIELD.HX - 1, 0, Math.PI);
    me.stamina = 100; me.shootLock = this.id !== "aerial" && s.inputs[this.slot].shoot;
    if (this.id === "green") { const x = this.rnd(4, 12.5), z = this.rnd(-6.5, 6.5); this.put(me, x, z, Math.atan2(-z, FIELD.HX - x)); this.ballTo(me); }
    else if (this.id === "signature") { const x = this.rnd(0, 11), z = this.rnd(-7, 7); this.put(me, x, z, Math.atan2(-z, FIELD.HX - x)); this.ballTo(me); me.eureka = EUREKA_MAX; }
    else if (this.id === "aerial") { if (Math.abs(me.x - 13.5) > 3 || Math.abs(me.z) > 3.5) this.put(me, 13.5, 0, 0); this.cross(); }
    else if (this.id === "dribble") {
      this.put(me, -15, this.rnd(-3, 3), 0); this.ballTo(me); let x = -8.5;
      this.posts = [6, 7, 8].map(i => { const q = s.players[i]; const post = { slot: i, x, z: this.rnd(-3.5, 3.5) }; this.put(q, post.x, post.z, Math.PI); x += 7; return post; });
    } else if (this.id === "defense") {
      const a = s.players[9], z = this.rnd(-7, 7); this.put(me, -9, z * 0.4, 0); this.put(a, 5, z, Math.PI); this.ballTo(a); this.put(s.players[0], -FIELD.HX + 1, 0, 0);
    }
  }

  // centre : ballon levé depuis un couloir vers le joueur, à hauteur variable (volée ou tête)
  cross() {
    const s = this.sim, me = this.me, side = s.rng() < 0.5 ? -1 : 1, T = this.rnd(1.05, 1.35), h = this.rnd(0.9, 2);
    const x0 = this.rnd(11, 17), z0 = side * 11, tx = me.x + 0.5, tz = me.z;
    Object.assign(s.ball, { x: x0, y: 0.4, z: z0, vx: (tx - x0) / T, vz: (tz - z0) / T, vy: (h - 0.4 + 0.5 * 9.81 * T * T) / T, owner: -1, last: 3, prev: -1, curl: 0 });
    s.event("CROSS", this.slot);
  }

  add(n, how) { this.score = Math.min(this.def.max, this.score + n); this.sim.event("DRILL", this.slot, { score: this.score, add: n, how }); }
  again(delay) { if (!this.next) this.next = this.sim.time + delay; }

  // avant chaque pas de simulation : entrées des partenaires d'atelier
  before() {
    const s = this.sim, me = this.me; if (this.id !== "dribble") return;
    for (const post of this.posts) {
      const q = s.players[post.slot]; const own = s.ball.owner === this.slot; const d = Math.hypot(me.x - q.x, me.z - q.z);
      const chase = own && d < 4.5 && me.x < q.x + 0.8 && !this.passed.has(post.slot); const tx = chase ? me.x + 0.6 : post.x, tz = chase ? me.z : post.z + Math.sin(s.time * 1.3 + post.slot) * 1.4;
      const dx = tx - q.x, dz = tz - q.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, l) * (chase ? 0.8 : 0.45);
      s.setInput(post.slot, { mx: dx / l * k, mz: dz / l * k, aim: Math.PI, tackle: chase && d < 1.25 && s.rng() < 0.1 });
    }
  }

  // après chaque pas : points, reprise de l'exercice
  after() {
    const s = this.sim, me = this.me, t = s.time;
    for (const e of s.events.slice(this.seen)) {
      if (e.slot === this.slot && e.type === "SKILL" && e.ok) this.lastSkill = t;
      if (e.type === "GOAL" && e.team === me.team && e.slot === this.slot) {
        if (this.id === "green") this.add(this.shotPerfect ? 2 : 1, this.shotPerfect ? "perfect" : null);
        if (this.id === "aerial") this.add(["header", "volley", "bicycle"].includes(e.how) ? 2 : 1, e.how);
        if (this.id === "signature" && e.how === "signature") this.add(this.shotPerfect ? 2 : 1, this.shotPerfect ? "perfect" : null);
      }
      if (e.slot === this.slot && (e.type === "SHOT" || e.type === "SIG_KICK")) this.shotPerfect = e.timing === "perfect" || e.perfect === true;
      if (this.id === "defense" && e.slot === this.slot && (e.type === "TACKLE" || e.type === "INTERCEPT") && !this.next) { this.add(1); this.again(0.9); }
    }
    this.seen = s.events.length;
    if (s.phase === "ended") return;
    if (s.phase === "goal") { this.wasGoal = true; return; }
    if (this.wasGoal || s.phase === "kickoff" || s.phase === "setpiece") { this.wasGoal = false; this.setup(); return; }
    const b = s.ball, mine = b.owner === this.slot;
    if (this.id === "green" || this.id === "signature") { if (!mine && !this.next && !s.flight) this.again(b.owner >= 0 ? 0.6 : 1.9); }
    else if (this.id === "aerial") { if (!this.next && (b.owner === 5 || t - this.live > 3.6)) this.again(0.3); }
    else if (this.id === "dribble") {
      if (mine) for (const post of this.posts) { const q = s.players[post.slot]; if (!this.passed.has(post.slot) && me.x > q.x + 0.9) { this.passed.add(post.slot); if (t - this.lastSkill < 2.6) this.add(me.combo > 1 ? 2 : 1, me.combo > 1 ? "combo" : null); } }
      if (b.owner >= 0 && !mine) this.again(0.7); else if (me.x > 11 || t - this.live > 14) this.again(0.1);
    } else if (this.id === "defense") {
      if (mine && !this.next) { this.add(1); this.again(0.9); } else if (b.owner === 0 || t - this.live > 12) this.again(0.5);
    }
    if (this.next && t >= this.next) this.setup();
  }
}
