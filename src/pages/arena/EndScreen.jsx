// Fin de match ou d'atelier : résultat, récompenses, tableau des joueurs.
import { useI18n } from "../../i18n/index.jsx";
import { useStinger } from "../../audio/useAudio.js";
import { Card, Avatar } from "../../ui/components.jsx";
import { Rematch } from "../../ui/Rematch.jsx";
import { Rewards, useReward, MissionRow } from "../../ui/Rewards.jsx";
import { getPlayer } from "../../../shared/data/content.js";
import { DRILL_BY_ID, medalOf, MEDALS } from "../../../shared/data/drills.js";

export function EndScreen({ end, clips = 0, onHighlights, slots, mySlot, local, training, onLeave, again, rematch, onRematch, onJoinRematch }) {
  const { t, lang } = useI18n();
  const reward = useReward(end, { progression: end.progression?.[mySlot], entry: training ? null : end.guest?.[mySlot], drill: end.drill });
  const note = reward?.pending ? <p className="tiny muted center mt8">{t("rewards.saving")}</p> : reward?.failed ? <p className="tiny center mt8" style={{ color: "var(--coral)" }}>{t(reward.failed === "RATE_LIMITED" ? "rewards.limited" : "rewards.failed")}</p> : null;
  const ok = reward && !reward.pending && !reward.failed ? reward : null;
  const buttons = <div className="end-actions">{rematch ? <Rematch rematch={rematch} onVote={onRematch} onJoin={onJoinRematch} /> : <button className="btn lime big" data-autofocus onClick={again}>🔄 {t(end.drill ? "drill.again" : "report.again")}</button>}{clips > 0 && <button className="btn magenta big" onClick={onHighlights}>🎬 {t("hl.open", { n: clips })}</button>}<button className="btn ghost" data-back onClick={onLeave}>🏠 {t("arena.backToMenu")}</button></div>;
  // jingle de résultat, puis « niveau gagné » si le grade monte
  const mine = mySlot != null ? slots[mySlot].team : -1, diff = mine < 0 ? 0 : end.score[mine] - end.score[1 - mine];
  useStinger(end.drill ? (medalOf(DRILL_BY_ID[end.drill.id], end.drill.score) ? "win" : null) : mine < 0 || training ? null : diff > 0 ? "win" : diff < 0 ? "lose" : "draw", !!ok?.gradeUp);
  if (end.drill) {
    const d = DRILL_BY_ID[end.drill.id], m = medalOf(d, end.drill.score);
    return (
      <Card elevated className="end drill-end">
        <div className="kicker center">{d.icon} {d[lang].name}</div>
        <div className="medal" aria-hidden="true">{MEDALS[m] || "🧪"}</div>
        <div className="end-score"><b>{end.drill.score}</b> <small>{d[lang].unit}</small></div>
        <p className="center">{ok?.record ? <b style={{ color: "var(--lime)" }}>🏅 {t("drill.record")}</b> : ok ? t("drill.best", { n: ok.best }) : ""}</p>
        <div className="medals">{d.medals.map((v, i) => <span key={v} className={end.drill.score >= v ? "ok" : ""}>{MEDALS[i + 1]} {v}</span>)}</div>
        {note}{ok?.queued && <p className="tiny center mt8" style={{ color: "var(--gold)" }}>📴 {t("rewards.queued")}</p>}{ok && <div className="center mt8">{ok.xpGained > 0 && <span className="chip" style={{ color: "var(--lime)" }}>+{ok.xpGained} XP</span>}</div>}{ok?.missions?.some(x => x.just) && ok.missions.filter(x => x.just).map(x => <MissionRow key={x.id} m={x} />)}
        {buttons}
      </Card>
    );
  }
  const myTeam = mySlot != null ? slots[mySlot].team : 0;
  const res = end.score[myTeam] > end.score[1 - myTeam] ? "W" : end.score[myTeam] < end.score[1 - myTeam] ? "L" : "D";
  const order = slots.map((s, i) => ({ ...s, rating: end.ratings[i], st: end.stats[i] })).sort((a, b) => b.rating - a.rating); const mvp = end.slots[end.mvp];
  return (
    <Card elevated className="end">
      <div className="end-head" data-res={mySlot != null ? res : ""}>
        <h2>{mySlot != null ? t("report.result." + res) : t("report.final")}</h2>
        <div className="end-score"><span style={{ color: end.teams[0].color }}>{end.teams[0].name}</span><b>{end.score[0]} – {end.score[1]}</b><span style={{ color: end.teams[1].color }}>{end.teams[1].name}</span></div>
        {mvp && <div className="end-mvp"><Avatar player={getPlayer(mvp.charId)} size={44} showNum={false} /><span>🏆 {t("report.mvp")} : <b>{getPlayer(mvp.charId).nom}</b>{mvp.pseudo ? ` (${mvp.pseudo})` : ""}</span></div>}
      </div>
      {note}<Rewards r={ok} solo={local} />
      {buttons}
      <div style={{ overflowX: "auto" }}><table className="table mt16">
        <thead><tr><th>{t("arena.player")}</th><th title={t("evtype.GOAL")}>⚽</th><th title={t("report.assists")}>🅰️</th><th title={t("report.s.onTarget")}>🎯</th><th title={t("report.s.saves")}>🧤</th><th title={t("report.s.tackles")}>🛡️</th><th title={t("stat.skills")}>🪄</th><th title={t("stat.signatures")}>💡</th><th>{t("arena.rating")}</th></tr></thead>
        <tbody>{order.map(s => { const p = getPlayer(s.charId); return <tr key={s.slot} className={s.slot === mySlot ? "me" : ""}><td><span className="dot" style={{ background: end.teams[s.team].color, marginRight: 6 }} />{p.nom} <span className="tiny muted">{s.human ? s.pseudo : "🤖"}</span></td><td className="num">{s.st.goals}</td><td className="num">{s.st.assists}</td><td className="num">{s.st.onTarget}/{s.st.shots}</td><td className="num">{s.st.saves}</td><td className="num">{s.st.tackles}</td><td className="num">{s.st.skills || 0}</td><td className="num">{s.st.signatures || 0}</td><td className="num" style={{ color: s.rating >= 7.5 ? "var(--lime)" : "var(--cyan)" }}>{s.rating.toFixed(1)}</td></tr>; })}</tbody>
      </table></div>
    </Card>
  );
}
