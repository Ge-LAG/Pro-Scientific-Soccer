// ═══════════════════════════════════════════════════════════════
// Simulation de l'Arène 5v5 (mode Action) — autoritaire, 30 Hz.
// Repère : x = longueur [-20, 20] (l'équipe 0 attaque vers +x), z = largeur [-12, 12], y = hauteur.
// Arène fermée par des parois vitrées : le ballon rebondit, le jeu ne s'arrête jamais.
// Les 9 caractéristiques des scientifiques pilotent vitesse, contrôle, tirs, passes, tacles et arrêts.
// ═══════════════════════════════════════════════════════════════
import { makeRng } from "../rng.js";
import { getPlayer, getPowerUp, sanitizeLoadout, withStats, narrKey } from "../data/content.js";
import { modsOf, NEUTRAL } from "../data/builds.js";
import { getSignature, flightPos, signatureDuration, SIG_WINDUP, SIG_WINDOW, EUREKA_MAX } from "../data/signatures.js";

export const TICK_HZ = 30;
export const DT = 1 / TICK_HZ;
export const FIELD = { L: 40, W: 24, HX: 20, HZ: 12, GOAL_HW: 2.5, GOAL_H: 2.2, GOAL_D: 1.2, BOX_D: 6, BOX_HW: 6 };
const BALL_R = 0.11, PLAYER_R = 0.42, G = 9.81, POST_R = 0.06;
export const GOAL_PAUSE = 6.2; // s : célébration + ralenti côté client
export const PEN_D = 5.2;       // distance du point de penalty à la ligne de but
const FK_DIST = 4.5;            // distance imposée aux adversaires sur coup franc
export const CHARGE_TIME = 0.85; // s : durée de charge complète d'une frappe
export const SIG_RANGE = 25;     // m : distance maximale au but pour déclencher une frappe signature
const AFTER_TOUCH = 0.6;         // s : durée pendant laquelle le tireur peut encore brosser le ballon (effet Magnus)
const BUFFER = 0.45;             // s : une passe demandée juste avant la réception part en une touche
const BOT_EUREKA = 0.32;         // les bots remplissent leur jauge Eurêka trois fois moins vite : les coups d'éclat sont pour les humains
const COMBO_TIME = 2.2;          // s : délai pour enchaîner deux gestes techniques
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot;

// Positions de base (équipe 0, attaque vers +x) : gardien, défenseur, milieux, attaquant.
export const BASE = [{ x: -18.3, z: 0 }, { x: -12, z: 0 }, { x: -7, z: -6 }, { x: -7, z: 6 }, { x: -2.2, z: 0 }];
export const ROLES = ["gk", "def", "mid", "mid", "att"];

export const emptyInput = () => ({ mx: 0, mz: 0, aim: 0, sprint: false, shoot: false, pass: false, lob: false, tackle: false, press: false, pu: false, pu2: false, call: false, skill: false, ult: false, sa: null });

// Effet Arène d'un power-up actif du joueur (ou null). p.pus = [{ def, until, cd }] (sélection de 2).
export function activeFx(p, effect, sim) {
  for (const u of p.pus) if (u.until > sim.time && u.def.arena.effect === effect) return u.def.arena;
  return null;
}
// Multiplicateur d'équipe (vitesse, gardien…) : produit des auras actives de ce type.
export function teamMul(sim, team, kind) {
  let m = 1;
  for (const a of sim.auras) if (a.kind === kind && a.team === team && a.until > sim.time) m *= a.value;
  return m;
}

// Caractéristique effective (base + bonus actifs + fatigue).
export function statOf(p, key, sim) {
  let v = p.char.attributs[key] ?? 50;
  for (const u of p.pus) if (u.until > sim.time) v += u.def.buffs?.[key] || 0;
  for (const a of sim.auras) if (a.kind === "mind" && a.team === p.team && a.until > sim.time && (key === "Vision" || key === "Sang-froid")) v += a.value;
  for (const a of sim.slows) if (a.team !== p.team && a.until > sim.time && key === "Sang-froid") v -= 8;
  if (p.stamina < 40) v *= 0.82 + 0.18 * (p.stamina / 40);
  return clamp(v, 1, 99);
}

// Zone verte de la jauge de frappe : relâcher dedans donne une frappe parfaite. Le centre dépend de la distance au but
// (plus c'est loin, plus il faut charger), la largeur de la Finition, du Sang-froid et du talent.
export function sweetSpot(p, sim) {
  const m = p.mods || NEUTRAL, d = hyp((p.team === 0 ? FIELD.HX : -FIELD.HX) - p.x, p.z);
  const w = (0.05 + (statOf(p, "Finition", sim) + statOf(p, "Sang-froid", sim)) / 198 * 0.06) * m.green;
  return { c: clamp(0.36 + d / 26 * 0.44, 0.4, 0.82), w };
}
// Qualité d'une frappe relâchée à la charge `c` : "perfect", "good" ou null
export const timingOf = (sweet, c) => { const e = Math.abs(c - sweet.c); return e <= sweet.w ? "perfect" : e <= sweet.w * 2.3 ? "good" : null; };

export function maxSpeed(p, sim) {
  const vit = statOf(p, "Vitesse", sim);
  let s = 4.6 + vit / 99 * 3.0;
  for (const e of SPEED_FX) { const a = activeFx(p, e, sim); if (a) s *= a.value || 1.1; }
  s *= teamMul(sim, p.team, "speed");
  if (sim.ball.owner === p.slot) s *= 0.86 + statOf(p, "Dribble", sim) / 99 * 0.12;
  for (const a of sim.slows) if (a.team !== p.team && a.until > sim.time && hyp(a.x - p.x, a.z - p.z) < a.radius) s *= a.value;
  const mo = p.mods || NEUTRAL; s *= mo.speed;
  if (p.charging && sim.ball.owner === p.slot) s *= 0.88;     // on ralentit pour armer sa frappe
  if (sim.focus && sim.focus.until > sim.time && sim.focus.slot !== p.slot) s *= 0.3; // frappe signature adverse ou amie : le temps se suspend
  if (p.boostUntil > sim.time) s *= 1.18;
  if (p.feintedUntil > sim.time) s *= 0.45;       // mis dans le vent par une feinte / un petit pont
  if (p.spinUntil > sim.time) s *= 0.7;           // roulette en cours
  if (p.pressedUntil > sim.time && sim.ball.owner === p.slot) s *= 0.9 + statOf(p, "Force", sim) / 99 * 0.08; // porteur harcelé (la Force aide à protéger le ballon)
  return s;
}

const SPEED_FX = ["speedBoost", "ballGlue", "freeSprint"];

// Intégration du déplacement d'un joueur (partagée avec la prédiction côté client).
export function stepMovement(p, input, sim, dt = DT) {
  const stunned = p.stunUntil > sim.time;
  let mx = input.mx || 0, mz = input.mz || 0;
  const m = hyp(mx, mz); if (m > 1) { mx /= m; mz /= m; }
  const canSprint = input.sprint && p.stamina > 8 && !stunned && m > 0.1;
  let vmax = maxSpeed(p, sim) * (canSprint ? 1.35 : 1) * (stunned ? 0.25 : 1);
  const mo = p.mods || NEUTRAL;
  if (p.diveUntil > sim.time || p.sig) vmax = 0; // plongeon : trajectoire propre ; frappe signature : immobile
  if (p.airUntil > sim.time) vmax *= 0.45;       // en l'air (tête, volée, retourné)
  const dashing = p.dashUntil > sim.time; // élan d'un power-up « dash » : on conserve la vitesse
  const acc = (16 + statOf(p, "Vitesse", sim) / 99 * 10) * (stunned ? 0.3 : 1) * mo.accel;
  const tvx = mx * vmax, tvz = mz * vmax;
  const dvx = tvx - p.vx, dvz = tvz - p.vz, dv = hyp(dvx, dvz);
  if (dashing && p.diveUntil <= sim.time) { p.vx *= 0.985; p.vz *= 0.985; }
  else if (p.diveUntil <= sim.time) {
    if (dv <= acc * dt) { p.vx = tvx; p.vz = tvz; } else { p.vx += dvx / dv * acc * dt; p.vz += dvz / dv * acc * dt; }
  } else { p.vx *= 0.9; p.vz *= 0.9; }
  p.x += p.vx * dt; p.z += p.vz * dt;
  const sp = hyp(p.vx, p.vz);
  if (sp > 0.3) p.facing = Math.atan2(p.vz, p.vx);
  else if (input.aimFace) p.facing = input.aim;
  // endurance
  const free = !!(activeFx(p, "noStaminaDrain", sim) || activeFx(p, "freeSprint", sim));
  if (canSprint && sp > 1 && !free) p.stamina = Math.max(0, p.stamina - dt * 10 * mo.stamUse * (1.3 - statOf(p, "Endurance", sim) / 99 * 0.6));
  else p.stamina = Math.min(100, p.stamina + dt * (sp < 1 ? 6 : 3.2) * (0.6 + p.char.attributs.Endurance / 99 * 0.6));
  p.sprinting = canSprint && sp > 1;
  // bornes : parois (le gardien peut entrer dans sa cage)
  const lim = FIELD.HX - PLAYER_R;
  const inMouth = Math.abs(p.z) < FIELD.GOAL_HW - PLAYER_R;
  p.x = clamp(p.x, inMouth ? -FIELD.HX - FIELD.GOAL_D + PLAYER_R : -lim, inMouth ? FIELD.HX + FIELD.GOAL_D - PLAYER_R : lim);
  p.z = clamp(p.z, -FIELD.HZ + PLAYER_R, FIELD.HZ - PLAYER_R);
}

export class ArenaSim {
  /**
   * @param {{ slots: {charId:string, name?:string, human?:boolean, loadout?:string[], build?:object}[10], seed?:number, halfSeconds?:number }} o
   * slots 0-4 : équipe 0 (0 = gardien) ; slots 5-9 : équipe 1 (5 = gardien).
   */
  constructor(o) {
    this.rng = makeRng(o.seed ?? 7);
    this.halfSeconds = o.halfSeconds || 180;
    this.time = 0; this.tick = 0; this.half = 1; this.playClock = 0;
    this.phase = "kickoff"; this.phaseUntil = 2.5;
    this.score = [0, 0];
    this.events = []; this.auras = []; this.slows = [];
    this.players = o.slots.map((s, slot) => this.makePlayer(slot, s));
    this.inputs = this.players.map(() => emptyInput());
    this.ball = { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, owner: -1, last: -1, prev: -1, curl: 0, holdSince: 0 };
    this.stats = this.players.map(() => ({ goals: 0, assists: 0, shots: 0, onTarget: 0, saves: 0, tackles: 0, passes: 0, passesOk: 0, fouls: 0, powerups: 0, touches: 0, perfect: 0, aerial: 0, skills: 0, combo: 0, signatures: 0, steals: 0 }));
    this.focus = null; this.flight = null; this.after = null; this.gkTouch = 0;
    this.kickoff(0);
  }

  // jauge Eurêka : se remplit avec les belles actions, finance la frappe signature
  gain(p, v) {
    if (this.phase === "ended" || p.sig) return;
    const was = p.eureka; p.eureka = clamp(p.eureka + v * (p.mods || NEUTRAL).eureka * (p.human ? 1 : BOT_EUREKA), 0, EUREKA_MAX);
    if (was < EUREKA_MAX && p.eureka >= EUREKA_MAX) this.event("EUREKA", p.slot);
  }

  makePlayer(slot, s) {
    const base = getPlayer(s.charId);
    if (!base) throw new Error("Personnage inconnu : " + s.charId);
    const char = withStats(base, s.stats); // répartition du joueur (sinon profil par défaut)
    const team = slot < 5 ? 0 : 1; const role = ROLES[slot % 5];
    const p = {
      slot, team, role, char, name: s.name || char.nom, human: !!s.human,
      x: 0, z: 0, vx: 0, vz: 0, facing: team === 0 ? 0 : Math.PI, stamina: 100, sprinting: false,
      charge: 0, charging: false, kickCd: 0, tackleCd: 0, stunUntil: 0, diveUntil: 0, diveDir: 0, action: "", actionUntil: 0,
      boostUntil: 0, dashUntil: 0, protectedUntil: 0, holdUntil: 0, callUntil: 0, skillCd: 0,
      dodgeUntil: 0, dodge: 0, feintedUntil: 0, spinUntil: 0, pressCd: 0, pressedUntil: 0, pressing: false,
      mods: modsOf(s.build), build: s.build || null, eureka: 0, sig: null, sweet: null, airUntil: 0, touchPh: 0, looseCd: 0,
      shootT: -9, shootWas: false, buf: null, combo: 0, comboUntil: 0, chainAt: 0, lastMove: "",
      // sélection de 2 power-ups (chacun avec sa durée et sa recharge)
      pus: sanitizeLoadout(char.id, s.loadout).map(id => ({ def: getPowerUp(id), until: 0, cd: 0 })),
    };
    p.fx = sim => { for (const u of p.pus) if (u.until > sim.time) return u.def.arena.effect; return null; }; // premier effet actif
    return p;
  }

