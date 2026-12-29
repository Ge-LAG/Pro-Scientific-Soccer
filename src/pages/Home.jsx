// Accueil : le scientifique choisi en grand, un seul gros bouton pour jouer, puis les modes, les missions et l'équipe.
import { useState } from "react";
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { useGame } from "../game/GameProvider.jsx";
import { Card, Kicker } from "../ui/components.jsx";
import { MissionRow } from "../ui/Rewards.jsx";
import { heroOf } from "../ui/portraits.js";
import { PLAYERS, getPlayer, pText } from "../../shared/data/content.js";
import { sigText, getSignature } from "../../shared/data/signatures.js";
import { missionsOfDay, dayKey } from "../../shared/career.js";
import { masteryLevel } from "../../shared/data/builds.js";
import { gradeOf } from "../../shared/progression.js";

const fav = { get: () => { try { return localStorage.getItem("ll.hero"); } catch { return null; } }, set: v => { try { localStorage.setItem("ll.hero", v); } catch { /* stockage indisponible */ } } };

export function useTodayMissions() {
  const { career } = useSession(); const day = dayKey(), m = career.missions, same = m.day === day;
  return { list: missionsOfDay(day).map(x => ({ id: x.id, target: x.target, prog: same ? m.prog[x.id] || 0 : 0, done: same && m.done.includes(x.id) })), streak: m.streak };
}

export default function Home({ navigate }) {
  const { t, lang } = useI18n(); const { user, guest, serverUp, online, career } = useSession(); const game = useGame();
  const [code, setCode] = useState(""); const missions = useTodayMissions();
  // héros affiché : le dernier choisi, sinon celui que l'on maîtrise le mieux, sinon le scientifique du jour
  const [id, setId] = useState(() => (getPlayer(fav.get()) ? fav.get() : Object.entries(career.mastery).sort((a, b) => b[1] - a[1])[0]?.[0] || PLAYERS[Math.floor(Date.now() / 86400000) % PLAYERS.length].id));
  const p = getPlayer(id), sig = getSignature(id), sx = sigText(id, lang), level = masteryLevel(career.mastery[id] || 0); const xp = user ? user.xp : guest.xp, grade = gradeOf(xp);
  const pick = v => { setId(v); fav.set(v); };
  const step = d => pick(PLAYERS[(PLAYERS.findIndex(x => x.id === id) + d + PLAYERS.length) % PLAYERS.length].id);
  const played = Object.keys(career.mastery).length > 0;
  const play = () => game.create("local", "arena", { botLevel: played ? "normal" : "easy", halfSeconds: played ? 180 : 120, charId: id, autostart: true });
  const modes = [
    { k: "arena", icon: "🏟️", c: "var(--magenta)", go: () => navigate("/arena") }, { k: "manager", icon: "🧠", c: "var(--cyan)", go: () => navigate("/manager") },
    { k: "training", icon: "🎓", c: "var(--lime)", go: () => navigate("/training") }, { k: "online", icon: "🌐", c: "var(--gold)", go: () => (serverUp === false ? navigate("/arena") : game.quick("arena")) },
  ];
  return (
    <div className="home">
      <section className="hh" style={{ "--pc": p.color }}>
        <div className="hh-copy">
          <div className="row"><span className="kicker" style={{ margin: 0 }}>{t("home.kicker")}</span>{serverUp && online > 0 && <span className="chip" style={{ color: "var(--lime)" }}>● {t("home.online", { count: online })}</span>}</div>
          <h1>{t("home.slogan1")}<br /><em>{t("home.slogan2")}</em></h1>
          <p>{t("home.pitch")}</p>
          <button className="play" data-autofocus onClick={play}>{t("home.play")}<small>{t("home.playNote", { name: p.nom })}</small></button>
          <div className="row"><button className="linkbtn" onClick={() => game.create("local", "arena", { training: true })}>🎓 {t("home.learn")}</button><button className="linkbtn" onClick={() => navigate("/help")}>{t("nav.help")}</button></div>
        </div>
        <div className="hh-art">
          <div className="hh-pick"><button className="btn small ghost" onClick={() => step(-1)} aria-label={t("home.prev")}>◀</button><button className="btn small ghost" onClick={() => step(1)} aria-label={t("home.next")}>▶</button></div>
          <img key={id} src={heroOf(id)} alt={p.nom} />
          <button className="hh-name" onClick={() => navigate("/look/" + id + "/prep")}><b>{p.nom}</b><span>{pText(p, lang).poste} · {t("mastery.level", { n: level })}</span><br /><span>{sig.icon} {sx.name}</span></button>
        </div>
      </section>

      <div className="modes">{modes.map(m => <button key={m.k} className="mode" style={{ "--mc": m.c }} disabled={m.k === "online" && serverUp === false} onClick={m.go}><i aria-hidden="true">{m.icon}</i><b>{t("home.mode." + m.k)}</b><span>{t("home.mode." + m.k + ".desc")}</span></button>)}</div>

      <div className="home-grid">
        <Card><div className="row between"><Kicker color="var(--lime)">{t("missions.title")}</Kicker>{missions.streak > 0 && <span className="chip" style={{ color: "var(--gold)" }}>🔥 {t("missions.streak", { n: missions.streak })}</span>}</div>{missions.list.map(m => <MissionRow key={m.id} m={m} />)}<p className="tiny muted mt8">{t("missions.note")}</p></Card>
        <Card>
          <Kicker color="var(--gold)">🎓 {grade[lang]}</Kicker>
          <div className="row between"><span className="h2" style={{ margin: 0 }}>{user ? user.pseudo : t("home.guest")}</span><span className="num muted">{xp} XP</span></div>
          <div className="progress mt8"><div style={{ width: `${Math.round(grade.progress * 100)}%` }} /></div>
          {user ? <div className="row mt16"><button className="btn small ghost" onClick={() => navigate("/career")}>{t("nav.career")}</button><button className="btn small ghost" onClick={() => navigate("/profile")}>{t("home.seeProfile")}</button></div>
            : <><p className="muted small mt8" style={{ lineHeight: 1.5 }}>{t(played ? "home.keepProgress" : "home.accountPitch")}</p><button className="btn lime small mt8" onClick={() => navigate("/account")}>{t("home.createAccount")}</button></>}
        </Card>
        <Card>
          <Kicker>{t("home.joinTitle")}</Kicker><p className="muted small mb8">{t("home.joinDesc")}</p>
          <form className="row nowrap" onSubmit={e => { e.preventDefault(); if (code.length >= 4) game.join(code); }}>
            <input className="input code-input" style={{ fontSize: 22, letterSpacing: 6 }} value={code} maxLength={6} placeholder="ABC123" aria-label={t("home.joinTitle")} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            <button className="btn primary" disabled={code.length < 4 || serverUp === false}>{t("home.join")}</button>
          </form>
          {serverUp === false && <p className="error mt8 small">{t("home.offline")}</p>}
        </Card>
      </div>

      <div className="row between mt24"><h2 className="h2" style={{ margin: 0 }}>{t("home.rosterTitle")}</h2><button className="linkbtn" onClick={() => navigate("/roster")}>{t("home.seeAll")} →</button></div>
      <div className="cast">{PLAYERS.map(x => <button key={x.id} style={{ "--pc": x.color }} aria-pressed={x.id === id} onClick={() => { pick(x.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}><img src={heroOf(x.id)} alt="" loading="lazy" /><b>{x.nom}</b></button>)}</div>
    </div>
  );
}
