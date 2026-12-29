// Visage : modèle de surface (crâne anatomique exprimé dans le repère « tête » des coiffures), sourcils et pilosité.
import * as THREE from "three";
import { sweep, sg, V3, clamp, smoothstep, lerp } from "./kit.js";
import { skullMap } from "./anatomy.js";

const PI = Math.PI;
export const HEAD_E = Object.freeze(V3(0.15, 0.158, 0.146)); // ellipsoïde de référence (couvre-chefs, masques)
export const FACE_DY = 0.012; // décalage vertical des yeux par rapport au repère d'origine

const MODELS = new Map();
export function headModel(faceShape) {
  if (MODELS.has(faceShape)) return MODELS.get(faceShape);
  const E = HEAD_E, K = skullMap(faceShape), t1 = V3(), t2 = V3(), up = V3(0, 1, 0), side = V3(1, 0, 0);
  const map = u0 => {
    const u = u0.clone().normalize(), x = ((Math.atan2(u.x, u.z) + PI) / (2 * PI)) * K.nt, y = ((Math.asin(clamp(u.y, -1, 1)) + PI / 2) / PI) * (K.np - 1);
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    return u.multiplyScalar((K.r(i, j) * (1 - a) + K.r(i + 1, j) * a) * (1 - b) + (K.r(i, j + 1) * (1 - a) + K.r(i + 1, j + 1) * a) * b);
  };
  // Point de surface dans la direction u + normale ; lift : décalage le long de la normale
  function P(u0, lift = 0) {
    const u = u0.clone().normalize(), p = map(u), h = 0.045;
    t1.crossVectors(Math.abs(u.y) < 0.95 ? up : side, u).normalize(); t2.crossVectors(u, t1).normalize();
    const dx = map(u.clone().addScaledVector(t1, h)).sub(map(u.clone().addScaledVector(t1, -h)));
    const dy = map(u.clone().addScaledVector(t2, h)).sub(map(u.clone().addScaledVector(t2, -h)));
    const n = V3().crossVectors(dx, dy).normalize();
    if (n.dot(p) < 0) n.negate();
    if (lift) p.addScaledVector(n, lift);
    return { p, n };
  }
  // θ : azimut (0 = devant, + vers +X), φ : latitude
  const dir = (th, ph) => V3(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph));
  const sph = (th, ph, lift = 0) => P(dir(th, ph), lift);
  // Projection frontale exacte : point de la face avant dont l'abscisse et la hauteur sont (x, y)
  const front = (x, y, lift = 0) => {
    const v = V3(x, y, 0.13);
    for (let k = 0; k < 5; k++) { const p = map(v); v.set(x, y, p.z); }
    return P(v, lift);
  };
  const H = { key: faceShape, E, P, sph, front, dir };
  MODELS.set(faceShape, H);
  return H;
}

