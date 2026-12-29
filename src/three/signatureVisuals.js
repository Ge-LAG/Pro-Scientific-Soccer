// Mise en scène des frappes signatures « Eurêka » : sceau au sol et symboles qui convergent pendant l'armement,
// puis traînée, particules et objets propres à chaque scientifique pendant le vol.
// Tout est alloué une fois (réserves) : aucune création d'objet 3D pendant le jeu, hormis les textures de symboles (mémorisées).
import * as THREE from "three";
import { makeCanvas, canvasTexture, glowTexture, ringTexture, beamTexture, clamp, lerp, smooth } from "./visual/util.js";
import { flightPos, SIG_WINDUP } from "../../shared/data/signatures.js";

// Habillage de chaque motif : style de la traînée, cadence des symboles, anneaux traversés, fumée, leurres, ballon estompé
const STYLE = {
  code:   { trail: "ribbon", w: 0.34, glyphs: 26, rain: true, rings: 0.16 },
  vector: { trail: "ribbon", w: 0.5, glyphs: 12, rings: 0.09, fire: true },
  dna:    { trail: "helix", w: 0.12, glyphs: 14 },
  atom:   { trail: "ribbon", w: 0.2, glyphs: 12, decoys: 2, orbits: true },
  loop:   { trail: "ribbon", w: 0.3, glyphs: 14 },
  bolt:   { trail: "bolt", w: 0.1, glyphs: 12, sparks: true },
  math:   { trail: "ribbon", w: 0.22, glyphs: 26 },
  ecg:    { trail: "ribbon", w: 0.14, glyphs: 12, rings: 0.3, ground: true },
  smoke:  { trail: "none", glyphs: 14, smoke: true, fade: true },
  clone:  { trail: "ribbon", w: 0.16, glyphs: 14, decoys: 2 },
  curve:  { trail: "ribbon", w: 0.3, glyphs: 16, bars: true },
  stamp:  { trail: "ribbon", w: 0.24, glyphs: 18, rings: 0.2 },
  lock:   { trail: "none", glyphs: 24, rain: true, fade: true },
  wheat:  { trail: "ribbon", w: 0.36, glyphs: 18, crumbs: true },
  deal:   { trail: "ribbon", w: 0.26, glyphs: 18, bars: true },
};
const NG = 64, NT = 44, NR = 10, NB = 14;
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

const glyphCache = new Map();
function glyphTexture(text) {
  let t = glyphCache.get(text); if (t) return t;
  const c = makeCanvas(128, 128), g = c.getContext("2d"), emoji = /\p{Extended_Pictographic}/u.test(text);
  g.textAlign = "center"; g.textBaseline = "middle"; let size = text.length > 4 ? 34 : text.length > 2 ? 46 : 72;
  g.font = `800 ${size}px "Barlow Condensed", sans-serif`; while (g.measureText(text).width > 116 && size > 16) { size -= 4; g.font = `800 ${size}px "Barlow Condensed", sans-serif`; }
  if (!emoji) { g.shadowColor = "#fff"; g.shadowBlur = 14; }
  g.fillStyle = "#fff"; g.fillText(text, 64, 68); if (!emoji) { g.shadowBlur = 0; g.fillText(text, 64, 68); }
  t = canvasTexture(c); t.userData = { emoji }; glyphCache.set(text, t); return t;
}
// Sceau au sol : cercles gradués, symboles en couronne, icône au centre
const sealCache = new Map();
function sealTexture(sig) {
  let t = sealCache.get(sig.id); if (t) return t;
  const S = 512, c = makeCanvas(S, S), g = c.getContext("2d"); g.translate(S / 2, S / 2); g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  const circle = (r, w, a = 1) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; };
  circle(244, 5); circle(228, 2, 0.6); circle(168, 3); circle(98, 4); circle(90, 1.5, 0.6);
  for (let i = 0; i < 72; i++) { g.save(); g.rotate(i / 72 * Math.PI * 2); g.globalAlpha = i % 6 ? 0.45 : 1; g.fillRect(-1.2, -228, 2.4, i % 6 ? 8 : 16); g.restore(); }
  const n = 12; g.font = '800 34px "Barlow Condensed", sans-serif';
  for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * Math.PI * 2); g.translate(0, -193); g.fillText(sig.glyphs[i % sig.glyphs.length], 0, 0); g.restore(); }
  for (const k of [0, 1]) { g.globalAlpha = 0.75; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 3; i++) { const a = (i / 3) * Math.PI * 2 + k * Math.PI / 3; g[i ? "lineTo" : "moveTo"](Math.cos(a) * 166, Math.sin(a) * 166); } g.stroke(); }
  g.globalAlpha = 1; g.font = "88px sans-serif"; g.fillText(sig.icon, 0, 6);
  t = canvasTexture(c); sealCache.set(sig.id, t); return t;
}

