// Habillage du match d'Arène : score, joueur contrôlé, aide contextuelle, jauges animées, annonces.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/index.jsx";
import { Avatar, fmtSec } from "../../ui/components.jsx";
import { getPlayer, getPowerUp, puText } from "../../../shared/data/content.js";
import { getSignature, sigText, EUREKA_MAX, SIG_WINDOW } from "../../../shared/data/signatures.js";
import { DRILL_BY_ID, medalOf, MEDALS } from "../../../shared/data/drills.js";

export function ScoreBug({ hud, teams, room, t }) {
  const drill = room.opts.drill && DRILL_BY_ID[room.opts.drill];
  if (drill) return null;
  return (
    <div className="bug" role="status">
      <div className="bug-t" style={{ "--tc": teams[0].color }}><span>{teams[0].name}</span></div><div className="bug-s">{hud?.score?.[0] ?? 0}</div>
      <div className="bug-c"><b>{hud ? (hud.phase === "halftime" ? "—" : fmtSec(hud.clock)) : "--"}</b><i>{hud?.phase === "halftime" ? t("mr.halftime") : t("hud.half", { n: hud?.half || 1 })}</i></div>
      <div className="bug-s">{hud?.score?.[1] ?? 0}</div><div className="bug-t r" style={{ "--tc": teams[1].color }}><span>{teams[1].name}</span></div>
    </div>
  );
}

// Atelier : consigne, score, temps, prochaine médaille
export function DrillBug({ room, hud, score, t, lang }) {
  const d = DRILL_BY_ID[room.opts.drill]; const m = medalOf(d, score); const next = d.medals[m];
  return (
    <div className="bug drill" role="status">
      <div className="bug-t" style={{ "--tc": "var(--lime)" }}><span>{d.icon} {d[lang].name}</span></div>
      <div className="bug-s" key={score}>{score}</div>
      <div className="bug-c"><b>{hud ? fmtSec(hud.clock) : "--"}</b><i>{next != null ? `${MEDALS[m + 1]} ${t("drill.at", { n: next })}` : "🥇"}</i></div>
    </div>
  );
}

export function PlayerPanel({ hud, char, keys, touch, onPower, lang, t }) {
  const me = hud.me, pad = hud.usingPad, k = a => (pad ? keys.padOf(a) : keys.keyOf(a)), full = me.eureka >= EUREKA_MAX;
  return (
    <div className="pp">
      <div className="pp-card" style={{ "--pc": char.color }}>
        <Avatar player={char} size={touch ? 40 : 58} showNum={false} />
        <div className="pp-main">
          <div className="pp-name">{char.nom}{me.hasBall && <span aria-hidden="true"> ⚽</span>}</div>
          <div className="pp-bar" title={t("arena.stamina")}><i style={{ width: `${me.stamina}%`, background: me.stamina > 50 ? "var(--lime)" : me.stamina > 25 ? "var(--gold)" : "var(--coral)" }} /></div>
          <div className={"pp-bar eureka" + (full ? " full" : "")} title={t("hud.eureka")}><i style={{ width: `${Math.min(100, me.eureka)}%` }} /><b>{full ? <>EURÊKA ! {!touch && <kbd>{k("ult")}</kbd>}</> : "EURÊKA"}</b></div>
        </div>
      </div>
      {!touch && <div className="pp-pus">{(me.pus || []).map((u, i) => { const pu = getPowerUp(u.id); if (!pu) return null; const ready = u.cd <= 0 && !u.active, max = pu.arena?.cooldown || 45; const tx = puText(pu, lang), a = i === 0 ? "pu1" : "pu2";
        return <button key={u.id} type="button" className={"pp-pu" + (ready ? " ready" : "") + (u.active ? " active" : "")} style={{ "--pc": char.color, "--pct": u.active || ready ? 1 : 1 - u.cd / max }} title={tx.arena} onClick={() => onPower(a)}>
          <kbd>{k(a)}</kbd><span>{tx.nom}</span><b>{u.active ? t("mr.active") : u.cd > 0 ? `${Math.ceil(u.cd)} s` : "⚡"}</b></button>; })}</div>}
    </div>
  );
}

