// Gestes de l'Arène : frappes acrobatiques (volée, retourné…), dribbles, frappe signature et célébrations à débloquer.
// Chaque fonction écrit une pose dans `p` pour un avancement u (0 → 1) ; s = côté du geste (+1 = gauche du joueur).
// À la fin (u = 1) la pose revient près de la position debout : le fondu vers la course reste naturel.
import { PX, PY, PZ, SMILE, OPEN, BROW, FURROW, SQUINT, rot, add, leg, arm, flatFoot, groundY, smoothstep, lerp, clamp } from "./posekit.js";

// Durées (s), poids du regard automatique et gestes orientés gauche / droite
export const MOVE_DUR = { chip: 0.5, volley: 0.55, bicycle: 0.95, chest: 0.5, heel: 0.45, windup: 0.95, sigkick: 0.65,
  elastico: 0.45, dragback: 0.4, sombrero: 0.5, rainbow: 0.6, grandpont: 0.4, fakeshot: 0.42 };
export const MOVE_LOOK = { chip: 0.3, volley: 0.2, bicycle: 0, chest: 0.3, heel: 0.2, windup: 0.15, sigkick: 0.15,
  elastico: 0.3, dragback: 0.4, sombrero: 0.35, rainbow: 0.2, grandpont: 0.4, fakeshot: 0.3 };
export const MOVE_SIDED = ["elastico", "grandpont", "volley", "fakeshot"];

const bump = (u, a, b) => Math.sin(Math.PI * clamp((u - a) / (b - a), 0, 1)); // cloche douce entre a et b

