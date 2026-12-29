// Carrière d'un joueur (RPG) : maîtrise de chaque scientifique, préparations (talents, crampons, célébration),
// missions du jour, records des ateliers, cumul des beaux gestes. Module isomorphe : le serveur l'applique aux comptes,
// le navigateur l'applique aux invités (stockage local). Rien ici ne donne d'avantage chiffré : voir data/builds.js.
import { PLAYERS } from "./data/content.js";
import { makeRng } from "./rng.js";
import { MASTERY_XP, masteryLevel, sanitizeBuild, TALENT_TIERS, BOOTS, CELEBRATIONS } from "./data/builds.js";
import { DRILLS, DRILL_BY_ID, medalOf } from "./data/drills.js";

const int = (v, max = 1e6) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);
const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
const own = (o, k) => (isObj(o) && Object.hasOwn(o, k) ? o[k] : undefined);

export const TOTAL_KEYS = ["goals", "assists", "saves", "tackles", "steals", "perfect", "aerial", "skills", "signatures", "sigGoals", "aerialGoals"];
// bornes de vraisemblance d'une feuille de match (un match dure au plus 10 minutes)
const LIMITS = { goals: 40, assists: 30, saves: 60, tackles: 60, shots: 120, steals: 80, perfect: 80, aerial: 60, skills: 150, signatures: 12, sigGoals: 12, aerialGoals: 30, combo: 5, goalsFor: 60, goalsAgainst: 60 };

export const MISSION_XP = 60, MISSION_ALL_BONUS = 90;
export const SOLO_XP_FACTOR = 0.4, SOLO_XP_DAY = 400;      // XP de grade en solo : réduite et plafonnée par jour (hors classement)
const SOLO_MASTERY_DAY = 700;                               // XP de maîtrise gagnée en solo par jour

