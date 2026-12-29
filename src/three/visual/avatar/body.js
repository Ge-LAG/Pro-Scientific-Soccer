// Corps et tenues : on habille le corps anatomique (anatomy.js) avec des coques de tissu découpées à la demande.
// La couleur d'équipe reste toujours lisible (maillot, chemise, tabard, pourpoint, panneaux lumineux...).
import * as THREE from "three";
import { shape, bake, rings, sweep, twoSided, splitSides, flatShape, ellipseShape, ell, sg, V3, smoothstep, lerp, orient, subdivide } from "./kit.js";
import { B, legW, skirtW } from "./skeleton.js";
import { anatomy, lodOf, cut, offset, hem, loop } from "./anatomy.js";

const TAU = Math.PI * 2, PI = Math.PI;
export const KEEPER = { jersey: "#f4c20d", sleeve: "#15151c", glove: "#d8ff3a" };
const METAL = "#c9ced8", GOLD = "#e8b93a";
const both = fn => { fn(0); fn(1); };

// ── Champs de découpe : (S, i) -> valeur ──
const F = {
  y: (S, i) => S.pos[i * 3 + 1],
  arm: (S, i) => S.arm[i],
  leg: (S, i) => S.leg[i],
  // angle autour du buste (0 devant, ± PI dos) / de la jambe / du bras (0 devant, PI/2 côté extérieur)
  tang: (S, i) => Math.atan2(S.pos[i * 3], S.pos[i * 3 + 2] + 0.02),
  lang: M => (S, i) => { const x = S.pos[i * 3], s = x < 0 ? -1 : 1; return Math.atan2(s * x - M.hipX, S.pos[i * 3 + 2] - M.hipZ); },
  aang: M => (S, i) => { const x = S.pos[i * 3], s = x < 0 ? -1 : 1; return Math.atan2(s * x - M.shX, S.pos[i * 3 + 2] - M.armZ); },
};
const above = (f, v) => (S, i) => f(S, i) - v, below = (f, v) => (S, i) => v - f(S, i);
// bande a <= f <= b
const band = (f, a, b) => [above(f, a), below(f, b)];

// ── Point et normale sur le buste habillé (angle 0 = devant, croît vers +X) ──
export function onTorso(M, y, ang, off) {
  const P = (yy, a) => { const { r, z } = M.shell(yy, a); return V3(r * Math.sin(a), yy, z + r * Math.cos(a)); };
  const p = P(y, ang), n = P(y, ang + 0.12).sub(P(y, ang - 0.12)).cross(V3().subVectors(P(y + 0.018, ang), P(y - 0.018, ang))).negate().normalize();
  if (n.x * Math.sin(ang) + n.z * Math.cos(ang) < 0) n.negate();
  return { p: p.addScaledVector(n, off), n };
}
// Enroule une forme plate (x = abscisse curviligne, y = hauteur relative) sur le buste
export function wrapTorso(g0, M, y, ang, off) {
  const g = subdivide(g0, 0.02), p = g.attributes.position, nor = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const yy = y + p.getY(i), o = typeof off === "function" ? off(yy) : off, a = ang + p.getX(i) / (M.shell(yy, ang).r + o), q = onTorso(M, yy, a, o);
    p.setXYZ(i, q.p.x, q.p.y, q.p.z);
    nor.set([q.n.x, q.n.y, q.n.z], i * 3);
  }
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return g;
}

// ── Pièces ──
function put(ctx, s, c, g = 0, m = "cloth") { if (s) ctx.parts.push({ s, c, g, m }); }
// Coque de tissu ou de peau : name = maillage anatomique, off = épaisseur, cuts = découpes, lip = profondeur d'ourlet
function piece(ctx, id, name, off, cuts, lip = 0) {
  const { M } = ctx;
  return shape(`${ctx.key}|p|${id}`, () => {
    let S = anatomy(name, M.build, lodOf(ctx.q));
    for (const f of cuts) { S = S && cut(S, f); }
    if (!S || !S.idx.length) return null;
    if (off) S = offset(S, off);
    // l'ourlet ne concerne pas l'intérieur du corps (cou) : bords de découpe seulement
    return lip && ctx.q !== "low" ? hem(S, lip) : S;
  });
}
// Bourrelet le long d'un bord libre (encolure, revers)
function rim(ctx, id, S, ok, r, flat = 1) {
  return shape(`${ctx.key}|rim|${id}`, () => {
    const l = loop(S, ok); if (l.length < 6) return null;
    const step = Math.max(1, Math.floor(l.length / sg(26, ctx.d))), pts = l.filter((_, i) => i % step === 0).map(p => V3(...p));
    const sm = pts.map((p, i) => p.clone().multiplyScalar(2).add(pts[(i + 1) % pts.length]).add(pts[(i - 1 + pts.length) % pts.length]).multiplyScalar(0.25));
    return bake([[sweep([...sm, sm[0], sm[1]], r, sg(7, ctx.d), { closeStart: false, closeEnd: false, flat }), ctx.M.skinW]], { smooth: true });
  });
}
const skinArms = (ctx, from, to = 9) => put(ctx, piece(ctx, `skA${from}|${to}`, "arms", 0, [above(F.arm, from), below(F.arm, to)]), ctx.col.skin, 0, "skin");
const skinLegs = (ctx, a, b) => put(ctx, piece(ctx, `skL${a}|${b}`, "legs", 0, band(F.leg, a, b)), ctx.col.skin, 0, "skin");