// Lob : le pied glisse sous le ballon et s'arrête net, buste en arrière
function chip(p, u) {
  p.fill(0);
  const back = smoothstep(0, 0.22, u), sw = smoothstep(0.2, 0.42, u), keep = 1 - smoothstep(0.62, 1, u);
  rot(p, "hips", -0.06 * sw * keep, (-0.2 * back + 0.35 * sw) * keep, 0);
  rot(p, "spine", (0.1 - 0.34 * sw) * keep); rot(p, "chest", -0.08 * sw * keep); rot(p, "head", 0.22 * keep - 0.25 * sw * keep);
  leg(p, 0, 0.3 * keep + 0.02, 0.1, 0.1, 0.44 * keep + 0.05);
  leg(p, 1, lerp(-0.6 * back, 0.72, sw) * keep, 0.08, 0.15, lerp(1.1 * back, 0.42, sw) * keep + 0.05, -0.45 * sw * keep);
  arm(p, 0, 0.2, 0.25 + 0.9 * keep, 0, 0.35); arm(p, 1, 0.35 * sw * keep, 0.25 + 0.7 * keep, 0, 0.4);
  flatFoot(p, 0);
  p[PY] = groundY(p); p[SMILE] = 0.4 * sw * keep; p[SQUINT] = 0.3 * keep;
  return p;
}
// Volée : corps couché sur le côté, jambe de frappe à l'horizontale
function volley(p, u, s) {
  p.fill(0);
  const load = smoothstep(0, 0.2, u), hit = smoothstep(0.16, 0.36, u), keep = 1 - smoothstep(0.62, 1, u), k = s > 0 ? 0 : 1, air = bump(u, 0.05, 0.85);
  const roll = -0.62 * load * keep * (k ? -1 : 1); // buste penché à l'opposé de la jambe de frappe
  rot(p, "hips", 0.02, (k ? 1 : -1) * lerp(-0.45 * load, 0.6, hit) * keep, -roll);
  rot(p, "spine", 0.08 * keep, 0, -roll * 0.35); rot(p, "chest", 0, (k ? -1 : 1) * 0.25 * hit * keep, -roll * 0.2); rot(p, "head", 0.1, 0, roll * 0.8);
  leg(p, k, lerp(0.25 * load, 1.25, hit) * keep, (0.35 + 0.5 * load) * keep + 0.04, 0.1, lerp(1.5 * load, 0.08, hit) * keep + 0.06, 0.55 * keep);
  leg(p, 1 - k, 0.2 * keep, 0.06 + 0.5 * load * keep, 0.1, 0.35 * keep + 0.05, 0.25 * air);
  arm(p, 1 - k, 0.3, 0.3 + 1.25 * keep, 0, 0.2); arm(p, k, -0.35 * hit * keep, 0.3 + 0.85 * keep, 0, 0.35);
  flatFoot(p, 1 - k, 1 - 0.6 * air);
  p[PY] = groundY(p) + 0.14 * air; p[OPEN] = hit * keep; p[FURROW] = 0.8 * keep; p[SQUINT] = 0.4 * hit * keep;
  return p;
}
// Retourné acrobatique : impulsion, corps à l'horizontale dos au sol, ciseau des jambes, réception sur le dos
function bicycle(p, u) {
  p.fill(0);
  const crouch = bump(u, 0, 0.18), fly = smoothstep(0.08, 0.34, u), hit = smoothstep(0.26, 0.44, u), land = smoothstep(0.5, 0.78, u), k = fly; // il se relève pendant le fondu vers la course
  rot(p, "hips", 0.25 * crouch - lerp(2.05, 1.5, land) * k, 0, 0);
  rot(p, "spine", (0.15 + 0.2 * hit) * k); rot(p, "chest", 0.12 * k); rot(p, "neck", 0.25 * k); rot(p, "head", 0.3 * k);
  // ciseau : la jambe gauche lance, la droite frappe
  leg(p, 0, (lerp(1.75, 0.35, hit) + 0.35 * land) * k + 0.55 * crouch, 0.08, 0.1, (lerp(0.35, 0.95, hit) + 0.4 * land) * k + 1.0 * crouch + 0.05, 0.3 * k);
  leg(p, 1, (lerp(-0.25, 1.75, hit) - 1.0 * land) * k + 0.55 * crouch, 0.06, 0.05, (lerp(1.45, 0.08, hit) + 0.7 * land) * k + 1.0 * crouch + 0.05, 0.6 * k);
  arm(p, 0, -0.35 * k + 0.3 * crouch, 0.25 + 1.15 * k, 0, 0.3 + 0.2 * land); arm(p, 1, -0.35 * k + 0.3 * crouch, 0.25 + 1.15 * k, 0, 0.3 + 0.2 * land);
  flatFoot(p, 0, 1 - k); flatFoot(p, 1, 1 - k);
  const g = groundY(p) * (1 - k), apex = 0.28 * bump(u, 0.08, 0.7);
  p[PY] = lerp(g, lerp(0.02, -0.9, land) + apex, k); p[PZ] = -0.12 * k;
  p[OPEN] = hit * k; p[FURROW] = 0.7 * k; p[SQUINT] = 0.5 * hit * k;
  return p;
}
// Contrôle de la poitrine : bras écartés, buste en arrière qui amortit
function chest(p, u) {
  p.fill(0);
  const e = smoothstep(0, 0.2, u) * (1 - smoothstep(0.62, 1, u)), give = bump(u, 0.15, 0.7);
  rot(p, "hips", -0.1 * e); rot(p, "spine", -0.3 * e + 0.14 * give); rot(p, "chest", -0.2 * e + 0.12 * give); rot(p, "neck", 0.2 * e); rot(p, "head", 0.42 * e);
  leg(p, 0, 0.3 * e + 0.03, 0.12, 0.1, 0.55 * e + 0.05 + 0.15 * give); leg(p, 1, 0.12 * e + 0.03, 0.12, 0.1, 0.5 * e + 0.05 + 0.15 * give);
  arm(p, 0, -0.2 * e, 0.2 + 1.05 * e, 0, 0.55); arm(p, 1, -0.2 * e, 0.2 + 1.05 * e, 0, 0.55);
  flatFoot(p, 0); flatFoot(p, 1);
  p[PY] = groundY(p); p[SQUINT] = 0.4 * e; p[FURROW] = 0.3 * e;
  return p;
}
// Talonnade
function heel(p, u) {
  p.fill(0);
  const fwd = smoothstep(0, 0.25, u), hit = smoothstep(0.25, 0.45, u), keep = 1 - smoothstep(0.6, 1, u);
  rot(p, "hips", 0.1 * hit * keep, 0.12 * keep); rot(p, "spine", 0.16 * keep); rot(p, "head", 0.1, -0.7 * hit * keep);
  leg(p, 0, 0.18 * keep, 0.08, 0.1, 0.36 * keep + 0.05);
  leg(p, 1, lerp(0.55 * fwd, -0.45, hit) * keep, 0.06, 0.1, lerp(0.35 * fwd, 1.25, hit) * keep + 0.05, -0.3 * keep);
  arm(p, 0, 0.35 * keep, 0.3 + 0.4 * keep, 0, 0.5); arm(p, 1, -0.3 * keep, 0.3 + 0.5 * keep, 0, 0.4);
  flatFoot(p, 0);
  p[PY] = groundY(p); p[SMILE] = 0.7 * hit * keep;
  return p;
}