  setSlot(slot, s) { // un humain remplace un bot (ou l'inverse) en conservant la position
    const old = this.players[slot];
    const np = this.makePlayer(slot, { loadout: old.pus.map(u => u.def.id), stats: old.char.custom ? old.char.attributs : undefined, build: old.build, ...s });
    for (const k of ["x", "z", "vx", "vz", "facing", "stamina", "eureka"]) np[k] = old[k];
    if (old.char.id === np.char.id) for (const u of np.pus) { const o = old.pus.find(x => x.def.id === u.def.id); if (o) { u.until = o.until; u.cd = o.cd; } }
    this.players[slot] = np; this.inputs[slot] = emptyInput();
  }

  // changement de joueur contrôlé : seul le pilote change (humain ↔ bot), l'état de jeu est conservé
  setControl(slot, human, name) {
    const p = this.players[slot]; if (!p) return;
    p.human = !!human; p.name = name || p.char.nom;
    p.charging = false; p.charge = 0; p.buf = null; p.shootWas = false;
    this.inputs[slot] = emptyInput();
  }

  basePos(p) { const b = BASE[p.slot % 5]; return p.team === 0 ? { x: b.x, z: b.z } : { x: -b.x, z: -b.z }; }
  goalX(team) { return team === 0 ? FIELD.HX : -FIELD.HX; }       // but attaqué
  ownGoalX(team) { return team === 0 ? -FIELD.HX : FIELD.HX; }
  isKeeper(p) { return p.slot % 5 === 0; }
  inOwnBox(p) { const gx = this.ownGoalX(p.team); return Math.abs(p.x - gx) < FIELD.BOX_D + 0.5 && Math.abs(p.z) < FIELD.BOX_HW + 0.5; }
  owner() { return this.ball.owner >= 0 ? this.players[this.ball.owner] : null; }

  event(type, slot = -1, extra = {}, narrCat = null) {
    const p = slot >= 0 ? this.players[slot] : null;
    const ev = { id: this.events.length, t: Math.round(this.time * 10) / 10, type, slot, team: p ? p.team : -1, ...extra };
    if (narrCat && p) ev.n = narrKey(narrCat, p.char.domaine, this.rng);
    this.events.push(ev);
    return ev;
  }

  kickoff(team) {
    for (const p of this.players) {
      const b = this.basePos(p); p.x = b.x; p.z = b.z; p.vx = p.vz = 0; p.charge = 0; p.charging = false; p.stunUntil = 0; p.diveUntil = 0; p.sig = null; p.buf = null; p.airUntil = 0; p.combo = 0;
      p.facing = p.body = p.team === 0 ? 0 : Math.PI;
    }
    this.focus = null; this.flight = null; this.after = null;
    const taker = this.players[team * 5 + 4];
    taker.x = team === 0 ? -0.6 : 0.6; taker.z = 0;
    Object.assign(this.ball, { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, owner: taker.slot, last: taker.slot, prev: -1, curl: 0 });
    this.phase = "kickoff"; this.phaseUntil = this.time + 2;
  }

  setInput(slot, input) { if (slot >= 0 && slot < 10) this.inputs[slot] = { ...emptyInput(), ...input }; }

  // ── Boucle principale ────────────────────────────────────
  step() {
    if (this.phase === "ended") return false;
    this.tick++; this.time = this.tick * DT;
    this.auras = this.auras.filter(a => a.until > this.time); this.slows = this.slows.filter(a => a.until > this.time);

    if (this.phase === "setpiece" && this.time >= this.setPiece.until) this.autoTakeSetPiece();
    if (this.phase === "goal" || this.phase === "halftime") {
      for (const p of this.players) { p.vx *= 0.9; p.vz *= 0.9; p.x += p.vx * DT; p.z += p.vz * DT; }
      if (this.time >= this.phaseUntil) {
        if (this.phase === "halftime") { this.half = 2; this.event("SECOND_HALF"); }
        this.kickoff(this.pendingKick ?? 0);
      }
      return true;
    }
    if (this.playTime() >= this.halfSeconds * this.half) {
      if (this.half === 1 && !this.single) { this.phase = "halftime"; this.phaseUntil = this.time + 5; this.pendingKick = 1; this.event("HALFTIME"); return true; }
      this.finish(); return false;
    }
    // le jeu démarre à la fin du compte à rebours ou dès que le porteur touche le ballon
    if (this.phase === "kickoff" && (this.time >= this.phaseUntil || (this.owner() && this.owner().human && (this.inputs[this.ball.owner].shoot || this.inputs[this.ball.owner].pass)))) this.phase = "play";

    for (const p of this.players) if (!p.out) this.stepPlayer(p, this.inputs[p.slot]); // p.out : absent (ateliers)
    this.collidePlayers();
    if (this.phase === "setpiece") this.holdSetPiece();
    this.stepBall();
    if (this.phase === "play") this.checkFirewalls();
    if (this.phase === "play") { this.playClock += DT; for (const p of this.players) this.gain(p, 0.3 * DT); }
    return true;
  }

  playTime() { return this.playClock; }
  clock() { return Math.max(0, this.halfSeconds * this.half - this.playTime()); }

  stepPlayer(p, inp) {
    const t = this.time;
    if (p.kickCd > 0) p.kickCd -= DT;
    if (p.tackleCd > 0) p.tackleCd -= DT;
    const frozen = this.phase === "kickoff" && this.ball.owner !== p.slot; // seuls les joueurs du coup d'envoi bougent librement
    // pressing : on harcèle le porteur adverse (poursuite automatique, récupérations plus propres mais moins sûres)
    const o = this.owner(); let mv = frozen ? { ...inp, mx: inp.mx * 0.6, mz: inp.mz * 0.6 } : inp;
    p.pressing = false;
    if (inp.press && o && o.team !== p.team && this.phase === "play" && !(this.isKeeper(p) && this.inOwnBox(p))) {
      const d = hyp(o.x - p.x, o.z - p.z);
      if (d < 14) {
        const tx = o.x + o.vx * 0.25 - p.x, tz = o.z + o.vz * 0.25 - p.z, dl = hyp(tx, tz) || 1;
        const has = hyp(inp.mx, inp.mz) > 0.2;
        mv = { ...inp, mx: has ? (inp.mx + tx / dl) / 2 : tx / dl, mz: has ? (inp.mz + tz / dl) / 2 : tz / dl };
        p.pressing = true;
        if (d < 1.4) o.pressedUntil = t + 0.15;
        if (d < 1.25 && p.pressCd <= t && p.stunUntil <= t && p.feintedUntil <= t) this.pressSteal(p, o);
      }
    }
    stepMovement(p, mv, this);
    // orientation du corps, un peu en retard sur la course : pousser le stick de côté puis presser « geste » reste un geste de côté
    p.body = Number.isFinite(p.body) ? p.body + Math.atan2(Math.sin(p.facing - p.body), Math.cos(p.facing - p.body)) * 0.16 : p.facing;
    if (p.pressing && hyp(p.vx, p.vz) > 1) p.stamina = Math.max(0, p.stamina - DT * 2.2 * (1.25 - statOf(p, "Endurance", this) / 99 * 0.6)); // le pressing fatigue
    if (this.phase === "kickoff") { // rester dans son camp (et hors du rond central pour l'équipe qui ne donne pas le coup d'envoi)
      if (p.team === 0) p.x = Math.min(p.x, p.slot === this.ball.owner ? 0 : -0.5); else p.x = Math.max(p.x, p.slot === this.ball.owner ? 0 : 0.5);
      const kicking = this.ball.owner >= 0 && this.players[this.ball.owner].team === p.team;
      const r = Math.hypot(p.x, p.z);
      if (!kicking && r < 3.2) { const k = 3.2 / (r || 1); p.x = r ? p.x * k : (p.team === 0 ? -3.2 : 3.2); p.z *= k; }
    }
    if (this.phase === "setpiece" && !this.setPieceMove(p, inp)) return; // coup de pied arrêté : tireur immobile, autres limités
    const press = inp.shoot && !p.shootWas; p.shootWas = !!inp.shoot; if (press) p.shootT = t;
    if (p.sig) { this.stepSignature(p, press, inp); return; } // frappe signature en cours d'armement
    if (inp.pu) this.activatePowerUp(p, 0);
    if (inp.pu2) this.activatePowerUp(p, 1);
    if (inp.ult && this.startSignature(p, inp)) return;
    if (inp.call && this.ball.owner !== p.slot && p.callUntil <= t) { p.callUntil = t + 1.6; this.event("CALL", p.slot); } // appel de balle
    const own = this.ball.owner === p.slot;
    const aim = this.phase === "setpiece" && this.setPiece?.taker === p.slot ? p.facing : inp.aim; // coup de pied arrêté : direction choisie
    // tir chargé : on charge tant que le bouton est maintenu, on frappe au relâchement
    if (p.shootLock && !inp.shoot) p.shootLock = false; // la touche de tir doit être relâchée après une récupération
    const disarm = () => { p.charging = false; p.charge = 0; p.shootLock = !!inp.shoot; };
    if (own && inp.shoot && p.kickCd <= 0 && !p.shootLock) { if (!p.charging) p.sweet = sweetSpot(p, this); p.charging = true; p.charge = Math.min(1, p.charge + DT / CHARGE_TIME); }
    else if (own && p.charging && !inp.shoot) { const c = p.charge, sw = p.sweet || sweetSpot(p, this); p.charging = false; p.charge = 0; this.shoot(p, aim, c, { timing: timingOf(sw, c), over: Math.max(0, c - sw.c - sw.w * 2.3) }); }
    else if (!own) { p.charging = false; p.charge = 0; }
    if (p.charging && this.ball.owner === p.slot) {
      // pendant la charge : lob = piqué, passe = passe à la place, geste = feinte de frappe, tacle = annuler
      if (inp.lob && this.phase !== "setpiece") { disarm(); this.chip(p, aim); }
      else if (inp.pass) { disarm(); this.pass(p, aim, false); }
      else if (inp.skill && this.phase !== "setpiece" && p.stunUntil <= t) { disarm(); this.fakeShot(p, inp); }
      else if (inp.tackle) disarm();
    } else if (own && this.ball.owner === p.slot && p.kickCd <= 0) {
      const buf = p.buf && p.buf.until > t ? p.buf : null; p.buf = null;
      if (inp.pass || inp.lob) this.pass(p, aim, inp.lob);
      else if (buf && this.phase === "play") { this.gain(p, 2); this.pass(p, buf.aim, buf.lob, true); } // jeu en une touche
    } else if (!own && (inp.pass || inp.lob) && this.phase === "play" && (this.ball.owner < 0 || this.players[this.ball.owner].team === p.team)) p.buf = { until: t + BUFFER, aim, lob: !!inp.lob };
    const chain = p.comboUntil > t && p.combo > 0 && p.combo < 5 && t >= p.chainAt; // enchaînement : pas d'attente entre deux gestes réussis
    if (inp.skill && !p.charging && !p.shootLock && (p.skillCd <= t || chain) && p.stunUntil <= t && this.phase !== "setpiece") this.skillMove(p, inp, p.body);
    if (inp.tackle && !own && !p.shootLock) {
      if (this.isKeeper(p) && this.inOwnBox(p)) this.dive(p, inp);
      else if (p.tackleCd <= 0 && p.stunUntil <= t && this.phase !== "setpiece") this.tackle(p, inp);
    }
    if (p.action && p.actionUntil <= t) p.action = "";
  }