// Haut : manches coupées à `sleeve`, bas à `bottom` (hauteur), ampleur `loose`
function topOff(o) {
  const { base = 0.005, loose = 0.008, sleeve = 9, flare = 0.008, bottom = 0.9 } = o;
  return (S, i) => {
    const y = S.pos[i * 3 + 1], a = S.arm[i], t = Math.max(0, a);
    return base + (a > 0.1 ? 0 : loose * smoothstep(1.34, 1.1, y) * (1 - 0.35 * smoothstep(1.02, bottom, y))) + (sleeve < 3 ? flare * smoothstep(sleeve * 0.35, sleeve, t) : 0.003 * smoothstep(0.6, 1, t) * smoothstep(1.7, 1.2, t));
  };
}
function top(ctx, id, o, color, extra = [], g = 0, dOff = 0, m = "cloth") {
  const off = topOff(o), cuts = [below(F.arm, o.sleeve ?? 9), above(F.y, o.bottom ?? 0.9), ...extra];
  put(ctx, piece(ctx, `${id}`, "long", (S, i) => off(S, i) + dOff, cuts, dOff ? 0 : o.hem ?? 0.012), color, g, m);
}
// Bas : jambes coupées à `len` (0 hanche, 1 genou, 2 cheville)
function bottomOff(o) { const { base = 0.006, flare = 0.02, len = 2, knee = 0.004 } = o; return (S, i) => { const l = S.leg[i]; return base + (len < 1.4 ? flare * smoothstep(0.05, len, l) : knee * smoothstep(0.2, 1, l) + (o.ankle ?? 0) * smoothstep(1.5, 2, l)); }; }
function bottom(ctx, id, o, color, extra = [], g = 0, dOff = 0, m = "cloth") {
  const off = bottomOff(o), cuts = [below(F.leg, o.len ?? 1.96), below(F.y, o.top ?? 1.08), ...extra];
  put(ctx, piece(ctx, id, "pants", (S, i) => off(S, i) + dOff, cuts, dOff ? 0 : 0.014), color, g, m);
}
const collar = (ctx, id, o, color, r = 0.0075, g = 0, m = "cloth") => {
  const off = topOff(o), S = piece(ctx, id + "raw", "long", off, [below(F.arm, 0.2), above(F.y, 1.2)]);
  put(ctx, rim(ctx, id, S, (x, y) => y > 1.42 && Math.abs(x) < 0.14, r), color, g, m);
};
const socks = (ctx, id, a, b, color, off = 0.004, g = 0, m = "knit") => put(ctx, piece(ctx, id, "tights", off, band(F.leg, a, b)), color, g, m);

// Chaussures : boot (crampons) | shoe | sandal | sleek
function feet(ctx, type, o = {}) {
  const { col } = ctx, up = o.color || col.shoe, Y = 0.02;
  const lang = (S, i) => Math.abs(S.nor[i * 3]) - 0.55, front = (S, i) => S.pos[i * 3 + 2];
  put(ctx, piece(ctx, "shUp" + type, "shoe", 0, [above(F.y, Y), below(F.y, o.high ?? 0.1)]), up, 0, "leather");
  put(ctx, piece(ctx, "shSole" + type, "shoe", type === "sleek" ? 0.002 : 0.001, [below(F.y, Y)]), type === "sleek" ? col.acc : o.sole || (type === "boot" ? col.trim : "#241a12"), type === "sleek" ? 0.9 : type === "boot" ? 0.25 : 0, "rubber");
  if (type === "boot") {
    // virgules latérales + crampons
    for (const [k, z0] of [["a", 0.035], ["b", 0.075]]) put(ctx, piece(ctx, "shStripe" + k, "shoe", 0.0012, [lang, above((S, i) => front(S, i) + (S.pos[i * 3 + 1] - 0.05) * 0.9, z0), below((S, i) => front(S, i) + (S.pos[i * 3 + 1] - 0.05) * 0.9, z0 + 0.016), above(F.y, Y + 0.006), below(F.y, 0.075)]), col.trim, 0.4, "leather");
    if (ctx.q === "high") both(side => put(ctx, shape(`${ctx.key}|studs|${side}`, () => {
      const s = side ? -1 : 1, x = s * ctx.M.ankleX;
      return bake([[-0.05, 0.02], [-0.05, -0.02], [0.05, 0.03], [0.05, -0.03], [0.11, 0.028], [0.11, -0.022]].map(([z, dx]) => [new THREE.CylinderGeometry(0.0065, 0.005, 0.012, 6).translate(x + s * dx, -0.003, z), side ? B.footR : B.footL]));
    }), "#d8dbe2", 0, "metal"));
  }
}