// Aide contextuelle : uniquement les touches utiles à l'instant présent
export function ContextKeys({ hud, keys, keeper, canSwitch, t }) {
  const pad = hud.usingPad, k = a => (pad ? keys.padOf(a) : keys.keyOf(a)).split(" / ")[0], full = hud.me.eureka >= EUREKA_MAX, ctx = keys.controls.contextKeys;
  let list;
  if (hud.phase === "setpiece") list = hud.setpieceMine ? [["shoot", "shoot"], ["pass", "pass"], ["lob", "lob"]] : keeper ? [["tackle", "dive"]] : [];
  else if (hud.poss === "me") list = [["shoot", "shoot"], ["pass", "pass"], ["lob", "lob"], ["skill", "skill"], ...(full ? [["ult", "ult"]] : [])];
  else if (hud.poss === "opp") list = [[ctx ? "shoot" : "tackle", keeper ? "dive" : "tackle"], [ctx ? "pass" : "press", "press"], ...(canSwitch ? [["switch", "switch"]] : [])];
  else if (hud.poss === "mate") list = [["pass", "call"], ["shoot", hud.ballHigh ? "aerial" : "firstTime"], ...(canSwitch ? [["switch", "switch"]] : [])];
  else list = [["sprint", "sprint"], ["shoot", hud.ballHigh ? "aerial" : "firstTime"], ...(canSwitch ? [["switch", "switch"]] : [])];
  return <div className="ck" aria-hidden="true">{list.map(([a, label]) => <div key={a + label} className={label}><span>{t("touch." + label)}</span><kbd>{k(a)}</kbd></div>)}</div>;
}

const ARC = 75; // la jauge couvre 3/4 de tour (pathLength = 100)
// Jauges près du joueur, redessinées à chaque image : charge de la frappe (zone verte) et geste parfait de la signature
export function LiveGauges({ viewRef, mySlot, prompt }) {
  const root = useRef(null), fill = useRef(null), good = useRef(null), green = useRef(null), sig = useRef(null), shrink = useRef(null), sigGood = useRef(null);
  useEffect(() => {
    let raf = 0; const C = 2 * Math.PI;
    const loop = () => {
      raf = requestAnimationFrame(loop); const v = viewRef.current, L = v?.live?.(); if (!root.current || !sig.current) return;
      const on = !!L?.charging && !L.sg && !L.replay, sg = L?.sg && !L.replay ? L.sg : null;
      root.current.style.opacity = on ? 1 : 0; sig.current.style.opacity = sg ? 1 : 0; if (!on && !sg) return;
      const p = v.screenOf(mySlot, on ? 1.1 : 0.9); if (!p) return; const W = window.innerWidth, H = window.innerHeight;
      if (on) {
        const x = Math.max(60, Math.min(W - 60, p.x * W + Math.min(120, W * 0.16))), y = Math.max(110, Math.min(H - 60, p.y * H - 30)); root.current.style.transform = `translate(${x}px, ${y}px)`;
        const [c, w] = L.sweet, set = (el, a, b) => { el.setAttribute("stroke-dasharray", `${Math.max(0, b - a) * ARC} 100`); el.setAttribute("stroke-dashoffset", String(-a * ARC)); };
        set(good.current, Math.max(0, c - w * 2.3), Math.min(1, c + w * 2.3)); set(green.current, Math.max(0, c - w), Math.min(1, c + w)); set(fill.current, 0, L.charge);
        const e = Math.abs(L.charge - c); fill.current.style.stroke = e <= w ? "var(--lime)" : L.charge > c ? "var(--coral)" : "var(--gold)"; root.current.classList.toggle("hot", e <= w);
      }
      if (sg) {
        const x = Math.max(80, Math.min(W - 80, p.x * W)), y = Math.max(100, Math.min(H - 100, p.y * H)); sig.current.style.transform = `translate(${x}px, ${y}px)`;
        const mid = (sg.w[0] + sg.w[1]) / 2, half = (sg.w[1] - sg.w[0]) / 2, R = e => Math.max(10, 52 + (mid - e) * 150); // le cercle rétrécit et croise l'anneau vert au bon moment
        shrink.current.setAttribute("r", R(sg.e)); const hot = sg.e >= sg.w[0] && sg.e <= sg.w[1]; sig.current.classList.toggle("hot", hot); sig.current.dataset.res = sg.r || "";
        sigGood.current.setAttribute("stroke-width", Math.max(10, half * 300));
      }
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [mySlot]); // eslint-disable-line react-hooks/exhaustive-deps
  const arc = { cx: 0, cy: 0, r: 34, pathLength: 100, fill: "none", transform: "rotate(135)" };
  return (
    <>
      <svg ref={root} className="lg" width="100" height="100" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="42" fill="rgba(5,8,20,.55)" /><circle {...arc} stroke="rgba(255,255,255,.18)" strokeWidth="9" strokeDasharray="75 100" /><circle {...arc} ref={good} stroke="rgba(184,255,0,.3)" strokeWidth="9" /><circle {...arc} ref={green} stroke="#B8FF00" strokeWidth="9" /><circle {...arc} ref={fill} r="25" strokeWidth="6" /></svg>
      <div ref={sig} className="lg-sig" aria-hidden="true"><svg width="220" height="220" viewBox="-110 -110 220 220"><circle ref={sigGood} className="ok" r="52" fill="none" stroke="rgba(184,255,0,.34)" strokeWidth="30" /><circle ref={shrink} r="80" fill="none" stroke="#fff" strokeWidth="5" /></svg><b>{prompt}</b></div>
    </>
  );
}
export { SIG_WINDOW };

// Bandeau d'une frappe signature (façon écran-titre de super-coup) + bandes de cinéma pour la sienne
export function SignatureBanner({ sig, lang }) {
  if (!sig) return null; const s = getSignature(sig.charId), x = sigText(sig.charId, lang), p = getPlayer(sig.charId); if (!s) return null;
  return (
    <div className={"sb" + (sig.mine ? " mine" : "")} key={sig.at} style={{ "--c": s.color, "--c2": s.color2 }}>
      {sig.mine && <><i className="sb-bar top" /><i className="sb-bar bot" /></>}
      <div className="sb-plate"><Avatar player={p} size={64} showNum={false} /><div><small>{p.nom}</small><h3>{s.icon} {x.name}</h3><p>{x.desc}</p></div></div>
    </div>
  );
}

// Annonces flottantes au-dessus du joueur (PARFAIT, TÊTE !, ×3…)
export function Popups({ list }) { return <div aria-live="polite">{list.map(p => <div key={p.key} className={"pop " + (p.kind || "")} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, "--c": p.color }}>{p.text}{p.sub && <small>{p.sub}</small>}</div>)}</div>; }

