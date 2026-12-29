// Boîte d'envoi : tout ce qu'un joueur connecté change ou joue passe par ici, puis part vers son compte ; sans réseau, tout
// attend dans le navigateur. store = { get(clé), set(clé, valeur) }.
export const MAX_RUNS = 40;
// pas de réponse du serveur (réseau coupé, hébergement indisponible), à distinguer d'un refus
export const isOffline = e => !e?.status || [502, 503, 504].includes(e.status);
// réseau ou limite de débit : on réessaie plus tard (délai en ms) ; session expirée (401) : tout est gardé pour la prochaine
// connexion ; autre refus : définitif, on n'insiste pas
const pause = e => { if (e.status === 401) throw e; return isOffline(e) ? 30000 : e.status === 429 ? 10 * 60000 : 0; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function createOutbox(store) {
  const key = uid => "ll.outbox." + uid;
  const load = uid => { const b = store.get(key(uid)) || {}; return { patch: b.patch && typeof b.patch === "object" ? b.patch : null, runs: Array.isArray(b.runs) ? b.runs : [] }; };
  const save = (uid, b) => { const patch = b.patch && Object.keys(b.patch).length ? b.patch : null; store.set(key(uid), patch || b.runs.length ? { patch, runs: b.runs } : null); };
  let busy = false, line = Promise.resolve();
  const box = {
    size: uid => { const b = load(uid); return b.runs.length + (b.patch ? 1 : 0); },
    hasPatch: uid => !!load(uid).patch,
    addPatch(uid, patch) { const b = load(uid); save(uid, { ...b, patch: { ...b.patch, ...patch } }); },
    addRun(uid, run) { const b = load(uid); save(uid, { ...b, runs: [...b.runs, run].slice(-MAX_RUNS) }); },
    clear: uid => store.set(key(uid), null),
    // Modifications du compte : un seul envoi à la fois, dans l'ordre, toujours avec la dernière valeur. Une ancienne valeur
    // ne peut donc jamais arriver après une plus récente. Les préparations (builds) attendent les matchs qui les débloquent.
    flushPatch(uid, send) {
      const job = line.then(async () => {
        const { patch, runs } = load(uid), body = Object.fromEntries(Object.entries(patch || {}).filter(([k]) => k !== "builds" || !runs.length));
        if (!Object.keys(body).length) return { sent: 0, wait: 0 };
        let sent = 1; try { await send("patch", body); } catch (e) { const wait = pause(e); if (wait) return { sent: 0, wait }; sent = 0; }
        const b = load(uid); save(uid, { ...b, patch: Object.fromEntries(Object.entries(b.patch || {}).filter(([k, v]) => !(k in body) || !same(v, body[k]))) }); // changé entre-temps : reste à envoyer
        return { sent, wait: 0 };
      });
      line = job.catch(() => {}); return job;
    },
    // send(type, contenu) → promesse. Renvoie { sent, left, wait } ; wait = délai conseillé avant un nouvel essai (ms)
    async flush(uid, send) {
      if (busy) return { sent: 0, left: box.size(uid), wait: 5000 }; busy = true; let sent = 0;
      const end = wait => ({ sent, left: box.size(uid), wait });
      try {
        let r = await box.flushPatch(uid, send); sent += r.sent; if (r.wait) return end(r.wait);
        for (let run; (run = load(uid).runs[0]);) {
          try { await send(run.kind, run); sent++; } catch (e) { const wait = pause(e); if (wait) return end(wait); }
          const b = load(uid); save(uid, { ...b, runs: b.runs.slice(1) });
        }
        r = await box.flushPatch(uid, send); sent += r.sent; return end(r.wait);
      } finally { busy = false; }
    },
  };
  return box;
}