  collidePlayers() {
    const ps = this.players;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j]; const dx = b.x - a.x, dz = b.z - a.z; const d = hyp(dx, dz); const min = PLAYER_R * 2;
      if (d < min && d > 1e-4) {
        const push = (min - d) / 2; const nx = dx / d, nz = dz / d;
        const fa = statOf(a, "Force", this), fb = statOf(b, "Force", this); const wa = fb / (fa + fb), wb = fa / (fa + fb);
        a.x -= nx * push * 2 * wa; a.z -= nz * push * 2 * wa; b.x += nx * push * 2 * wb; b.z += nz * push * 2 * wb;
      }
    }
  }

  // ── Ballon ────────────────────────────────────────────────
  stepBall() {
    const b = this.ball; const o = this.owner();
    if (o) {
      // conduite de balle : le ballon reste devant le pied du porteur
      // conduite par petites touches : plus on court vite et moins on dribble bien, plus le ballon s'éloigne (et plus il est prenable)
      const run = hyp(o.vx, o.vz), q = statOf(o, "Dribble", this) / 99, glue = activeFx(o, "ballGlue", this);
      o.touchPh = (o.touchPh + run * DT / (o.sprinting ? 2.7 : 1.5)) % 1;
      const push = glue || o.sig ? 0 : Math.sin(Math.PI * Math.pow(o.touchPh, 0.7)) * Math.min(1, run / 4) * (o.sprinting ? 0.26 + 0.4 * (1 - q) : 0.12);
      const off = (glue ? 0.4 : 0.44) + push;
      if (push > 0.24 && this.phase === "play" && this.looseSteal(o)) return;
      const tx = o.x + Math.cos(o.facing) * off, tz = o.z + Math.sin(o.facing) * off;
      b.vx = (tx - b.x) / DT * 0.6 + o.vx * 0.4; b.vz = (tz - b.z) / DT * 0.6 + o.vz * 0.4; b.vy = 0;
      b.x += (tx - b.x) * 0.6; b.z += (tz - b.z) * 0.6; b.y = BALL_R;
      if (this.isKeeper(o) && this.inOwnBox(o) && o.holdUntil > this.time) { b.y = 1.0; }
      if (o.sig) b.y = BALL_R + Math.min(1, (this.time - o.sig.t0) / 0.5) * 0.95; // le ballon lévite pendant l'armement
      return;
    }
    if (this.flight) { this.stepFlight(); return; }
    // vol libre
    const px = b.x, pz = b.z, py = b.y;
    this.applyMagnets();
    const sp0 = hyp(b.vx, b.vy, b.vz); if (sp0 > 40) { b.vx *= 40 / sp0; b.vy *= 40 / sp0; b.vz *= 40 / sp0; }
    b.vy -= G * DT;
    if (this.after) this.afterTouch();
    if (b.curl) { const sp = hyp(b.vx, b.vz) || 1; b.vx += -b.vz / sp * b.curl * DT; b.vz += b.vx / sp * b.curl * DT; b.curl *= 0.97; }
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (b.y < BALL_R) {
      b.y = BALL_R;
      if (b.vy < -1.5) { b.vy = -b.vy * 0.5; this.bounceEvt(Math.abs(b.vy)); } else b.vy = 0;
      const f = Math.exp(-0.9 * DT); b.vx *= f; b.vz *= f; // roulement
      if (hyp(b.vx, b.vz) < 0.05) { b.vx = 0; b.vz = 0; }
    } else { const f = Math.exp(-0.08 * DT); b.vx *= f; b.vz *= f; }
    this.ballWalls(px, py, pz);
    if (this.phase === "ended" || this.phase === "goal") return;
    this.touchBall(px, pz);
    if (this.ball.owner >= 0) return;
    this.checkGoal(px);
  }

  // power-up « aimant » : un ballon libre à portée est attiré vers le joueur
  applyMagnets() {
    const b = this.ball; if (b.y > 1.6) return;
    for (const p of this.players) {
      const m = activeFx(p, "magnet", this); if (!m) continue;
      const dx = p.x - b.x, dz = p.z - b.z, d = hyp(dx, dz);
      if (d > (m.radius || 5) || d < 0.3) continue;
      const k = 16 * DT * (1 - d / (m.radius || 5) * 0.5);
      b.vx += dx / d * k; b.vz += dz / d * k;
    }
  }

  bounceEvt(v) { if (v > 2.5 && this.rng() < 0.5) this.events.push({ id: this.events.length, t: this.time, type: "BOUNCE", slot: -1, v: Math.round(v) }); }

  ballWalls(px, py, pz) {
    const b = this.ball; const HX = FIELD.HX, HZ = FIELD.HZ;
    // montants et barre transversale
    for (const gx of [-HX, HX]) {
      const crossed = (px - gx) * (b.x - gx) <= 0 || Math.abs(b.x - gx) < BALL_R + POST_R;
      if (!crossed) continue;
      for (const pzPost of [-FIELD.GOAL_HW, FIELD.GOAL_HW]) {
        if (Math.abs(b.z - pzPost) < BALL_R + POST_R && b.y < FIELD.GOAL_H + BALL_R) {
          b.vx = -b.vx * 0.75; b.vz += (b.z - pzPost) * 8; b.x = px; this.event("POST", this.ball.last); return;
        }
      }
      if (Math.abs(b.z) < FIELD.GOAL_HW && Math.abs(b.y - FIELD.GOAL_H) < BALL_R + POST_R) {
        b.vx = -b.vx * 0.6; b.vy = -Math.abs(b.vy) * 0.5 - 1; b.x = px; this.event("POST", this.ball.last, { bar: true }); return;
      }
    }
    const inMouth = Math.abs(b.z) < FIELD.GOAL_HW - BALL_R && b.y < FIELD.GOAL_H - BALL_R;
    if (!inMouth) {
      if (b.x > HX - BALL_R && px <= HX - BALL_R + 0.3) { b.x = HX - BALL_R; b.vx = -Math.abs(b.vx) * 0.7; this.bounceEvt(Math.abs(b.vx)); }
      if (b.x < -HX + BALL_R && px >= -HX + BALL_R - 0.3) { b.x = -HX + BALL_R; b.vx = Math.abs(b.vx) * 0.7; this.bounceEvt(Math.abs(b.vx)); }
    }
    if (b.z > HZ - BALL_R) { b.z = HZ - BALL_R; b.vz = -Math.abs(b.vz) * 0.7; this.bounceEvt(Math.abs(b.vz)); }
    if (b.z < -HZ + BALL_R) { b.z = -HZ + BALL_R; b.vz = Math.abs(b.vz) * 0.7; this.bounceEvt(Math.abs(b.vz)); }
    if (b.y > 8) { b.y = 8; b.vy = -Math.abs(b.vy) * 0.3; } // filet de toit de la cage vitrée
    // fond de filet
    for (const gx of [-HX, HX]) {
      const s = Math.sign(gx);
      if (s * b.x > HX + FIELD.GOAL_D - BALL_R) { b.x = gx + s * (FIELD.GOAL_D - BALL_R); b.vx = -b.vx * 0.15; b.vz *= 0.3; }
      if (s * b.x > HX && Math.abs(b.z) > FIELD.GOAL_HW - BALL_R) { b.z = Math.sign(b.z) * (FIELD.GOAL_HW - BALL_R); b.vz = -b.vz * 0.2; }
      if (s * b.x > HX && b.y > FIELD.GOAL_H - BALL_R) { b.y = FIELD.GOAL_H - BALL_R; b.vy = -Math.abs(b.vy) * 0.2; }
    }
  }

  checkGoal(px) {
    const b = this.ball;
    for (const team of [0, 1]) {
      const gx = this.goalX(team); const s = Math.sign(gx);
      if (s * px <= FIELD.HX && s * b.x > FIELD.HX && Math.abs(b.z) < FIELD.GOAL_HW && b.y < FIELD.GOAL_H) return this.goal(team);
    }
  }

  goal(team) {
    this.score[team]++;
    const last = this.ball.last >= 0 ? this.players[this.ball.last] : null;
    const scorer = last && last.team === team ? last : null;
    let assist = -1;
    if (scorer) {
      this.stats[scorer.slot].goals++;
      const prev = this.ball.prev >= 0 ? this.players[this.ball.prev] : null;
      if (prev && prev.team === team && prev.slot !== scorer.slot && this.time - (this.ball.prevT || 0) < 8) { assist = prev.slot; this.stats[assist].assists++; }
    }
    this.event("GOAL", scorer ? scorer.slot : -1, { team, own: !scorer, assist, score: [...this.score], how: scorer ? this.howGoal(scorer) : null }, scorer ? "but_marque" : null);
    if (scorer) this.gain(scorer, 18); if (assist >= 0) this.gain(this.players[assist], 14);
    this.focus = null; this.flight = null; this.after = null;
    this.phase = "goal"; this.phaseUntil = this.time + (this.goalPause ?? GOAL_PAUSE); this.pendingKick = 1 - team;
  }

  // comment le but a été marqué (affichage, missions) : signature, retourné, tête, volée, piqué, frappe parfaite…
  howGoal(scorer) { const ps = this.pendingShot; if (!ps || ps.from !== scorer.slot) return null; return ps.sig ? "signature" : ps.kind || (ps.timing === "perfect" ? "perfect" : ps.brushed ? "curl" : null); }

  // prise de balle / déviation au contact d'un joueur
  touchBall(px = this.ball.x, pz = this.ball.z) {
    const b = this.ball; let best = null;
    const sx = b.x - px, sz = b.z - pz, sl = sx * sx + sz * sz || 1e-9;
    if (this.phase === "play" && this.airPlay(px, pz, sx, sz, sl)) return; // reprise, volée, tête ou retourné demandés
    const lastTeam = b.last >= 0 ? this.players[b.last].team : -1;
    for (const p of this.players) {
      if ((p.stunUntil > this.time && p.diveUntil <= this.time) || p.kickCd > 0.12) continue;
      // distance au segment parcouru par le ballon pendant le tick (tirs rapides)
      const t = clamp(((p.x - px) * sx + (p.z - pz) * sz) / sl, 0, 1);
      const d = hyp(p.x - (px + sx * t), p.z - (pz + sz * t));
      const keeperHands = this.isKeeper(p) && this.inOwnBox(p);
      const wall = keeperHands ? teamMul(this, p.team, "keeper") : 1; // power-up « mur » : allonge du gardien
      const reachH = keeperHands ? (p.diveUntil > this.time ? 2.4 : 2.1) * Math.min(1.25, wall) : lastTeam === p.team ? 1.4 : 0.9; // amorti de la poitrine sur un ballon de son équipe
      if (b.y > reachH) continue;
      const ctrl = 0.5 + statOf(p, "Dribble", this) / 99 * 0.25 + statOf(p, "Réflexes", this) / 99 * (keeperHands ? 0.55 : 0.12) + (keeperHands ? 0.25 : 0) + (p.diveUntil > this.time ? 0.9 : 0) + (wall - 1) * 0.9 + (keeperHands ? 0 : (p.mods || NEUTRAL).ctrl);
      if (d < ctrl && (!best || d < best.d)) best = { p, d, keeperHands };
    }
    if (!best) return;
    const p = best.p; const rel = hyp(b.vx - p.vx, b.vz - p.vz);
    // gardien face à un tir : une seule tentative d'arrêt par tir (Réflexes, vitesse, placement, plongeon)
    if (best.keeperHands && this.pendingShot && this.pendingShot.team !== p.team && rel > 9) {
      const ps = this.pendingShot; ps.tried = ps.tried || {};
      if (ps.tried[p.slot] === false) return;           // déjà battu sur ce tir
      if (ps.tried[p.slot] === undefined) {
        const R = statOf(p, "Réflexes", this); const diving = p.diveUntil > this.time;
        const reach = diving ? 2.1 : 1.0;
        const wall = teamMul(this, p.team, "keeper"); const curling = Math.abs(b.curl) > 3 && ps.curl;
        const pSave = clamp(1.03 - (rel - 12) / 26 * 0.5 - (best.d / reach) * 0.35 + (R - 60) / 100 * 0.6 + (diving ? 0.1 : 0) - (b.y > 1.6 ? 0.1 : 0) + (wall - 1) * 0.6 - (curling || ps.brushed ? 0.12 : 0) - (ps.timing === "perfect" ? 0.11 : 0) - (ps.kind === "bicycle" ? 0.12 : ps.kind === "volley" ? 0.06 : 0) - (ps.penalty ? 0.3 : 0), 0.08, 0.95);
        ps.tried[p.slot] = this.rng() < pSave; ps.close = !ps.tried[p.slot];
        if (!ps.tried[p.slot]) { this.event("BEATEN", p.slot); return; }
      }
    }
    const limit = best.keeperHands ? 16 + statOf(p, "Réflexes", this) / 99 * 12 : 9 + statOf(p, "Dribble", this) / 99 * 7;
    const shotOnGoal = this.pendingShot && this.pendingShot.team !== p.team && this.time - this.pendingShot.t < 2.5;
    if (rel < limit) {
      if (best.keeperHands && shotOnGoal) { this.stats[p.slot].saves++; this.gain(p, 11); this.event("SAVE", p.slot, { catch: true }, "arret"); }
      else if (shotOnGoal && p.team !== this.pendingShot.team) this.event("BLOCK", p.slot);
      if (!best.keeperHands && b.y > 0.55) { p.action = "chest"; p.actionUntil = this.time + 0.35; }
      this.giveBall(p);
      if (best.keeperHands) { p.holdUntil = this.time + 6; }
    } else {
      // trop rapide : déviation (parade du gardien ou contre)
      const dl = hyp(b.x - p.x, b.z - p.z) || 1; const nx = (b.x - p.x) / dl, nz = (b.z - p.z) / dl;
      const damp = best.keeperHands ? 0.35 : 0.5;
      const vn = b.vx * nx + b.vz * nz;
      b.vx = (b.vx - 2 * vn * nx) * damp; b.vz = (b.vz - 2 * vn * nz) * damp; b.vy = Math.abs(b.vy) * 0.4 + (best.keeperHands ? 2 : 0.5);
      if (best.keeperHands && shotOnGoal) { this.stats[p.slot].saves++; this.gain(p, 11); this.event("SAVE", p.slot, { parry: true }, "arret"); }
      this.pendingShot = null;
      this.touch(p);
    }
  }

  touch(p) { const b = this.ball; if (b.last !== p.slot) { b.prev = b.last; b.prevT = this.time; b.last = p.slot; } this.stats[p.slot].touches++; }

  giveBall(p) {
    const b = this.ball;
    const passer = b.last >= 0 ? this.players[b.last] : null;
    if (this.pendingPass && this.pendingPass.from !== p.slot) {
      if (this.pendingPass.self) { /* une-deux avec la paroi / petit pont : pas une passe */ }
      else if (passer && passer.team === p.team && this.pendingPass.from === passer.slot) {
        this.stats[passer.slot].passesOk++; this.gain(passer, 2.4); this.gain(p, 0.8);
        if (activeFx(passer, "passBoost", this)) p.boostUntil = this.time + 2.5;
      } else if (passer && passer.team !== p.team) { this.stats[p.slot].steals++; this.gain(p, 6); this.event("INTERCEPT", p.slot, {}, "tacle_reussi"); }
    }
    this.pendingPass = null; this.pendingShot = null;
    this.touch(p);
    b.owner = p.slot; b.curl = 0; p.touchPh = 0; this.after = null; this.flight = null;
    p.holdUntil = 0;
  }

  release(p) {
    const b = this.ball; b.owner = -1; p.kickCd = 0.3;
    b.x = p.x + Math.cos(p.facing) * 0.5; b.z = p.z + Math.sin(p.facing) * 0.5; b.y = Math.max(b.y, 0.11);
  }

  // ── Actions ───────────────────────────────────────────────
  aimAssist(p, aim) {
    const gx = this.goalX(p.team);
    const toGoal = Math.atan2(0 - p.z, gx - p.x);
    let diff = Math.atan2(Math.sin(aim - toGoal), Math.cos(aim - toGoal));
    const dGoal = hyp(gx - p.x, p.z);
    if (Math.abs(diff) < 0.6 && dGoal < 26) {
      // viser l'intérieur du cadre selon la déviation de la visée
      const tz = clamp(Math.tan(diff) * dGoal, -FIELD.GOAL_HW + 0.35, FIELD.GOAL_HW - 0.35);
      return Math.atan2(tz - p.z, gx - p.x);
    }
    return aim;
  }

  shoot(p, aim, charge, { timing = null, over = 0 } = {}) {
    const b = this.ball, mo = p.mods || NEUTRAL;
    const fin = statOf(p, "Finition", this), sf = statOf(p, "Sang-froid", this), force = statOf(p, "Force", this);
    const near = this.players.filter(o => o.team !== p.team && hyp(o.x - p.x, o.z - p.z) < 2.2).length;
    let pressure = 1 + near * 0.35 * (1 - sf / 99 * 0.5);
    const sp = this.phase === "setpiece" ? this.setPiece : null;
    if (sp) pressure *= sp.kind === "penalty" ? 1.35 - sf / 99 * 0.8 : 1.15 - sf / 99 * 0.4; // la pression du face-à-face
    let dir = this.aimAssist(p, aim);
    let power = (11 + charge * 17) * (0.82 + force / 99 * 0.33) * mo.power;
    let err = (1 - fin / 99) * 0.16 * pressure * (1.15 - p.stamina / 100 * 0.3) * (0.5 + charge * 0.7) * mo.err;
    let loft = 0.8 + charge * charge * 4.2 + this.rng() * 0.6;
    // relâchée dans la zone verte : précise, un peu plus puissante, tendue sous la barre
    if (timing === "perfect") { err *= 0.3; power *= 1.07; loft = Math.min(loft, this.loftFor(p, dir, power, 0.6 + this.rng() * 1.1)); }
    else if (timing === "good") err *= 0.75;
    else if (over > 0) { err *= 1 + over; loft += over * 9; } // trop chargée : le ballon s'envole
    let curl = 0;
    if (activeFx(p, "perfectShot", this)) { err *= 0.1; power *= 1.2; loft = Math.min(loft, 2.2); this.consumePu(p, "perfectShot"); }
    const ps = activeFx(p, "powerShot", this);
    if (ps) { power *= ps.value || 1.3; curl = (this.rng() < 0.5 ? -1 : 1) * 6; this.consumePu(p, "powerShot"); }
    const cs = activeFx(p, "curlShot", this);
    if (cs) {
      // frappe enveloppée : part vers l'extérieur puis revient dans le cadre (plus dure à arrêter)
      const toward = Math.sign(-p.z) || 1; const dGoal = hyp(this.goalX(p.team) - p.x, p.z); const T = dGoal / power; const k = 0.914;
      curl = (cs.value || 8) * toward * (Math.sign(Math.cos(dir)) || 1);
      const drift = (cs.value || 8) * (T / k - (1 - Math.exp(-k * T)) / (k * k));
      dir -= toward * (Math.sign(Math.cos(dir)) || 1) * Math.min(0.35, drift / Math.max(4, dGoal));
      err *= 0.6; loft = Math.min(loft, 2.4); this.consumePu(p, "curlShot");
    }
    dir += (this.rng() - 0.5) * 2 * err;
    loft += (this.rng() - 0.5) * err * 10;
    this.release(p);
    if (sp) this.endSetPiece();
    b.vx = Math.cos(dir) * power; b.vz = Math.sin(dir) * power; b.vy = Math.max(0.5, loft); b.curl = curl;
    this.stats[p.slot].shots++;
    // tir cadré ? (prédiction simple à la ligne de but)
    const gx = this.goalX(p.team); const tHit = (gx - b.x) / (b.vx || 1e-6);
    const onTarget = tHit > 0 && Math.abs(b.z + b.vz * tHit) < FIELD.GOAL_HW && (b.y + b.vy * tHit - 0.5 * G * tHit * tHit) < FIELD.GOAL_H;
    if (onTarget) this.stats[p.slot].onTarget++;
    this.pendingShot = { team: p.team, from: p.slot, t: this.time, onTarget, curl: !!cs, penalty: sp?.kind === "penalty", timing };
    if (timing === "perfect") this.stats[p.slot].perfect++;
    if (onTarget) this.gain(p, timing === "perfect" ? 9 : 6);
    if (!cs) this.after = { slot: p.slot, until: this.time + AFTER_TOUCH, k: (7 + fin / 99 * 5 + statOf(p, "Dribble", this) / 99 * 4) * mo.curl };
    p.action = "kick"; p.actionUntil = this.time + 0.35;
    this.event("SHOT", p.slot, { power: Math.round(power), onTarget, ...(timing ? { timing } : {}) });
  }

  // vitesse verticale pour qu'une frappe arrive à la hauteur h au niveau du but
  loftFor(p, dir, power, h, y0 = BALL_R) {
    const T = Math.abs((this.goalX(p.team) - p.x) / (Math.cos(dir) * power || 1e-6)); if (T > 2) return 4;
    return clamp((h - y0 + 0.5 * G * T * T) / Math.max(0.05, T), -6, 9);
  }

  // effet Magnus : juste après sa frappe, le tireur dévie encore le ballon avec le stick (perpendiculairement à sa course)
  afterTouch() {
    const a = this.after, b = this.ball; if (this.time > a.until || b.last !== a.slot) { this.after = null; return; }
    const p = this.players[a.slot], inp = this.inputs[a.slot]; if (!p.human) return; // les bots ne trichent pas avec leurs déplacements
    const sp = hyp(b.vx, b.vz); if (sp < 5) return;
    const lat = clamp((inp.mx * -b.vz + inp.mz * b.vx) / sp, -1, 1); if (Math.abs(lat) < 0.25) return;
    b.vx += -b.vz / sp * lat * a.k * DT; b.vz += b.vx / sp * lat * a.k * DT; b.curl = lat * a.k * 0.7;
    if (this.pendingShot && this.pendingShot.from === a.slot) this.pendingShot.brushed = true;
  }

  // frappe piquée (« panenka ») : le ballon passe au-dessus du gardien avancé et retombe sous la barre
  chip(p, aim) {
    const b = this.ball, fin = statOf(p, "Finition", this), dir0 = this.aimAssist(p, aim);
    const d = hyp(this.goalX(p.team) - p.x, p.z), T = clamp(d / 8.5, 0.95, 1.6);
    const err = (1 - fin / 99) * 0.09 * (p.mods || NEUTRAL).err, dir = dir0 + (this.rng() - 0.5) * 2 * err;
    this.release(p); const v = d / T * (1 + (this.rng() - 0.5) * err * 2);
    b.vx = Math.cos(dir) * v; b.vz = Math.sin(dir) * v; b.vy = (1.25 - b.y + 0.5 * G * T * T) / T; b.curl = 0;
    this.stats[p.slot].shots++; const onTarget = d < 24; if (onTarget) { this.stats[p.slot].onTarget++; this.gain(p, 6); }
    this.pendingShot = { team: p.team, from: p.slot, t: this.time, onTarget, kind: "chip" };
    p.action = "chip"; p.actionUntil = this.time + 0.35;
    this.event("SHOT", p.slot, { power: Math.round(v), onTarget, kind: "chip" });
  }

  // feinte de frappe : les défenseurs (et parfois le gardien) plongent dans le vide
  fakeShot(p, inp) {
    const t = this.time, q = statOf(p, "Dribble", this) / 99; let n = 0;
    for (const o of this.players) {
      if (o.team === p.team) continue; const d = hyp(o.x - p.x, o.z - p.z);
      if (this.isKeeper(o) && this.inOwnBox(o)) { if (d < 13 && this.rng() < 0.2 + q * 0.3) { this.dive(o, { mx: 0, mz: this.rng() < 0.5 ? 1 : -1 }); n++; } }
      else if (d < 3.4 && this.rng() < 0.4 + q * 0.45 - (statOf(o, "Sang-froid", this) - 60) / 220) { o.feintedUntil = t + 0.4 + q * 0.35; n++; }
    }
    p.dodgeUntil = t + 0.4; p.dodge = clamp(0.25 + q * 0.4 + (p.mods || NEUTRAL).dodge, 0, 0.9);
    const m = hyp(inp.mx, inp.mz); const ang = m > 0.2 ? Math.atan2(inp.mz, inp.mx) : p.facing;
    p.vx += Math.cos(ang) * (2 + q * 2); p.vz += Math.sin(ang) * (2 + q * 2);
    this.skillDone(p, "fakeshot", n > 0 || q > 0.6, 0.9);
  }

  // Jeu aérien et reprises : si un joueur tient (ou vient de presser) le bouton de tir quand le ballon passe à sa portée,
  // il frappe sans contrôle — reprise au sol, volée, retourné (dos au but) ou tête selon la hauteur du ballon.
  // Appuyer juste avant le contact = geste parfait ; rester appuyé trop longtemps = geste approximatif.
  airPlay(px, pz, sx, sz, sl) {
    const b = this.ball, t = this.time; let best = null;
    for (const p of this.players) {
      const inp = this.inputs[p.slot]; const head = !!p.buf && p.buf.until > t && b.y > 0.95; // passe de la tête demandée
      if ((!inp.shoot && !head) || p.shootLock || p.kickCd > 0 || p.stunUntil > t || p.diveUntil > t || p.sig || (this.isKeeper(p) && this.inOwnBox(p))) continue;
      if (t - p.shootT > 1.4 && !head) continue;                          // bouton gardé trop longtemps : contrôle normal
      const u = clamp(((p.x - px) * sx + (p.z - pz) * sz) / sl, 0, 1), d = hyp(p.x - (px + sx * u), p.z - (pz + sz * u));
      const reach = b.y < 0.5 ? 0.85 : 1.15; if (d > reach || b.y > 2.6) continue;
      if (!best || d < best.d) best = { p, d, head: head && !inp.shoot };
    }
    if (!best) return false;
    const p = best.p, inp = this.inputs[p.slot]; p.kickCd = 0;
    if (best.head) { const f = p.buf; p.buf = null; this.touch(p); this.pass(p, f.aim, false, true, "header"); return true; }
    this.strike(p, Number.isFinite(inp.aim) ? inp.aim : p.facing);
    return true;
  }

  strike(p, aim) {
    const b = this.ball, t = this.time, mo = p.mods || NEUTRAL;
    const gx = this.goalX(p.team), toGoal = Math.atan2(-p.z, gx - p.x), dGoal = hyp(gx - p.x, p.z);
    const back = Math.cos(p.facing - toGoal) < -0.35;
    const kind = b.y < 0.5 ? "first" : b.y > 1.45 && !(back && b.y < 2.1) ? "header" : back && b.y > 0.7 ? "bicycle" : "volley";
    const held = t - p.shootT, timing = held <= 0.34 ? "perfect" : held <= 0.75 ? "good" : null;
    const fin = statOf(p, "Finition", this), ref = statOf(p, "Réflexes", this), force = statOf(p, "Force", this);
    const K = { first: [16.5, 0.14], volley: [21, 0.13], header: [13.5, 0.1], bicycle: [22, 0.15] }[kind];
    // un geste acrobatique vise toujours le but s'il est à portée, sinon la direction demandée
    let dir = dGoal < 20 && Math.cos(aim - toGoal) > (kind === "bicycle" ? -1.1 : -0.2) ? this.aimAssist(p, Math.cos(aim - toGoal) > 0.6 ? aim : toGoal + (this.rng() - 0.5) * 0.2) : aim;
    const power = K[0] * (0.85 + force / 99 * 0.28) * mo.power * (timing === "perfect" ? 1.08 : 1);
    const err = (K[1] * (1.35 - fin / 99 * 0.7 - ref / 99 * 0.35)) * (timing === "perfect" ? 0.45 : timing === "good" ? 0.85 : 1.5) / mo.aerial;
    dir += (this.rng() - 0.5) * 2 * err;
    this.touch(p); this.pendingPass = null; p.kickCd = 0.35; p.shootLock = true;
    b.owner = -1; b.curl = 0; b.x = p.x + Math.cos(dir) * 0.35; b.z = p.z + Math.sin(dir) * 0.35;
    b.vx = Math.cos(dir) * power; b.vz = Math.sin(dir) * power;
    b.vy = clamp(this.loftFor(p, dir, power, 0.5 + this.rng() * 1.25, b.y) + (this.rng() - 0.5) * err * 14, -7, 6);
    const tHit = (gx - b.x) / (b.vx || 1e-6), onTarget = tHit > 0 && Math.abs(b.z + b.vz * tHit) < FIELD.GOAL_HW && (b.y + b.vy * tHit - 0.5 * G * tHit * tHit) < FIELD.GOAL_H;
    const S = this.stats[p.slot]; S.shots++; if (kind !== "first") S.aerial++; if (timing === "perfect") S.perfect++; if (onTarget) S.onTarget++;
    this.gain(p, (onTarget ? 7 : 3) + (kind === "bicycle" ? 6 : kind === "first" ? 0 : 3));
    this.pendingShot = { team: p.team, from: p.slot, t, onTarget, kind, timing };
    this.after = { slot: p.slot, until: t + AFTER_TOUCH * 0.6, k: 7 * mo.curl };
    p.facing = kind === "bicycle" ? dir + Math.PI : dir; p.airUntil = t + (kind === "bicycle" ? 0.75 : kind === "header" ? 0.4 : 0.25);
    p.action = kind === "first" ? "kick" : kind; p.actionUntil = t + (kind === "bicycle" ? 0.85 : kind === "header" ? 0.5 : 0.42);
    this.event("SHOT", p.slot, { power: Math.round(power), onTarget, kind, ...(timing ? { timing } : {}) });
  }

  // ballon trop poussé en sprint : un adversaire tout proche peut le chiper (une tentative toutes les 0,5 s)
  looseSteal(o) {
    const b = this.ball, t = this.time;
    if (activeFx(o, "tackleImmune", this) || o.protectedUntil > t || o.dodgeUntil > t) return false;
    for (const p of this.players) {
      if (p.team === o.team || p.looseCd > t || p.stunUntil > t || p.feintedUntil > t || p.kickCd > 0 || hyp(p.x - b.x, p.z - b.z) > 0.62) continue;
      p.looseCd = t + 0.5;
      if (this.rng() > clamp(0.3 + (statOf(p, "Réflexes", this) * 0.5 + statOf(p, "Tacle", this) * 0.5 - statOf(o, "Dribble", this)) / 130, 0.06, 0.6)) continue;
      this.stats[p.slot].steals++; this.gain(p, 6); o.kickCd = 0.35; b.owner = -1; this.giveBall(p); p.shootLock = true; p.buf = null;
      this.event("INTERCEPT", p.slot, { loose: true, victim: o.slot }, "tacle_reussi"); return true;
    }
    return false;
  }

  // ── Frappes signatures (jauge Eurêka pleine) ──────────────
  startSignature(p, inp) {
    const t = this.time;
    if (p.eureka < EUREKA_MAX || this.phase !== "play" || p.stunUntil > t || p.sig || this.focus && this.focus.until > t) return false;
    if (this.isKeeper(p) && this.inOwnBox(p) && this.ball.owner !== p.slot) { // gardien : sauvetage Eurêka (allonge et réflexes décuplés)
      p.eureka = 0; this.auras.push({ kind: "keeper", team: p.team, until: t + 5, value: 1.55 }); this.stats[p.slot].signatures++;
      this.event("SIG_SAVE", p.slot); return true;
    }
    if (this.ball.owner !== p.slot || hyp(this.goalX(p.team) - p.x, p.z) > SIG_RANGE) { if (p.human && !(p.sigHint > t)) { p.sigHint = t + 1.5; this.event("SIG_FAR", p.slot, { ball: this.ball.owner !== p.slot }); } return false; }
    p.eureka = 0; p.charging = false; p.charge = 0; p.combo = 0;
    const c = (SIG_WINDOW[0] + SIG_WINDOW[1]) / 2, w = (SIG_WINDOW[1] - SIG_WINDOW[0]) / 2 * (p.mods || NEUTRAL).sigWin;
    p.sig = { t0: t, res: null, aim: inp.aim, win: [c - w, c + w] };
    p.vx = 0; p.vz = 0; p.facing = Math.atan2(-p.z, this.goalX(p.team) - p.x); p.protectedUntil = t + SIG_WINDUP + 0.2;
    this.focus = { slot: p.slot, until: t + SIG_WINDUP }; this.stats[p.slot].signatures++;
    p.action = "windup"; p.actionUntil = t + SIG_WINDUP;
    this.event("SIGNATURE", p.slot);
    return true;
  }

  stepSignature(p, press, inp) {
    const s = p.sig, e = this.time - s.t0;
    if (this.phase !== "play" || this.ball.owner !== p.slot) { p.sig = null; this.focus = null; return; }
    if (hyp(inp.mx, inp.mz) > 0.3) s.aim = Math.atan2(inp.mz, inp.mx); else if (inp.aimFace) s.aim = inp.aim;
    if (press && !s.res && e > 0.12) { s.res = e >= s.win[0] && e <= s.win[1] ? "perfect" : "miss"; this.event("SIG_TIMING", p.slot, { res: s.res }); }
    if (e >= SIG_WINDUP) this.launchSignature(p, s);
  }

  launchSignature(p, s) {
    const b = this.ball, sig = getSignature(p.char.id), gx = this.goalX(p.team), sg = Math.sign(gx), perfect = s.res === "perfect";
    const keeper = this.players[(1 - p.team) * 5];
    // cible : côté visé par le joueur, sinon à l'opposé du gardien ; plus près du poteau si le geste est parfait
    const toGoal = Math.atan2(-p.z, gx - p.x), da = Math.atan2(Math.sin(s.aim - toGoal), Math.cos(s.aim - toGoal));
    const wish = Math.abs(da) > 0.12 && Math.abs(da) < 1.4 ? Math.sign(da) * sg : keeper.z > 0.05 ? -1 : keeper.z < -0.05 ? 1 : this.rng() < 0.5 ? -1 : 1;
    const z1 = wish * (perfect ? 1.95 : 1.2 + this.rng() * 0.65), y1 = perfect ? 1.45 + this.rng() * 0.3 : 0.5 + this.rng() * 0.9;
    const x0 = p.x + Math.cos(p.facing) * 0.5, z0 = p.z + Math.sin(p.facing) * 0.5, d = hyp(gx - x0, z1 - z0);
    const f = { x0, y0: b.y, z0, x1: gx + sg * 0.45, y1, z1, side: wish * sg, path: sig.path, T: signatureDuration(d) };
    if (sig.path === "bank") { // ricochet sur la paroi latérale du côté opposé au poteau visé
      const wz = -wish * (FIELD.HZ - BALL_R), a = Math.abs(wz - z0), c = Math.abs(wz - z1); f.bx = x0 + (f.x1 - x0) * a / (a + c || 1); f.bz = wz;
      f.T = clamp((hyp(f.bx - x0, wz - z0) + hyp(f.x1 - f.bx, z1 - wz)) / 26, 0.5, 1.6);
    }
    p.sig = null; this.focus = null; b.owner = -1; b.curl = 0; b.last = p.slot; p.kickCd = 0.5; this.after = null;
    this.flight = { ...f, t0: this.time, slot: p.slot, perfect };
    const st = this.stats[p.slot]; st.shots++; st.onTarget++; if (perfect) st.perfect++;
    this.pendingShot = { team: p.team, from: p.slot, t: this.time, onTarget: true, sig: true, perfect, dist: d };
    p.action = "sigkick"; p.actionUntil = this.time + 0.5; p.shootLock = true;
    const r2 = v => Math.round(v * 100) / 100;
    this.event("SIG_KICK", p.slot, { perfect, f: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === "number" ? r2(v) : v])), at: Math.round(this.time * 1000) / 1000 });
  }

  // vol d'une frappe signature : trajectoire imposée, seul le gardien peut s'interposer
  stepFlight() {
    const f = this.flight, b = this.ball, k = (this.time - f.t0) / f.T, n = flightPos(f, k), px = b.x;
    b.vx = (n.x - b.x) / DT; b.vy = (n.y - b.y) / DT; b.vz = (n.z - b.z) / DT; b.x = n.x; b.y = n.y; b.z = n.z;
    const sg = Math.sign(f.x1), keeper = this.players[(1 - this.players[f.slot].team) * 5];
    const ps = this.pendingShot;
    if (ps && !ps.tried && sg * b.x > FIELD.HX - 2.6 && keeper.stunUntil <= this.time + 0.95 && Math.abs(keeper.x) > FIELD.HX - 5) {
      const d = hyp(keeper.z - f.z1, 0), diving = keeper.diveUntil > this.time, wall = teamMul(this, keeper.team, "keeper");
      const p = clamp(0.45 + (statOf(keeper, "Réflexes", this) - 60) / 100 * 0.55 - (f.perfect ? 0.24 : 0) + (ps.dist - 12) * 0.012 + (diving ? 0.08 : 0) + (wall - 1) * 0.7 - d * 0.09, 0.05, 0.75);
      ps.tried = { [keeper.slot]: false };
      if (this.rng() < p) { // arrêt héroïque : ballon détourné
        this.flight = null; keeper.x = sg * (FIELD.HX - 0.7); keeper.z = clamp(f.z1 * 0.8, -2, 2); keeper.action = "dive"; keeper.actionUntil = this.time + 0.6; keeper.diveDir = Math.sign(f.z1) || 1; keeper.diveUntil = this.time + 0.3;
        b.x = sg * (FIELD.HX - 1.1); b.z = f.z1; b.vx = -sg * (5 + this.rng() * 4); b.vz = (Math.sign(f.z1) || 1) * (4 + this.rng() * 4); b.vy = 3;
        this.touch(keeper); this.stats[keeper.slot].saves++; this.gain(keeper, 25); this.pendingShot = null;
        this.event("SAVE", keeper.slot, { parry: true, sig: true }, "arret"); return;
      }
      this.event("BEATEN", keeper.slot);
    }
    this.checkGoal(px);
    if (this.flight && k >= 1) { this.flight = null; const v = 40 / Math.max(40, hyp(b.vx, b.vy, b.vz)); b.vx *= v; b.vy *= v; b.vz *= v; }
  }

  passTarget(p, aim) {
    let best = null; const tol = 0.75 + statOf(p, "Vision", this) / 99 * 0.5; // la Vision trouve des partenaires plus excentrés
    for (const m of this.players) {
      if (m.team !== p.team || m === p || m.out) continue;
      const dx = m.x - p.x, dz = m.z - p.z, d = hyp(dx, dz);
      if (d < 1.5) continue;
      const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - aim), Math.cos(Math.atan2(dz, dx) - aim)));
      if (ang > tol) continue;
      const sc = ang * 3 + d * 0.04;
      if (!best || sc < best.sc) best = { m, sc, d };
    }
    return best;
  }

  pass(p, aim, lob, quick = false, how = null) {
    const b = this.ball; const perfect = !!activeFx(p, "perfectPass", this);
    const vis = statOf(p, "Vision", this);
    const tgt = this.passTarget(p, aim);
    let dir = aim, d = 12;
    if (tgt) {
      const lead = Math.min(0.9, tgt.d / 16) * (0.7 + vis / 99 * 0.45); // anticipation de la course du receveur
      const tx = tgt.m.x + tgt.m.vx * lead, tz = tgt.m.z + tgt.m.vz * lead;
      dir = Math.atan2(tz - p.z, tx - p.x); d = hyp(tx - p.x, tz - p.z);
    }
    let err = (1 - vis / 99) * 0.12 * (1.2 - p.stamina / 100 * 0.3) * (p.mods || NEUTRAL).passErr * (quick ? 1.15 : 1);
    if (perfect) err = 0;
    dir += (this.rng() - 0.5) * 2 * err;
    const rel = Math.abs(Math.atan2(Math.sin(dir - p.facing), Math.cos(dir - p.facing))); // passe vers l'arrière : talonnade
    const y0 = b.y;
    this.release(p);
    if (this.phase === "setpiece") this.endSetPiece();
    if (how === "header") { const T = clamp(d / 10, 0.45, 1.1); b.vx = Math.cos(dir) * d / T * 0.95; b.vz = Math.sin(dir) * d / T * 0.95; b.vy = clamp((0.4 - y0 + 0.5 * G * T * T) / T, -3, 5); }
    else if (lob) {
      const T = clamp(d / 11, 0.6, 1.6); const v = d / T * (perfect ? 1 : 1 + (this.rng() - 0.5) * err * 2);
      b.vx = Math.cos(dir) * v * 0.93; b.vz = Math.sin(dir) * v * 0.93; b.vy = G * T / 2;
    } else {
      const v = clamp(d * 1.45 + 5, 8, 21) * (perfect ? 1.15 : 1);
      b.vx = Math.cos(dir) * v; b.vz = Math.sin(dir) * v; b.vy = 0.3;
    }
    this.stats[p.slot].passes++;
    this.pendingPass = { from: p.slot, t: this.time };
    p.action = how || (!lob && rel > 2.1 ? "heel" : "pass"); p.actionUntil = this.time + (how ? 0.45 : 0.3);
    if (quick) this.event("PASS", p.slot, { how: p.action, quick });
  }

  // Tacle (une seule touche) : debout au contact, glissé si l'on court ou si l'adversaire est un peu loin.
  // Aucun étourdissement du tacleur : seulement un court délai avant le suivant.
  tackle(p, inp) {
    const t = this.time; const o = this.owner(); const tr = activeFx(p, "tackleRange", this);
    const opp = o && o.team !== p.team ? o : null;
    const dO = opp ? hyp(opp.x - p.x, opp.z - p.z) : 99;
    const slide = !!(inp.sprint || p.sprinting || (dO > 1.45 && dO < 3.2));
    const reach = (slide ? 2.3 : 1.35) * (tr ? tr.value || 1.5 : 1) * (p.mods || NEUTRAL).tackle;
    p.tackleCd = slide ? 0.9 : 0.5; p.action = slide ? "tackle" : "poke"; p.actionUntil = t + (slide ? 0.5 : 0.3);
    if (slide) { // élan vers l'adversaire s'il est à portée, sinon droit devant
      const dir = opp && dO < reach * 1.3 ? Math.atan2(opp.z - p.z, opp.x - p.x) : p.facing; const s = 7 + statOf(p, "Vitesse", this) / 99 * 1.5;
      p.vx = Math.cos(dir) * s; p.vz = Math.sin(dir) * s; p.facing = dir;
    }
    if (!opp) {
      // tacle sur ballon libre : dégagement
      const b = this.ball; if (this.ball.owner < 0 && hyp(b.x - p.x, b.z - p.z) < reach * 0.7 && b.y < 0.6) { this.touch(p); b.vx = Math.cos(p.facing) * 9; b.vz = Math.sin(p.facing) * 9; b.vy = 1; }
      return;
    }
    if (dO > reach) return; // raté, sans étourdissement
    let pr = clamp(0.44 + (statOf(p, "Tacle", this) - statOf(opp, "Dribble", this)) / 100 * 0.9 + (statOf(p, "Force", this) - statOf(opp, "Force", this)) / 100 * 0.25
      + (statOf(p, "Réflexes", this) - 60) / 100 * 0.08 + (slide ? 0.06 : 0), 0.12, 0.9);
    if (activeFx(p, "sureTackle", this)) { pr = 1; this.consumePu(p, "sureTackle"); }
    if (p.feintedUntil > t) pr *= 0.5;                                   // défenseur mis dans le vent
    if (opp.dodgeUntil > t) pr *= 1 - opp.dodge;                          // geste technique en cours
    if (activeFx(opp, "tackleImmune", this) || opp.protectedUntil > t) pr = 0;
    if (this.isKeeper(opp) && this.inOwnBox(opp) && opp.holdUntil > t) pr = 0;
    if (this.rng() < pr) {
      this.stats[p.slot].tackles++; this.gain(p, 9); opp.combo = 0;
      const b = this.ball; this.release(opp); opp.kickCd = 0.5; opp.stunUntil = t + 0.3;
      this.touch(p);
      if (slide) { b.vx = Math.cos(p.facing) * 6; b.vz = Math.sin(p.facing) * 6; b.vy = 0.4; } else this.giveBall(p);
      p.shootLock = true;
      this.event("TACKLE", p.slot, { victim: opp.slot, slide }, "tacle_reussi");
    } else if (pr > 0 && dO < 1.25) {
      // faute : plus fréquente en glissé et par derrière, rare pour les bons défenseurs
      const behind = Math.cos(opp.facing) * (p.x - opp.x) + Math.sin(opp.facing) * (p.z - opp.z) < -0.3 * dO;
      if (this.rng() < (slide ? 0.32 : 0.16) * this.foulFactor(p) * (behind ? 1.6 : 1)) this.foul(p, opp, slide ? "slide" : "tackle");
    }
  }

  // Discipline : plus les caractéristiques défensives sont élevées, moins on commet de fautes
  foulFactor(p) {
    const def = statOf(p, "Tacle", this) * 0.6 + statOf(p, "Sang-froid", this) * 0.3 + statOf(p, "Vision", this) * 0.1;
    return clamp(1.4 - def / 99 * 1.05, 0.3, 1.3);
  }

  // Pressing : tentative de récupération au contact, moins efficace qu'un tacle mais bien plus propre
  pressSteal(p, o) {
    const t = this.time; p.pressCd = t + 0.55;
    const atk = statOf(p, "Tacle", this) * 0.55 + statOf(p, "Force", this) * 0.2 + statOf(p, "Vitesse", this) * 0.1 + statOf(p, "Réflexes", this) * 0.15;
    const dfn = statOf(o, "Dribble", this) * 0.6 + statOf(o, "Force", this) * 0.25 + statOf(o, "Sang-froid", this) * 0.15;
    let pr = clamp(0.16 + (atk - dfn) / 100 * 0.6, 0.04, 0.42);
    if (o.dodgeUntil > t) pr *= 1 - o.dodge;
    if (activeFx(o, "tackleImmune", this) || o.protectedUntil > t || (this.isKeeper(o) && this.inOwnBox(o) && o.holdUntil > t)) pr = 0;
    p.action = "press"; p.actionUntil = t + 0.25;
    if (this.rng() < pr) {
      this.stats[p.slot].tackles++; this.gain(p, 7); o.combo = 0;
      this.release(o); o.kickCd = 0.4; this.giveBall(p); p.shootLock = true;
      this.event("TACKLE", p.slot, { victim: o.slot, press: true }, "tacle_reussi");
    } else if (pr > 0 && this.rng() < 0.012 * this.foulFactor(p)) this.foul(p, o, "press");
  }

  // ── Fautes, coups francs et penaltys (pas de cartons) ──
  foul(p, o, kind) {
    this.stats[p.slot].fouls++;
    this.event("FOUL", p.slot, { victim: o.slot, kind }, "faute");
    const gx = this.ownGoalX(p.team); // but défendu par le fautif
    const inBox = Math.abs(o.x - gx) < FIELD.BOX_D && Math.abs(o.z) < FIELD.BOX_HW;
    this.startSetPiece(inBox ? "penalty" : "freekick", o);
  }

  startSetPiece(kind, taker) {
    const t = this.time; const team = taker.team; const gx = this.goalX(team); const s = Math.sign(gx);
    let x = clamp(taker.x, -FIELD.HX + 1, FIELD.HX - 1), z = clamp(taker.z, -FIELD.HZ + 1, FIELD.HZ - 1);
    if (kind === "penalty") { x = gx - s * PEN_D; z = 0; }
    this.setPiece = { kind, team, taker: taker.slot, x, z, readyAt: t + 1.2, until: t + (kind === "penalty" ? 9 : 8) };
    this.phase = "setpiece"; this.pendingShot = null; this.pendingPass = null; this.focus = null; this.flight = null; this.after = null;
    for (const q of this.players) { q.sig = null; q.buf = null; q.airUntil = 0; q.charging = false; q.charge = 0; q.diveUntil = 0; q.stunUntil = 0; q.vx = 0; q.vz = 0; q.feintedUntil = 0; }
    // tireur derrière le ballon, face au but
    taker.facing = Math.atan2(0 - z, gx - x);
    Object.assign(this.ball, { x, y: BALL_R, z, vx: 0, vy: 0, vz: 0, owner: taker.slot, last: taker.slot, curl: 0 });
    this.placeTaker(taker);
    const defs = this.players.filter(q => q.team !== team);
    if (kind === "penalty") {
      const k = defs.find(q => this.isKeeper(q)); if (k) { k.x = gx - s * 0.4; k.z = 0; k.facing = s > 0 ? Math.PI : 0; }
      for (const q of this.players) if (q !== taker && q !== k && Math.abs(q.x - gx) < FIELD.BOX_D + 1.2) q.x = gx - s * (FIELD.BOX_D + 1.6);
    } else {
      // mur de deux joueurs si le coup franc est dangereux
      const dGoal = hyp(gx - x, z);
      if (dGoal < 18) {
        const wallers = defs.filter(q => !this.isKeeper(q)).sort((a, c) => hyp(a.x - x, a.z - z) - hyp(c.x - x, c.z - z)).slice(0, 2);
        const ang = Math.atan2(0 - z, gx - x); const px = -Math.sin(ang), pz = Math.cos(ang);
        wallers.forEach((q, i) => { const off = (i - 0.5) * 0.85; q.x = x + Math.cos(ang) * FK_DIST + px * off; q.z = z + Math.sin(ang) * FK_DIST + pz * off; q.facing = ang + Math.PI; });
        this.setPiece.wall = wallers.map(q => ({ slot: q.slot, x: q.x, z: q.z }));
      }
    }
    this.holdSetPiece();
    this.event(kind === "penalty" ? "PENALTY" : "FREEKICK", taker.slot, { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
  }

  placeTaker(p) { const sp = this.setPiece; p.x = sp.x - Math.cos(p.facing) * 0.5; p.z = sp.z - Math.sin(p.facing) * 0.5; p.vx = 0; p.vz = 0; }

  // Mouvements pendant un coup de pied arrêté ; renvoie false si le joueur ne peut pas encore agir.
  setPieceMove(p, inp) {
    const sp = this.setPiece;
    if (p.slot === sp.taker) {
      // le tireur oriente sa frappe (visée ou direction), sans bouger le ballon
      const m = hyp(inp.mx, inp.mz);
      if (m > 0.2) p.facing = Math.atan2(inp.mz, inp.mx); else if (inp.aimFace) p.facing = inp.aim;
      this.placeTaker(p);
      return this.time >= sp.readyAt;
    }
    // penalty : le gardien peut plonger (anticiper) dès que le tireur est prêt
    if (sp.kind === "penalty" && this.isKeeper(p) && p.team !== sp.team && inp.tackle && this.time >= sp.readyAt) this.dive(p, inp);
    return false; // les autres se placent seulement
  }

  // Distances réglementaires : adversaires à 4,5 m (coup franc), tout le monde hors de la surface (penalty)
  holdSetPiece() {
    const sp = this.setPiece; if (!sp) return;
    const gx = this.goalX(sp.team), s = Math.sign(gx);
    for (const q of this.players) {
      if (q.slot === sp.taker) continue;
      if (sp.kind === "penalty") {
        if (this.isKeeper(q) && q.team !== sp.team) { if (q.diveUntil <= this.time) { q.x = gx - s * 0.4; q.z = clamp(q.z, -FIELD.GOAL_HW + 0.3, FIELD.GOAL_HW - 0.3); } continue; }
        if (Math.abs(q.x - gx) < FIELD.BOX_D + 1.2) q.x = gx - s * (FIELD.BOX_D + 1.2);
        const d = hyp(q.x - sp.x, q.z - sp.z); if (d < 4) { const k = 4 / (d || 1); q.x = sp.x + (d ? (q.x - sp.x) * k : -s * 4); q.z = sp.z + (q.z - sp.z) * (d ? k : 1); }
      } else if (q.team !== sp.team) {
        const d = hyp(q.x - sp.x, q.z - sp.z);
        if (d < FK_DIST) { const k = FK_DIST / (d || 1); q.x = sp.x + (d ? (q.x - sp.x) * k : -s * FK_DIST); q.z = sp.z + (q.z - sp.z) * (d ? k : 1); }
      }
    }
  }

  endSetPiece() { if (this.phase === "setpiece") { this.phase = "play"; this.setPiece = null; } }

  // Délai écoulé : le tireur joue automatiquement (penalty : frappe, coup franc : passe)
  autoTakeSetPiece() {
    const sp = this.setPiece; const p = this.players[sp.taker];
    if (this.ball.owner !== sp.taker) { this.endSetPiece(); return; }
    if (sp.kind === "penalty") this.shoot(p, p.facing, 0.6); else this.pass(p, p.facing, false);
  }

  // ── Gestes techniques (efficacité = Dribble) ──────────────
  // Direction du stick par rapport au regard : aucune → feinte de corps ; vers l'arrière → roulette ;
  // de côté → crochet ; vers l'avant → petit pont (défenseur devant) ou passement de jambes ;
  // vers une paroi proche → une-deux avec la paroi ; sans ballon, contre une paroi → appui mural.
  skillMove(p, inp, body = p.facing) {
    const t = this.time; const q = statOf(p, "Dribble", this) / 99; const own = this.ball.owner === p.slot;
    const swipe = Number.isFinite(inp.sa); // geste tactile : direction du glissement du pouce
    const m = swipe ? 1 : hyp(inp.mx, inp.mz); const ix = swipe ? Math.cos(inp.sa) : m > 0.2 ? inp.mx / m : 0, iz = swipe ? Math.sin(inp.sa) : m > 0.2 ? inp.mz / m : 0;
    const rel = m > 0.2 ? Math.atan2(Math.sin(Math.atan2(iz, ix) - body), Math.cos(Math.atan2(iz, ix) - body)) : null;
    const wall = this.nearWall(p);
    if (!own) { if (wall && wall.d < 1.3) this.wallKick(p, ix, iz, wall, q); return; }
    const combo = p.comboUntil > t ? p.combo : 0, sprint = p.sprinting && hyp(p.vx, p.vz) > 4; let move;
    if (wall && wall.d < 3.2 && m > 0.2 && ix * wall.nx + iz * wall.nz < -0.5) move = "wallpass";
    else if (wall && wall.d < 1.1 && m > 0.2 && ix * wall.nx + iz * wall.nz > 0.5) move = "wallkick";
    else if (rel == null) move = "feint";
    else if (Math.abs(rel) > 2.2) move = combo && p.lastMove !== "dragback" ? "dragback" : "roulette";
    else if (Math.abs(rel) < 0.7) {
      const near = this.defenderAhead(p), far = near || this.defenderAhead(p, 4.2);
      move = near && combo >= 2 ? "rainbow" : near && sprint ? "sombrero" : near ? "nutmeg" : far && sprint ? "grandpont" : "stepover";
    } else move = combo || (q > 0.8 && this.defenderAhead(p, 2)) ? "elastico" : "cut";
    let ok = true;
    const dodge = (dur, base) => { p.dodgeUntil = t + dur; p.dodge = clamp(base + q * 0.45 + (p.mods || NEUTRAL).dodge, 0, 0.92); };
    const duel = (d, base, k) => this.rng() < clamp(base + q * k - (statOf(d, "Réflexes", this) - 60) / 200 - (statOf(d, "Tacle", this) - 60) / 300 + (p.mods || NEUTRAL).dodge, 0.08, 0.92);
    const lose = d => { this.release(p); this.giveBall(d); this.event("INTERCEPT", d.slot, {}, "tacle_reussi"); };
    const poke = (ang, v, vy) => { this.release(p); const b = this.ball; b.vx = Math.cos(ang) * v; b.vz = Math.sin(ang) * v; b.vy = vy; this.pendingPass = { from: p.slot, t, self: true }; };
    const burst = (ang, s) => { p.vx += Math.cos(ang) * s; p.vz += Math.sin(ang) * s; };
    switch (move) {
      case "cut": { const side = Math.sign(rel) || 1; burst(body + side * Math.PI / 2, 4 + q * 3); dodge(0.4, 0.3); p.diveDir = -side; break; }
      case "feint": { // les défenseurs proches sont mis dans le vent, on repart du côté opposé au plus proche
        const opp = this.nearestOpp(p, 3.5);
        for (const o of this.players) if (o.team !== p.team && hyp(o.x - p.x, o.z - p.z) < 3.5 && this.rng() < 0.4 + q * 0.45 - (statOf(o, "Réflexes", this) - 60) / 200) o.feintedUntil = t + 0.25 + q * 0.35;
        const side = opp ? -Math.sign(Math.cos(p.facing) * (opp.z - p.z) - Math.sin(p.facing) * (opp.x - p.x)) || 1 : 1;
        burst(p.facing + side * 0.8, 2.5 + q * 2.5); dodge(0.35, 0.2); p.diveDir = -side; break;
      }
      case "roulette": { // 360° ballon au pied : très dur à tacler, puis relance dans la direction voulue
        p.spinUntil = t + 0.45; dodge(0.5, 0.4);
        const ang = Math.atan2(iz, ix); p.facing = ang; burst(ang, 3 + q * 2.5); break;
      }
      case "stepover": { // passement de jambes : petite accélération et défenseur face à soi déstabilisé
        const opp = this.nearestOpp(p, 3);
        if (opp && this.rng() < 0.35 + q * 0.4) opp.feintedUntil = t + 0.2 + q * 0.3;
        burst(p.facing, 2 + q * 2); dodge(0.3, 0.2); p.diveDir = this.rng() < 0.5 ? 1 : -1; break;
      }
      case "nutmeg": { // petit pont : le ballon passe entre les jambes du défenseur
        const d = this.defenderAhead(p);
        ok = duel(d, 0.25, 0.55);
        if (ok) {
          this.release(p); const b = this.ball; b.vx = Math.cos(p.facing) * 7; b.vz = Math.sin(p.facing) * 7; b.vy = 0.15;
          this.pendingPass = { from: p.slot, t, self: true }; d.feintedUntil = t + 0.7; d.kickCd = 0.5; burst(p.facing, 4 + q * 2);
        } else lose(d);
        break;
      }
      case "elastico": { // élastique : ballon vers l'extérieur puis repris à l'intérieur dans le même mouvement
        const side = Math.sign(rel) || 1; burst(body + side * 1.15, 5 + q * 3.2); dodge(0.5, 0.42); p.diveDir = -side;
        for (const o of this.players) if (o.team !== p.team && hyp(o.x - p.x, o.z - p.z) < 2.6 && this.rng() < 0.45 + q * 0.45) o.feintedUntil = t + 0.4 + q * 0.3;
        break;
      }
      case "dragback": { // râteau : semelle sur le ballon, demi-tour sur place
        const ang = Math.atan2(iz, ix); p.vx *= 0.15; p.vz *= 0.15; p.facing = ang; burst(ang, 3.2 + q * 1.8); dodge(0.45, 0.35); p.diveDir = 1; break;
      }
      case "sombrero": case "rainbow": { // coup du sombrero / arc-en-ciel : le ballon passe par-dessus le défenseur
        const d = this.defenderAhead(p); ok = duel(d, move === "rainbow" ? 0.34 : 0.26, 0.52);
        if (ok) { poke(p.facing, move === "rainbow" ? 5.4 : 5.9, move === "rainbow" ? 5.3 : 4.5); p.kickCd = 0.42; d.feintedUntil = t + 0.8; d.kickCd = 0.6; burst(p.facing, 1.5 + q * 1.5); p.boostUntil = t + 0.9; } else lose(d);
        break;
      }
      case "grandpont": { // grand pont : ballon d'un côté du défenseur, joueur de l'autre
        const d = this.defenderAhead(p, 4.2), ad = Math.atan2(d.z - p.z, d.x - p.x), off = Math.atan2(Math.sin(ad - p.facing), Math.cos(ad - p.facing)), side = off > 0 ? -1 : 1;
        ok = duel(d, 0.34, 0.5);
        if (ok) { poke(ad + side * 0.42, 9.2, 0.2); d.feintedUntil = t + 0.75; d.kickCd = 0.6; p.boostUntil = t + 1.1; } else lose(d);
        break;
      }
      case "wallpass": { // une-deux avec la paroi : frappe contre le mur, le ballon revient devant soi
        const tx = -wall.nz, tz = wall.nx; const along = Math.sign(tx * Math.cos(p.facing) + tz * Math.sin(p.facing)) || 1;
        const aimX = p.x - wall.nx * wall.d + tx * along * (2.5 + q * 1.5), aimZ = p.z - wall.nz * wall.d + tz * along * (2.5 + q * 1.5);
        const dir = Math.atan2(aimZ - p.z, aimX - p.x) + (this.rng() - 0.5) * 2 * (1 - q) * 0.12 * (1.2 - statOf(p, "Vision", this) / 99 * 0.4);
        const v = 11 + q * 4; this.release(p); const b = this.ball; b.vx = Math.cos(dir) * v; b.vz = Math.sin(dir) * v; b.vy = 0.3;
        this.pendingPass = { from: p.slot, t, self: true }; p.boostUntil = t + 1; p.facing = Math.atan2(tz * along, tx * along); break;
      }
      case "wallkick": this.wallKick(p, ix, iz, wall, q); break;
    }
    p.skillCd = t + 1.5 - q * 0.6 + (move === "roulette" || move === "nutmeg" ? 0.4 : 0);
    if (move !== "wallkick") this.skillDone(p, move, ok);
  }

  // fin d'un geste technique : animation, enchaînement (combo) et jauge Eurêka
  skillDone(p, move, ok, cd = 0) {
    const t = this.time; if (cd) p.skillCd = t + cd;
    p.action = move; p.actionUntil = t + ({ roulette: 0.45, elastico: 0.45, rainbow: 0.55, sombrero: 0.45, dragback: 0.4, fakeshot: 0.4 }[move] || 0.35);
    const again = p.lastMove === move && p.comboUntil > t; // répéter le même geste ne fait pas monter l'enchaînement
    if (!ok) p.combo = 0; else if (!again) p.combo = p.comboUntil > t ? Math.min(5, p.combo + 1) : 1;
    p.comboUntil = ok ? t + COMBO_TIME : 0; p.chainAt = t + 0.3; p.lastMove = move;
    const S = this.stats[p.slot]; if (ok) { S.skills++; S.combo = Math.max(S.combo, p.combo); this.gain(p, again ? 1 : 4 + p.combo * 2.5); }
    this.event("SKILL", p.slot, { move, ok, ...(ok && p.combo > 1 ? { combo: p.combo } : {}) }, ok ? "dribble_reussi" : null);
  }

  // Appui mural : le joueur prend appui sur la paroi pour rebondir (esquive, relance)
  wallKick(p, ix, iz, wall, q) {
    const t = this.time; const tx = -wall.nz, tz = wall.nx;
    const along = (p.vx * tx + p.vz * tz) || (ix * tx + iz * tz) || 1;
    const sAlong = Math.sign(along) * Math.min(6, Math.abs(along) * 1.1 + 1.5);
    const push = 4 + q * 2.5;
    const wallSide = Math.sign(Math.cos(p.facing) * wall.nz - Math.sin(p.facing) * wall.nx) || 1; // paroi à droite (+1) ou à gauche
    p.vx = tx * sAlong + wall.nx * push; p.vz = tz * sAlong + wall.nz * push; p.facing = Math.atan2(p.vz, p.vx); p.diveDir = wallSide;
    p.dodgeUntil = t + 0.35; p.dodge = clamp(0.25 + q * 0.4, 0, 0.8); p.dashUntil = t + 0.25;
    p.skillCd = t + 1.2 - q * 0.4; p.action = "wallkick"; p.actionUntil = t + 0.4;
    this.event("SKILL", p.slot, { move: "wallkick", ok: true });
  }

  // paroi la plus proche (hors bouche de but) : distance et normale vers l'intérieur du terrain
  nearWall(p) {
    const walls = [{ d: FIELD.HZ - p.z, nx: 0, nz: -1 }, { d: FIELD.HZ + p.z, nx: 0, nz: 1 }];
    if (Math.abs(p.z) > FIELD.GOAL_HW + 0.5) walls.push({ d: FIELD.HX - p.x, nx: -1, nz: 0 }, { d: FIELD.HX + p.x, nx: 1, nz: 0 });
    return walls.sort((a, c) => a.d - c.d)[0];
  }
  nearestOpp(p, r) { let best = null; for (const o of this.players) { if (o.team === p.team) continue; const d = hyp(o.x - p.x, o.z - p.z); if (d < r && (!best || d < best.d)) best = { o, d }; } return best?.o || null; }
  defenderAhead(p, r = 2.4) {
    for (const o of this.players) {
      if (o.team === p.team || (this.isKeeper(o) && this.inOwnBox(o))) continue; const dx = o.x - p.x, dz = o.z - p.z, d = hyp(dx, dz);
      if (d < r && Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - p.facing), Math.cos(Math.atan2(dz, dx) - p.facing))) < 0.6) return o;
    }
    return null;
  }

  dive(p, inp) {
    if (p.diveUntil > this.time || p.tackleCd > 0) return;
    const b = this.ball;
    const dirZ = inp.mz !== 0 ? Math.sign(inp.mz) : Math.sign((b.z + b.vz * 0.3) - p.z) || 1;
    const reflex = statOf(p, "Réflexes", this);
    const s = 4.5 + reflex / 99 * 4.5;
    p.vx = (inp.mx || 0) * 2; p.vz = dirZ * s; p.diveUntil = this.time + 0.55; p.diveDir = dirZ;
    p.stunUntil = this.time + 0.9; p.tackleCd = 1.2; p.action = "dive"; p.actionUntil = this.time + 0.9;
  }

  activatePowerUp(p, k = 0) {
    const u = p.pus[k]; if (!u || u.cd > this.time || this.phase !== "play" && this.phase !== "kickoff") return false;
    const fx = u.def.arena; const t = this.time;
    if ((fx.effect === "shockwave" || fx.effect === "freezeNearest") && this.phase !== "play") return false; // pas pendant le coup d'envoi
    // joueurs protégés : après une faute, ou gardien tenant le ballon dans sa surface
    const shielded = q => q.protectedUntil > t || (this.isKeeper(q) && this.inOwnBox(q) && q.holdUntil > t && this.ball.owner === q.slot);
    u.until = t + fx.duration; u.cd = t + fx.cooldown * (p.mods || NEUTRAL).puCd;
    this.stats[p.slot].powerups++;
    const extra = { pu: u.def.id, effect: fx.effect, k };
    switch (fx.effect) {
      case "teamStamina": for (const q of this.players) if (q.team === p.team) q.stamina = Math.min(100, q.stamina + fx.value); break;
      case "teamAura": this.auras.push({ kind: "mind", team: p.team, until: u.until, value: fx.value }); break;
      case "teamSpeed": this.auras.push({ kind: "speed", team: p.team, until: u.until, value: fx.value || 1.1 }); break;
      case "keeperWall": this.auras.push({ kind: "keeper", team: p.team, until: u.until, value: fx.value || 1.4 }); break;
      case "slowAura": this.slows.push({ team: p.team, until: u.until, value: fx.value, radius: fx.radius, get x() { return p.x; }, get z() { return p.z; } }); break;
      case "dash": { // élan explosif dans la direction du regard
        const v = fx.value || 8, base = hyp(p.vx, p.vz) * 0.5;
        p.vx = Math.cos(p.facing) * (base + v); p.vz = Math.sin(p.facing) * (base + v); p.dashUntil = t + 0.35;
        break;
      }
      case "shockwave": { // onde de choc : repousse et étourdit les adversaires proches
        const hit = [];
        for (const q of this.players) {
          if (q.team === p.team || shielded(q)) continue;
          const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz) || 0.01;
          if (d > (fx.radius || 4)) continue;
          q.vx += dx / d * 7; q.vz += dz / d * 7; q.stunUntil = Math.max(q.stunUntil, t + (fx.value || 0.8));
          if (this.ball.owner === q.slot) { this.release(q); const b = this.ball; b.vx = dx / d * 4; b.vz = dz / d * 4; b.vy = 1; }
          hit.push(q.slot);
        }
        extra.hit = hit; break;
      }
      case "freezeNearest": { // gel : l'adversaire le plus proche est immobilisé (et lâche le ballon)
        let best = null;
        for (const q of this.players) { if (q.team === p.team || shielded(q)) continue; const d = hyp(q.x - p.x, q.z - p.z); if (d <= (fx.radius || 6) && (!best || d < best.d)) best = { q, d }; }
        if (best) {
          const q = best.q; q.stunUntil = Math.max(q.stunUntil, t + (fx.value || 1.5)); q.vx *= 0.2; q.vz *= 0.2;
          if (this.ball.owner === q.slot) { this.release(q); q.kickCd = 0.6; }
          extra.victim = q.slot;
        }
        break;
      }
    }
    this.event("POWERUP", p.slot, extra, "power_up");
    return true;
  }

  // fin anticipée d'un power-up « à usage unique » (tir parfait, tacle assuré…)
  consumePu(p, effect) { for (const u of p.pus) if (u.until > this.time && u.def.arena.effect === effect) u.until = Math.min(u.until, this.time + 0.05); }

  checkFirewalls() {
    const o = this.owner(); if (!o) return;
    for (const p of this.players) {
      if (p.team === o.team) continue;
      const fw = activeFx(p, "firewall", this); if (!fw) continue;
      if (hyp(p.x - o.x, p.z - o.z) < (fw.radius || 3)) {
        this.release(o); o.kickCd = 0.6;
        const b = this.ball; const d = hyp(p.x - b.x, p.z - b.z) || 1;
        b.vx = (p.x - b.x) / d * 5; b.vz = (p.z - b.z) / d * 5; b.vy = 1.2;
        this.event("FIREWALL", p.slot, { victim: o.slot });
        return;
      }
    }
  }

  finish() {
    this.phase = "ended";
    const r = this.ratings();
    this.event("END", -1, { score: [...this.score], mvp: r.mvp });
  }

  ratings() {
    const res = this.players.map((p, i) => {
      const s = this.stats[i]; const won = Math.sign(this.score[p.team] - this.score[1 - p.team]);
      const conceded = this.score[1 - p.team];
      let r = 6 + s.skills * 0.04 + s.steals * 0.06 + s.goals * 1.1 + s.assists * 0.7 + s.onTarget * 0.15 + s.saves * 0.35 + s.tackles * 0.2 + s.passesOk * 0.04 - s.fouls * 0.15 + won * 0.4;
      if (this.isKeeper(p)) r -= conceded * 0.25;
      return Math.round(clamp(r, 3, 10) * 10) / 10;
    });
    let mvp = 0; res.forEach((r, i) => { if (r > res[mvp]) mvp = i; });
    return { ratings: res, mvp };
  }

  // ── Vue réseau compacte ──────────────────────────────────
  snapshot() {
    const r2 = v => Math.round(v * 100) / 100;
    const b = this.ball; const cd = u => (u ? Math.max(0, r2(u.cd - this.time)) : 0);
    return {
      k: this.tick, t: r2(this.time), ph: this.phase, h: this.half, c: Math.ceil(this.clock()), s: [...this.score],
      sp: this.setPiece ? { k: this.setPiece.kind, tm: this.setPiece.team, x: r2(this.setPiece.x), z: r2(this.setPiece.z), p: this.setPiece.taker, r: Math.max(0, r2(this.setPiece.until - this.time)) } : null,
      ...(this.focus ? (() => { const f = this.players[this.focus.slot]; return f.sig ? { sg: { p: f.slot, e: r2(this.time - f.sig.t0), w: f.sig.win.map(r2), r: f.sig.res } } : {}; })() : {}),
      b: [r2(b.x), r2(b.y), r2(b.z), r2(b.vx), r2(b.vy), r2(b.vz), b.owner],
      // p : [x, z, vx, vz, regard, endurance, drapeaux, charge, action, recharge PU1, sens du plongeon, recharge PU2, PU actifs (bits),
      //      jauge Eurêka, enchaînement de gestes, centre et demi-largeur de la zone verte (pendant la charge)]
      p: this.players.map(p => { const act = p.pus.reduce((m, u, i) => m | (u.until > this.time ? 1 << i : 0), 0); return [r2(p.x), r2(p.z), r2(p.vx), r2(p.vz), r2(p.facing), Math.round(p.stamina),
        (p.sprinting ? 1 : 0) | (p.stunUntil > this.time ? 2 : 0) | (p.diveUntil > this.time ? 4 : 0) | (act ? 8 : 0) | (p.charging ? 16 : 0) | (p.holdUntil > this.time ? 32 : 0) | (p.callUntil > this.time ? 64 : 0) | (p.dashUntil > this.time ? 128 : 0) | (p.pressing ? 256 : 0) | (p.feintedUntil > this.time ? 512 : 0) | (p.out ? 1024 : 0),
        r2(p.charge), p.action, cd(p.pus[0]), p.diveDir, cd(p.pus[1]), act, Math.floor(p.eureka), p.comboUntil > this.time ? p.combo : 0,
        ...(p.charging && p.sweet ? [r2(p.sweet.c), r2(p.sweet.w)] : [])]; }),
    };
  }
}

