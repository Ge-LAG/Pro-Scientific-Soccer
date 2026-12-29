// Héros de l'accueil : l'image fixe s'affiche tout de suite, puis la scène 3D animée prend le relais dès qu'elle est
// prête. Elle n'est pas chargée si les effets sont réduits, si l'appareil économise ses données ou n'a pas de 3D ; un
// appareil trop lent repasse à l'image fixe jusqu'à la prochaine visite.
import { useEffect, useRef, useState } from "react";
import { useSession } from "../store/session.jsx";
import { heroOf } from "./portraits.js";
import { reducedFxOn } from "./reducedFx.js";
import { reloadOnChunkError } from "../net/reload.js";

const SLOW = "ll.heroStill";
const still = () => { try { return !!sessionStorage.getItem(SLOW); } catch { return false; } };
export const heroAnimated = settings => !reducedFxOn(settings) && !navigator.connection?.saveData && !still();

export function HeroStage({ id, name, onMove }) {
  const { settings, looks, club, career } = useSession(); const box = useRef(null), stage = useRef(null), cb = useRef(onMove); cb.current = onMove;
  const [live, setLive] = useState(false), on = heroAnimated(settings), celebration = career.builds?.[id]?.celebration;
  const opts = { looks, celebration: celebration === "random" ? undefined : celebration };
  const latest = useRef(null); latest.current = { charId: id, colors: club.colors, crest: club.crest, quality: settings.quality === "low" ? "low" : settings.quality === "medium" || matchMedia("(pointer: coarse)").matches ? "medium" : "high", ...opts };
  useEffect(() => {
    if (!on) return; let dead = false, idle = 0; const stop = () => { stage.current?.dispose(); stage.current = null; if (!dead) setLive(false); };
    const load = () => import("../three/heroStage.js").catch(reloadOnChunkError).then(m => {
      if (dead || !m || !box.current) return;
      stage.current = m.createHeroStage(box.current, { ...latest.current, onMove: (move, label) => cb.current?.(move, label), onSlow: () => { try { sessionStorage.setItem(SLOW, "1"); } catch { /* stockage indisponible */ } stop(); cb.current?.(null); } });
      window.__llHero = stage.current; setLive(true); // vérifications (tests navigateur)
    }).catch(() => { /* 3D indisponible : l'image fixe reste */ });
    // après le premier affichage de la page, quand le navigateur est tranquille
    idle = typeof requestIdleCallback === "function" ? requestIdleCallback(load, { timeout: 1500 }) : setTimeout(load, 500);
    return () => { dead = true; if (typeof cancelIdleCallback === "function") cancelIdleCallback(idle); else clearTimeout(idle); stop(); delete window.__llHero; };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } stage.current?.setChar(id, opts); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.setKit(club.colors, club.crest); }, [club.colors, club.crest]);
  return <><div ref={box} className={"hh-stage" + (live ? " on" : "")} aria-hidden="true" />{!live && <img key={id} src={heroOf(id)} alt={name} />}{live && <span className="sr-only">{name}</span>}</>;
}
