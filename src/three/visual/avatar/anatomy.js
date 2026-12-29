// Corps anatomique : décode anatomy.data.js (préparé par scripts/avatar/build_anatomy.py) et fournit des coques
// découpables : on part d'un haut à manches longues, d'un pantalon, d'un corps... et on coupe « où on veut »
// (manche à mi-bras, short au-dessus du genou, chaussette sous le genou) avec un bord net.
// Une coque S = { pos, nor, idx, si, sw, ao, arm, leg, n, uv?, lips?, ears? } en pose de repos (bras le long du corps).
import DATA from "./anatomy.data.js";
import { B } from "./skeleton.js";

const LODS = { high: 0, medium: 1, low: 1 };
let bin = null;
function open() {
  if (bin) return bin;
  const s = atob(DATA), u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  const n = new DataView(u8.buffer).getUint32(0, true), off = 4 + n;
  const head = JSON.parse(new TextDecoder().decode(u8.subarray(4, off)));
  const view = (T, [o, len]) => new T(u8.buffer, off + o, len);
  return (bin = { head, view, bone: head.bones.map(b => B[b] ?? B.head), welds: new Map() });
}
export const joints = build => { const J = open().head.joints; return J[build] || J.normal; };
export const lodOf = q => LODS[q] ?? 0;

// Normales lissées ; les sommets confondus (coutures) partagent la même normale
function computeNormals(pos, idx, weld) {
  const n = pos.length / 3, acc = new Float32Array(n * 3), out = new Float32Array(n * 3);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [weld[idx[i]] * 3, weld[idx[i + 1]] * 3, weld[idx[i + 2]] * 3]) { acc[k] += x; acc[k + 1] += y; acc[k + 2] += z; }
  }
  for (let i = 0; i < n; i++) { const k = weld[i] * 3, l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1; out[i * 3] = acc[k] / l; out[i * 3 + 1] = acc[k + 1] / l; out[i * 3 + 2] = acc[k + 2] / l; }
  return out;
}

const cache = new Map();
// Maillage anatomique : name = head | arms | legs | tights | teeth | lash | pants | long | shoe
// fields : { "face:square": 1, ... } (tête uniquement)
export function anatomy(name, build = "normal", lod = 0, fields = null) {
  const key = `${name}|${build}|${lod}|${fields ? JSON.stringify(fields) : ""}`;
  if (cache.has(key)) return cache.get(key);
  const D = open(), e = D.head.meshes[name], q = D.head.q, raw = D.view(Int16Array, e.pos), P = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) P[i] = raw[i] / q;
  // soudure calculée sur la pose de référence (avant déformation)
  if (!D.welds.has(name)) {
    const w = new Uint32Array(e.n), m = new Map();
    for (let i = 0; i < e.n; i++) { const k = raw[i * 3] + "," + raw[i * 3 + 1] + "," + raw[i * 3 + 2]; if (!m.has(k)) m.set(k, i); w[i] = m.get(k); }
    D.welds.set(name, w);
  }
  const weld = D.welds.get(name), dv = e.d[build];
  if (dv) { const a = D.view(Int8Array, dv), s = dv[2]; for (let i = 0; i < a.length; i++) P[i] += a[i] * s; }
  for (const [f, k] of Object.entries(fields || {})) {
    const F = D.head.fields[f]?.[name];
    if (!F || !k) continue;
    const ii = D.view(Uint16Array, F.i), a = D.view(Int8Array, F.d), s = F.s * k;
    for (let i = 0; i < ii.length; i++) { const o = ii[i] * 3; P[o] += a[i * 3] * s; P[o + 1] += a[i * 3 + 1] * s; P[o + 2] += a[i * 3 + 2] * s; }
  }
  const full = D.view(Uint16Array, e.idx[0]), nor = computeNormals(P, full, weld), idx = D.view(Uint16Array, e.idx[Math.min(lod, 2)]);
  // compactage : on ne garde que les sommets utilisés par ce niveau de détail
  const map = new Int32Array(e.n).fill(-1), used = [];
  for (const i of idx) if (map[i] < 0) { map[i] = used.length; used.push(i); }
  const n = used.length, ao = D.view(Uint8Array, e.ao), arm = D.view(Int16Array, e.arm), leg = D.view(Int16Array, e.leg), si = D.view(Uint8Array, e.si), sw = D.view(Uint8Array, e.sw);
  const S = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), idx: new Uint32Array(idx.length), si: new Uint16Array(n * 4), sw: new Float32Array(n * 4), ao: new Float32Array(n), arm: new Float32Array(n), leg: new Float32Array(n), t: null, onor: null };
  if (e.uv) { S.uv = new Float32Array(n * 2); S.lips = new Float32Array(n); S.ears = new Float32Array(n); }
  const uv = e.uv && D.view(Uint16Array, e.uv), lips = e.uv && D.view(Uint8Array, e.lips), ears = e.uv && D.view(Uint8Array, e.ears);
  used.forEach((o, i) => {
    for (let k = 0; k < 3; k++) { S.pos[i * 3 + k] = P[o * 3 + k]; S.nor[i * 3 + k] = nor[o * 3 + k]; }
    for (let k = 0; k < 4; k++) { S.si[i * 4 + k] = D.bone[si[o * 4 + k]]; S.sw[i * 4 + k] = sw[o * 4 + k] / 255; }
    S.ao[i] = ao[o] / 255; S.arm[i] = arm[o] / 1e4; S.leg[i] = leg[o] / 1e4;
    if (uv) { S.uv[i * 2] = uv[o * 2] / 65535; S.uv[i * 2 + 1] = uv[o * 2 + 1] / 65535; S.lips[i] = lips[o] / 255; S.ears[i] = ears[o]; }
  });
  for (let i = 0; i < idx.length; i++) S.idx[i] = map[idx[i]];
  cache.set(key, S);
  return S;
}
export const eyeShift = fields => {
  const F = open().head.fields, o = [0, 0, 0];
  for (const [f, k] of Object.entries(fields || {})) if (F[f]) F[f].eye.forEach((v, i) => { o[i] += v * k; });
  return o;
};