// Changement de joueur : meilleur coéquipier à contrôler (jamais un autre humain).
// Porteur du ballon s'il est piloté par un bot, sinon le joueur de champ le mieux placé par rapport au ballon
// (en défense, bonus à ceux placés entre le ballon et notre but).
export function bestSwitchTarget(sim, fromSlot, exclude = null) {
  const me = sim.players[fromSlot]; if (!me) return -1;
  const b = sim.ball; const owner = sim.owner();
  const cands = sim.players.filter(q => q.team === me.team && q !== me && !q.human && !exclude?.has(q.slot));
  if (!cands.length) return -1;
  if (owner && owner.team === me.team && cands.includes(owner)) return owner.slot;
  const field = cands.filter(q => !sim.isKeeper(q)); const pool = field.length ? field : cands;
  const ownX = sim.ownGoalX(me.team); const bx = b.x + b.vx * 0.4, bz = b.z + b.vz * 0.4;
  let best = null;
  for (const q of pool) {
    let sc = hyp(q.x - bx, q.z - bz);
    if (owner && owner.team !== me.team && Math.abs(q.x - ownX) < Math.abs(bx - ownX)) sc -= 2.5;
    if (!best || sc < best.sc) best = { q, sc };
  }
  return best ? best.q.slot : -1;
}
