// Scène 3D du menu principal : le scientifique choisi, aux couleurs du club du joueur, enchaîne dribbles, frappes,
// tacles et gestes techniques face à un rival (chorégraphie : heroMoves.js). Fond transparent, posé sur le décor de la page.
// L'image se simplifie seule si l'appareil peine ; s'il peine encore, onSlow() prévient la page, qui remet l'image fixe.
import * as THREE from "three";
import { createAvatar, createBall } from "./visual/index.js";
import { makeCanvas, canvasTexture, ringTexture, glowTexture } from "./visual/util.js";
import { getPlayer } from "../../shared/data/content.js";
import { HERO_SCENES, programOf, rivalOf, sceneAt, rateAt } from "./heroMoves.js";

const FOV = 30, CUT = 0.13, FRAMES = 45, SLOW_MS = 34, STOP_MS = 75; // durée du fondu (s) ; mesure de fluidité ; seuils (ms par image)

function pitchTexture() { // pelouse sombre et lignes blanches, estompées vers les bords
  const c = makeCanvas(1024, 1024), g = c.getContext("2d"), k = 1024 / 14; // 14 m de côté
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? "#0c3a2c" : "#0a3125"; g.fillRect(i * k, 0, k, 1024); }
  g.strokeStyle = "rgba(235,250,255,.62)"; g.lineWidth = 0.09 * k; const cx = 512, cy = 512;
  g.beginPath(); g.moveTo(0, cy - 1.7 * k); g.lineTo(1024, cy - 1.7 * k); g.moveTo(cx, 0); g.lineTo(cx, 1024); g.stroke(); g.beginPath(); g.arc(cx, cy, 2.2 * k, 0, 7); g.stroke();
  g.globalCompositeOperation = "destination-in"; const r = g.createRadialGradient(cx, cy, 1.2 * k, cx, cy, 6.6 * k); r.addColorStop(0, "rgba(0,0,0,.95)"); r.addColorStop(0.5, "rgba(0,0,0,.7)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 1024, 1024);
  return canvasTexture(c, { aniso: 8 });
}
function buildGoal() { // cage des arrêts du gardien
  const g = new THREE.Group(), W = 2.35, H = 2.15, D = 1, post = new THREE.MeshStandardMaterial({ color: 0xeef3ff, roughness: 0.35 }), pts = [];
  const bar = (len, x, y, z, rx, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 12), post); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); };
  bar(H, -W, H / 2, 0, 0, 0); bar(H, W, H / 2, 0, 0, 0); bar(W * 2 + 0.11, 0, H, 0, 0, Math.PI / 2);
  for (let i = 0; i <= 24; i++) { const x = -W + (i / 24) * 2 * W; pts.push(x, 0, -D, x, H, -D * 0.6, x, H, -D * 0.6, x, H, 0); }
  for (let j = 0; j <= 11; j++) { const y = (j / 11) * H, z = -D + D * 0.4 * (j / 11); pts.push(-W, y, z, W, y, z, -W, y, z, -W, y, 0, W, y, z, W, y, 0); }
  const net = new THREE.BufferGeometry(); net.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(net, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 })));
  g.position.z = -0.75; g.visible = false; return g;
}
// Lueurs sur fond transparent : elles éclairent le décor de la page sans l'assombrir (l'opacité du canevas reste inchangée).
function lighten(root) { root.traverse(o => { for (const m of [].concat(o.material || [])) if (m.blending === THREE.AdditiveBlending) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: m.premultipliedAlpha ? THREE.OneFactor : THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, needsUpdate: true }); }); }
const far = (a, b) => { const x = new THREE.Color(a), y = new THREE.Color(b); return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b); };

