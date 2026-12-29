// Chorégraphie du menu principal : petites scènes de jeu (3 à 4 s) où le scientifique choisi affronte un rival.
// Module de calcul PUR (ni 3D ni navigateur, donc testable) : pour un instant t d'une scène, il donne la place, la
// direction et le geste de chaque joueur ainsi que la position du ballon. L'affichage est dans heroStage.js.
//
// Repère : x vers la droite de l'écran, y vers le haut, z vers la caméra (mètres). Une direction est l'angle du joueur :
// 0 = face à la caméra, π/2 = vers la droite de l'écran. Les instants de contact pied-ballon viennent des animations
// du jeu (heroMoves.test.js vérifie que le ballon part bien du pied, de la tête ou des mains).
import { PLAYERS, getPlayer } from "../../shared/data/content.js";
import { roleFit } from "../../shared/data/profileText.js";

const R = Math.PI / 2, BALL_R = 0.11, FOOT = 0.44;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;

// Point du corps (gauche, haut, avant) → repère de la scène
export const local = (x, z, a, [l, y, f]) => [x + l * Math.cos(a) + f * Math.sin(a), y, z - l * Math.sin(a) + f * Math.cos(a)];

// Trajet : points [t, x, z] reliés par une courbe douce (vitesse continue, arrêt aux extrémités répétées)
function track(keys, t) {
  const n = keys.length; if (n === 1 || t <= keys[0][0]) return [keys[0][1], keys[0][2]]; if (t >= keys[n - 1][0]) return [keys[n - 1][1], keys[n - 1][2]];
  let i = 0; while (keys[i + 1][0] < t) i++;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(n - 1, i + 2)], h = p2[0] - p1[0], k = (t - p1[0]) / h, k2 = k * k, k3 = k2 * k;
  return [1, 2].map(c => {
    const m1 = i ? (p2[c] - p0[c]) / (p2[0] - p0[0]) : (p2[c] - p1[c]) / h, m2 = i + 2 < n ? (p3[c] - p1[c]) / (p3[0] - p1[0]) : (p2[c] - p1[c]) / h;
    return (2 * k3 - 3 * k2 + 1) * p1[c] + (k3 - 2 * k2 + k) * h * m1 + (3 * k2 - 2 * k3) * p2[c] + (k3 - k2) * h * m2;
  });
}
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// Joueur à l'instant t : place, vitesse, direction (imposée par `face`, sinon celle de la course), geste en cours
function actor(A, t) {
  const [x, z] = track(A.pos, t), d = 0.04, [x0, z0] = track(A.pos, t - d), [x1, z1] = track(A.pos, t + d), vx = (x1 - x0) / (2 * d), vz = (z1 - z0) / (2 * d), speed = Math.hypot(vx, vz);
  let a;
  if (A.face) { let i = 0; while (i + 1 < A.face.length && A.face[i + 1][0] <= t) i++; const [t0, f] = A.face[i], nx = A.face[i + 1]; a = nx ? turn(f, nx[1], clamp((t - t0) / (nx[0] - t0), 0, 1)) : f; }
  else a = speed > 0.25 ? Math.atan2(vx, vz) : A.dir ?? R;
  let act = null, side = 1, from = 0, actT = 0.5;
  for (const [t0, t1, name, o] of A.act || []) if (t >= t0 && t < t1) { act = name; from = t0; side = o?.side ?? 1; if (o?.ramp) actT = clamp((t - t0) / o.ramp, 0, 1); }
  return { x, z, a, speed, action: act || (speed > 5.2 ? "sprint" : speed > 0.35 ? "run" : A.rest || "idle"), actionT: actT, side, from };
}

