// Temps forts d'un match : garde les instantanés autour de chaque but pour les revoir à la fin.
// Module pur (sans rendu ni horloge) : tout est daté avec le temps de la simulation.
export const CLIP = { before: 4, after: 1, max: 8 };
const STOP = new Set(["goal", "halftime", "ended"]); // phases qui coupent le jeu : un extrait ne remonte pas au-delà

// Extrait [t − before ; t + after], sans déborder sur l'action précédente (but, mi-temps)
export function cutClip(frames, t, cfg = CLIP) {
  let list = frames.filter(f => f.t >= t - cfg.before - 1e-6 && f.t <= t + cfg.after + 1e-6);
  for (let i = list.length - 1; i >= 0; i--) if (list[i].t < t - 1e-6 && STOP.has(list[i].ph)) { list = list.slice(i + 1); break; }
  return list;
}

export function createHighlights(cfg = CLIP) {
  const clips = []; let open = [];
  const close = (g, frames) => { const list = cutClip(frames, g.t, cfg); if (list.length > 1) { clips.push({ ...g, frames: list, start: list[0].t, end: list[list.length - 1].t }); if (clips.length > cfg.max) clips.shift(); } };
  return {
    // un but vient d'être marqué : l'extrait sera coupé quand la fin de sa fenêtre aura été reçue
    goal(info) { open.push(info); },
    // à chaque instantané reçu : frames = instantanés récents, du plus ancien au plus récent
    push(frames) { const last = frames[frames.length - 1]; if (!open.length || !last) return; open = open.filter(g => { if (last.t < g.t + cfg.after) return true; close(g, frames); return false; }); },
    // fin du match : les extraits encore ouverts sont coupés avec ce qui a été reçu
    finish(frames) { for (const g of open) close(g, frames); open = []; return clips; },
    get clips() { return clips; },
  };
}
