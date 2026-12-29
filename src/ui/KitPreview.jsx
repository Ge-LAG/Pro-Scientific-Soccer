// Tenue du club en vrai : le même personnage 3D que dans les matchs, avec les couleurs et l'écusson choisis.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/index.jsx";
import { useSession } from "../store/session.jsx";
import { Seg, Spinner } from "./components.jsx";
import { PLAYERS, getPlayer } from "../../shared/data/content.js";
import { defaultAppearance, sanitizeAppearance } from "../../shared/data/appearance.js";
import { reloadOnChunkError } from "../net/reload.js";

export function KitPreview({ club }) {
  const { t } = useI18n(); const { looks, settings, career } = useSession();
  const box = useRef(null), view = useRef(null); const [state, setState] = useState("load"), [back, setBack] = useState(false), [own, setOwn] = useState(false);
  // modèle : le scientifique que l'on maîtrise le mieux
  const [id, setId] = useState(() => { const best = Object.entries(career.mastery).sort((a, b) => b[1] - a[1])[0]?.[0]; return getPlayer(best) ? best : PLAYERS[0].id; });
  const base = looks[id] ? sanitizeAppearance(looks[id], id) : defaultAppearance(id), look = own ? base : { ...base, outfit: "footballer", accessory: "none" };
  const [c1, c2] = club.colors, same = base.outfit === "footballer" && base.accessory === "none"; // sa tenue est déjà le maillot
  useEffect(() => {
    let dead = false;
    import("../three/avatarPreview.js").catch(reloadOnChunkError).then(m => {
      if (dead || !box.current || !m) return;
      view.current = m.createAvatarPreview(box.current, { charId: id, appearance: look, teamColor: c1, teamColor2: c2, crest: club.crest, quality: settings.quality === "low" ? "medium" : "high", dist: 3.55, look: 0.515 }); view.current.face(back); setState("ok");
    }).catch(() => !dead && setState("none")); // 3D indisponible sur cet appareil : le nom, l'écusson et les couleurs restent affichés
    return () => { dead = true; view.current?.dispose(); view.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { view.current?.setKit(c1, c2, club.crest); }, [c1, c2, club.crest]);
  useEffect(() => { view.current?.setChar(id, look); }, [id, own]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { view.current?.face(back); }, [back]);
  if (state === "none") return null;
  return (
    <div className="kit">
      <div ref={box} className="kit-stage" role="img" aria-label={t("club.preview3d", { name: getPlayer(id).nom })}>{state === "load" && <Spinner label={t("common.loading")} />}</div>
      <div className="row" style={{ justifyContent: "center" }}>
        <Seg value={back ? "back" : "front"} onChange={v => setBack(v === "back")} label={t("club.preview")} options={["front", "back"].map(v => ({ value: v, label: t("club.view." + v) }))} />
        {!same && <Seg value={own ? "own" : "kit"} onChange={v => setOwn(v === "own")} label={t("club.preview")} options={["kit", "own"].map(v => ({ value: v, label: t("club.view." + v) }))} />}
        <select className="select" style={{ width: "auto" }} value={id} onChange={e => setId(e.target.value)} aria-label={t("club.model")}>{PLAYERS.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
      </div>
      <p className="tiny muted center">{t(own && !same ? "club.kitOwn" : "club.kit")}</p>
    </div>
  );
}