// Ballon : suite d'étapes [t, étape]. « h » / « r » = au pied du héros / du rival ; { at: [g, h, av], who } = point du
// corps ; { to, until, apex } = vol en cloche ou à ras de terre jusqu'à `to`.
function ballAt(S, t, h, r) {
  let i = 0; while (i + 1 < S.ball.length && S.ball[i + 1][0] <= t) i++;
  const [t0, seg] = S.ball[i], who = (seg.who || seg) === "r" ? r : h;
  if (typeof seg === "string") { const push = Math.abs(Math.sin(t * 7)) * 0.16 * clamp(who.speed / 5, 0, 1); return { p: local(who.x, who.z, who.a, [0, BALL_R, FOOT + push]) }; }
  if (seg.at) { const k = seg.lift ? clamp((t - t0) / seg.lift, 0, 1) : 1; return { p: local(who.x, who.z, who.a, [seg.at[0], lerp(BALL_R, seg.at[1], k * k * (3 - 2 * k)), seg.at[2]]), glow: !!seg.glow }; }
  const p0 = seg.from || ballAt({ ...S, ball: S.ball.slice(0, i) }, t0, at(S, "h", t0), at(S, "r", t0)).p, k = clamp((t - t0) / (seg.until - t0), 0, 1), top = seg.apex || 0;
  return { p: [lerp(p0[0], seg.to[0], k), lerp(p0[1], seg.to[1], k) + 4 * top * k * (1 - k), lerp(p0[2], seg.to[2], k)], glow: !!seg.glow, flying: k < 1 };
}
const at = (S, who, t) => (S[who] ? actor(S[who], t) : { x: 9, z: 0, a: 0, speed: 0 });

/** État complet d'une scène à l'instant t (secondes). */
export function sceneAt(S, t) { const h = at(S, "h", t), r = S.r ? at(S, "r", t) : null; return { h, r, ball: ballAt(S, t, h, r || h), aura: !!S.aura && t >= S.aura[0] && t < S.aura[1], impact: S.impact ?? null }; }
/** Vitesse de défilement : ralenti autour du geste, comme à la télévision. */
export const rateAt = (S, t) => (S.slow && t >= S.slow[0] && t < S.slow[1] ? S.slow[2] : 1);

