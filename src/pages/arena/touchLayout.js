// Boutons proposés selon la situation : [action envoyée au jeu, libellé, icône, maintenu ?]
export function touchLayout(hud, keeper) {
  if (hud.phase === "setpiece") return hud.setpieceMine ? { a: ["shoot", "shoot", "🎯", true], b: ["pass", "pass", "👟"], c: ["lob", "lob", "🌈"] } : keeper ? { a: ["tackle", "dive", "🧤"] } : {};
  if (hud.poss === "me") return { a: ["shoot", "shoot", "🎯", true], b: ["pass", "pass", "👟"], c: ["skill", "skill", "🪄"], d: ["lob", "lob", "🌈"] };
  if (hud.poss === "opp") return { a: ["tackle", keeper ? "dive" : "tackle", keeper ? "🧤" : "🦶"], b: ["press", "press", "🧲", true], c: ["switch", "switch", "⇄"] };
  // ballon libre ou chez un coéquipier : frappe de volée / tête (maintenir avant le contact), demande de balle, changement de joueur
  return { a: ["shoot", hud.ballHigh ? "aerial" : "firstTime", hud.ballHigh ? "🤸" : "🎯", true], b: hud.poss === "mate" ? ["pass", "call", "🙋"] : ["pass", "oneTouch", "👟"], c: ["switch", "switch", "⇄"] };
}
