// Accueil : le scientifique choisi en grand, un seul gros bouton pour jouer, puis les modes, les missions et l'équipe.
import { useRef, useState } from "react";
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { useGame } from "../game/GameProvider.jsx";
import { Card, Kicker, Icon } from "../ui/components.jsx";
import { MissionRow } from "../ui/Rewards.jsx";
import { HeroStage } from "../ui/HeroStage.jsx";
import { ScientistCard } from "../ui/ScientistCard.jsx";
import { ArenaPosterArt, LabPosterArt, TrainingPosterArt, OnlinePosterArt, HeroBackdrop } from "../ui/PosterArt.jsx";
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
  const [move, setMove] = useState(null); // geste joué par le héros animé : { move, label }
  const pick = v => { setId(v); fav.set(v); };
  const star = PLAYERS[Math.floor(Date.now() / 86400000) % PLAYERS.length], strip = useRef(null);
  const slide = d => strip.current?.scrollBy({ left: d * strip.current.clientWidth * 0.8, behavior: "smooth" });
  const step = d => pick(PLAYERS[(PLAYERS.findIndex(x => x.id === id) + d + PLAYERS.length) % PLAYERS.length].id);
  const played = Object.keys(career.mastery).length > 0;
  const play = () => game.create("local", "arena", { botLevel: played ? "normal" : "easy", halfSeconds: played ? 180 : 120, charId: id, autostart: true });
  const modes = [
    { k: "arena", icon: "stadium", Art: ArenaPosterArt, c: "var(--magenta)", go: () => navigate("/arena") }, { k: "manager", icon: "flask", Art: LabPosterArt, c: "var(--cyan)", go: () => navigate("/manager") },
    { k: "training", icon: "target", Art: TrainingPosterArt, c: "var(--lime)", go: () => navigate("/training") }, { k: "online", icon: "globe", Art: OnlinePosterArt, c: "var(--gold)", go: () => (serverUp === false ? navigate("/arena") : game.quick("arena")) },
  ];
  return (
    <div className="home">
      <section className="hh" style={{ "--pc": p.color }}>
        <div className="hh-copy">
          <div className="row"><span className="kicker" style={{ margin: 0 }}>{t("home.kicker")}</span>{serverUp && online > 0 && <span className="chip" style={{ color: "var(--lime)" }}>● {t("home.online", { count: online })}</span>}</div>
          <h1>{t("home.slogan1")}<br /><em>{t("home.slogan2")}</em></h1>
          <p>{t("home.pitch")}</p>
          <button className="play" data-autofocus onClick={play}>{t("home.play")}<small>{t("home.playNote", { name: p.nom })}</small></button>
          <div className="row"><button className="linkbtn" onClick={() => game.create("local", "arena", { training: true })}><Icon name="grad" /> {t("home.learn")}</button><button className="linkbtn" onClick={() => navigate("/help")}>{t("nav.help")}</button></div>
        </div>
        <div className="hh-art">
          <div className="hh-pick"><button className="btn small ghost" onClick={() => step(-1)} aria-label={t("home.prev")}>◀</button><button className="btn small ghost" onClick={() => step(1)} aria-label={t("home.next")}>▶</button></div>
          <HeroBackdrop />
          <HeroStage id={id} name={p.nom} onMove={(m, label) => setMove(m && { m, label })} />
          <button className="hh-name" onClick={() => navigate("/look/" + id + "/prep")}>{move && <i key={move.m} className="hh-move">{move.label ? t(move.label) : t("home.move.signature")}</i>}<b>{p.nom}</b><span>{pText(p, lang).poste} · {t("mastery.level", { n: level })}</span><br /><span>{sig.icon} {sx.name}</span></button>
        </div>
      </section>

      <div className="modes">{modes.map(m => <button key={m.k} className="mode" style={{ "--mc": m.c }} disabled={m.k === "online" && serverUp === false} onClick={m.go}><span className="mode-art" aria-hidden="true"><m.Art /></span><i aria-hidden="true"><Icon name={m.icon} /></i><b>{t("home.mode." + m.k)}</b><span>{t("home.mode." + m.k + ".desc")}</span></button>)}</div>

      <div className="home-grid">
        <Card><div className="row between"><Kicker color="var(--lime)" icon="target">{t("missions.title")}</Kicker>{missions.streak > 0 && <span className="chip" style={{ color: "var(--gold)" }}>🔥 {t("missions.streak", { n: missions.streak })}</span>}</div>{missions.list.map(m => <MissionRow key={m.id} m={m} onGo={() => (m.id === "drill" ? navigate("/training") : play())} />)}<p className="tiny muted mt8">{t("missions.note")}</p></Card>
        <Card>
          <Kicker color="var(--gold)" icon="grad">{grade[lang]}</Kicker>
          <div className="row between"><span className="h2" style={{ margin: 0 }}>{user ? user.pseudo : t("home.guest")}</span><span className="num muted">{xp} XP</span></div>
          <div className="progress mt8"><div style={{ width: `${Math.round(grade.progress * 100)}%` }} /></div>
          {user ? <div className="row mt16"><button className="btn small ghost" onClick={() => navigate("/career")}>{t("nav.career")}</button><button className="btn small ghost" onClick={() => navigate("/profile")}>{t("home.seeProfile")}</button></div>
            : <><p className="muted small mt8" style={{ lineHeight: 1.5 }}>{t(played ? "home.keepProgress" : "home.accountPitch")}</p><button className="btn lime small mt8" onClick={() => navigate("/account")}>{t("home.createAccount")}</button></>}
        </Card>
        <Card>
          <Kicker icon="link">{t("home.joinTitle")}</Kicker><p className="muted small mb8">{t("home.joinDesc")}</p>
          <form className="row nowrap" onSubmit={e => { e.preventDefault(); if (code.length >= 4) game.join(code); }}>
            <input className="input code-input" style={{ fontSize: 22, letterSpacing: 6 }} value={code} maxLength={6} placeholder="ABC123" aria-label={t("home.joinTitle")} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            <button className="btn primary" disabled={code.length < 4 || serverUp === false}>{t("home.join")}</button>
          </form>
          {serverUp === false && <p className="error mt8 small">{t("home.offline")}</p>}
        </Card>
      </div>

      <div className="row between mt24"><h2 className="h2" style={{ margin: 0 }}>{t("home.rosterTitle")}</h2><div className="row"><button className="btn small ghost icon" onClick={() => slide(-1)} aria-label={t("home.prevCards")}><Icon name="chevron-left" /></button><button className="btn small ghost icon" onClick={() => slide(1)} aria-label={t("home.nextCards")}><Icon name="chevron-right" /></button><button className="linkbtn" onClick={() => navigate("/roster")}>{t("home.seeAll")} →</button></div></div>
      <div className="cast" ref={strip}>{PLAYERS.map(x => <ScientistCard key={x.id} id={x.id} pressed={x.id === id} onClick={() => { pick(x.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} />)}</div>

      <div className="home-foot">
        <Card className="star" style={{ "--pc": star.color }}>
          <ScientistCard id={star.id} foil big onClick={() => navigate("/player/" + star.id)} />
          <div><Kicker color="var(--gold)" icon="star">{t("home.starOfDay")}</Kicker><h3>{star.nom}</h3><p className="star-slogan">« {pText(star, lang).slogan} »</p><p className="small muted">{pText(star, lang).bio}</p>
            <div className="row mt16"><button className="btn lime small" onClick={() => { pick(star.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{t("home.playWith", { name: star.nom })}</button><button className="linkbtn" onClick={() => navigate("/player/" + star.id)}>{t("home.starFile")} →</button></div></div>
        </Card>
        <div className="facts">{[["bolt", "f1", "var(--lime)"], ["bot", "f2", "var(--cyan)"], ["lock", "f3", "var(--magenta)"], ["globe", "f4", "var(--gold)"]].map(([ic, k, c]) => <div key={k} className="fact" style={{ "--c": c }}><Icon name={ic} /><b>{t(`home.${k}.title`)}</b><span>{t(`home.${k}.desc`)}</span></div>)}</div>
      </div>
    </div>
  );
}