export function createSignatureVisuals(scene, effects, ball) {
  const root = new THREE.Group(); root.name = "signature"; root.visible = false; scene.add(root);
  const own = []; const keep = o => { own.push(o); return o; };
  const cA = new THREE.Color(), cB = new THREE.Color(), white = new THREE.Color("#fff"), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), out = {};
  // sceau, colonne de lumière, noyau d'énergie
  const seal = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ ...additive, side: THREE.DoubleSide }))); seal.position.y = 0.045; seal.renderOrder = 6; root.add(seal);
  const pillar = new THREE.Mesh(keep(new THREE.CylinderGeometry(1, 1, 7, 28, 1, true).translate(0, 3.5, 0)), keep(new THREE.MeshBasicMaterial({ ...additive, map: beamTexture(), side: THREE.DoubleSide }))); pillar.renderOrder = 6; root.add(pillar);
  const core = new THREE.Sprite(keep(new THREE.SpriteMaterial({ ...additive, map: glowTexture() }))); core.renderOrder = 9; root.add(core);
  // symboles
  const glyphs = Array.from({ length: NG }, () => { const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }))); s.visible = false; s.renderOrder = 9; root.add(s); return { s, life: 0, max: 1, v: new THREE.Vector3(), mode: 0, a: 0, r: 0, h: 0, size: 0.4, spin: 0, g: 0 }; });
  let gi = 0;
  // anneaux traversés par le ballon
  const rings = Array.from({ length: NR }, () => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({ ...additive, map: ringTexture(), side: THREE.DoubleSide }))); m.visible = false; m.renderOrder = 7; root.add(m); return { m, t: 9, d: 0.5 }; });
  let ri = 0;
  // barres de graphique qui poussent le long de la trajectoire
  const barGeo = keep(new THREE.BoxGeometry(0.22, 1, 0.22).translate(0, 0.5, 0));
  const bars = Array.from({ length: NB }, () => { const m = new THREE.Mesh(barGeo, keep(new THREE.MeshBasicMaterial({ ...additive }))); m.visible = false; root.add(m); return { m, t: 9, h: 1 }; });
  let bi = 0;
  // traînées (rubans face caméra) : 3 disponibles (deux brins d'ADN + barreaux / arc + ramification / tracé au sol)
  function ribbon() {
    // trois points par tranche : bord, cœur, bord (les bords sont noirs, donc invisibles en mélange additif : contour fondu)
    const pos = new Float32Array(NT * 9), col = new Float32Array(NT * 9), idx = []; for (let i = 0; i < NT - 1; i++) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
    const geo = keep(new THREE.BufferGeometry()); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, keep(new THREE.MeshBasicMaterial({ ...additive, vertexColors: true, side: THREE.DoubleSide }))); m.frustumCulled = false; m.visible = false; m.renderOrder = 7; root.add(m);
    return { m, pos, col, pts: [] };
  }
  const ribs = [ribbon(), ribbon(), ribbon()];
  const rungs = new THREE.LineSegments(keep(new THREE.BufferGeometry()), keep(new THREE.LineBasicMaterial({ ...additive }))); rungs.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NT * 6), 3).setUsage(THREE.DynamicDrawUsage)); rungs.frustumCulled = false; rungs.visible = false; root.add(rungs);
  // orbites d'électrons
  const orbits = [0, 1, 2].map(i => { const m = new THREE.Mesh(keep(new THREE.TorusGeometry(0.42, 0.012, 6, 40)), keep(new THREE.MeshBasicMaterial({ ...additive }))); m.rotation.set(i * 1.05, i * 0.7, 0); m.visible = false; root.add(m); return m; });
  // leurres : copies translucides du ballon
  const decoys = [0, 1].map(() => { const m = new THREE.Mesh(ball.mesh.geometry || ball.mesh.children?.find(c => c.geometry)?.geometry, keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75 }))); m.visible = false; root.add(m); return m; });

  let st = null; // { phase: "windup" | "flight" | "after", sig, S, t, avatar, f, at, perfect, acc… }

  function glyph(x, y, z, vx, vy, vz, life, size, { orbit = false, a = 0, r = 0, h = 0, g = 0, color } = {}) {
    const q = glyphs[gi]; gi = (gi + 1) % NG; const sig = st.sig, tex = glyphTexture(sig.glyphs[Math.floor(Math.random() * sig.glyphs.length)]);
    q.s.material.map = tex; q.s.material.color.set(tex.userData.emoji ? "#ffffff" : color || (Math.random() < 0.6 ? sig.color : sig.color2)); q.s.material.blending = tex.userData.emoji ? THREE.NormalBlending : THREE.AdditiveBlending; q.s.material.needsUpdate = true;
    q.s.position.set(x, y, z); q.v.set(vx, vy, vz); q.life = q.max = life; q.size = size; q.mode = orbit ? 1 : 0; q.a = a; q.r = r; q.h = h; q.g = g; q.spin = (Math.random() - 0.5) * 2; q.s.visible = true;
  }
  function ring(x, y, z, dx, dy, dz, size, d = 0.5) {
    const q = rings[ri]; ri = (ri + 1) % NR; q.t = 0; q.d = d; q.size = size; q.m.position.set(x, y, z); q.m.lookAt(x + dx, y + dy, z + dz); q.m.material.color.set(Math.random() < 0.5 ? st.sig.color : st.sig.color2); q.m.visible = true;
  }

  function start(sig, avatar) {
    clear(); st = { phase: "windup", sig, S: STYLE[sig.motif] || STYLE.code, t: 0, avatar, acc: 0, rAcc: 0, bAcc: 0, res: null };
    root.visible = true; seal.material.map = sealTexture(sig); seal.material.color.set(sig.color); seal.material.needsUpdate = true; pillar.material.color.set(sig.color); core.material.color.set(sig.color2);
    const p = avatar.group.position; for (let i = 0; i < 26; i++) glyph(p.x, 0.4, p.z, 0, 0, 0, SIG_WINDUP * (0.75 + Math.random() * 0.35), 0.34 + Math.random() * 0.16, { orbit: true, a: Math.random() * 6.28, r: 1.6 + Math.random() * 1.6, h: 0.3 + Math.random() * 2.1 });
  }
  function timing(res) {
    if (!st || st.phase !== "windup") return; st.res = res; const p = st.avatar.group.position; tmp.set(p.x, 1, p.z);
    if (res === "perfect") { effects.ring(tmp.setY(0.1), "#B8FF00", { radius: 3.4, duration: 0.5 }); effects.sparks(tmp.setY(1), "#B8FF00", { count: 30, speed: 7 }); } else effects.burst(tmp, "#9aa3b8", { count: 12, speed: 2 });
  }
  function kick(sig, f, at, perfect) {
    if (!st || st.sig !== sig) { start(sig, { group: { position: new THREE.Vector3(f.x0, 0, f.z0) } }); }
    Object.assign(st, { phase: "flight", t: 0, f, at, perfect, acc: 0, rAcc: 0, bAcc: 0 }); for (const r of ribs) r.pts.length = 0;
    tmp.set(f.x0, 0.25, f.z0); effects.shockwave(tmp, sig.color, { radius: 5, duration: 0.6 }); effects.ring(tmp, sig.color2, { radius: 3, duration: 0.45 }); effects.dust(tmp, { count: 12 }); effects.flash(tmp, sig.color, 2.6, 0.22);
    tmp2.set(f.x1 - f.x0, 0, f.z1 - f.z0).normalize(); effects.sparks(tmp, sig.color, { count: 40, speed: 13, dir: tmp2 });
    for (const g of glyphs) if (g.mode === 1) { g.mode = 0; g.life = Math.min(g.life, 0.35); g.v.set((Math.random() - 0.5) * 8, 2 + Math.random() * 4, (Math.random() - 0.5) * 8); }
  }
  // fin du vol : but, arrêt ou sortie
  function end(pos, goal) {
    if (!st || st.phase !== "flight") return; st.phase = "after"; st.t = 0; const s = st.sig; tmp.copy(pos);
    effects.burst(tmp, s.color, { count: goal ? 60 : 26, speed: goal ? 9 : 5, up: 0.6 }); effects.sparks(tmp, s.color2, { count: goal ? 40 : 16, speed: 10 });
    for (let i = 0; i < (goal ? 22 : 8); i++) glyph(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 9, 1 + Math.random() * 6, (Math.random() - 0.5) * 9, 0.9 + Math.random() * 0.7, 0.42, { g: 7 });
    if (goal) for (let i = 0; i < 3; i++) ring(pos.x, pos.y, pos.z, -Math.sign(pos.x), 0, 0, 5 + i * 2.6, 0.5 + i * 0.16);
  }
  function clear() { st = null; root.visible = false; for (const g of glyphs) { g.life = 0; g.s.visible = false; } for (const r of rings) { r.t = 9; r.m.visible = false; } for (const b of bars) { b.t = 9; b.m.visible = false; } for (const r of ribs) { r.pts.length = 0; r.m.visible = false; } for (const o of [...orbits, ...decoys, rungs]) o.visible = false; ballFade(1); }
  let faded = 1; function ballFade(v) { if (Math.abs(v - faded) < 0.01) return; faded = v; ball.setOpacity?.(v); }

  // écrit un ruban face à la caméra à partir de ses points (du plus ancien au plus récent)
  function writeRibbon(r, cam, width, headCol, tailCol, fade = 1) {
    const P = r.pts, n = P.length; r.m.visible = n > 1; if (n < 2) return;
    for (let i = 0; i < NT; i++) {
      const j = Math.min(i, n - 1), a = P[Math.max(0, j - 1)], b = P[Math.min(n - 1, j + 1)], p = P[j], k = i >= n ? 0 : (j + 1) / n;
      tmp.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); tmp2.set(cam.x - p[0], cam.y - p[1], cam.z - p[2]); const near = smooth(0.8, 3.4, tmp2.length()); tmp.cross(tmp2); const l = tmp.length() || 1; const w = width * (0.2 + 0.8 * k) * 1.25 / l; const o = i * 9;
      r.pos[o] = p[0] + tmp.x * w; r.pos[o + 1] = p[1] + tmp.y * w; r.pos[o + 2] = p[2] + tmp.z * w; r.pos[o + 3] = p[0]; r.pos[o + 4] = p[1]; r.pos[o + 5] = p[2]; r.pos[o + 6] = p[0] - tmp.x * w; r.pos[o + 7] = p[1] - tmp.y * w; r.pos[o + 8] = p[2] - tmp.z * w;
      const h = k * k, br = h * 1.25 * fade * near; r.col[o + 3] = lerp(tailCol.r, headCol.r, h) * br; r.col[o + 4] = lerp(tailCol.g, headCol.g, h) * br; r.col[o + 5] = lerp(tailCol.b, headCol.b, h) * br;
    }
    r.m.geometry.attributes.position.needsUpdate = true; r.m.geometry.attributes.color.needsUpdate = true;
  }
  const push = (r, x, y, z) => { r.pts.push([x, y, z]); if (r.pts.length > NT) r.pts.shift(); };

  // rt : instant affiché (horloge de la simulation) ; renvoie la position du ballon pendant le vol (sinon null)
  function flightAt(rt) {
    if (!st || st.phase !== "flight") return null; const k = (rt - st.at) / st.f.T; if (k < -0.3) return null; if (k > 1) return null; return flightPos(st.f, Math.max(0, k), out);
  }
  function update(dt, rt, ballPos, camera) {
    if (!st) return; st.t += dt; const s = st.sig, S = st.S, cam = camera.position; cA.set(s.color); cB.set(s.color2);
    if (st.phase === "windup") {
      if (st.t > SIG_WINDUP + 0.5) return clear();
      const p = st.avatar.group.position, u = clamp(st.t / SIG_WINDUP, 0, 1), k = smooth(0, 0.25, u); seal.visible = pillar.visible = core.visible = true;
      seal.position.set(p.x, 0.045, p.z); seal.scale.setScalar(4.6 * k * (1 + 0.03 * Math.sin(st.t * 18))); seal.rotation.y = st.t * 1.6; seal.material.opacity = 0.95 * k;
      pillar.position.set(p.x, 0, p.z); pillar.scale.set(1.5 - 0.7 * u, k, 1.5 - 0.7 * u); pillar.material.opacity = 0.32 * k * (0.8 + 0.2 * Math.sin(st.t * 40)); pillar.rotation.y = -st.t * 2;
      core.position.set(ballPos.x, ballPos.y + 0.05, ballPos.z); core.scale.setScalar(0.4 + 1.7 * u * (0.9 + 0.1 * Math.sin(st.t * 50))); core.material.opacity = 0.3 + 0.7 * u;
      if (Math.random() < dt * 30) effects.sparks(tmp.set(p.x + (Math.random() - 0.5) * 2.4, 0.1, p.z + (Math.random() - 0.5) * 2.4), s.color, { count: 2, speed: 2.5, up: 2.4, spread: 0.3, gravity: -3 });
    } else if (st.phase === "flight") {
      seal.material.opacity = Math.max(0, seal.material.opacity - dt * 2); pillar.material.opacity = Math.max(0, pillar.material.opacity - dt * 2);
      const kk = clamp((rt - st.at) / st.f.T, 0, 1), x = ballPos.x, y = ballPos.y, z = ballPos.z; flightPos(st.f, Math.min(1, kk + 0.02), out); const vx = out.x - x, vy = out.y - y, vz = out.z - z;
      core.visible = true; core.position.set(x, y, z); core.scale.setScalar(st.perfect ? 1.5 : 1.05); core.material.opacity = S.fade ? 0.35 : 0.8;
      if (S.trail === "ribbon") { push(ribs[0], x, y, z); writeRibbon(ribs[0], cam, S.w * (st.perfect ? 1.35 : 1), white, cA); push(ribs[1], x, y, z); writeRibbon(ribs[1], cam, S.w * 2.4, cA, cB, 0.35); }
      if (S.trail === "helix") {
        const a = rt * 26, l = Math.hypot(vx, vz) || 1, nx = -vz / l, nz = vx / l, R = 0.42;
        push(ribs[0], x + nx * Math.cos(a) * R, y + Math.sin(a) * R, z + nz * Math.cos(a) * R); push(ribs[1], x - nx * Math.cos(a) * R, y - Math.sin(a) * R, z - nz * Math.cos(a) * R);
        writeRibbon(ribs[0], cam, S.w, cA, cA, 1.4); writeRibbon(ribs[1], cam, S.w, cB, cB, 1.4);
        const g = rungs.geometry.attributes.position, n = Math.min(ribs[0].pts.length, NT); for (let i = 0; i < NT; i++) { const A = ribs[0].pts[Math.min(i, n - 1)], B = ribs[1].pts[Math.min(i, n - 1)]; const on = i < n && i % 2 === 0; g.setXYZ(i * 2, A[0], A[1], A[2]); if (on) g.setXYZ(i * 2 + 1, B[0], B[1], B[2]); else g.setXYZ(i * 2 + 1, A[0], A[1], A[2]); } g.needsUpdate = true; rungs.material.color.copy(cB); rungs.visible = true;
      }
      if (S.trail === "bolt") { // arc électrique : points secoués à chaque image
        push(ribs[0], x, y, z); const base = ribs[0].pts; for (const r of [ribs[1], ribs[2]]) { r.pts = base.map((p, i) => { const j = 0.32 * Math.sin(Math.PI * i / Math.max(1, base.length - 1)) + 0.06; return i % 2 ? [p[0] + (Math.random() - 0.5) * j * 2, p[1] + (Math.random() - 0.5) * j * 2, p[2] + (Math.random() - 0.5) * j * 2] : p; }); }
        ribs[0].m.visible = false; writeRibbon(ribs[1], cam, S.w, white, cA, 1.5); writeRibbon(ribs[2], cam, S.w * 2.2, cA, cB, 0.7);
      }
      if (S.ground) { push(ribs[2], x, 0.06 + Math.max(0, y - 0.3) * 0.02, z + 0); writeRibbon(ribs[2], cam, 0.12, cB, cB, 1); }
      if (S.sparks && Math.random() < dt * 40) effects.sparks(tmp.set(x, y, z), s.color, { count: 5, speed: 6 });
      if (S.fire) effects.burst(tmp.set(x, y, z), Math.random() < 0.5 ? "#FF6B35" : "#FFD166", { count: 5, speed: 1.6, size: 0.5, life: 0.35, gravity: -2, up: 0.2 });
      if (S.crumbs && Math.random() < dt * 40) effects.burst(tmp.set(x, y, z), "#FFD9A0", { count: 3, speed: 1.2, size: 0.18, life: 0.9, gravity: 5 });
      if (S.smoke) effects.dust(tmp.set(x, y - 0.1, z), { count: 1, color: Math.random() < 0.5 ? s.color : s.color2, size: 0.9, spread: 0.25, up: 0.2, life: 0.8, opacity: 0.5 });
      if (S.fade) ballFade(kk < 0.12 ? 1 - kk / 0.12 * 0.92 : kk > 0.86 ? (kk - 0.86) / 0.14 : 0.08 + 0.08 * Math.sin(rt * 30));
      st.acc += dt * S.glyphs * 2; while (st.acc > 1) { st.acc--; glyph(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.4, S.rain ? -0.6 - Math.random() * 1.6 : 0.4 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4, 0.7 + Math.random() * 0.5, 0.36 + Math.random() * 0.16); }
      if (S.rings) { st.rAcc += dt; if (st.rAcc > S.rings) { st.rAcc = 0; ring(x, y, z, vx, vy, vz, st.perfect ? 2.6 : 2, 0.45); } }
      if (S.bars) { st.bAcc += dt; if (st.bAcc > 0.06) { st.bAcc = 0; const b = bars[bi]; bi = (bi + 1) % NB; b.t = 0; b.h = 0.4 + kk * kk * 2.6; b.m.position.set(x, 0, z); b.m.material.color.copy(kk > 0.5 ? cB : cA); b.m.visible = true; } }
      if (S.orbits) orbits.forEach((o, i) => { o.visible = true; o.position.set(x, y, z); o.rotation.z += dt * (6 + i * 2); o.rotation.x += dt * 3; o.material.color.copy(i % 2 ? cA : cB); });
      if (S.decoys) decoys.forEach((d, i) => { // copies qui s'écartent, puis se dissipent avant la ligne
        const w = Math.sin(Math.PI * Math.min(1, kk * 1.1)) * 2.4 * (i ? -1 : 1), l = Math.hypot(st.f.x1 - st.f.x0, st.f.z1 - st.f.z0) || 1, nx = -(st.f.z1 - st.f.z0) / l, nz = (st.f.x1 - st.f.x0) / l;
        d.visible = kk > 0.03 && kk < 0.93; d.position.set(x + nx * w, y, clamp(z + nz * w, -11.8, 11.8)); d.rotation.x += dt * 14; d.rotation.z += dt * 9; d.material.color.copy(i ? cA : cB); d.material.opacity = 0.85 * (1 - smooth(0.7, 0.93, kk)); d.scale.setScalar(ball.visualScale || 1);
        if (Math.random() < dt * 30) effects.burst(tmp.copy(d.position), i ? s.color : s.color2, { count: 2, speed: 0.8, size: 0.3, life: 0.35, gravity: 0 });
      });
      if (rt - st.at > st.f.T + 0.4) { st.phase = "after"; st.t = 0; }
    } else {
      const f = 1 - st.t / 0.8; ballFade(1); core.visible = seal.visible = pillar.visible = rungs.visible = false; for (const o of [...orbits, ...decoys]) o.visible = false;
      for (const r of ribs) if (r.pts.length > 2) { r.pts.shift(); if (r !== ribs[0] || S.trail !== "bolt") writeRibbon(r, cam, S.w || 0.2, cA, cB, Math.max(0, f)); } else r.m.visible = false;
      if (st.t > 1.8) return clear();
    }
    for (const q of glyphs) {
      if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) { q.s.visible = false; continue; } const u = 1 - q.life / q.max;
      if (q.mode === 1) { const p = st.avatar.group.position, e = u * u; q.a += dt * (3 + 6 * u); const r = q.r * (1 - e); q.s.position.set(p.x + Math.cos(q.a) * r, lerp(q.h, 0.25, e), p.z + Math.sin(q.a) * r); }
      else { q.v.y -= q.g * dt; q.s.position.addScaledVector(q.v, dt); }
      q.s.material.rotation = q.spin * u; q.s.scale.setScalar(q.size * (q.mode === 1 ? 1 - 0.4 * u : 1)); q.s.material.opacity = Math.min(1, u * 8) * (q.mode === 1 ? 1 : 1 - u * u);
    }
    for (const q of rings) { if (q.t > q.d) { q.m.visible = false; continue; } q.t += dt; const u = q.t / q.d; q.m.scale.setScalar(q.size * (0.25 + 0.75 * Math.sqrt(u))); q.m.material.opacity = 0.9 * (1 - u); }
    for (const q of bars) { if (q.t > 1.1) { q.m.visible = false; continue; } q.t += dt; q.m.scale.y = Math.max(0.01, q.h * Math.min(1, q.t * 7)); q.m.material.opacity = 0.55 * (1 - q.t / 1.1); }
  }

  return { start, timing, kick, end, clear, flightAt, update, get active() { return st; }, get phase() { return st?.phase || null; },
    dispose() { scene.remove(root); for (const o of own) o.dispose(); } };
}