// Frappe signature, préparation : l'énergie est rassemblée (accroupi, bras ramenés), puis le corps s'élève,
// bras ouverts, jambe armée ; la tension tient jusqu'à la frappe.
function windup(p, u) {
  p.fill(0);
  const gather = bump(u, 0, 0.42), rise = smoothstep(0.26, 0.6, u), hold = smoothstep(0.55, 0.7, u), tr = Math.sin(u * 90) * 0.02 * hold;
  rot(p, "hips", 0.3 * gather - 0.05 * rise, -0.35 * rise + tr, 0);
  rot(p, "spine", 0.4 * gather - 0.22 * rise, tr); rot(p, "chest", 0.15 * gather - 0.2 * rise, -0.18 * rise); rot(p, "neck", -0.05); rot(p, "head", 0.35 * gather + 0.12 * rise, 0.22 * rise);
  leg(p, 0, 0.75 * gather + 0.22 * rise, 0.14, 0.15, 1.25 * gather + 0.38 * rise + 0.05, 0.35 * rise);
  leg(p, 1, 0.75 * gather - 0.85 * rise, 0.14, 0.15, 1.25 * gather + 1.5 * rise + 0.05, 0.6 * rise);
  arm(p, 0, 0.9 * gather + 0.35 * rise, 0.15 + 1.35 * rise, -0.4 * gather, 1.5 * gather + 0.18, 0.2 * gather);
  arm(p, 1, 0.9 * gather - 0.35 * rise, 0.15 + 1.25 * rise, -0.4 * gather, 1.5 * gather + 0.18, 0.2 * gather);
  flatFoot(p, 0, 1 - rise); flatFoot(p, 1, 1 - rise);
  p[PY] = groundY(p) + 0.34 * rise + 0.012 * Math.sin(u * 40) * hold;
  p[FURROW] = 0.9; p[OPEN] = 0.7 * hold; p[SQUINT] = 0.4 * gather;
  return p;
}
// Frappe signature : fouetté complet en suspension, puis réception pied d'appui
function sigkick(p, u) {
  p.fill(0);
  const hit = smoothstep(0.02, 0.2, u), fol = smoothstep(0.18, 0.42, u), keep = 1 - smoothstep(0.66, 1, u), air = 1 - smoothstep(0.2, 0.62, u);
  const hy = lerp(-0.35, 0.75, hit) * keep;
  rot(p, "hips", (0.06 - 0.22 * hit) * keep, hy, 0.06 * keep);
  rot(p, "spine", (-0.22 + 0.4 * fol) * keep); rot(p, "chest", 0.05, -hy * 0.55); rot(p, "head", 0.22 * keep, -hy * 0.3);
  leg(p, 0, 0.25 * keep + 0.02, 0.1, 0.1, 0.4 * keep + 0.05, 0.3 * air);
  leg(p, 1, (lerp(-0.85, 1.55, hit) + 0.35 * fol) * keep, 0.08 + 0.2 * fol * keep, 0.05, (lerp(1.55, 0.04, smoothstep(0.02, 0.17, u)) + 0.2 * fol) * keep + 0.06, 0.6 * keep);
  arm(p, 0, lerp(0.35, 1.0, hit) * keep, 0.25 + 1.1 * keep, 0, 0.3); arm(p, 1, lerp(-0.35, -0.9, hit) * keep, 0.25 + 0.95 * keep, 0, 0.3);
  flatFoot(p, 0, 1 - air);
  p[PY] = groundY(p) + 0.34 * air + 0.05 * fol * keep;
  p[OPEN] = keep; p[FURROW] = keep; p[SQUINT] = 0.3 * keep;
  return p;
}