// Manteau ouvert : coque « long » + pans procéduraux, 2 faces (extérieur, doublure)
function coat(ctx, id, { open, off, bottom: yb, sleeve = 9, hemY, flare = 0.06, half = 0.2, gap = 0.18, follow = 0.55, back = 0.9 }, color, lining) {
  const { M } = ctx, o = { base: off, loose: 0.006, sleeve, bottom: yb };
  const front = (S, i) => Math.abs(F.tang(S, i)) - open(S.pos[i * 3 + 1]);
  top(ctx, id, { ...o, hem: 0.02 }, color, [front]);
  if (hemY != null) {
    const sk = panel(ctx, id + "sk", yb + 0.015, hemY, off + 0.006, off + flare, half, TAU - half, gap, follow, back);
    put(ctx, sk.out, color); put(ctx, sk.inn, lining);
  }
  return o;
}
// Pan d'étoffe suspendu à la taille : du rayon du buste (yTop) vers l'ourlet (yBot), deux faces
function panel(ctx, id, yTop, yBot, off0, off1, a0, a1, da = 0, follow = 0.55, back = 0.9) {
  const k = `${ctx.key}|pan|${id}`, { M, d } = ctx;
  const out = shape(k + "o", () => {
    const nv = Math.max(3, Math.round((yTop - yBot) / 0.06)), nu = sg(26, d), pos = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const v = j / nv, u = i / nu, a = lerp(a0 + da * v, a1 - da * v, u), y = lerp(yBot, yTop, 1 - v), { r, z } = M.shell(yTop, a);
      // plis verticaux légers vers l'ourlet
      const R = Math.max(r, 0.12) + lerp(off0, off1, v * v * 0.4 + v * 0.6) + 0.007 * v * Math.sin(a * 9);
      pos.push(R * Math.sin(a), y, z + R * 0.96 * Math.cos(a) - 0.01 * v);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const [A, C] = splitSides(twoSided(g, 0.004)), w = skirtW(yTop, yBot, follow, back);
    shape(k + "i", () => bake([[C, w]]));
    return bake([[A, w]]);
  });
  return { out, inn: shape(k + "i", () => null) };
}
const wrap = (ctx, id, geos, color, g = 0, m = "cloth") => put(ctx, shape(`${ctx.key}|w|${id}`, () => bake(geos().map(x => [x, ctx.M.skinW]))), color, g, m);
const belt = (ctx, id, y0, y1, off, color, m = "leather") => {
  put(ctx, piece(ctx, id, "pants", off, band(F.y, y0, y1)), color, 0, m);
  put(ctx, piece(ctx, id + "~top", "long", off, band(F.y, y0, y1)), color, 0, m);
};

// ════════════════════════ Tenues ════════════════════════

function footballer(ctx) {
  const { M, col } = ctx, jer = col.team, k = col.keeper, sleeve = k ? 1.95 : 0.66, len = 0.7;
  const T = { sleeve, bottom: 0.93, base: 0.006, loose: 0.011, flare: 0.011 }, S = { len, base: 0.008, flare: 0.026, top: 1.03 };
  // maillot : corps, manches (gardien : manches contrastées), liseré de manche et bandes latérales
  if (k) { top(ctx, "fbK", T, jer, [below(F.arm, 0.12)]); top(ctx, "fbKs", T, KEEPER.sleeve, [above(F.arm, 0.12)]); }
  else top(ctx, "fb", T, jer);
  const side = (S0, i) => 0.17 - Math.abs(Math.abs(F.tang(S0, i)) - PI / 2 - 0.06);
  top(ctx, "fbSide", T, col.trim, [side, below(F.arm, 0.05), below(F.y, 1.3)], 0.25, 0.0012);
  top(ctx, "fbCuff", T, col.trim, [above(F.arm, sleeve - (k ? 0.07 : 0.1))], 0.3, 0.0014);
  collar(ctx, "fbCol", T, col.trim, 0.0075, 0.3);
  // empiècement en V + écusson
  wrap(ctx, "fbV", () => [wrapTorso(flatShape([[-0.052, 0.05], [-0.036, 0.05], [0, 0.006], [0.036, 0.05], [0.052, 0.05], [0, -0.016]]), M, 1.425, 0, 0.0085)], col.trim, 0.3);
  wrap(ctx, "fbCrest", () => [wrapTorso(flatShape([[-0.024, 0.026], [0, 0.031], [0.024, 0.026], [0.024, -0.004], [0, -0.032], [-0.024, -0.004]]), M, 1.335, 0.42, 0.0088)], col.trim, 0.6);
  // short + bande latérale
  bottom(ctx, "fbSh", S, col.team2);
  bottom(ctx, "fbShS", S, col.trim, [(s, i) => 0.021 - Math.abs(s.pos[i * 3 + 2] - M.hipZ + 0.004), (s, i) => Math.abs(s.pos[i * 3]) - M.hipX - 0.02, above(F.leg, -0.12)], 0.3, 0.0012);
  skinLegs(ctx, 0.5, 1.4);
  // chaussettes à revers
  socks(ctx, "fbSo", 1.2, 1.99, jer, 0.005);
  socks(ctx, "fbSoR", 1.2, 1.3, col.trim, 0.0085, 0.3);
  if (k) gloves(ctx); else skinArms(ctx, 0.5);
  feet(ctx, "boot");
  return { backOff: 0.0165, frontOff: 0.012, backColor: jer };
}
function gloves(ctx) {
  put(ctx, piece(ctx, "glove", "arms", 0.0085, [above(F.arm, 1.86)]), KEEPER.glove, 0.12, "rubber");
  put(ctx, piece(ctx, "gloveC", "arms", 0.012, band(F.arm, 1.86, 1.99)), ctx.col.teamRaw, 0.1, "rubber");
}

