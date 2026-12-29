// Commandes tactiles de l'Arène (téléphone et tablette, portrait ou paysage) :
// pouce gauche = joystick flottant (il apparaît sous le doigt ; au-delà de l'anneau, on sprinte) ;
// pouce droit = grand bouton dont l'action suit la situation (ballon, défense, ballon libre), et balayage = geste technique.
import { useEffect, useRef, useState } from "react";
import { getPowerUp, puText } from "../../../shared/data/content.js";
import { EUREKA_MAX } from "../../../shared/data/signatures.js";
import { touchLayout } from "./touchLayout.js";

const RING = 52;           // rayon du joystick (px) : pleine vitesse
const DASH = RING * 1.32;  // au-delà : sprint

export const buzz = (on, pattern) => { if (on) try { navigator.vibrate?.(pattern); } catch { /* vibreur indisponible */ } };

export function TouchControls({ touch, hud, t, lang, keeper, canSwitch, vibrate, onMenu, hint }) {
  const zone = useRef(null), base = useRef(null), knob = useRef(null), stick = useRef({ id: null, x: 0, y: 0 });
  const swipe = useRef({ id: null }), trail = useRef(null);
  const [active, setActive] = useState(false);
  useEffect(() => () => { touch.mx = touch.mz = 0; touch.btn.clear(); }, [touch]);

  // ── Joystick flottant ──
  const setStick = (dx, dy) => {
    const m = Math.hypot(dx, dy), k = m > 0 ? Math.min(1, m / RING) / m : 0, dead = m < 7;
    touch.mx = dead ? 0 : dx * k; touch.mz = dead ? 0 : -dy * k;
    const run = m > DASH; if (run) { if (!touch.btn.has("sprint")) buzz(vibrate, 8); touch.btn.add("sprint"); } else touch.btn.delete("sprint");
    base.current?.classList.toggle("dash", run);
    if (knob.current) { const c = m > 0 ? Math.min(m, DASH + 8) / m : 0; knob.current.style.transform = `translate(${dx * c}px, ${dy * c}px)`; }
  };
  const stickDown = e => {
    if (stick.current.id != null) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId);
    const r = zone.current.getBoundingClientRect(); const M = DASH + 12;
    // l'anneau reste entièrement visible, même si le pouce se pose au bord de l'écran
    const x = Math.max(M, Math.min(r.width - 8, e.clientX - r.left)), y = Math.max(M, Math.min(r.height - M, e.clientY - r.top));
    stick.current = { id: e.pointerId, x: x + r.left, y: y + r.top }; base.current.style.left = x + "px"; base.current.style.top = y + "px"; setActive(true); setStick(e.clientX - stick.current.x, e.clientY - stick.current.y);
  };
  const stickMove = e => { if (e.pointerId !== stick.current.id) return; e.preventDefault(); setStick(e.clientX - stick.current.x, e.clientY - stick.current.y); };
  const stickUp = e => { if (e.pointerId !== stick.current.id) return; stick.current.id = null; setActive(false); setStick(0, 0); touch.mx = touch.mz = 0; base.current.style.left = base.current.style.top = ""; };

  // ── Balayage (geste technique dans la direction du doigt), n'importe où à droite, y compris en partant d'un bouton ──
  const swDown = (e, name = null, held = false) => {
    if (swipe.current.id != null) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId);
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, name, held, done: false, at: performance.now() };
    if (name) { buzz(vibrate, 10); if (held || name !== "skill") touch.btn.add(name); }
  };
  const swMove = e => {
    const s = swipe.current; if (e.pointerId !== s.id || s.done || s.held || (s.name && s.name !== "skill")) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, m = Math.hypot(dx, dy); if (m < 30) return;
    s.done = true; touch.sw = { x: dx / m, y: -dy / m }; touch.btn.add("skill"); buzz(vibrate, 14);
    if (trail.current) { const el = trail.current; el.style.left = s.x + "px"; el.style.top = s.y + "px"; el.style.setProperty("--a", Math.atan2(dy, dx) + "rad"); el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); }
  };
  const swUp = e => { const s = swipe.current; if (e.pointerId !== s.id) return; swipe.current = { id: null }; if (s.held) touch.btn.delete(s.name); else if (s.name === "skill" && !s.done) touch.btn.add("skill"); };

  // chaque bouton suit son propre doigt (on peut tirer d'un pouce et balayer de l'autre main)
  const press = (name, held) => ({
    onPointerDown: e => { if (name === "skill") return swDown(e, "skill"); e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); e.currentTarget.dataset.on = name; buzz(vibrate, 10); touch.btn.add(name); },
    onPointerMove: name === "skill" ? swMove : undefined,
    onPointerUp: e => { if (name === "skill") return swUp(e); const n = e.currentTarget.dataset.on; delete e.currentTarget.dataset.on; if (held || n === "shoot" || n === "press") touch.btn.delete(n || name); },
    onPointerCancel: e => { if (name === "skill") return swUp(e); const n = e.currentTarget.dataset.on; delete e.currentTarget.dataset.on; touch.btn.delete(n || name); },
    onContextMenu: e => e.preventDefault(),
  });
  const L = touchLayout(hud, keeper); if (!canSwitch && L.c?.[0] === "switch") delete L.c;
  const full = (hud.me?.eureka || 0) >= EUREKA_MAX, ult = full && hud.poss === "me" && hud.phase === "play";
  return (
    <div className={"tc" + (active ? " moving" : "")}>
      <button type="button" className="tc-menu" aria-label={t("touch.menu")} onClick={onMenu}>☰</button>
      <div className="tc-left" ref={zone} onPointerDown={stickDown} onPointerMove={stickMove} onPointerUp={stickUp} onPointerCancel={stickUp} onContextMenu={e => e.preventDefault()}>
        <div className={"tc-stick" + (active ? " on" : "")} ref={base}><i ref={knob} />{hint && !active && <span>{t("touch.stickHint")}</span>}</div>
      </div>
      <div className="tc-right" onPointerDown={e => swDown(e)} onPointerMove={swMove} onPointerUp={swUp} onPointerCancel={swUp} onContextMenu={e => e.preventDefault()} />
      <div className="tc-swipe" ref={trail} aria-hidden="true" />
      <div className="tc-pad">
        {["a", "b", "c", "d"].map(k => L[k] && (
          <button key={k} type="button" className={"tc-btn " + k + " " + L[k][1]} {...press(L[k][0], L[k][3])}><b aria-hidden="true">{L[k][2]}</b><span>{t("touch." + L[k][1])}</span></button>
        ))}
        {ult && <button type="button" className="tc-btn ult" {...press("ult")}><b aria-hidden="true">💡</b><span>{t("touch.ult")}</span></button>}
        {hud.sg && hud.sg.p === hud.mySlot && <button type="button" className="tc-btn now" {...press("shoot", true)}><span>{t("touch.now")}</span></button>}
      </div>
      <div className="tc-pus">
        {(hud.me?.pus || []).map((u, k) => { const pu = getPowerUp(u.id); if (!pu) return null; const ready = u.cd <= 0 && !u.active, max = pu.arena?.cooldown || 45; const n = puText(pu, lang).nom;
          return <button key={u.id} type="button" className={"tc-pu" + (ready ? " ready" : "") + (u.active ? " active" : "")} style={{ "--pct": u.active || ready ? 1 : 1 - u.cd / max }} aria-label={n} {...press(k === 0 ? "pu1" : "pu2")}><b>{u.active ? "ON" : u.cd > 0 ? Math.ceil(u.cd) : "⚡"}</b><span>{n}</span></button>; })}
      </div>
    </div>
  );
}