// Élastico : extérieur puis intérieur du pied dans le même mouvement
function elastico(p, u, s) {
  p.fill(0);
  const k = smoothstep(0, 0.14, u) * (1 - smoothstep(0.82, 1, u)), out = bump(u, 0.05, 0.5), inn = bump(u, 0.45, 0.95), lg = s > 0 ? 1 : 0, w = out - inn * 0.9;
  rot(p, "hips", 0.14 * k, -0.18 * s * w * k, 0.12 * s * w * k); rot(p, "spine", 0.2 * k, 0, 0.18 * s * w * k); rot(p, "head", 0.34 * k, 0.12 * s * w * k, 0);
  leg(p, lg, (0.55 + 0.1 * out) * k, 0.06 + 0.4 * w * k, (0.5 * inn - 0.45 * out) * k, 0.45 * k + 0.05, 0.15 * k);
  leg(p, 1 - lg, 0.3 * k + 0.02, 0.08, 0.12, 0.6 * k + 0.05);
  arm(p, 0, 0.2, 0.3 + (0.55 + 0.35 * s * w) * k, 0, 0.55); arm(p, 1, 0.2, 0.3 + (0.55 - 0.35 * s * w) * k, 0, 0.55);
  flatFoot(p, 1 - lg);
  p[PX] = s * 0.05 * w * k; p[PY] = groundY(p); p[FURROW] = 0.5 * k; p[SMILE] = 0.3 * inn;
  return p;
}
// Râteau : semelle posée sur le ballon qui le ramène
function dragback(p, u) {
  p.fill(0);
  const reach = smoothstep(0, 0.25, u), pull = smoothstep(0.25, 0.75, u), k = reach * (1 - smoothstep(0.78, 1, u));
  rot(p, "hips", 0.1 * k, 0.25 * (1 - pull) * k, 0); rot(p, "spine", (0.22 - 0.3 * pull) * k); rot(p, "head", 0.36 * k);
  leg(p, 1, lerp(0.75, -0.2, pull) * k, 0.08, 0.05, lerp(0.55, 0.75, pull) * k + 0.05, -0.55 * k);
  leg(p, 0, 0.2 * k, 0.1, 0.12, 0.5 * k + 0.05);
  arm(p, 0, 0.4 * k, 0.3 + 0.6 * k, 0, 0.5); arm(p, 1, -0.2 * k, 0.3 + 0.7 * k, 0, 0.4);
  flatFoot(p, 0);
  p[PY] = groundY(p); p[FURROW] = 0.5 * k;
  return p;
}
// Coup du sombrero : le pied soulève le ballon, le regard le suit en l'air
function sombrero(p, u) {
  p.fill(0);
  const dip = bump(u, 0, 0.4), lift = smoothstep(0.2, 0.45, u), keep = 1 - smoothstep(0.68, 1, u);
  rot(p, "hips", 0.12 * dip - 0.08 * lift * keep, 0.1 * keep); rot(p, "spine", 0.25 * dip - 0.18 * lift * keep); rot(p, "neck", -0.2 * lift * keep); rot(p, "head", 0.4 * dip - 0.55 * lift * keep);
  leg(p, 0, 0.3 * dip + 0.12 * keep, 0.08, 0.1, 0.6 * dip + 0.15 * keep + 0.05);
  leg(p, 1, lerp(0.1, 0.95, lift) * keep, 0.08, 0.1, lerp(0.3, 0.75, lift) * keep + 0.05, -0.65 * lift * keep);
  arm(p, 0, 0.3 * keep, 0.3 + 0.75 * keep, 0, 0.45); arm(p, 1, 0.1, 0.3 + 0.75 * keep, 0, 0.45);
  flatFoot(p, 0);
  p[PY] = groundY(p); p[SMILE] = 0.6 * lift * keep; p[BROW] = 0.5 * lift * keep;
  return p;
}
// Arc-en-ciel : ballon coincé entre les pieds, talon qui fouette vers l'arrière et le haut
function rainbow(p, u) {
  p.fill(0);
  const pinch = smoothstep(0, 0.25, u), flick = smoothstep(0.28, 0.5, u), keep = 1 - smoothstep(0.66, 1, u), hop = bump(u, 0.25, 0.8);
  rot(p, "hips", (0.2 + 0.2 * flick) * pinch * keep); rot(p, "spine", (0.3 + 0.12 * flick) * keep * pinch); rot(p, "neck", -0.2 * flick * keep); rot(p, "head", 0.2 * pinch * keep - 0.3 * flick * keep);
  leg(p, 0, (0.45 * pinch - 0.7 * flick) * keep, 0.03, 0, (0.7 * pinch + 1.0 * flick) * keep + 0.05, -0.4 * keep);
  leg(p, 1, (-0.1 * pinch - 0.05 * flick) * keep + 0.03, 0.03, 0, (0.55 * pinch + 0.45 * flick) * keep + 0.05, 0.35 * hop);
  arm(p, 0, -0.5 * flick * keep, 0.3 + 0.9 * keep * pinch, 0, 0.35); arm(p, 1, -0.5 * flick * keep, 0.3 + 0.9 * keep * pinch, 0, 0.35);
  flatFoot(p, 1, 1 - 0.7 * hop);
  p[PY] = groundY(p) + 0.12 * hop; p[SMILE] = 0.8 * flick * keep; p[OPEN] = 0.3 * flick * keep;
  return p;
}
// Grand pont : petite poussée d'un côté, départ du corps de l'autre
function grandpont(p, u, s) {
  p.fill(0);
  const push = smoothstep(0.05, 0.3, u), go = smoothstep(0.3, 0.6, u), keep = 1 - smoothstep(0.7, 1, u), lg = s > 0 ? 0 : 1;
  rot(p, "hips", 0.16 * keep, 0.3 * s * push * (1 - go) * keep, -0.18 * s * go * keep); rot(p, "spine", (0.16 + 0.2 * go) * keep, 0, -0.16 * s * go * keep); rot(p, "head", 0.2 * keep, 0.3 * s * push * keep);
  leg(p, lg, lerp(0.7 * push, -0.4, go) * keep, (0.1 + 0.3 * push * (1 - go)) * keep, -0.3 * keep, (0.15 + 0.5 * go) * keep + 0.05, 0.4 * push * keep);
  leg(p, 1 - lg, (0.15 + 0.75 * go) * keep, 0.08, 0.1, (0.4 + 0.7 * go) * keep + 0.05);
  arm(p, lg, lerp(-0.2, 0.7, go) * keep, 0.25 + 0.4 * keep, 0, 0.8); arm(p, 1 - lg, lerp(0.4, -0.6, go) * keep, 0.25 + 0.4 * keep, 0, 0.8);
  flatFoot(p, go > 0.5 ? lg : 1 - lg);
  p[PY] = groundY(p); p[FURROW] = 0.7 * keep; p[SMILE] = 0.3 * go * keep;
  return p;
}
// Feinte de frappe : tout y est, sauf la frappe ; le pied s'arrête et ramène le ballon
function fakeshot(p, u, s) {
  p.fill(0);
  const arme = smoothstep(0, 0.3, u), stop = smoothstep(0.32, 0.5, u), keep = 1 - smoothstep(0.7, 1, u);
  rot(p, "hips", 0.06, lerp(-0.3 * arme, 0.35 * s, stop) * keep, 0); rot(p, "spine", (0.02 + 0.2 * stop) * keep, 0, -0.15 * s * stop * keep); rot(p, "head", 0.3 * keep, 0.2 * s * stop * keep);
  leg(p, 0, 0.32 * keep, 0.1, 0.1, 0.5 * keep + 0.05);
  leg(p, 1, lerp(-0.9 * arme, 0.35, stop) * keep, 0.06 + 0.15 * stop * keep, 0.6 * stop * keep, lerp(1.5 * arme, 0.45, stop) * keep + 0.05, 0.4 * (1 - stop) * keep);
  arm(p, 0, 0.3 * keep, 0.25 + lerp(1.1, 0.5, stop) * keep, 0, 0.35); arm(p, 1, lerp(-0.45, 0.2, stop) * keep, 0.35, 0, 0.5);
  flatFoot(p, 0);
  p[PY] = groundY(p); p[OPEN] = 0.6 * arme * (1 - stop); p[SMILE] = 0.6 * stop * keep;
  return p;
}

