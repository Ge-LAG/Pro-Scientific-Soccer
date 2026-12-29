// Ateliers : cinq défis de 60 secondes, un record et trois médailles chacun ; entraînement guidé pour débuter.
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { useGame } from "../game/GameProvider.jsx";
import { Card } from "../ui/components.jsx";
import { heroOf } from "../ui/portraits.js";
import { DRILLS, DRILL_SECONDS, medalOf, MEDALS } from "../../shared/data/drills.js";

export default function TrainingHub() {
  const { t, lang } = useI18n(); const { career } = useSession(); const game = useGame();
  return (
    <div className="page">
      <h1 className="h1">{t("drills.title")}</h1><p className="lead">{t("drills.lead", { s: DRILL_SECONDS })}</p>
      <div className="drills">
        <Card className="drill" elevated><img src={heroOf("theo")} alt="" /><h2 className="h2" style={{ margin: 0 }}>🎓 {t("ah.training")}</h2><p className="small muted" style={{ lineHeight: 1.5 }}>{t("drills.guided")}</p><button className="btn primary" data-autofocus onClick={() => game.create("local", "arena", { training: true })}>{t("drills.start")}</button></Card>
        {DRILLS.map(d => { const r = career.drills[d.id], best = r?.best || 0, m = medalOf(d, best); return (
          <Card key={d.id} className="drill"><img src={heroOf(d.char)} alt="" loading="lazy" /><h2 className="h2" style={{ margin: 0 }}>{d.icon} {d[lang].name}</h2><p className="small muted" style={{ lineHeight: 1.45 }}>{d[lang].desc}</p>
            <div className="medals">{d.medals.map((v, i) => <span key={v} className={m > i ? "ok" : ""}>{MEDALS[i + 1]} {v}</span>)}</div>{r && <b style={{ font: "700 17px var(--f-ui)", color: "var(--lime)" }}>{t("drill.best", { n: best })}</b>}
            <button className="btn lime" onClick={() => game.create("local", "arena", { drill: d.id })}>{t("drills.start")}</button></Card>); })}
      </div>
    </div>
  );
}