const FLOATS = [["pos", 3], ["nor", 3], ["ao", 1], ["arm", 1], ["leg", 1], ["uv", 2], ["lips", 1], ["ears", 1]];
// Découpe : garde la zone où f >= 0 (f : fonction (S, i) -> valeur signée). Les triangles à cheval sont recoupés.
export function cut(S, f) {
  const v = new Float32Array(S.n); let any = false, all = true;
  for (let i = 0; i < S.n; i++) { v[i] = f(S, i); if (v[i] >= 0) any = true; else all = false; }
  if (all) return S;
  if (!any) return null;
  const O = {}, attrs = FLOATS.filter(([k]) => S[k]);
  for (const [k] of attrs) O[k] = [];
  const si = [], sw = [], idx = [], edge = new Set(), keep = new Int32Array(S.n).fill(-1), mid = new Map();
  let n = 0;
  const vert = i => {
    if (keep[i] >= 0) return keep[i];
    for (const [k, d] of attrs) for (let j = 0; j < d; j++) O[k].push(S[k][i * d + j]);
    for (let j = 0; j < 4; j++) { si.push(S.si[i * 4 + j]); sw.push(S.sw[i * 4 + j]); }
    return (keep[i] = n++);
  };
  const cross = (a, b) => {
    const [i, j] = a < b ? [a, b] : [b, a], key = i * S.n + j;
    if (mid.has(key)) return mid.get(key);
    const t = v[i] / (v[i] - v[j]);
    for (const [k, d] of attrs) for (let c = 0; c < d; c++) O[k].push(S[k][i * d + c] * (1 - t) + S[k][j * d + c] * t);
    const w = new Map();
    for (let c = 0; c < 4; c++) { const p = i * 4 + c, q = j * 4 + c; w.set(S.si[p], (w.get(S.si[p]) || 0) + S.sw[p] * (1 - t)); w.set(S.si[q], (w.get(S.si[q]) || 0) + S.sw[q] * t); }
    const l = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = l.reduce((s, e) => s + e[1], 0) || 1;
    for (let c = 0; c < 4; c++) { si.push(l[c] ? l[c][0] : 0); sw.push(l[c] ? l[c][1] / tot : 0); }
    mid.set(key, n); edge.add(n);
    return n++;
  };
  for (let t = 0; t < S.idx.length; t += 3) {
    const T = [S.idx[t], S.idx[t + 1], S.idx[t + 2]], poly = [];
    for (let k = 0; k < 3; k++) {
      const a = T[k], b = T[(k + 1) % 3];
      if (v[a] >= 0) poly.push(vert(a));
      if (v[a] >= 0 !== v[b] >= 0) poly.push(cross(a, b));
    }
    for (let k = 1; k + 1 < poly.length; k++) idx.push(poly[0], poly[k], poly[k + 1]);
  }
  const R = { n, idx: Uint32Array.from(idx), si: Uint16Array.from(si), sw: Float32Array.from(sw), t: null, onor: null };
  for (const [k] of attrs) R[k] = Float32Array.from(O[k]);
  const nr = R.nor;
  for (let i = 0; i < n; i++) { const l = Math.hypot(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]) || 1; nr[i * 3] /= l; nr[i * 3 + 1] /= l; nr[i * 3 + 2] /= l; }
  return R;
}

