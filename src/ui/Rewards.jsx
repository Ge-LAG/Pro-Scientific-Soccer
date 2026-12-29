// Récompenses de fin de partie : XP, grade, maîtrise du scientifique, déblocages, missions du jour, succès.
import { useEffect, useState } from "react";
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { Avatar, Icon } from "./components.jsx";
import { getPlayer } from "../../shared/data/content.js";
import { ACHIEVEMENTS } from "../../shared/progression.js";
import { getMission } from "../../shared/career.js";
import { masteryProgress, masteryTitle, TALENT_TIERS, BOOTS_BY_ID, CELEBRATIONS } from "../../shared/data/builds.js";

export const unlockText = (u, lang) => (u.kind === "talent" ? `✨ ${TALENT_TIERS.find(x => x.id === u.id)?.[lang]}` : u.kind === "boots" ? `${BOOTS_BY_ID[u.id]?.icon} ${BOOTS_BY_ID[u.id]?.[lang].name}` : (c => `${c?.icon} ${c?.[lang]}`)(CELEBRATIONS.find(x => x.id === u.id)));

// pictogrammes des missions (les données gardent leurs emojis, utiles hors de l'interface)
const MISSION_ICON = { goals: "ball", assists: "pass", perfect: "target", skills: "sparkles", combo: "link", tackles: "shield", steals: "magnet", aerial: "runner", signature: "bulb", win: "trophy", play: "flask", drill: "grad" };

export function MissionRow({ m, onGo }) {
  const { t, lang } = useI18n(); const d = getMission(m.id); if (!d) return null; const done = m.done ?? m.prog >= m.target;
  return <div className={"mission" + (done ? " done" : "") + (m.just ? " just" : "")}><b aria-hidden="true"><Icon name={done ? "check-circle" : MISSION_ICON[m.id] || "target"} /></b><div><span>{d[lang]}</span><div className="progress"><div style={{ width: `${Math.min(100, m.prog / m.target * 100)}%` }} /></div></div><i className="num">{m.prog}/{m.target}</i>{onGo && !done && <button className="btn gold small go" onClick={onGo} aria-label={t("missions.go") + " : " + d[lang]}>{t("missions.go")}</button>}</div>;
}

export function MasteryBar({ charId, xp, gained = 0, size = 44 }) {
  const { t, lang } = useI18n(); const p = getPlayer(charId), m = masteryProgress(xp), before = masteryProgress(Math.max(0, xp - gained));
  const [w, setW] = useState(before.level < m.level ? 0 : before.ratio); useEffect(() => { const h = setTimeout(() => setW(m.ratio), 350); return () => clearTimeout(h); }, [m.ratio]);
  return (
    <div className="mastery" style={{ "--pc": p.color }}>
      <Avatar player={p} size={size} showNum={false} />
      <div><div className="row between nowrap"><b>{p.nom} · {t("mastery.level", { n: m.level })}</b><small>{gained ? `+${gained} · ` : ""}{m.ratio >= 1 ? "MAX" : `${m.xp - m.from}/${m.to - m.from}`}</small></div><div className="progress"><div style={{ width: `${w * 100}%` }} /></div><small className="muted">{masteryTitle(m.level, lang)}</small></div>
    </div>
  );
}

export function Rewards({ r, solo }) {
  const { t, lang } = useI18n(); if (!r) return null; const c = r.career || r, m = c.mastery;
  return (
    <div className="rewards">
      <div className="row" style={{ justifyContent: "center" }}>
        <span className="chip" style={{ color: "var(--lime)" }}>+{r.xpGained} XP</span>
        <span className="chip" style={{ color: "var(--gold)" }}>🎓 {r.grade[lang]}{r.gradeUp ? " ⬆" : ""}</span>
        {(r.newAchievements || []).map(id => { const a = ACHIEVEMENTS.find(x => x.id === id); return a && <span key={id} className="chip" style={{ color: "var(--magenta)" }} title={a[lang].desc}>{a.icon} {a[lang].name}</span>; })}
      </div>
      <div className="rewards-grid">
        {m?.charId && <div><MasteryBar charId={m.charId} xp={m.xp} gained={m.gained} />{m.levelUp && <div className="unlock"><b>⬆ {t("mastery.up", { n: m.level })}</b>{m.unlocks.map(u => <span key={u.kind + u.id} className="chip" style={{ color: "var(--cyan)" }}>{unlockText(u, lang)}</span>)}</div>}</div>}
        {c.missions?.length > 0 && <div><small className="kicker">{t("missions.title")}{c.missionXp ? ` · +${c.missionXp} XP` : ""}</small>{c.missions.map(x => <MissionRow key={x.id} m={x} />)}</div>}
      </div>
      {r.guest && <p className="tiny muted center">{t("rewards.guest")}</p>}
      {r.queued && <p className="tiny center" style={{ color: "var(--gold)" }}>📴 {t("rewards.queued")}</p>}
      {solo && !r.guest && !r.queued && <p className="tiny muted center">{t("rewards.solo")}</p>}
    </div>
  );
}

// Enregistre une seule fois le résultat reçu de la salle, puis renvoie la récompense à afficher.
// (null : rien à enregistrer ; { pending } : en cours ; { failed } : serveur injoignable)
const seen = new WeakMap();
export function useReward(end, { progression, entry, drill }) {
  const { reportSolo, reportDrill, refreshUser } = useSession(); const [r, setR] = useState(null);
  useEffect(() => {
    if (!end) { setR(null); return; }
    let p = seen.get(end);
    if (!p) {
      p = progression ? Promise.resolve(refreshUser()).then(() => progression) : drill ? reportDrill(drill.id, drill.score) : entry ? reportSolo(entry) : null;
      if (!p) return; p = p.catch(e => ({ failed: e.code || "NETWORK" })); seen.set(end, p);
    }
    let on = true; setR({ pending: true }); p.then(x => on && setR(x)); return () => { on = false; };
  }, [end]); // eslint-disable-line react-hooks/exhaustive-deps
  return r;
}