// Grille paramétrique générique : fn(i, j) -> { p, t? } ; (nu+1) x (nv+1) sommets
export function paramGrid(nu, nv, fn) {
  const pos = [], tone = [], idx = [];
  let hasT = false;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const r = fn(i, j);
    pos.push(r.p.x, r.p.y, r.p.z); tone.push(r.t || 0);
    if (r.t) hasT = true;
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (hasT) g.setAttribute("tone", new THREE.Float32BufferAttribute(tone, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Surface masquée sur la tête (barbes, calottes de cheveux) : grille (θ, φ) raffinée là où le masque varie
// (bords nets et lisses sans sur-tesseller), triangles entièrement hors masque supprimés.
// f(θ, φ) -> { m: couverture 0..1, lift, t } ; levels : niveaux de raffinement des bords
export function maskedSurface(H, th0, th1, ph0, ph1, nu, nv, f, levels = 2, split = 0.1) {
  const V = [], R = [], map = new Map();
  const vid = (th, ph) => {
    const k = Math.round(th * 1e5) + "," + Math.round(ph * 1e5);
    let i = map.get(k);
    if (i === undefined) { i = R.length; V.push(th, ph); R.push(f(th, ph)); map.set(k, i); }
    return i;
  };
  let tris = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const t0 = lerp(th0, th1, i / nu), t1 = lerp(th0, th1, (i + 1) / nu), p0 = lerp(ph0, ph1, j / nv), p1 = lerp(ph0, ph1, (j + 1) / nv);
    const a = vid(t0, p0), b = vid(t1, p0), c = vid(t0, p1), dd = vid(t1, p1);
    tris.push([a, b, c], [b, dd, c]);
  }
  const ek = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a);
  for (let l = 0; l < levels; l++) {
    const cut = new Set(), mids = new Map();
    for (const t of tris) for (let e = 0; e < 3; e++) {
      const a = t[e], b = t[(e + 1) % 3], ma = R[a].m, mb = R[b].m;
      if (Math.abs(ma - mb) > split && Math.max(ma, mb) > 0.02) cut.add(ek(a, b));
    }
    if (!cut.size) break;
    const mid = (a, b) => { const k = ek(a, b); let m = mids.get(k); if (m === undefined) { m = vid((V[a * 2] + V[b * 2]) / 2, (V[a * 2 + 1] + V[b * 2 + 1]) / 2); mids.set(k, m); } return m; };
    const out = [];
    for (const t of tris) {
      const s0 = cut.has(ek(t[0], t[1])), s1 = cut.has(ek(t[1], t[2])), s2 = cut.has(ek(t[2], t[0])), n = s0 + s1 + s2;
      if (!n) { out.push(t); continue; }
      if (n === 3) { const [a, b, c] = t, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); continue; }
      // rotation : l'arête non coupée (n = 2) ou coupée (n = 1) devient (a, b)
      let r = n === 2 ? (!s0 ? 0 : !s1 ? 1 : 2) : (s0 ? 0 : s1 ? 1 : 2);
      const a = t[r], b = t[(r + 1) % 3], c = t[(r + 2) % 3];
      if (n === 1) { const ab = mid(a, b); out.push([a, ab, c], [ab, b, c]); }
      else { const bc = mid(b, c), ca = mid(c, a); out.push([a, b, bc], [a, bc, ca], [ca, bc, c]); }
    }
    tris = out;
  }
  tris = tris.filter(t => R[t[0]].m > 0.01 || R[t[1]].m > 0.01 || R[t[2]].m > 0.01);
  const used = new Map(), pos = [], tone = [], idx = [];
  let hasT = false;
  for (const t of tris) for (const v of t) {
    let k = used.get(v);
    if (k === undefined) {
      k = used.size; used.set(v, k);
      const r = R[v], p = H.sph(V[v * 2], V[v * 2 + 1], r.lift).p;
      pos.push(p.x, p.y, p.z); tone.push(r.t || 0); if (r.t) hasT = true;
    }
    idx.push(k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (hasT) g.setAttribute("tone", new THREE.Float32BufferAttribute(tone, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ════════════════════════ Sourcils ════════════════════════
export const BROWS = {
  straight: { y0: 0.041, y1: 0.039, arch: 0.004, pk: 0.62, h0: 0.0088, h1: 0.0048, lift: 0.0022, x1: 0.089 },
  thick:    { y0: 0.041, y1: 0.039, arch: 0.004, pk: 0.6, h0: 0.0128, h1: 0.0074, lift: 0.0028, x1: 0.09, hairy: 0.25 },
  bushy:    { y0: 0.042, y1: 0.040, arch: 0.005, pk: 0.55, h0: 0.0135, h1: 0.0095, lift: 0.0034, x1: 0.092, hairy: 0.45, tufts: 1 },
  arched:   { y0: 0.039, y1: 0.036, arch: 0.0115, pk: 0.56, h0: 0.0078, h1: 0.0036, lift: 0.002, x1: 0.088 },
  angled:   { y0: 0.039, y1: 0.034, arch: 0.012, pk: 0.66, sharp: 1, h0: 0.0092, h1: 0.004, lift: 0.0022, x1: 0.088 },
  thin:     { y0: 0.042, y1: 0.039, arch: 0.0055, pk: 0.58, h0: 0.0048, h1: 0.0026, lift: 0.0015, x1: 0.086 },
  scarred:  { y0: 0.041, y1: 0.039, arch: 0.004, pk: 0.62, h0: 0.0105, h1: 0.0058, lift: 0.0025, x1: 0.089, gap: [0.5, 0.63], hairy: 0.15 },
  heavy:    { y0: 0.032, y1: 0.037, arch: 0.002, pk: 0.5, h0: 0.0138, h1: 0.0088, lift: 0.0032, x1: 0.09, hairy: 0.3 },
};
export function browGeos(H, d, type, s, eyeSep = 0, expr = "normal") {
  const R0 = BROWS[type] || BROWS.straight, R = R0.gap && s < 0 ? { ...R0, gap: null } : R0; // balafre d'un seul côté
  const x0 = 0.02 + eyeSep * 0.6, x1 = R.x1 + eyeSep * 0.6;
  const gu = Math.log(0.5) / Math.log(R.pk);
  // expression de base : joyeux (relevés), déterminé (froncés vers l'intérieur), endormi (bout externe tombant)
  const ex = t => (expr === "happy" ? 0.0022 + 0.0018 * Math.sin(Math.PI * t) : expr === "determined" ? -0.0048 * (1 - t) + 0.0012 * t : expr === "sleepy" ? -0.0018 * t : 0);
  const cy = t => FACE_DY + ex(t) + lerp(R.y0, R.y1, t) + R.arch * (R.sharp ? Math.max(0, 1 - Math.abs(t - R.pk) / (t < R.pk ? R.pk : 1 - R.pk)) ** 0.8 : Math.sin(Math.PI * Math.pow(t, gu)));
  const hh = t => lerp(R.h0, R.h1, Math.pow(t, 1.3)) * (t < 0.08 ? 0.65 + 0.35 * t / 0.08 : 1);
  const strip = (t0, t1, off = 0, scale = 1, lift = R.lift) => {
    const ns = Math.max(4, Math.round(sg(16, d) * (t1 - t0))), nv = 4;
    return paramGrid(ns, nv, (i, j) => {
      const t = lerp(t0, t1, i / ns), v = -1 + (2 * j) / nv;
      const hair = j === nv && R.hairy ? (i % 2 ? R.hairy : -R.hairy * 0.3) : 0;
      const y = cy(t) + off + (v + hair) * hh(t) * 0.5 * scale;
      return { p: H.front(s * lerp(x0, x1, t), y, 0.0024 + lift * Math.sqrt(Math.max(0, 1 - v * v))).p };
    });
  };
  const out = [];
  if (R.gap) { out.push(strip(0, R.gap[0])); out.push(strip(R.gap[1], 1)); }
  else out.push(strip(0, 1));
  if (R.tufts) { out.push(strip(0.05, 0.75, 0.0025, 0.6, R.lift + 0.0012)); out.push(strip(0.3, 1, -0.0015, 0.55, R.lift + 0.0008)); }
  if (s < 0) for (const g of out) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  const pivot = H.front(s * lerp(x0, x1, 0.45), cy(0.45), -0.006).p;
  let scar = null;
  if (R.gap) {
    const tm = (R.gap[0] + R.gap[1]) / 2;
    scar = paramGrid(1, 6, (i, j) => { const v = -1 + j / 3; return { p: H.front(s * (lerp(x0, x1, tm) + (i - 0.5) * 0.0026 + v * 0.002), cy(tm) + v * 0.0115, 0.0003).p }; });
    if (s < 0) { const ix = scar.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } scar.computeVertexNormals(); }
  }
  return { geos: out, pivot, scar };
}

// ════════════════════════ Pilosité faciale ════════════════════════
// Masques en coordonnées normalisées de l'ellipsoïde de base (nx, ny, nz) ; bouche : (0, MOUTH_Y)
const nyM = -0.46;
const lipsMask = (nx, ny) => smoothstep(1.25, 0.85, (nx / 0.21) ** 2 + ((ny - nyM + 0.012) / 0.07) ** 2);
function beardMask(nx, ny, nz, th, { cheek = 0, must = 1, neck = 1 } = {}) {
  const at = Math.abs(th);
  const line = lerp(-0.4 + cheek, 0.05 + cheek, smoothstep(0.32, 1.3, at));
  let m = smoothstep(line + 0.07, line - 0.05, ny);
  const mu = must * smoothstep(0.44, 0.34, Math.abs(nx)) * smoothstep(-0.27, -0.33, ny) * smoothstep(0.5, 0.75, nz);
  m = Math.max(m, mu);
  m *= 1 - lipsMask(nx, ny);
  m *= smoothstep(-0.45, -0.05, nz) * (neck ? 1 : smoothstep(-0.85, -0.7, ny));
  m *= smoothstep(1.52, 1.38, at);
  return m;
}
// Couverture de poils (0..1) par type : sert à teinter la peau du visage ET à sculpter le volume par-dessus
const MASKS = {
  stubble: (nx, ny, nz, th) => 0.55 * beardMask(nx, ny, nz, th, { cheek: 0.02 }),
  beard: (nx, ny, nz, th) => beardMask(nx, ny, nz, th),
  full_beard: (nx, ny, nz, th) => beardMask(nx, ny, nz, th, { cheek: 0.03 }),
  goatee: (nx, ny, nz) => {
    const ax = Math.abs(nx), chin = smoothstep(0.34, 0.26, ax) * smoothstep(-0.52, -0.6, ny), mu = smoothstep(0.36, 0.3, ax) * smoothstep(-0.28, -0.33, ny) * smoothstep(-0.5, -0.46, ny);
    const link = smoothstep(0.34, 0.27, ax) * smoothstep(0.2, 0.26, ax) * smoothstep(-0.3, -0.36, ny);
    return Math.max(chin, mu, link) * (1 - lipsMask(nx, ny)) * smoothstep(0.1, 0.4, nz);
  },
  moustache: (nx, ny, nz) => stache(nx, ny, nz, false), handlebar: (nx, ny, nz) => stache(nx, ny, nz, true),
  sideburns: (nx, ny, nz, th) => { const at = Math.abs(th); return smoothstep(1.06, 1.14, at) * smoothstep(1.42, 1.34, at) * smoothstep(-0.62, -0.54, ny) * smoothstep(0.25, 0.18, ny); },
};
function stache(nx, ny, nz, hb) {
  const ax = Math.abs(nx), w = hb ? 0.3 : 0.37, top = -0.29 - 0.05 * (ax / 0.37) ** 2, bot = nyM + 0.045 - (hb ? 0 : 0.1 * smoothstep(0.2, 0.37, ax));
  return smoothstep(w + 0.02, w - 0.02, ax) * smoothstep(top + 0.015, top - 0.015, ny) * smoothstep(bot - 0.015, bot + 0.015, ny) * smoothstep(0.35, 0.6, nz);
}
const nrmOf = u => { const E = HEAD_E, k = 1 / Math.sqrt((u.x / E.x) ** 2 + (u.y / E.y) ** 2 + (u.z / E.z) ** 2); return [u.x * k / E.x, u.y * k / E.y, u.z * k / E.z]; };
// Teinte de barbe en un point (direction depuis le centre de la tête, repère tête)
export function beardTint(type, dir) { const f = MASKS[type]; if (!f) return 0; const [nx, ny, nz] = nrmOf(dir); return f(nx, ny, nz, Math.atan2(dir.x, dir.z)); }
// bord du volume : passe sous la peau (déjà teintée), donc pas de marche visible
const soft = (m, L) => ({ m, lift: lerp(-0.006, L, smoothstep(0.12, 0.7, m)) });
export function facialHairGeos(H, d, type) {
  const out = [], M = MASKS[type];
  if (!M) return out;
  const grid = (th0, th1, ph0, ph1, nu, nv, L) => out.push({ g: maskedSurface(H, th0, th1, ph0, ph1, sg(nu, d), sg(nv, d), (th, ph) => { const [nx, ny, nz] = nrmOf(H.dir(th, ph)); return soft(M(nx, ny, nz, th), L(nx, ny, nz)); }, d >= 0.75 ? 2 : 1), tone: "beard" });
  switch (type) {
    case "beard": grid(-1.55, 1.55, -1.3, 0.12, 30, 18, (nx, ny, nz) => 0.0035 + 0.003 * smoothstep(-0.6, -0.95, ny) * smoothstep(0, 0.7, nz)); break;
    case "full_beard":
      grid(-1.55, 1.55, -1.3, 0.12, 30, 18, (nx, ny, nz) => 0.008 + 0.02 * smoothstep(-0.5, -1.0, ny) * smoothstep(-0.1, 0.7, nz) + 0.005 * smoothstep(-0.2, -0.6, ny));
      // mèches de barbe sur le pourtour du menton
      for (let i = 0; i < 9; i++) {
        const th = lerp(-0.85, 0.85, i / 8), r = H.sph(th, -0.86 + 0.25 * Math.abs(th), 0.012), dn = V3(Math.sin(th) * 0.25, -1, 0.35).normalize();
        out.push({ g: sweep([r.p, r.p.clone().addScaledVector(dn, 0.018), r.p.clone().addScaledVector(dn, 0.034).add(V3(0, 0, -0.004))], [0.011, 0.009, 0.003], sg(5, d), { flat: 0.55 }), tone: "beard" });
      }
      break;
    case "goatee": grid(-0.75, 0.75, -1.2, -0.3, 18, 14, (nx, ny) => 0.0045 + 0.004 * smoothstep(-0.75, -0.95, ny)); break;
    case "moustache": case "handlebar":
      grid(-0.62, 0.62, -0.62, -0.22, 18, 9, nx => 0.0062 + 0.0022 * smoothstep(0.3, 0.05, Math.abs(nx)));
      if (type === "handlebar") for (const s of [1, -1]) {
        const pts = [[0.041, -0.077], [0.056, -0.077], [0.068, -0.068], [0.072, -0.055], [0.065, -0.047]].map(([x, y], i) => H.front(s * x, y, 0.0055 - i * 0.0004).p);
        out.push({ g: sweep(pts, [0.0056, 0.0048, 0.0039, 0.0029, 0.0012], sg(6, d)), tone: "beard" });
      }
      break;
    case "sideburns": grid(-1.5, 1.5, -0.95, 0.2, 28, 12, () => 0.005); break;
  }
  return out;
}