const TO_CAMERA = (x, y = 1.5) => [x, y, 6.4]; // frappe qui file à côté de la caméra
// Dribble en un contre un : le héros élimine le rival, lancé dans le mauvais sens
const beat = (move, { side = 1, dur = 0.45 } = {}) => ({
  id: move, label: "skill." + move, dur: 2.7, slow: [0.72, 1.22, 0.45], impact: 0.95,
  h: { pos: [[0, -3.5, -0.35], [0.8, -0.55, -0.1], [1.2, 0.45, 0.55], [1.7, 2, 0.6], [2.7, 5.6, 0.3]], act: [[0.76, 0.76 + dur, move, { side }]] },
  r: { pos: [[0, 2.5, -0.1], [0.75, 0.85, -0.05], [1.05, 0.55, -0.4], [2.7, 0.3, -0.55]], face: [[0, -R]], act: [[1.0, 2.1, "stunned"]] },
  ball: [[0, "h"]],
});
// Ballon par-dessus le rival, repris derrière lui
const over = (move, apex) => ({
  id: move, label: "skill." + move, dur: 3, slow: [0.66, 1.3, 0.5], impact: 0.8,
  h: { pos: [[0, -3.8, -0.2], [0.72, -0.95, 0], [1.15, 0.2, 0.6], [1.65, 2, 0.45], [2.3, 3.6, 0.3], [3, 5.6, 0.3]], act: [[0.62, 1.12, move]] },
  r: { pos: [[0, 2.3, 0], [0.75, 0.6, 0], [3, 0.3, -0.2]], face: [[0, -R], [1.05, -R], [1.45, R]], act: [[1.5, 2.6, "stunned"]] },
  ball: [[0, "h"], [0.8, { to: [2.35, BALL_R, 0.42], until: 1.62, apex }], [1.62, "h"]],
});
const SCENES = {
  stepover: beat("stepover", { dur: 0.35 }), elastico: beat("elastico"), roulette: beat("roulette"), cut: beat("cut", { side: -1, dur: 0.3 }), fakeshot: beat("fakeshot", { dur: 0.42 }), dragback: beat("dragback", { dur: 0.4 }),
  sombrero: over("sombrero", 2.1), rainbow: over("rainbow", 2.5),
  nutmeg: {
    id: "nutmeg", label: "skill.nutmeg", dur: 2.7, slow: [0.68, 1.2, 0.45], impact: 0.95,
    h: { pos: [[0, -3.5, -0.2], [0.72, -0.75, 0], [1.1, 0.25, 0.62], [1.5, 1.6, 0.4], [2.7, 5.6, 0.2]], act: [[0.68, 0.98, "nutmeg"]] },
    r: { pos: [[0, 2.4, 0], [0.75, 0.62, 0], [2.7, 0.5, 0]], face: [[0, -R]], act: [[1.1, 2.2, "stunned"]] },
    ball: [[0, "h"], [0.84, { to: [1.95, BALL_R, 0.3], until: 1.5 }], [1.5, "h"]],
  },
  tackle: {
    id: "tackle", label: "home.move.tackle", dur: 3, slow: [0.84, 1.34, 0.45], impact: 1,
    h: { pos: [[0, -3.6, 1], [0.84, -0.95, 0.4], [1.02, -0.35, 0.25], [1.5, 0.6, 0.25], [1.95, 1.1, 0.4], [3, 4.6, 0.4]], act: [[0.88, 1.63, "tackle"]] },
    r: { pos: [[0, 4, -0.1], [1, 0.75, -0.05], [1.35, -0.1, -0.3], [1.8, -0.7, -0.45], [3, -0.85, -0.45]], act: [[1.08, 2.4, "stunned"]], dir: -R },
    ball: [[0, "r"], [1, { to: [1.75, BALL_R, 0.42], until: 1.95 }], [1.95, "h"]],
  },
  header: {
    id: "header", label: "home.move.header", dur: 2.8, slow: [0.8, 1.2, 0.4], impact: 0.97,
    h: { pos: [[0, -1.5, -0.2], [0.75, -0.2, 0], [0.97, 0, 0], [1.6, 0.35, 0.1], [2.8, 0.6, 0.2]], face: [[0, R], [0.6, 1.05]], act: [[0.81, 1.43, "header"]] },
    r: { pos: [[0, -2.5, -0.9], [0.8, -0.95, -0.5], [2.8, -0.8, -0.5]], face: [[0, 1.2]], act: [[0.9, 1.52, "header"], [1.6, 2.4, "stunned"]] },
    ball: [[0, { from: [4.4, 2.3, -1.2], to: local(0, 0, 1.05, [0, 1.98, 0.27]), until: 0.97, apex: 0.9 }], [0.97, { to: [4.8, 1.2, 3.4], until: 1.75, apex: 0.5 }]],
  },
  kick: {
    id: "kick", label: "home.move.kick", dur: 4, slow: [1.28, 1.62, 0.35], impact: 1.46,
    h: { pos: [[0, -3, -0.6], [0.75, -0.7, -0.15], [1.3, -0.05, 0], [2.1, 0.4, 0.35], [4, 0.5, 0.4]], face: [[0, R], [0.7, 0.95], [1.3, 0.55]], act: [[0.8, 1.35, "charge", { ramp: 0.5 }], [1.35, 1.9, "kick"], [2.2, 4, "celebrate"]] },
    ball: [[0, "h"], [1.46, { to: TO_CAMERA(1.1), until: 1.86, apex: 0.25 }]],
  },
  volley: {
    id: "volley", label: "home.move.volley", dur: 4, slow: [0.9, 1.3, 0.35], impact: 1.03,
    h: { pos: [[0, -1.3, -0.4], [0.8, -0.1, 0], [1.03, 0, 0], [4, 0.2, 0.2]], face: [[0, R], [0.55, 0.55]], act: [[0.89, 1.44, "volley", { side: 1 }], [2.1, 4, "celebrate"]] },
    ball: [[0, { from: [4.2, 1.7, -0.6], to: local(0, 0, 0.55, [0.43, 1.13, 0.9]), until: 1.03, apex: 1.1 }], [1.03, { to: TO_CAMERA(1.3, 1.6), until: 1.42 }]],
  },
  bicycle: {
    id: "bicycle", label: "home.move.bicycle", dur: 4.2, slow: [0.86, 1.36, 0.34], impact: 1.04,
    h: { pos: [[0, -1, -0.2], [0.75, 0, 0], [1.05, 0, 0], [4.2, 0, 0.1]], face: [[0, R], [0.4, R], [0.75, -R + 0.25], [2, -R + 0.25], [2.4, 0.3]], act: [[0.86, 1.81, "bicycle"], [2.35, 4.2, "celebrate"]] },
    ball: [[0, { from: [-4.4, 1.5, 1.4], to: local(0, 0, -R + 0.25, [-0.14, 2.16, 0.2]), until: 1.04, apex: 1.2 }], [1.04, { to: [5.2, 1.1, 1.2], until: 1.5, apex: 0.2 }]],
  },
  dive: {
    id: "dive", label: "home.move.dive", dur: 3.4, slow: [0.62, 1.12, 0.4], impact: 1, goal: true,
    h: { pos: [[0, -0.6, 0], [3.4, -0.6, 0]], face: [[0, 0.1]], rest: "keeperReady", act: [[0.6, 1.7, "dive", { side: 1 }], [2, 3.4, "celebrate"]] },
    ball: [[0, { from: [-1.4, 0.5, 6.6], to: local(-0.6, 0, 0.1, [1.5, 1.2, 0.06]), until: 1, apex: 0.35 }], [1, { to: [4.8, 1.3, 2.4], until: 1.6, apex: 0.5 }]],
  },
  signature: {
    id: "signature", label: null, dur: 5, slow: [1.18, 1.66, 0.35], impact: 1.42, aura: [0.1, 2.1],
    h: { pos: [[0, 0, 0], [1.5, 0, 0], [5, 0.15, 0.2]], face: [[0, 0.5]], act: [[0.12, 1.3, "windup", { ramp: 1 }], [1.3, 1.95, "sigkick"], [2.3, 5, "celebrate"]] },
    ball: [[0, { who: "h", at: [0.18, 1.02, 0.72], lift: 0.8, glow: true }], [1.42, { to: TO_CAMERA(1.2, 1.7), until: 1.8, glow: true }]],
  },
};
export const HERO_SCENES = SCENES;

// Programme d'un scientifique : ses scènes suivent son poste (le gardien plonge, l'attaquant frappe…) et varient d'un
// personnage à l'autre. Toujours au moins une frappe, un geste technique et un geste défensif, puis sa signature.
export function programOf(id) {
  const p = getPlayer(id); if (!p) return []; const role = roleFit(p.attributs)[0].role, n = PLAYERS.findIndex(x => x.id === id), pick = (list, k = 0) => list[(n + k) % list.length];
  const trick = pick(["stepover", "elastico", "roulette", "cut", "dragback", "fakeshot"]), lob = pick(["sombrero", "rainbow", "nutmeg"]), air = pick(["bicycle", "volley"]);
  const list = role === "gk" ? ["dive", "tackle", "kick", trick, "header"] : role === "def" ? ["tackle", trick, "header", "kick", lob] : role === "mid" ? [trick, air, "tackle", lob, "kick"] : ["kick", trick, "tackle", air, lob];
  return [...list, "signature"];
}
/** Rival de la scène : un autre scientifique, toujours le même pour un héros donné. */
export function rivalOf(id) { const n = PLAYERS.findIndex(x => x.id === id); return PLAYERS[(n + 5) % PLAYERS.length].id; }
