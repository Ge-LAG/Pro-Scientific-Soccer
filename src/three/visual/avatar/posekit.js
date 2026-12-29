// Écriture de poses : une pose est un tableau de nombres (3 rotations par os, position du bassin, expression du visage).
// Partagé par anim.js (déplacements, gestes de base) et moves.js (gestes techniques, frappes acrobatiques, célébrations).
import { smoothstep, lerp, clamp } from "./kit.js";

export const TAU = Math.PI * 2;
export const BODY = ["hips", "spine", "chest", "neck", "head", "thighL", "shinL", "footL", "thighR", "shinR", "footR",
  "upperArmL", "forearmL", "handL", "upperArmR", "forearmR", "handR"];
export const R = Object.fromEntries(BODY.map((n, i) => [n, i * 3]));
export const PX = BODY.length * 3, PY = PX + 1, PZ = PX + 2;
export const SMILE = PX + 3, OPEN = PX + 4, BROW = PX + 5, FURROW = PX + 6, SQUINT = PX + 7, LOOKW = PX + 8;
export const NCH = PX + 9;
// longueurs des segments (modèle anatomique, morphologie normale)
export const THIGH = 0.424, SHIN = 0.444, ANKLE = 0.088, HIP_DROP = 0.094, PELVIS = 1.05;

// ── Écriture de poses ──
export const rot = (p, b, x, y = 0, z = 0) => { const i = R[b]; p[i] = x; p[i + 1] = y; p[i + 2] = z; };
export const add = (p, b, x, y = 0, z = 0) => { const i = R[b]; p[i] += x; p[i + 1] += y; p[i + 2] += z; };
// jambe : flexion (avant +), écart, rotation externe, genou (+ = talon vers l'arrière), cheville (+ = pointe basse)
export function leg(p, side, flex, abd = 0, twist = 0, knee = 0, ankle = 0) {
  const s = side ? -1 : 1;
  rot(p, side ? "thighR" : "thighL", -flex, twist * s, abd * s);
  rot(p, side ? "shinR" : "shinL", knee);
  rot(p, side ? "footR" : "footL", ankle);
}
// bras : flexion (avant/haut +), abduction (écart +), balayage horizontal, coude, poignet
export function arm(p, side, flex, abd = 0, swing = 0, elbow = 0, wrist = 0) {
  const s = side ? -1 : 1;
  rot(p, side ? "upperArmR" : "upperArmL", -flex, -swing * s, abd * s);
  rot(p, side ? "forearmR" : "forearmL", -elbow);
  rot(p, side ? "handR" : "handL", wrist);
}
export const thighFlex = (p, side) => -p[R[side ? "thighR" : "thighL"]];
export const knee = (p, side) => p[R[side ? "shinR" : "shinL"]];
// cheville à plat au sol
export const flatFoot = (p, side, w = 1, extra = 0) => {
  const i = R[side ? "footR" : "footL"];
  p[i] = lerp(p[i], thighFlex(p, side) - knee(p, side) - p[R.hips], w) + extra;
};
// hauteur du bassin pour que le pied le plus bas touche le sol
export function groundY(p) {
  const hx = p[R.hips], hz = p[R.hips + 2];
  let ext = 0;
  for (const side of [0, 1]) {
    const a = thighFlex(p, side) - hx, k = knee(p, side);
    const abd = Math.abs(p[R[side ? "thighR" : "thighL"] + 2]);
    ext = Math.max(ext, (THIGH * Math.cos(a) + SHIN * Math.cos(a - k)) * Math.cos(abd) + ANKLE);
  }
  return ext + HIP_DROP * Math.cos(hx) * Math.cos(hz) - PELVIS;
}
export const ease = t => t * t * (3 - 2 * t);

export { smoothstep, lerp, clamp };
