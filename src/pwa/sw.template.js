// Service worker de Pro Scientific Soccer : petit programme que le navigateur garde à côté du site. Il conserve une copie
// du jeu sur l'appareil et la sert quand le réseau manque. La liste des fichiers est écrite au build
// (scripts/pwa-plugin.mjs) ; ce modèle n'est jamais chargé tel quel.
const VERSION = "__VERSION__", ENTRY = "__ENTRY__", FILES = __FILES__, LAZY = new Set(__LAZY__);
const PREFIX = "lab-league-", CACHE = PREFIX + VERSION, LIST = new Set(FILES);
const PAGE_TIMEOUT = 4000; // réseau très lent : au-delà, la page gardée sur l'appareil est affichée

async function store(cache, path, older) {
  if (await cache.match(path)) return;
  // fichiers au nom unique (/assets/) : inutile de retélécharger ceux de la version précédente
  if (path.startsWith("/assets/")) for (const o of older) { const hit = await o.match(path, { ignoreVary: true }); if (hit) return cache.put(path, hit); }
  const r = await fetch(path, { cache: LAZY.has(path) ? "force-cache" : "no-cache" }), html = (r.headers.get("content-type") || "").includes("text/html");
  if (!r.ok || r.redirected || html !== (path === "/")) throw new Error("fichier indisponible : " + path); // jamais une page d'erreur à la place d'un fichier
  await cache.put(path, r);
}

self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), older = await Promise.all((await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.open(k)));
  const todo = [...FILES]; await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) await store(cache, todo.shift(), older); }));
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("message", e => {
  if (e.data === "skip") self.skipWaiting(); // le joueur a accepté la nouvelle version
  if (e.data === "entry") e.ports[0]?.postMessage(ENTRY);
});

const local = path => caches.open(CACHE).then(c => c.match(path, { ignoreVary: true }));
async function page(req) { // la page : réseau d'abord (dernière version), copie locale sinon
  const saved = await local("/"); if (!saved) return fetch(req);
  let timer; const late = new Promise(r => { timer = setTimeout(() => r(null), PAGE_TIMEOUT); });
  try { const r = await Promise.race([fetch(req), late]); return r && r.ok ? r : saved; } catch { return saved; } finally { clearTimeout(timer); }
}

// les lecteurs audio demandent un morceau du fichier : on le découpe dans la copie locale
async function ranged(req, res) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") || ""); if (!m || !res) return res;
  const b = await res.arrayBuffer(), from = +m[1], to = m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1; if (from >= b.byteLength) return new Response(null, { status: 416, headers: { "content-range": `bytes */${b.byteLength}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { "content-type": res.headers.get("content-type") || "application/octet-stream", "content-range": `bytes ${from}-${to}/${b.byteLength}`, "content-length": String(to - from + 1), "accept-ranges": "bytes" } });
}
// musique : lue en direct la première fois, puis copiée sur l'appareil pour les fois suivantes (même sans réseau)
async function music(e, path) {
  const hit = await local(path); if (hit) return ranged(e.request, hit);
  if (!keeping.has(path)) { keeping.add(path); e.waitUntil(new Promise(r => setTimeout(r, 8000)).then(() => caches.open(CACHE)).then(c => store(c, path, [])).catch(() => keeping.delete(path))); }
  return fetch(e.request);
}
const keeping = new Set();

self.addEventListener("fetch", e => {
  const { request: req } = e, url = new URL(req.url);
  // comptes, classements et parties en ligne : jamais en cache
  if (req.method !== "GET" || url.origin !== self.location.origin || /^\/(api|ws)(\/|$)/.test(url.pathname)) return;
  if (req.mode === "navigate") return e.respondWith(page(req));
  if (LAZY.has(url.pathname)) return e.respondWith(music(e, url.pathname));
  if (LIST.has(url.pathname)) e.respondWith(local(url.pathname).then(r => (r ? ranged(req, r) : fetch(req))));
});