export const MOVES = { chip, volley, bicycle, chest, heel, windup, sigkick, elastico, dragback, sombrero, rainbow, grandpont, fakeshot };

// ── Célébrations à débloquer ── (ct = temps écoulé, en secondes)
const stand = (p, dip = 0) => { leg(p, 0, 0.08 + dip * 0.5, 0.12, 0.12, 0.12 + dip); leg(p, 1, 0.08 + dip * 0.5, 0.12, 0.12, 0.12 + dip); };
function run(p, t, amp) { // course sur place, calée sur l'horloge
  for (const side of [0, 1]) { const f = t * 12 + side * Math.PI, sn = Math.sin(f), sw = Math.max(0, Math.cos(f + 0.5)); leg(p, side, amp * (sn > 0 ? sn : 0.6 * sn) + 0.1, 0.04, 0.08, 0.2 + 1.2 * sw); flatFoot(p, side, 1 - sw, 0.4 * sw); }
}
export const CELEB_POSES = {
  // tir à l'arc : on bande, on vise, on lâche
  archer(p, ct) {
    p.fill(0); const c = ct % 1.7, draw = smoothstep(0.05, 0.75, c), rel = smoothstep(0.95, 1.02, c), a = draw * (1 - smoothstep(1.45, 1.7, c));
    leg(p, 0, 0.3, 0.16, 0.3, 0.3); leg(p, 1, -0.12, 0.2, 0.5, 0.22);
    rot(p, "hips", 0, -0.7, 0); rot(p, "spine", -0.12 * a); rot(p, "chest", -0.05, -0.15); rot(p, "head", -0.15, 0.75, 0);
    arm(p, 0, 1.55, 0.85, 0.05, 0.05); arm(p, 1, 1.5, lerp(-0.35, 1.2 + 0.45 * rel, a), 0, lerp(0.3, 2.1 - 1.1 * rel, a));
    flatFoot(p, 0); flatFoot(p, 1); p[PY] = groundY(p); p[SQUINT] = 0.7 * (1 - rel); p[SMILE] = rel; p[OPEN] = 0.5 * rel;
  },
  // microscope : penché sur l'oculaire, réglage de la molette, puis stupeur et bras au ciel
  microscope(p, ct) {
    p.fill(0); const c = ct % 3.2, look = smoothstep(0, 0.3, c) * (1 - smoothstep(1.7, 1.95, c)), wow = smoothstep(1.75, 2.05, c) * (1 - smoothstep(3, 3.2, c)), hop = Math.max(0, Math.sin((c - 1.9) * 9)) * wow;
    stand(p, 0.45 * look); rot(p, "hips", 0.38 * look); rot(p, "spine", 0.42 * look - 0.18 * wow); rot(p, "chest", 0.12 * look); rot(p, "neck", 0.12 * look); rot(p, "head", 0.35 * look - 0.3 * wow, 0, 0.1 * look);
    arm(p, 0, 1.0 * look + 2.7 * wow, 0.05 + 0.4 * wow, -0.35 * look, 1.55 * look + 0.25); arm(p, 1, 0.75 * look + 2.7 * wow, 0.1 + 0.4 * wow, -0.2 * look, (1.35 + 0.12 * Math.sin(c * 12)) * look + 0.25);
    flatFoot(p, 0, 1 - hop); flatFoot(p, 1, 1 - hop); p[PY] = groundY(p) + 0.22 * hop; p[SQUINT] = 0.9 * look; p[OPEN] = wow; p[BROW] = wow; p[SMILE] = wow;
  },
  // avion : bras en croix, virages penchés autour d'un petit cercle
  airplane(p, ct) {
    p.fill(0); const k = smoothstep(0, 0.4, ct), a = ct * 2.6, bank = -0.34 * k;
    rot(p, "hips", 0.16 * k, 0, 0); run(p, ct, 0.75 * k); rot(p, "spine", 0.12, 0, bank); rot(p, "chest", 0.05, 0, bank * 0.6); rot(p, "head", -0.2, 0.2, -bank);
    let y = a; y = Math.atan2(Math.sin(y), Math.cos(y)); rot(p, "hips", 0.16 * k, y * k, 0);
    arm(p, 0, 0.05, 1.5 * k + 0.1, 0, 0.05); arm(p, 1, 0.05, 1.5 * k + 0.1, 0, 0.05);
    p[PX] = -0.7 * k * (Math.cos(a) - 1); p[PZ] = 0.7 * k * Math.sin(a) * 1; p[PY] = groundY(p) + 0.03 * Math.abs(Math.sin(ct * 12)); p[SMILE] = 1; p[OPEN] = 0.6;
  },
  // Eurêka : main au front, puis l'index pointé vers le ciel et un grand saut
  eureka(p, ct) {
    p.fill(0); const c = ct % 2.4, think = smoothstep(0, 0.25, c) * (1 - smoothstep(0.8, 0.95, c)), idea = smoothstep(0.82, 1, c) * (1 - smoothstep(2.25, 2.4, c)), j = Math.max(0, Math.sin((c - 0.92) * 8.2)) * idea;
    stand(p, 0.18 * think + 0.35 * bump(c, 0.78, 0.98)); rot(p, "spine", 0.18 * think - 0.12 * idea); rot(p, "head", 0.3 * think - 0.35 * idea, -0.2 * think, 0.12 * think);
    arm(p, 1, 1.15 * think + 3.0 * idea, 0.12, -0.35 * think, 2.2 * think + 0.08); arm(p, 0, 0.55 * think + 0.4 * idea, 0.12 + 1.1 * idea, -0.4 * think, 1.5 * think + 0.4);
    if (j > 0) { add(p, "thighL", -0.5 * j); add(p, "shinL", 1.1 * j); add(p, "shinR", 0.5 * j); }
    flatFoot(p, 0, 1 - j); flatFoot(p, 1, 1 - j); p[PY] = groundY(p) + 0.36 * j; p[FURROW] = 0.7 * think; p[OPEN] = idea; p[BROW] = idea; p[SMILE] = idea;
  },
};