function scientist(ctx) {
  const { M, col, d } = ctx, W = "#eef1f6", IN = "#c3cad6", T = { sleeve: 0.6, bottom: 1.0, base: 0.004, loose: 0.003 };
  top(ctx, "scS", T, col.team);
  bottom(ctx, "scP", { len: 1.96, base: 0.007, knee: 0.01, ankle: 0.008 }, "#2d3140");
  const open = y => lerp(0.34, 1.05, smoothstep(1.2, 1.49, y));
  coat(ctx, "sc", { open, off: 0.019, bottom: 1.0, sleeve: 1.9, hemY: 0.5, half: 0.34, gap: 0.12, flare: 0.075 }, W, IN);
  const C = { base: 0.019, loose: 0.006, sleeve: 1.9, bottom: 1.0 };
  top(ctx, "scCuff", C, col.team, [above(F.arm, 1.78)], 0.1, 0.0015);
  top(ctx, "scBand", C, col.team, [band(F.arm, 0.3, 0.42)[0], band(F.arm, 0.3, 0.42)[1]], 0.15, 0.0015);
  // revers : bande bordant l'ouverture
  const edge = (S, i) => Math.abs(F.tang(S, i)) - open(S.pos[i * 3 + 1]);
  top(ctx, "scRev", C, "#dfe5ee", [edge, below(edge, 0.3), above(F.y, 1.16), below(F.arm, 0.02)], 0, 0.004);
  collar(ctx, "scCol", T, col.team, 0.009, 0.05);
  wrap(ctx, "scPock", () => [wrapTorso(new THREE.PlaneGeometry(0.08, 0.075), M, 1.27, 0.72, 0.0265)], "#dde3ec");
  wrap(ctx, "scPockT", () => [wrapTorso(new THREE.PlaneGeometry(0.082, 0.012), M, 1.308, 0.72, 0.0275), wrapTorso(new THREE.PlaneGeometry(0.2, 0.04), M, 1.08, PI, 0.028)], col.team, 0.15);
  put(ctx, shape(`${ctx.key}|sc|pens`, () => bake([0.67, 0.78].map((a, i) => { const { p } = onTorso(M, 1.31, a, 0.03); return [new THREE.CylinderGeometry(0.0045, 0.0045, 0.055, 6).translate(p.x, 1.305 + i * 0.008, p.z), M.skinW]; }))), col.acc, 0.5, "rubber");
  put(ctx, shape(`${ctx.key}|sc|buttons`, () => bake([1.06, 1.14, 1.22].map(y => { const { p } = onTorso(M, y, -0.46, 0.0285); return [ell(0.008, 0.008, 0.004, d, 8, 6).translate(p.x, p.y, p.z), M.skinW]; }))), "#aab2c0", 0, "metal");
  skinArms(ctx, 1.7);
  feet(ctx, "shoe");
  return { backOff: 0.029, frontOff: 0.0065, backColor: W };
}

