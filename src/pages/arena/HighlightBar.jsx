// Bandeau des temps forts (fin de match) : quel but, qui l'a marqué, but suivant ou retour au résumé.
import { useEffect } from "react";
import { useI18n } from "../../i18n/index.jsx";
import { Avatar } from "../../ui/components.jsx";
import { getPlayer } from "../../../shared/data/content.js";

const HOW = new Set(["signature", "header", "volley", "bicycle", "chip", "first", "perfect", "curl"]);
const nameOf = w => (w ? w.pseudo || getPlayer(w.charId)?.nom || "?" : "");

export function HighlightBar({ tape, teams, onNext, onStop }) {
  const { t } = useI18n(); const last = tape.i + 1 >= tape.n, p = tape.who && getPlayer(tape.who.charId);
  useEffect(() => { // clavier : Échap = arrêter, flèche droite = but suivant (la manette passe par les boutons)
    const k = e => { if (e.code === "Escape") { e.preventDefault(); onStop(); } else if (e.code === "ArrowRight") { e.preventDefault(); onNext(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onNext, onStop]);
  return (
    <div className="hud-menu hl">
      <div className="hl-tag">🎬 {t("hl.title")} <b>{tape.i + 1}/{tape.n}</b></div>
      <div className="hl-bar" style={{ "--c": teams[tape.team].color }}>
        {p && <Avatar player={p} size={52} showNum={false} />}
        <div className="hl-txt" aria-live="polite">
          <b>⚽ {tape.own ? t("hl.own") : nameOf(tape.who)}</b>
          <span>{[HOW.has(tape.how) && t("hl.how." + tape.how), tape.helper && t("hl.assist", { name: nameOf(tape.helper) })].filter(Boolean).join(" · ") || teams[tape.team].name}</span>
        </div>
        {tape.score && <div className="hl-score">{tape.score[0]} – {tape.score[1]}</div>}
        <div className="hl-btns">
          <button className="btn lime" data-autofocus autoFocus onClick={onNext}>{last ? "✔ " + t("hl.last") : "⏭ " + t("hl.next")}</button>
          {!last && <button className="btn ghost" data-back onClick={onStop}>✕ {t("hl.stop")}</button>}
        </div>
      </div>
    </div>
  );
}
