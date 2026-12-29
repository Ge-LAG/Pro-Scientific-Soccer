// Boîte d'envoi : ce qu'un joueur connecté fait sans réseau (matchs solo, ateliers, réglages) est gardé dans le
// navigateur, puis envoyé à son compte au retour du réseau. store = { get(clé), set(clé, valeur) }.
export const MAX_RUNS = 40;
// pas de réponse du serveur (réseau coupé, hébergement indisponible), à distinguer d'un refus
export const isOffline = e => !e?.status || [502, 503, 504].includes(e.status);

export function createOutbox(store) {
  const key = uid => "ll.outbox." + uid;
  const load = uid => { const b = store.get(key(uid)) || {}; return { patch: b.patch && typeof b.patch === "object" ? b.patch : null, runs: Array.isArray(b.runs) ? b.runs : [] }; };
  const save = (uid, b) => store.set(key(uid), b.patch || b.runs.length ? b : null);
  let busy = false;
  return {
    size: uid => { const b = load(uid); return b.runs.length + (b.patch ? 1 : 0); },
    addPatch(uid, patch) { const b = load(uid); save(uid, { ...b, patch: { ...b.patch, ...patch } }); },
    addRun(uid, run) { const b = load(uid); save(uid, { ...b, runs: [...b.runs, run].slice(-MAX_RUNS) }); },
    clear: uid => store.set(key(uid), null),
    // send(type, contenu) → promesse. Renvoie { sent, left, wait } ; wait = délai conseillé avant un nouvel essai (ms)
    async flush(uid, send) {
      if (busy) return { sent: 0, left: this.size(uid), wait: 5000 }; busy = true; let sent = 0;
      // réseau ou limite de débit : on réessaie plus tard ; session expirée (401) : tout est gardé pour la prochaine connexion ;
      // autre refus : définitif, on n'insiste pas
      const stop = e => { if (e.status === 401) throw e; return isOffline(e) ? 30000 : e.status === 429 ? 10 * 60000 : 0; };
      try {
        const { patch } = load(uid);
        if (patch) {
          save(uid, { ...load(uid), patch: null });
          const back = () => { const b = load(uid); save(uid, { ...b, patch: { ...patch, ...b.patch } }); };
          try { await send("patch", patch); sent++; } catch (e) { if (e.status === 401) back(); const wait = stop(e); if (wait) { back(); return { sent, left: this.size(uid), wait }; } }
        }
        for (let run; (run = load(uid).runs[0]);) {
          try { await send(run.kind, run); sent++; } catch (e) { const wait = stop(e); if (wait) return { sent, left: this.size(uid), wait }; }
          const b = load(uid); save(uid, { ...b, runs: b.runs.slice(1) });
        }
        return { sent, left: this.size(uid), wait: 0 };
      } finally { busy = false; }
    },
  };
}
