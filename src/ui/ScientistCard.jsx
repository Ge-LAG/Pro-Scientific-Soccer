// Carte à collectionner d'un scientifique : portrait 3D, affinité à son meilleur poste, archétype, emblème de sa
// discipline et six caractéristiques (avec TA répartition de points). `foil` : cadre irisé de la carte du jour.
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { getPlayer, withStats, domainName, attrName } from "../../shared/data/content.js";
import { heroOf } from "./portraits.js";
import { Icon } from "./icons.jsx";
import { cardInfo } from "./cardModel.js";

export function ScientistCard({ id, onClick, pressed, foil, big = false }) {
  const { t, lang } = useI18n(); const { statAlloc, loadouts } = useSession(); const base = getPlayer(id); if (!base) return null;
  const p = withStats(base, statAlloc?.[id]), c = cardInfo(p, loadouts?.[id]), arch = c.archetype[lang];
  const summary = t("card.summary", { name: p.nom, role: t("card.role." + c.fit.role), fit: c.fit.pct, archetype: arch, stats: c.stats.map(s => `${attrName(s.attr, lang)} ${s.value}`).join(", ") });
  return (
    <button type="button" className={"sc" + (foil ? " foil" : "") + (big ? " big" : "")} style={{ "--pc": p.color }} aria-pressed={pressed} aria-label={summary} title={domainName(p.domaine, lang)} onClick={onClick}>
      <span className="sc-in" aria-hidden="true">
        <span className="sc-fit"><b>{c.fit.pct}</b><i>{t("card.role." + c.fit.role)}</i><Icon name={c.archetypeIcon} /></span>
        <span className="sc-dom"><Icon name={c.emblem} /></span>
        <img src={heroOf(id)} alt="" loading="lazy" draggable="false" />
        <span className="sc-name"><b>{p.nom}</b><small>{arch}</small></span>
        <span className="sc-stats">{c.stats.map(s => <span key={s.code} className={s.value >= 80 ? "hi" : s.value < 55 ? "lo" : ""}><b>{s.value}</b>{t("card.code." + s.code)}</span>)}</span>
      </span>
    </button>
  );
}
