// Squelette de l'avatar (pose de liaison) et mesures du corps, tirés du modèle anatomique.
// Repère : pieds à y=0, regard vers +Z, gauche du joueur = +X ; modèle de référence 1,80 m, bras le long du corps.
import * as THREE from "three";
import { smoothstep } from "./kit.js";
import { joints, shellMap, skullMap, anatomy } from "./anatomy.js";

export const H0 = 1.8;

export const BONES = [
  "hips", "spine", "chest", "neck", "head",
  "thighL", "shinL", "footL", "thighR", "shinR", "footR",
  "upperArmL", "forearmL", "handL", "upperArmR", "forearmR", "handR",
  "eyeL", "eyeR", "lidL", "lidR", "browL", "browR", "jaw", "lipL", "lipR",
  "hairBack", "hairTail", "capeA", "capeB", "coatBack", "scarf", "hatTip",
];
export const B = Object.freeze(Object.fromEntries(BONES.map((n, i) => [n, i])));
const PARENT = {
  hips: null, spine: "hips", chest: "spine", neck: "chest", head: "neck",
  thighL: "hips", shinL: "thighL", footL: "shinL", thighR: "hips", shinR: "thighR", footR: "shinR",
  upperArmL: "chest", forearmL: "upperArmL", handL: "forearmL", upperArmR: "chest", forearmR: "upperArmR", handR: "forearmR",
  eyeL: "head", eyeR: "head", lidL: "head", lidR: "head", browL: "head", browR: "head", jaw: "head", lipL: "head", lipR: "head",
  hairBack: "head", hairTail: "hairBack", capeA: "chest", capeB: "capeA", coatBack: "hips", scarf: "chest", hatTip: "head",
};
export const PARENT_INDEX = BONES.map(n => (PARENT[n] ? B[PARENT[n]] : -1));

export const BUILDS = ["slim", "normal", "athletic", "stocky"];
const metrics = new Map();
export function bodyMetrics(name) {
  const build = BUILDS.includes(name) ? name : "normal";
  if (metrics.has(build)) return metrics.get(build);
  const J = joints(build), shell = shellMap(build), K = skullMap("oval");
  const M = {
    build, J, hipX: J.thigh[0], hipZ: J.thigh[2], hipY: J.thigh[1], kneeY: J.shin[1], ankleY: J.foot[1], ankleX: J.foot[0],
    shX: J.upperArm[0], shY: J.upperArm[1], armZ: J.upperArm[2], elY: J.forearm[1], wrY: J.hand[1],
    pelvisY: J.hips[1], waistY: 1.06, neckY: J.neck[1],
    // tête : centre et échelle du repère « ancienne tête » (coiffures, chapeaux)
    C: new THREE.Vector3(...K.C), S: new THREE.Vector3(...K.S), E: new THREE.Vector3(0.15, 0.158, 0.146),
    shell,
    // section du buste assimilée à une ellipse (capes, colliers, ceintures)
    torsoAt(y) {
      const f = shell(y, 0), b = shell(y, Math.PI), s = shell(y, Math.PI / 2);
      return { y, rx: s.r, rz: (f.r + b.r) / 2, z: f.z + (f.r - b.r) / 2 };
    },
  };
  M.back = Math.min(...[1.0, 1.1, 1.2, 1.3, 1.4].map(y => { const s = shell(y, Math.PI); return s.z - s.r; }));
  // Poids de peau d'un point quelconque : ceux du tissu le plus proche (les pièces rapportées bougent avec lui)
  let cloud = null;
  M.skinW = (x, y, z) => {
    cloud ??= ["long", "pants"].map(n => anatomy(n, build, 1));
    let best = 1e9, bs = null, bi = 0;
    for (const S of cloud) for (let i = 0; i < S.n; i++) {
      const dx = S.pos[i * 3] - x, dy = S.pos[i * 3 + 1] - y, dz = S.pos[i * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; bs = S; bi = i; }
    }
    return [0, 1, 2, 3].map(k => [bs.si[bi * 4 + k], bs.sw[bi * 4 + k]]);
  };
  const X = M.hipX, A = M.shX, z = M.hipZ, az = M.armZ, C = M.C, S = M.S;
  M.bind = {
    hips: [0, J.hips[1], -0.02], spine: [0, J.spine[1], -0.022], chest: [0, J.chest[1], -0.028], neck: [0, J.neck[1] - 0.01, -0.012], head: [0, J.head[1] - 0.03, 0.022],
    thighL: [X, M.hipY, z], shinL: [X, M.kneeY, z], footL: [X, M.ankleY, z], thighR: [-X, M.hipY, z], shinR: [-X, M.kneeY, z], footR: [-X, M.ankleY, z],
    upperArmL: [A, M.shY, az], forearmL: [A, M.elY, az], handL: [A, M.wrY, az], upperArmR: [-A, M.shY, az], forearmR: [-A, M.elY, az], handR: [-A, M.wrY, az],
    eyeL: J.eye, eyeR: [-J.eye[0], J.eye[1], J.eye[2]], lidL: J.eye, lidR: [-J.eye[0], J.eye[1], J.eye[2]],
    browL: [J.eye[0], J.eye[1] + 0.022, J.eye[2] + 0.02], browR: [-J.eye[0], J.eye[1] + 0.022, J.eye[2] + 0.02],
    jaw: [0, J.eye[1] - 0.045, 0.045], lipL: [0.026, J.eye[1] - 0.083, 0.15], lipR: [-0.026, J.eye[1] - 0.083, 0.15],
    hairBack: [0, C.y + 0.02, C.z - 0.09], hairTail: [0, C.y - 0.17 * S.y, C.z - 0.17 * S.z],
    capeA: [0, 1.46, -0.12], capeB: [0, 1.08, -0.2], coatBack: [0, 1.03, -0.13], scarf: [0.04, 1.47, 0.09], hatTip: [0, C.y + 0.17 * S.y, C.z],
  };
  metrics.set(build, M);
  return M;
}

// ── Poids de peau des pièces procédurales ──
const W = (...p) => p;
export function legW(side, M) {
  const th = side ? B.thighR : B.thighL, sh = side ? B.shinR : B.shinL, ft = side ? B.footR : B.footL, K = M.kneeY, A = M.ankleY;
  return (x, y) => {
    const h = smoothstep(M.hipY + 0.05, M.hipY - 0.05, y), k = smoothstep(K + 0.04, K - 0.035, y), a = smoothstep(A + 0.04, A, y);
    return W([B.hips, 1 - h], [th, h * (1 - k)], [sh, k * (1 - a)], [ft, a]);
  };
}
// Jupe / pans de manteau : suivent bassin + cuisses, le dos flotte (coatBack)
export function skirtW(topY, hemY, follow = 0.9, back = 0.9) {
  return (x, y, z) => {
    // devant, l'étoffe épouse la cuisse dès le haut (sinon le genou levé traverse le tissu)
    const t = smoothstep(topY, Math.max(hemY, topY - 0.24), y), ang = Math.atan2(x, z);
    const b = smoothstep(0.45 * Math.PI, 0.85 * Math.PI, Math.abs(ang)), l = smoothstep(-0.05, 0.05, x);
    const wt = t * (1 - b) * follow, wb = t * b * back;
    return W([B.hips, 1 - wt - wb], [B.thighL, wt * l], [B.thighR, wt * (1 - l)], [B.coatBack, wb]);
  };
}