// mini-carte radar de l'arène (vue du dessus)
export function MiniMap({ hud, slots, teams, mySlot }) {
  const W = 168, H = 101, sx = x => ((x + 20) / 40) * W, sz = z => ((z + 12) / 24) * H;
  return (
    <svg className="mm" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <rect x="0.5" y="0.5" width={W - 1} height={H - 1} rx="6" fill="rgba(5,8,20,.6)" stroke="rgba(255,255,255,.18)" />
      <line x1={W / 2} y1="0" x2={W / 2} y2={H} stroke="rgba(255,255,255,.16)" /><circle cx={W / 2} cy={H / 2} r="12" fill="none" stroke="rgba(255,255,255,.16)" />
      <rect x="0" y={sz(-2.5)} width="3" height={sz(2.5) - sz(-2.5)} fill={teams[0].color} /><rect x={W - 3} y={sz(-2.5)} width="3" height={sz(2.5) - sz(-2.5)} fill={teams[1].color} />
      {hud.players.map((p, i) => (p.flags & 1024 ? null : <circle key={i} cx={sx(p.x)} cy={sz(p.z)} r={i === mySlot ? 5 : 3.6} fill={teams[slots[i]?.team ?? 0].color} stroke={i === mySlot ? "#fff" : "rgba(0,0,0,.6)"} strokeWidth={i === mySlot ? 2 : 1} />))}
      <circle cx={sx(hud.ball[0])} cy={sz(hud.ball[1])} r="3" fill="#fff" />
    </svg>
  );
}

// entraînement guidé : l'objectif en cours, en clair
export const TRAINING = ["control", "sprint", "skill", "pass", "shoot", "tackle", "power", "switch", "score"];
const ACTION = { sprint: "sprint", skill: "skill", pass: "pass", shoot: "shoot", tackle: "tackle", power: "pu1", switch: "switch" };
const TOUCH = { control: "stick", sprint: "stickFar", skill: "skill", pass: "pass", shoot: "shoot", tackle: "tackle", power: "power", switch: "switch" };
export function Training({ goals, t, keys, hud, touch }) {
  const n = TRAINING.filter(k => goals[k]).length, cur = TRAINING.find(k => !goals[k]); const pad = hud?.usingPad, one = a => (pad ? keys.padOf(a) : keys.keyOf(a));
  const keyOf = k => (touch ? (TOUCH[k] ? t("touch." + TOUCH[k]) : "") : k === "control" ? (pad ? t("controls.leftStick") : keys.moveKeys) : k === "tackle" && keys.controls.contextKeys ? `${one("tackle")} / ${one("shoot")}` : ACTION[k] ? one(ACTION[k]) : "");
  return (
    <div className="tr" role="status">
      <div className="tr-dots">{TRAINING.map(k => <i key={k} className={goals[k] ? "ok" : k === cur ? "cur" : ""} />)}</div>
      {cur ? <><small>🎓 {t("training.title")} · {n + 1}/{TRAINING.length}</small><b key={cur}>{t("training." + cur, { key: keyOf(cur) })}</b></> : <b>🏆 {t("training.done")}</b>}
    </div>
  );
}

// aide complète (F1 ou menu)
export function HelpList({ keys, pad, t }) {
  const one = a => (pad ? keys.padOf(a) : keys.keyOf(a));
  return (
    <div className="hl">
      <div><kbd>{pad ? t("controls.leftStick") : keys.moveKeys}</kbd> {t("controls.move")}</div>
      {["sprint", "shoot", "pass", "lob", "skill", "ult", "tackle", "press", "switch", "call", "pu1", "pu2", "cam", "board", ...(pad ? [] : ["mute"])].map(k => <div key={k}><kbd>{one(k)}</kbd> {t("controls." + k)}</div>)}
      {pad && keys.controls.stickSkills && <div><kbd>{t("controls.rightStick")}</kbd> {t("controls.stickSkill")}</div>}
    </div>
  );
}
