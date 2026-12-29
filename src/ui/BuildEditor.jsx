// Préparation d'un scientifique : frappe signature, talents (un par palier), crampons, célébration.
// Chaque choix a un avantage ET un inconvénient : la maîtrise débloque des styles, pas de la puissance.
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { Card, Kicker } from "./components.jsx";
import { MasteryBar } from "./Rewards.jsx";
import { TALENT_TIERS, BOOTS, CELEBRATIONS, masteryLevel, defaultBuild } from "../../shared/data/builds.js";
import { getSignature, sigText } from "../../shared/data/signatures.js";

export function SignatureCard({ charId }) {
  const { t, lang } = useI18n(); const s = getSignature(charId), x = sigText(charId, lang);
  return <div className="sigcard" style={{ "--c": s.color, "--c2": s.color2 }}><small className="kicker" style={{ color: "#fff", margin: 0 }}>{t("prep.signature")}</small><b>{s.icon} {x.name}</b><p>{x.desc}</p></div>;
}

export function BuildEditor({ charId, onCelebration }) {
  const { t, lang } = useI18n(); const { career, setBuild } = useSession();
  const xp = career.mastery[charId] || 0, level = masteryLevel(xp), b = career.builds[charId] || defaultBuild(); const lock = n => `🔒 ${t("mastery.level", { n })}`;
  const Opt = ({ on, off, onClick, o, lvl }) => <button type="button" className={"topt" + (on ? " on" : "")} aria-pressed={on} disabled={off} onClick={onClick}><b>{o.icon} {o[lang].name}</b>{off ? <span className="muted">{lock(lvl)}</span> : <><span className="plus">+ {o[lang].plus}</span><span className="minus">− {o[lang].minus}</span></>}</button>;
  return (
    <>
      <Card><MasteryBar charId={charId} xp={xp} size={56} /><p className="tiny muted mt8">{t("prep.lead")}</p></Card>
      <SignatureCard charId={charId} />
      <Card>
        <Kicker color="var(--lime)">✨ {t("prep.talents")}</Kicker>
        {TALENT_TIERS.map(tier => { const off = level < tier.level; return (
          <div key={tier.id} className="tier"><div className="tier-head"><span>{tier[lang]}</span>{off && <span className="muted">{lock(tier.level)}</span>}</div>
            <div className="topts">{tier.options.map(o => <Opt key={o.id} o={o} lvl={tier.level} off={off} on={b.talents[tier.id] === o.id} onClick={() => setBuild(charId, { talents: { ...b.talents, [tier.id]: b.talents[tier.id] === o.id ? undefined : o.id } })} />)}</div></div>); })}
      </Card>
      <Card><Kicker color="var(--cyan)">👟 {t("prep.boots")}</Kicker><div className="topts">{BOOTS.map(o => <Opt key={o.id} o={o} lvl={o.level} off={level < o.level} on={b.boots === o.id} onClick={() => setBuild(charId, { boots: o.id })} />)}</div></Card>
      <Card><Kicker color="var(--gold)">🎉 {t("prep.celebration")}</Kicker><div className="row" style={{ gap: 8 }}>{CELEBRATIONS.map(c => <button key={c.id} type="button" className={"btn small " + (b.celebration === c.id ? "lime" : "ghost")} disabled={level < c.level} title={level < c.level ? lock(c.level) : undefined} onClick={() => { setBuild(charId, { celebration: c.id }); onCelebration?.(c.id); }}>{level < c.level ? "🔒" : c.icon} {c[lang]}</button>)}</div></Card>
    </>
  );
}