export function createHeroStage(container, { charId, looks = {}, colors = ["#00f0ff", "#0a0a12"], crest = "", quality = "high", celebration, onMove, onSlow } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  let ratios = [2, 1.5, 1, 0.75].filter(r => r <= Math.max(1, window.devicePixelRatio || 1) || r <= 1), step = 0;
  renderer.setPixelRatio(ratios[0]); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = quality !== "low"; renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement; canvas.setAttribute("aria-hidden", "true"); canvas.style.transition = `opacity ${CUT}s linear`; container.appendChild(canvas);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60), focus = new THREE.Vector3(0, 1, 0);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x1d1836, 1.25));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.6); key.position.set(2.6, 5, 4.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 0.5, far: 16 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fe9ff, 2.1); rim.position.set(-3.4, 2.8, -3); scene.add(rim); const rim2 = new THREE.DirectionalLight(0xff66e5, 1.2); rim2.position.set(3.4, 2, -3); scene.add(rim2);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pitchTexture(), transparent: true, roughness: 0.95, depthWrite: false })); ground.receiveShadow = true; scene.add(ground);
  const goal = buildGoal(); scene.add(goal);
  const ball = createBall({ quality }); scene.add(ball.mesh, ball.trail);
  // onde de choc au contact du ballon
  const wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })), spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); scene.add(wave, spark);

  let hero = null, rival = null, program = [], index = 0, S = null, t = 0, waveT = 9, slowK = 0, cur = { charId, looks, colors, crest, celebration };
  const kit2 = () => cur.colors[1] || "#0a0a12";
  function put(id, c1, c2, crestOf, keeper, q) {
    const a = createAvatar(getPlayer(id), { teamColor: c1, teamColor2: c2, crest: crestOf, isKeeper: keeper, quality: q, appearance: cur.looks[id] || undefined, teamMarker: false });
    a.group.traverse(o => { if (o.isMesh && !o.material?.transparent) o.castShadow = true; }); a.setLabelVisible?.(false); scene.add(a.group); return a;
  }
  function build() {
    const p = getPlayer(cur.charId); if (!p) return; for (const a of [hero, rival]) if (a) { scene.remove(a.group); a.dispose(); }
    program = programOf(p.id); const keeper = program[0] === "dive", other = far(cur.colors[0], "#ff00e5") > 0.55 ? "#ff00e5" : "#00f0ff";
    hero = put(p.id, cur.colors[0], kit2(), cur.crest, keeper, quality); rival = put(rivalOf(p.id), other, "#0a0a12", "", false, quality === "high" ? "medium" : "low");
    hero.setLookAt?.(ballPos); rival.setLookAt?.(ballPos); wave.material.color.set(p.color); spark.material.color.set(p.color); lighten(scene); index = 0; start();
  }
  const ballPos = new THREE.Vector3(0, 0.11, 1), noVel = { x: 0, y: 0, z: 0 };
  function start() {
    S = HERO_SCENES[program[index]]; t = 0; waveT = 9; slowK = 0; goal.visible = !!S.goal; rival.group.visible = !!S.r; canvas.style.opacity = "1";
    apply(0, true); onMove?.(S.id, S.label);
  }
  function drive(av, A, dt, extra) {
    av.group.position.set(A.x, 0, A.z); av.group.rotation.y = A.a;
    av.setState({ speed: A.speed, action: A.action, actionT: A.actionT, diveDir: A.side, ...extra }, dt);
  }
  function apply(dt, snap) {
    const st = sceneAt(S, t); drive(hero, st.h, dt, { variant: cur.celebration }); if (st.r) drive(rival, st.r, dt);
    hero.setPowerUp(st.aura, getPlayer(cur.charId).color);
    ballPos.fromArray(st.ball.p);
    ball.setGlow(st.ball.glow ? getPlayer(cur.charId).color : null); if (snap) ball.update(ballPos, noVel, 0); ball.update(ballPos, noVel, dt);
    if (snap) { focus.x = Math.max(-1.1, Math.min(1.3, st.h.x)); }
    return st;
  }
  function look(st, dt) {
    const want = Math.max(-1.1, Math.min(1.3, st.h.x)), k = 1 - Math.exp(-dt * 4.5); focus.x += (want - focus.x) * k; slowK += ((rateAt(S, t) < 1 ? 1 : 0) - slowK) * (1 - Math.exp(-dt * 7));
    // cadrage : 2,9 m de haut au minimum, davantage si l'écran est étroit
    const h = Math.max(2.9, 3 / Math.max(0.2, camera.aspect)), d = (h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))) * (1 - 0.1 * slowK);
    camera.position.set(focus.x * 0.82 + 0.25 * Math.sin(clock * 0.35), 1.28, d); camera.lookAt(focus.x, 1.12, 0);
  }

  let raf = 0, last = performance.now(), clock = 0, alive = true, shown = true, held = false, sum = 0, n = 0;
  function frame(now) {
    if (!alive) return; raf = requestAnimationFrame(frame); const real = Math.max(0, (now - last) / 1000); last = now; if (!shown || held || !hero) return;
    const dt = Math.min(0.05, real); clock += dt; measure(real);
    const sdt = dt * rateAt(S, t), before = t; t += sdt; if (S.dur - t < CUT) canvas.style.opacity = "0";
    if (t >= S.dur) { index = (index + 1) % program.length; start(); return; }
    const st = apply(sdt, false); if (S.impact != null && before < S.impact && t >= S.impact) { waveT = 0; wave.position.copy(ballPos); spark.position.copy(ballPos); }
    look(st, dt); fx(dt); renderer.render(scene, camera);
  }
  function fx(dt) { waveT += dt; const k = Math.min(1, waveT / 0.45); wave.visible = spark.visible = k < 1; if (k < 1) { wave.quaternion.copy(camera.quaternion); wave.scale.setScalar(0.25 + 1.5 * k); wave.material.opacity = 0.75 * (1 - k); spark.scale.setScalar(0.9 * (1 - k * 0.5)); spark.material.opacity = 0.8 * (1 - k) ** 2; } }
  // fluidité : résolution, puis ombres ; en dernier recours, la page reprend l'image fixe
  function measure(real) {
    if (real > 0.4) return; sum += real * 1000; if (++n < FRAMES) return; const ms = sum / n; sum = n = 0;
    if (ms < SLOW_MS) return; if (step + 1 < ratios.length) { renderer.setPixelRatio(ratios[++step]); resize(); } else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; key.castShadow = false; ground.material.needsUpdate = true; } else if (ms > STOP_MS) onSlow?.(ms);
  }
  function resize() { const w = container.clientWidth || 300, h = container.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  const onHide = () => { shown = !document.hidden; last = performance.now(); }; document.addEventListener("visibilitychange", onHide);
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver(e => { shown = e.some(x => x.isIntersecting) && !document.hidden; last = performance.now(); }) : null; io?.observe(container);
  build(); raf = requestAnimationFrame(frame);

  return {
    setChar(id, o = {}) { cur = { ...cur, ...o, charId: id }; build(); },
    setKit(colors, crestOf) { if (colors[0] === cur.colors[0] && colors[1] === cur.colors[1] && crestOf === cur.crest) return; cur = { ...cur, colors, crest: crestOf }; build(); },
    // vérifications : fige une scène à un instant donné, geste joué depuis le début
    hold(id, time) { held = true; index = Math.max(0, program.indexOf(id)); S = HERO_SCENES[id]; if (!S) return null; start(); S = HERO_SCENES[id]; const st0 = 1 / 60; while (t + st0 < time) { t += st0; apply(st0, false); look(sceneAt(S, t), st0 / rateAt(S, t)); } if (S.impact != null && t >= S.impact) { waveT = t - S.impact; wave.position.fromArray(sceneAt(S, S.impact).ball.p); spark.position.copy(wave.position); } fx(0); goal.visible = !!S.goal; rival.group.visible = !!S.r; renderer.render(scene, camera); return { ball: ballPos.toArray(), program }; },
    release() { held = false; last = performance.now(); },
    get info() { return { program: [...program], scene: S?.id, t, step, ratio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io?.disconnect(); document.removeEventListener("visibilitychange", onHide);
      for (const a of [hero, rival]) a?.dispose(); ball.dispose();
      for (const o of [ground, wave]) { o.geometry.dispose(); o.material.map?.dispose?.(); o.material.dispose(); } spark.material.dispose(); goal.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); // rend la mémoire graphique tout de suite, avant le match
    },
  };
}