function rockstar(ctx) {
  const { M, col, d } = ctx, J = "#1d1d24", T = { sleeve: 0.6, bottom: 0.99, base: 0.005, loose: 0.005 };
  top(ctx, "rkT", T, col.team);
  bottom(ctx, "rkP", { len: 1.97, base: 0.005, knee: 0.003 }, "#3f5f94", [(S, i) => { const l = F.lang(M)(S, i); return Math.max(Math.abs(l) - 0.62, Math.abs(S.leg[i] - 0.97) - 0.055); }], 0, 0, "denim");
  skinLegs(ctx, 0.8, 1.15);
  belt(ctx, "rkB", 0.985, 1.022, 0.0125, "#15151a");
  put(ctx, shape(`${ctx.key}|rk|buckle`, () => { const { p } = onTorso(M, 1.003, 0, 0.015); return bake([[new THREE.BoxGeometry(0.05, 0.034, 0.01).translate(p.x, p.y, p.z), M.skinW]]); }), METAL, 0.05, "metal");
  wrap(ctx, "rkBolt", () => [wrapTorso(flatShape([[0.014, 0.08], [-0.034, 0.0], [-0.002, 0.004], [-0.018, -0.08], [0.034, 0.014], [0.002, 0.009]]), M, 1.27, 0, 0.0095)], col.trim, 0.6);
  const open = y => lerp(0.62, 1.05, smoothstep(1.2, 1.49, y)), C = { base: 0.017, loose: 0.006, sleeve: 1.93, bottom: 1.03 };
  coat(ctx, "rk", { open, off: 0.017, bottom: 1.03, sleeve: 1.93 }, J, "#32323d");
  ctx.parts[ctx.parts.length - 1].m = "leather";
  const edge = (S, i) => Math.abs(F.tang(S, i)) - open(S.pos[i * 3 + 1]);
  top(ctx, "rkRev", C, "#2b2b35", [edge, below(edge, 0.34), above(F.y, 1.2), below(F.arm, 0.02)], 0, 0.004, "leather");
  top(ctx, "rkZip", C, METAL, [edge, below(edge, 0.035), below(F.y, 1.46), below(F.arm, 0.02)], 0.1, 0.0045, "metal");
  top(ctx, "rkHem", C, "#26262f", [below(F.y, 1.062)], 0, 0.003, "leather");
  for (const [k, a] of [["a", 0.62], ["b", 0.76]]) top(ctx, "rkSl" + k, C, col.team, band(F.arm, a, a + 0.06), 0.15, 0.0014);
  top(ctx, "rkPatch", C, col.team, [(S, i) => 0.62 - Math.abs(PI - Math.abs(F.tang(S, i))), ...band(F.y, 1.1, 1.42), below(F.arm, 0.05)], 0.08, 0.0014);
  both(side => { const s = side ? -1 : 1; put(ctx, shape(`${ctx.key}|rk|studs|${side}`, () => bake([-0.045, -0.01, 0.025].map(z => [orient(new THREE.ConeGeometry(0.009, 0.02, 6), V3(s * 0.55, 1, 0), V3(s * (M.shX - 0.02), M.shY + 0.055, M.armZ - 0.01 + z)), side ? B.upperArmR : B.upperArmL]))), METAL, 0.1, "metal"); });
  skinArms(ctx, 1.75);
  // bottes montantes
  socks(ctx, "rkBt", 1.42, 1.97, col.shoe, 0.0125, 0, "leather"); socks(ctx, "rkBtS", 1.72, 1.76, METAL, 0.0155, 0.05, "metal");
  feet(ctx, "shoe", { sole: "#2a2a2a", high: 0.13 });
  return { backOff: 0.0255, frontOff: 0.0085, backColor: col.team };
}

function medieval(ctx) {
  const { M, col } = ctx, mail = "#949ca9", leather = "#5b3b22";
  const T = { sleeve: 1.88, bottom: 0.92, base: 0.007, loose: 0.004 };
  top(ctx, "mdM", T, mail, [], 0, 0, "mail");
  bottom(ctx, "mdM2", { len: 0.42, base: 0.012, flare: 0.012 }, mail, [], 0, 0, "mail");
  bottom(ctx, "mdH", { len: 1.6, base: 0.004, knee: 0.002 }, "#4a3526");
  // tabard : buste sans manches + pans avant et arrière
  const R = { sleeve: 0.02, bottom: 1.0, base: 0.016, loose: 0.005 };
  top(ctx, "mdT", R, col.team, [(S, i) => 0.155 - Math.abs(S.pos[i * 3])]);
  for (const [id, a] of [["f", 0], ["b", PI]]) { const p = panel(ctx, "md" + id, 1.015, 0.64, 0.02, 0.055, a - 0.95, a + 0.95, 0, id === "f" ? 0.6 : 0.3, id === "f" ? 0 : 0.9); put(ctx, p.out, col.team); put(ctx, p.inn, col.team2); }
  wrap(ctx, "mdX", () => [wrapTorso(new THREE.PlaneGeometry(0.045, 0.22, 2, 6), M, 1.25, 0, 0.0225), wrapTorso(new THREE.PlaneGeometry(0.16, 0.045, 6, 2), M, 1.285, 0, 0.0226)], col.trim, 0.2);
  belt(ctx, "mdB", 0.995, 1.04, 0.026, leather);
  put(ctx, shape(`${ctx.key}|md|buckle`, () => { const { p } = onTorso(M, 1.017, 0, 0.029), q = onTorso(M, 1.0, 0.95, 0.035).p; return bake([[new THREE.TorusGeometry(0.017, 0.005, 5, 10).scale(1.3, 1, 1).translate(p.x, p.y, p.z), M.skinW], [new THREE.BoxGeometry(0.05, 0.06, 0.03).translate(q.x, 0.975, q.z), M.skinW]]); }), GOLD, 0.1, "metal");
  collar(ctx, "mdCol", T, mail, 0.016, 0, "mail");
  top(ctx, "mdBr", T, leather, [above(F.arm, 1.3)], 0, 0.004, "leather");
  skinArms(ctx, 1.75);
  socks(ctx, "mdBt", 1.35, 1.97, col.shoe, 0.0125, 0, "leather"); socks(ctx, "mdBtR", 1.35, 1.45, col.shoe, 0.019, 0, "leather");
  feet(ctx, "shoe", { sole: "#3a281a", high: 0.13 });
  return { backOff: 0.024, frontOff: 0.022, backColor: col.team };
}