// Décale la coque le long des normales (épaisseur, ampleur du tissu) ; off : nombre ou fonction (S, i) -> mètres
export function offset(S, off) {
  const pos = S.pos.slice();
  for (let i = 0; i < S.n; i++) { const o = typeof off === "number" ? off : off(S, i); for (let k = 0; k < 3; k++) pos[i * 3 + k] += S.nor[i * 3 + k] * o; }
  return { ...S, pos, onor: null };
}

// Bords libres (arêtes d'un seul triangle), sommets confondus soudés
export function borders(S) {
  const id = new Uint32Array(S.n), m = new Map();
  for (let i = 0; i < S.n; i++) { const k = `${Math.round(S.pos[i * 3] * 5e3)},${Math.round(S.pos[i * 3 + 1] * 5e3)},${Math.round(S.pos[i * 3 + 2] * 5e3)}`; if (!m.has(k)) m.set(k, i); id[i] = m.get(k); }
  const E = new Map();
  for (let t = 0; t < S.idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = id[S.idx[t + k]], b = id[S.idx[t + ((k + 1) % 3)]], r = b * S.n + a;
    if (E.has(r)) E.delete(r); else E.set(a * S.n + b, [a, b]);
  }
  return [...E.values()].filter(([a, b]) => a !== b);
}
// Ourlet : replie les bords libres vers l'intérieur pour donner une épaisseur au tissu
export function hem(S, depth, ok = null) {
  const E = borders(S).filter(([a, b]) => !ok || (ok(S, a) && ok(S, b)));
  if (!E.length) return S;
  const extra = new Map(), pick = [], idx = [...S.idx];
  const dup = (i, inner) => { const k = i * 2 + inner; if (!extra.has(k)) { extra.set(k, S.n + pick.length); pick.push([i, inner]); } return extra.get(k); };
  for (const [a, b] of E) { const a1 = dup(a, 1), b1 = dup(b, 1); idx.push(b, a, a1, b, a1, b1, a, b, a1, a1, b, b1); }
  const n = S.n + pick.length, R = { ...S, n, idx: Uint32Array.from(idx), onor: null, t: null };
  for (const [k, d] of [...FLOATS, ["si", 4], ["sw", 4]]) {
    if (!S[k]) continue;
    const A = new S[k].constructor(n * d); A.set(S[k]);
    pick.forEach(([i], j) => { for (let c = 0; c < d; c++) A[(S.n + j) * d + c] = S[k][i * d + c]; });
    R[k] = A;
  }
  pick.forEach(([i], j) => { const o = (S.n + j) * 3; for (let c = 0; c < 3; c++) R.pos[o + c] -= S.nor[i * 3 + c] * depth; if (R.ao) R.ao[S.n + j] = 0.25; });
  return R;
}
// Plus longue boucle de bord dont les points vérifient ok(x, y, z) -> liste ordonnée [[x, y, z], ...]
export function loop(S, ok) {
  const next = new Map(borders(S).map(([a, b]) => [a, b])), P = i => [S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]];
  let best = [];
  while (next.size) {
    const [s] = next.keys(), l = []; let i = s;
    while (next.has(i)) { l.push(P(i)); const j = next.get(i); next.delete(i); i = j; }
    if (l.length > best.length && l.every(p => ok(...p))) best = l;
  }
  return best;
}

// ── Cartes radiales ──
// Crâne réel exprimé dans le repère « ancienne tête » : les 22 coiffures, chapeaux et barbes s'y posent
export function skullMap(face) {
  const K = open().head.skull, a = open().view(Uint16Array, K.maps["face:" + face] || K.maps.base);
  return { C: K.C, S: K.S, nt: K.nt, np: K.np, r: (i, j) => a[Math.min(K.np - 1, Math.max(0, j)) * K.nt + ((i % K.nt) + K.nt) % K.nt] / 200000 };
}
// Buste habillé : rayon horizontal selon la hauteur et l'angle (0 = devant, + vers la gauche du joueur)
export function shellMap(build) {
  const K = open().head.shell, a = open().view(Uint16Array, K.maps[build] || K.maps.normal), { ny, na, y0, y1, zc } = K;
  const at = (j, i) => a[j * na + ((i % na) + na) % na] / 100000;
  return (y, ang) => {
    const v = Math.min(ny - 1.001, Math.max(0, ((y - y0) / (y1 - y0)) * (ny - 1))), u = ((ang + Math.PI) / (2 * Math.PI)) * na;
    const j = Math.floor(v), i = Math.floor(u), fv = v - j, fu = u - i;
    const r = (at(j, i) * (1 - fu) + at(j, i + 1) * fu) * (1 - fv) + (at(j + 1, i) * (1 - fu) + at(j + 1, i + 1) * fu) * fv;
    return { r, z: zc[j] * (1 - fv) + zc[j + 1] * fv };
  };
}
