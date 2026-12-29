// Carrière : grade, missions du jour, maîtrise des 16 scientifiques, cumul des beaux gestes, records, succès.
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { Card, Kicker } from "../ui/components.jsx";
import { MasteryBar, MissionRow } from "../ui/Rewards.jsx";
import { useTodayMissions } from "./Home.jsx";
import { PLAYERS } from "../../shared/data/content.js";
import { DRILLS, medalOf, MEDALS } from "../../shared/data/drills.js";
import { ACHIEVEMENTS, gradeOf } from "../../shared/progression.js";

const TILES = ["goals", "assists", "perfect", "skills", "signatures", "aerialGoals", "tackles", "steals", "saves"];
export default function Career({ navigate }) {
  const { t, lang } = useI18n(); const { user, guest, career } = useSession(); const me = user || guest, grade = gradeOf(me.xp), missions = useTodayMissions(); const got = new Set(me.achievements || []);
  return (
    <div className="page">
      <h1 className="h1">{t("career.title")}</h1><p className="lead">{t("career.lead")}</p>
      <div className="cv-top">
        <Card elevated>
          <Kicker color="var(--gold)">🎓 {t("career.grade")}</Kicker>
          <div className="row between"><span className="h2" style={{ margin: 0, fontSize: 34 }}>{grade[lang]}</span><span className="num">{me.xp}{grade.next ? ` / ${grade.next}` : ""} XP</span></div>
          <div className="progress mt8"><div style={{ width: `${Math.round(grade.progress * 100)}%` }} /></div>
          {!user && <div className="mt16"><p className="small muted mb8" style={{ lineHeight: 1.5 }}>{t("career.guest")}</p><button className="btn lime" onClick={() => navigate("/account")}>{t("home.createAccount")}</button></div>}
          <div className="divider" /><Kicker>🏅 {t("career.records")}</Kicker>
          <div className="row" style={{ gap: 14 }}>{DRILLS.map(d => { const b = career.drills[d.id]?.best || 0; return <button key={d.id} className="linkbtn" onClick={() => navigate("/training")}>{MEDALS[medalOf(d, b)] || d.icon} {d[lang].name} · {b}</button>; })}</div>
        </Card>
        <Card><div className="row between"><Kicker color="var(--lime)">{t("missions.title")}</Kicker>{missions.streak > 0 && <span className="chip" style={{ color: "var(--gold)" }}>🔥 {t("missions.streak", { n: missions.streak })}</span>}</div>{missions.list.map(m => <MissionRow key={m.id} m={m} />)}<p className="tiny muted mt8">{t("missions.note")}</p></Card>
      </div>
      <h2 className="h2 mt24">{t("career.mastery")}</h2>
      <div className="mgrid">{[...PLAYERS].sort((a, b) => (career.mastery[b.id] || 0) - (career.mastery[a.id] || 0)).map(p => <button key={p.id} onClick={() => navigate("/look/" + p.id + "/prep")}><MasteryBar charId={p.id} xp={career.mastery[p.id] || 0} size={48} /></button>)}</div>
      <h2 className="h2 mt24">{t("career.totals")}</h2>
      <div className="tiles">{TILES.map(k => <div key={k} className="tile"><b>{career.totals[k] || 0}</b><span>{t("total." + k)}</span></div>)}<div className="tile"><b>×{career.bestCombo || 0}</b><span>{t("total.combo")}</span></div></div>
      <h2 className="h2 mt24">{t("career.publications")} · {got.size}/{ACHIEVEMENTS.length}</h2>
      <div className="mgrid">{ACHIEVEMENTS.map(a => <div key={a.id} className="tile" style={{ opacity: got.has(a.id) ? 1 : 0.45, display: "flex", gap: 12, alignItems: "center" }}><span style={{ fontSize: 28 }} aria-hidden="true">{got.has(a.id) ? a.icon : "🔒"}</span><div><strong style={{ font: "700 18px var(--f-ui)" }}>{a[lang].name}</strong><br /><span>{a[lang].desc}</span></div></div>)}</div>
    </div>
  );
}