function renaissance(ctx) {
  const { M, col, d } = ctx, T = { sleeve: 1.88, bottom: 0.97, base: 0.008, loose: 0.004 };
  // pourpoint + manches bouffantes + crevés
  const puff = (S, i) => { const a = S.arm[i]; return topOff(T)(S, i) + 0.034 * Math.sin(PI * smoothstep(0.02, 0.62, a)) * (a > 0.02 && a < 0.62 ? 1 : 0); };
  const P = (id, off, cuts, c, g = 0) => put(ctx, piece(ctx, id, "long", (S, i) => puff(S, i) + off, [below(F.arm, T.sleeve), above(F.y, T.bottom), ...cuts], off ? 0 : 0.012), c, g, "velvet");
  P("rn", 0, [], col.team);
  const aang = F.aang(M);
  P("rnPf", 0.002, [...band(F.arm, 0.1, 0.55), (S, i) => Math.sin(aang(S, i) * 7) - 0.45], col.trim, 0.12);
  top(ctx, "rnSl", T, col.trim, [(S, i) => Math.sin(Math.abs(F.tang(S, i)) * 14 - 0.4) - 0.72, below((S, i) => Math.abs(F.tang(S, i)), 0.75), ...band(F.y, 1.1, 1.38), below(F.arm, 0)], 0.12, 0.0015, "velvet");
  const pep = panel(ctx, "rnPep", 1.02, 0.91, 0.016, 0.045, 0.12, TAU - 0.12, 0, 0.4, 0.4);
  put(ctx, pep.out, col.team, 0, "velvet"); put(ctx, pep.inn, col.trim, 0.05);
  put(ctx, shape(`${ctx.key}|rn|buttons`, () => bake([1.06, 1.13, 1.2, 1.27, 1.34, 1.41].map(y => { const { p } = onTorso(M, y, 0, 0.0145); return [ell(0.008, 0.008, 0.006, d, 8, 6).translate(p.x, p.y, p.z), M.skinW]; }))), GOLD, 0.15, "metal");
  collar(ctx, "rnCol", T, col.team, 0.014, 0, "velvet");
  // haut-de-chausses bouffant + bas
  const trunk = (S, i) => 0.01 + 0.045 * Math.sin(PI * smoothstep(-0.25, 0.62, S.leg[i])), lang = F.lang(M);
  put(ctx, piece(ctx, "rnTr", "pants", trunk, [below(F.leg, 0.6), below(F.y, 1.06)], 0.02), col.team, 0, "velvet");
  put(ctx, piece(ctx, "rnTrP", "pants", (S, i) => trunk(S, i) + 0.002, [...band(F.leg, 0.02, 0.56), (S, i) => Math.sin(lang(S, i) * 7) - 0.4]), col.trim, 0.12, "velvet");
  put(ctx, piece(ctx, "rnHo", "tights", 0.003, band(F.leg, 0.4, 2)), col.team2, 0, "knit");
  put(ctx, piece(ctx, "rnLa", "arms", (S, i) => 0.012 + 0.012 * smoothstep(1.86, 2, S.arm[i]), band(F.arm, 1.86, 1.99)), "#f6f3ea");
  skinArms(ctx, 1.8);
  feet(ctx, "shoe", { sole: "#1b1b1b" });
  put(ctx, shape(`${ctx.key}|rn|rosette`, () => bake([0, 1].map(side => [ell(0.022, 0.012, 0.022, d, 8, 6).translate((side ? -1 : 1) * M.ankleX, 0.088, 0.062), side ? B.footR : B.footL]))), col.trim, 0.2);
  return { backOff: 0.0135, frontOff: 0.014, backColor: col.team };
}

