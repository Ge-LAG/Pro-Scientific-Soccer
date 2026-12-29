// Jeu sans réseau, côté page : enregistre le service worker (version construite seulement), signale quand la copie
// locale est prête et quand une nouvelle version attend.
import { useSyncExternalStore } from "react";

let state = { ready: false, update: false, supported: typeof navigator !== "undefined" && "serviceWorker" in navigator }, waiting = null, asked = false;
const subs = new Set(), set = p => { state = { ...state, ...p }; for (const f of subs) f(); };
export const usePwa = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state);

// quelle version ce service worker contient-il ? (nom du script principal)
const entryOf = w => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = e => r(e.data); setTimeout(() => r(null), 3000); w.postMessage("entry", [c.port2]); });

export function applyUpdate() { if (!waiting) return location.reload(); asked = true; waiting.postMessage("skip"); }

export function startPwa() {
  if (!import.meta.env.PROD || !state.supported) return;
  const sw = navigator.serviceWorker;
  sw.addEventListener("controllerchange", () => { if (asked) { asked = false; location.reload(); } });
  const run = async () => {
    const reg = await sw.register("/sw.js").catch(() => null); if (!reg) return set({ supported: false });
    const look = async () => {
      if (reg.active) set({ ready: true }); const w = reg.waiting; if (!w || !sw.controller) return;
      const entry = await entryOf(w);
      if (entry && [...document.scripts].some(s => s.src.endsWith(entry))) w.postMessage("skip"); // la page affiche déjà cette version
      else { waiting = w; set({ update: true }); }
    };
    const track = w => w?.addEventListener("statechange", look); track(reg.installing); track(reg.waiting);
    reg.addEventListener("updatefound", () => track(reg.installing)); look();
    const check = () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => {}); };
    document.addEventListener("visibilitychange", check); setInterval(check, 30 * 60 * 1000);
  };
  if (document.readyState === "complete") run(); else window.addEventListener("load", run, { once: true }); // après l'affichage, pour ne pas ralentir la première visite
}
