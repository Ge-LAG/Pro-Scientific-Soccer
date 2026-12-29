// Bandeau « nouvelle version » : le joueur choisit quand recharger (jamais pendant un match).
import { useState } from "react";
import { useI18n } from "../i18n/index.jsx";
import { usePwa, applyUpdate } from "../pwa/index.js";

export function UpdateBanner() {
  const { t } = useI18n(); const { update } = usePwa(); const [hide, setHide] = useState(false);
  if (!update || hide) return null;
  return <div className="update-bar" role="status"><span>✨ {t("pwa.update")}</span><button className="btn lime small" onClick={applyUpdate}>{t("pwa.reload")}</button><button className="btn ghost small" onClick={() => setHide(true)}>{t("pwa.later")}</button></div>;
}