function futuristic(ctx) {
  const { M, col } = ctx, base = "#1f2430", team = col.team, T = { sleeve: 1.95, bottom: 0.93, base: 0.005, loose: 0.002 }, P = { len: 1.97, base: 0.004, knee: 0.002 };
  top(ctx, "ft", T, base, [], 0, 0, "suit"); bottom(ctx, "ftP", P, base, [], 0, 0, "suit");
  const at = (S, i) => Math.abs(F.tang(S, i)), lang = F.lang(M), aang = F.aang(M), armor = 0.0085;
  // plaques : plastron, dorsale, épaulières, avant-bras, cuisses, tibias
  top(ctx, "ftCh", T, team, [below(at, 1.05), above(F.y, 1.2), below(F.y, 1.45), below(F.arm, -0.02)], 0.08, armor, "suit");
  top(ctx, "ftBk", T, team, [above(at, PI - 1), above(F.y, 1.12), below(F.y, 1.46), below(F.arm, -0.02)], 0.08, armor, "suit");
  top(ctx, "ftSh", T, team, [...band(F.arm, -0.12, 0.34), (S, i) => S.nor[i * 3 + 1] + Math.abs(S.nor[i * 3]) - 0.35], 0.08, 0.016, "suit");
  top(ctx, "ftFa", T, team, band(F.arm, 1.2, 1.75), 0.08, armor, "suit");
  bottom(ctx, "ftTh", P, team, [...band(F.leg, 0.16, 0.76), (S, i) => 1.5 - Math.abs(lang(S, i) - 0.5)], 0.08, armor, "suit");
  bottom(ctx, "ftSi", P, team, [...band(F.leg, 1.14, 1.82), (S, i) => 1.35 - Math.abs(lang(S, i))], 0.08, armor, "suit");
  // lignes lumineuses
  const line = (f, c, w) => (S, i) => w - Math.abs(f(S, i) - c);
  top(ctx, "ftL1", T, team, [line(at, 1.32, 0.03), below(F.y, 1.4), below(F.arm, -0.05)], 1, 0.0012, "glow");
  top(ctx, "ftL2", T, team, [line(F.y, 1.1, 0.0045)], 1, 0.0012, "glow");
  top(ctx, "ftL3", T, team, [...band(F.arm, 0.4, 1.16), line(aang, PI / 2, 0.09)], 1, 0.0012, "glow");
  top(ctx, "ftL4", T, team, band(F.arm, 1.86, 1.93), 1, 0.0012, "glow");
  bottom(ctx, "ftL5", P, team, [line(lang, PI / 2, 0.05), above(F.leg, 0.02)], 1, 0.0095, "glow");
  wrap(ctx, "ftC", () => [wrapTorso(new THREE.CircleGeometry(0.028, 20), M, 1.33, 0, 0.0165)], col.acc, 1, "glow");
  wrap(ctx, "ftCr", () => [wrapTorso(new THREE.RingGeometry(0.031, 0.04, 22), M, 1.33, 0, 0.0168)], base, 0, "suit");
  collar(ctx, "ftCol", T, base, 0.012, 0, "suit");
  skinLegs(ctx, 1.85, 1.9);
  put(ctx, piece(ctx, "ftG", "arms", 0.003, [above(F.arm, 1.85)]), "#2b3140", 0, "rubber");
  feet(ctx, "sleek");
  return { backOff: 0.018, frontOff: 0.016, backColor: team };
}