// ── Missions du jour : trois par jour, les mêmes pour tout le monde ──
const M = (id, icon, key, target, fr, en, max = false) => ({ id, icon, key, target, max, fr, en });
export const MISSIONS = [
  M("goals", "⚽", "goals", 3, "Marquer 3 buts en Arène", "Score 3 Arena goals"),
  M("assists", "🅰️", "assists", 2, "Offrir 2 passes décisives", "Give 2 assists"),
  M("perfect", "🎯", "perfect", 4, "Réussir 4 frappes en zone verte", "Hit 4 green-zone shots"),
  M("skills", "🪄", "skills", 8, "Réussir 8 gestes techniques", "Land 8 skill moves"),
  M("combo", "🔗", "combo", 3, "Enchaîner 3 gestes sans perdre le ballon", "Chain 3 skill moves in a row", true),
  M("tackles", "🛡️", "tackles", 4, "Réussir 4 tacles ou récupérations au pressing", "Win 4 tackles or presses"),
  M("steals", "🧲", "steals", 5, "Intercepter 5 ballons", "Intercept 5 balls"),
  M("aerial", "🤸", "aerial", 2, "Tenter 2 têtes, volées ou retournés", "Try 2 headers, volleys or bicycle kicks"),
  M("signature", "💡", "signatures", 1, "Déclencher une frappe signature Eurêka", "Unleash a Eureka signature shot"),
  M("win", "🏆", "wins", 1, "Gagner un match, en Arène ou en Manager", "Win a match, Arena or Manager"),
  M("play", "🧪", "played", 2, "Jouer 2 matchs jusqu'au bout", "Play 2 full matches"),
  M("drill", "🎓", "medals", 1, "Décrocher une médaille dans un atelier", "Earn a medal in a drill"),
];
const MISSION_BY_ID = Object.assign(Object.create(null), Object.fromEntries(MISSIONS.map(m => [m.id, m])));
export const getMission = id => MISSION_BY_ID[id] || null;
export const dayKey = (d = new Date()) => new Date(d).toISOString().slice(0, 10); // jour UTC : le même pour le serveur et tous les joueurs
export function missionsOfDay(day) {
  let h = 2166136261; for (const c of String(day)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = [...MISSIONS], out = [];
  const rng = makeRng(h); for (let i = 0; i < 3; i++) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

export const emptyCareer = () => ({ mastery: {}, builds: {}, totals: {}, bestCombo: 0, missions: { day: "", prog: {}, done: [], streak: 0, last: "", total: 0 }, drills: {}, solo: { day: "", xp: 0, mastery: 0 } });

// Remet une carrière (ancienne, partielle ou hostile) dans sa forme attendue ; ne conserve que des valeurs valides.
export function cleanCareer(c) {
  const out = emptyCareer(); if (!isObj(c)) return out;
  for (const p of PLAYERS) { const x = int(own(c.mastery, p.id)); if (x) out.mastery[p.id] = x; }
  for (const p of PLAYERS) if (isObj(own(c.builds, p.id))) out.builds[p.id] = sanitizeBuild(c.builds[p.id], masteryLevel(out.mastery[p.id] || 0));
  for (const k of TOTAL_KEYS) { const v = int(own(c.totals, k)); if (v) out.totals[k] = v; }
  out.bestCombo = int(c.bestCombo, 5);
  const m = own(c, "missions"), date = v => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : "");
  if (isObj(m)) {
    out.missions = { day: date(m.day), prog: {}, done: [], streak: int(m.streak, 9999), last: date(m.last), total: int(m.total) };
    for (const x of MISSIONS) { const v = int(own(m.prog, x.id), 999); if (v) out.missions.prog[x.id] = v; if (Array.isArray(m.done) && m.done.includes(x.id)) out.missions.done.push(x.id); }
  }
  for (const d of DRILLS) { const r = own(c.drills, d.id); if (isObj(r)) out.drills[d.id] = { best: int(r.best, d.max), tries: int(r.tries), day: date(r.day) }; }
  if (isObj(c.solo)) out.solo = { day: date(c.solo.day), xp: int(c.solo.xp, SOLO_XP_DAY), mastery: int(c.solo.mastery, SOLO_MASTERY_DAY) };
  return out;
}

function rollDay(c, day) {
  if (c.missions.day !== day) {
    const y = dayKey(new Date(Date.parse(day) - 864e5)); if (c.missions.last !== y && c.missions.last !== day) c.missions.streak = 0;
    c.missions.day = day; c.missions.prog = {}; c.missions.done = [];
  }
  if (c.solo.day !== day) c.solo = { day, xp: 0, mastery: 0 };
}

// Avance les missions du jour ; renvoie { list: [{ id, prog, target, just }], xp }
function advanceMissions(c, inc, day) {
  const list = []; let xp = 0; const todays = missionsOfDay(day);
  for (const m of todays) {
    const was = c.missions.prog[m.id] || 0, v = int(inc[m.key], 999); const now = Math.min(m.target, m.max ? Math.max(was, v) : was + v);
    if (now) c.missions.prog[m.id] = now;
    const just = now >= m.target && !c.missions.done.includes(m.id);
    if (just) { c.missions.done.push(m.id); c.missions.total++; xp += MISSION_XP; }
    list.push({ id: m.id, prog: now, target: m.target, just, done: c.missions.done.includes(m.id) });
  }
  if (xp && todays.every(m => c.missions.done.includes(m.id))) { xp += MISSION_ALL_BONUS; c.missions.streak = c.missions.last === dayKey(new Date(Date.parse(day) - 864e5)) ? c.missions.streak + 1 : 1; c.missions.last = day; }
  return { list, xp };
}

export function masteryXpFor(e) {
  if (e.mode !== "arena" || !e.charId) return 0;
  let v = e.result === "W" ? 34 : e.result === "D" ? 26 : 20;
  v += 6 * Math.min(int(e.goals), 5) + 5 * Math.min(int(e.assists), 5) + 3 * Math.min(int(e.saves), 8) + 2 * Math.min(int(e.tackles) + int(e.steals), 10) + 2 * Math.min(int(e.perfect), 6) + Math.min(int(e.skills), 12) + 6 * Math.min(int(e.signatures), 3) + 3 * Math.min(int(e.aerial), 4);
  if (e.abandoned) v *= 0.5;
  return Math.round(v);
}

export function unlocksBetween(a, b) {
  const out = []; if (b <= a) return out;
  for (const t of TALENT_TIERS) if (t.level > a && t.level <= b) out.push({ kind: "talent", id: t.id, level: t.level });
  for (const x of BOOTS) if (x.level > a && x.level <= b) out.push({ kind: "boots", id: x.id, level: x.level });
  for (const x of CELEBRATIONS) if (x.level > a && x.level <= b) out.push({ kind: "celebration", id: x.id, level: x.level });
  return out;
}

// Feuille de match reçue d'un navigateur (solo contre les bots) : seules des valeurs vraisemblables sont gardées.
export function cleanSoloEntry(e) {
  if (!isObj(e) || !["W", "D", "L"].includes(e.result) || !["arena", "manager"].includes(e.mode)) return null;
  const out = { mode: e.mode, result: e.result, vsHuman: false, oppElo: null, solo: true, abandoned: false, mvp: false };
  for (const k in LIMITS) out[k] = int(e[k], LIMITS[k]);
  out.goals = Math.min(out.goals, out.goalsFor); out.assists = Math.min(out.assists, out.goalsFor); out.sigGoals = Math.min(out.sigGoals, out.goals, out.signatures); out.aerialGoals = Math.min(out.aerialGoals, out.goals);
  if (out.goalsFor > out.goalsAgainst !== (out.result === "W") || out.goalsFor < out.goalsAgainst !== (out.result === "L")) return null;
  out.charId = PLAYERS.some(p => p.id === e.charId) ? e.charId : null;
  out.opponentName = "Bots"; out.date = new Date().toISOString();
  return out;
}

// Applique un match à la carrière (la modifie) ; renvoie ce qui a changé, pour l'écran de fin.
export function applyCareerMatch(c, e, { now = new Date() } = {}) {
  const day = dayKey(now); rollDay(c, day);
  for (const k of TOTAL_KEYS) { const v = int(e[k], LIMITS[k]); if (v) c.totals[k] = int((c.totals[k] || 0) + v); }
  c.bestCombo = Math.max(c.bestCombo, int(e.combo, 5));
  let mastery = null; let gain = masteryXpFor(e);
  if (gain) {
    if (e.solo) { gain = Math.min(gain, SOLO_MASTERY_DAY - c.solo.mastery); c.solo.mastery += Math.max(0, gain); }
    const before = c.mastery[e.charId] || 0, after = Math.min(MASTERY_XP.at(-1) * 5, before + Math.max(0, gain)); c.mastery[e.charId] = after;
    const la = masteryLevel(before), lb = masteryLevel(after);
    mastery = { charId: e.charId, gained: after - before, xp: after, level: lb, levelUp: lb > la, unlocks: unlocksBetween(la, lb) };
  }
  const inc = { ...e, wins: e.result === "W" ? 1 : 0, played: e.abandoned ? 0 : 1 };
  const missions = advanceMissions(c, inc, day);
  return { mastery, missions: missions.list, missionXp: missions.xp };
}
// XP de grade d'un match solo : part réduite, plafonnée par jour
export function soloXp(c, xp) { const v = Math.max(0, Math.min(Math.round(xp * SOLO_XP_FACTOR), SOLO_XP_DAY - c.solo.xp)); c.solo.xp += v; return v; }

// Résultat d'un atelier : record, médaille, mission du jour
export function applyDrill(c, id, score, { now = new Date() } = {}) {
  const d = typeof id === "string" ? DRILL_BY_ID[id] : null; if (!d || !Number.isFinite(score) || score < 0) return null;
  const day = dayKey(now); rollDay(c, day);
  const v = int(score, d.max), r = c.drills[id] || { best: 0, tries: 0, day: "" }; const before = medalOf(d, r.best), medal = medalOf(d, v), record = v > r.best;
  c.drills[id] = { best: Math.max(r.best, v), tries: int(r.tries + 1), day: record ? day : r.day };
  const missions = advanceMissions(c, { medals: medal ? 1 : 0 }, day);
  const newMedal = medal > before ? medal : 0;
  return { id, score: v, best: c.drills[id].best, record, medal, newMedal, missions: missions.list, missionXp: missions.xp, xp: newMedal ? 20 * (newMedal - before) : 0 };
}

// Un invité a-t-il quelque chose à reprendre ? (maîtrise, records, réglages ou missions entamées)
export const hasProgress = c => !!c && [c.mastery, c.drills, c.builds, c.missions?.prog].some(o => o && Object.keys(o).length > 0);

// Reprise de la progression d'un invité à la création de son compte : acceptée une seule fois, plafonnée (déclarée par le navigateur).
export function importGuest(c, guest) {
  if (c.imported || Object.keys(c.mastery).length || Object.keys(c.drills).length) return false;
  const g = cleanCareer(guest), cap = MASTERY_XP[3];
  for (const id in g.mastery) c.mastery[id] = Math.min(cap, g.mastery[id]);
  for (const id in g.builds) c.builds[id] = sanitizeBuild(g.builds[id], masteryLevel(c.mastery[id] || 0));
  for (const id in g.drills) c.drills[id] = g.drills[id];
  c.missions = g.missions; c.missions.streak = Math.min(c.missions.streak, 7); c.solo = g.solo; c.bestCombo = g.bestCombo; c.imported = true;
  return true;
}