function quirky(ctx) {
  const { M, col } = ctx, T = { sleeve: 0.74, bottom: 0.93, base: 0.008, loose: 0.013, flare: 0.016 }, S = { len: 0.94, base: 0.01, flare: 0.028, top: 1.04 };
  const oT = topOff(T), fo = y => 0.0125 + 0.013 * smoothstep(1.34, 1.1, y);
  top(ctx, "qk", T, col.team, [(s, i) => (s.pos[i * 3 + 2] < 0 ? 1 : Math.max(Math.abs(s.pos[i * 3]) - 0.055 * smoothstep(1.36, 1.5, s.pos[i * 3 + 1]), 1.36 - s.pos[i * 3 + 1]))]);
  // imprimé hawaïen
  const spots = [[1.08, 0.35], [1.25, -0.5], [1.37, 0.55], [1.12, -0.95], [1.3, 1.25], [1.05, 1.6], [1.34, -1.35], [1.1, 2.05], [1.2, -2.2], [1.02, PI], [1.4, 2.5], [1.06, -2.7], [1.22, 0.16], [1.02, -0.3], [1.38, -0.4], [1.15, 0.75], [1.28, -1.0], [1.02, 1.1], [1.24, 1.75], [1.05, -1.5]];
  const flower = (i, c) => (c ? [new THREE.CircleGeometry(0.008, 8)] : [0, 1, 2, 3, 4].map(k => ellipseShape(0.011, 0.02, 6).translate(0, 0.02, 0).rotateZ((k / 5) * TAU + i)));
  for (const [part, color, g] of [["p0", "#ffffff", 0], ["p1", col.acc, 0.1], ["c", "#ffd84a", 0.1]])
    wrap(ctx, "qkF" + part, () => spots.flatMap(([y, a], i) => (part !== "c" && i % 2 !== (part === "p0" ? 0 : 1) ? [] : flower(i, part === "c").map(x => wrapTorso(x, M, y, a, yy => fo(yy) + (part === "c" ? 0.002 : 0.0012))))), color, g);
  wrap(ctx, "qkC", () => [1, -1].map(s => wrapTorso(flatShape([[s * 0.01, 0.0], [s * 0.085, 0.055], [s * 0.105, 0.01], [s * 0.045, -0.045]]), M, 1.42, s * 0.1, 0.0175)), mixHex(col.team, 0.85));
  put(ctx, shape(`${ctx.key}|qk|btn`, () => bake([1.02, 1.12, 1.22, 1.32].map(y => { const { p } = onTorso(M, y, 0.02, fo(y) + 0.002); return [ell(0.006, 0.006, 0.003, ctx.d, 6, 4).translate(p.x, p.y, p.z), M.skinW]; }))), "#fafafa", 0, "rubber");
  bottom(ctx, "qkS", S, "#cdb67f");
  const lang = F.lang(M);
  bottom(ctx, "qkPk", S, "#bda66f", [...band(F.leg, 0.42, 0.68), (s, i) => 0.55 - Math.abs(lang(s, i) - PI / 2)], 0, 0.005);
  skinLegs(ctx, 0.75, 1.6); skinArms(ctx, 0.55);
  // chaussettes hautes dans des sandales (le vrai style labo d'été)
  socks(ctx, "qkSo", 1.36, 1.99, "#f4f4f4", 0.005); for (const a of [1.41, 1.48]) socks(ctx, "qkSo" + a, a, a + 0.035, col.team, 0.0062, 0.1);
  feet(ctx, "sandal", { color: "#f1efe8", sole: "#6b4a2e" });
  for (const [k, z0] of [["a", 0.055], ["b", -0.02]]) put(ctx, piece(ctx, "qkSt" + k, "shoe", 0.004, [above((s, i) => s.pos[i * 3 + 2], z0), below((s, i) => s.pos[i * 3 + 2], z0 + 0.03), above(F.y, 0.015), below(F.y, 0.1)]), col.shoe, 0, "leather");
  return { backOff: 0.024, frontOff: 0.017, backColor: col.team };
}
const mixHex = (c, k) => new THREE.Color(c).multiplyScalar(k);

function funny(ctx) {
  const { M, col, d } = ctx, fur = ctx.furColor, pink = "#f29bb0", T = { sleeve: 1.93, bottom: 0.93, base: 0.02, loose: 0.012 };
  top(ctx, "fn", T, fur, [], 0, 0, "fur"); bottom(ctx, "fnP", { len: 1.98, base: 0.022, knee: 0.008, ankle: 0.006 }, fur, [], 0, 0, "fur");
  wrap(ctx, "fnBelly", () => [wrapTorso(ellipseShape(0.1, 0.13, sg(20, d)), M, 1.1, 0, 0.0335)], "#f3e6da", 0, "fur");
  // débardeur aux couleurs de l'équipe
  top(ctx, "fnV", { ...T, sleeve: 0.02, bottom: 1.06 }, col.team, [(S, i) => 0.165 - Math.abs(S.pos[i * 3]), (S, i) => Math.max(Math.abs(S.pos[i * 3]) - 0.07, 1.41 - S.pos[i * 3 + 1])], 0, 0.009);
  put(ctx, shape(`${ctx.key}|fn|tail`, () => {
    const pts = [[0, 1.0, -0.15], [0, 0.92, -0.22], [0, 0.74, -0.32], [0.02, 0.52, -0.4], [0.05, 0.32, -0.47], [0.09, 0.2, -0.57], [0.13, 0.22, -0.66], [0.14, 0.3, -0.7]];
    return bake([[sweep(pts, pts.map((_, i) => lerp(0.028, 0.008, i / (pts.length - 1))), sg(8, d)), (x, y) => { const k = smoothstep(0.97, 0.85, y); return [[B.hips, 1 - k], [B.coatBack, k]]; }]], { smooth: true });
  }), pink, 0, "skin");
  put(ctx, piece(ctx, "fnH", "arms", 0.004, [above(F.arm, 1.8)]), pink, 0, "skin");
  put(ctx, piece(ctx, "fnF", "shoe", (S, i) => 0.012 + 0.014 * smoothstep(0.03, 0.12, S.pos[i * 3 + 2]), [below(F.y, 0.12)]), pink, 0, "skin");
  return { backOff: 0.042, frontOff: 0.041, backColor: col.team, hood: "rat" };
}

const OUTFITS = { footballer, scientist, rockstar, medieval, renaissance, futuristic, quirky, funny };
export function buildBody(ctx, outfit) { return (OUTFITS[outfit] || footballer)(ctx); }
