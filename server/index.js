// Serveur Pro Scientific Soccer : fichiers statiques (dist/), API REST (/api) et temps réel WebSocket (/ws) sur un seul port.
// Conçu pour Hostinger (application Node.js) ou un VPS derrière un proxy.
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { brotliCompress, gzip, constants as Z } from "node:zlib";
import { promisify } from "node:util";
import { WebSocketServer } from "ws";
import { openDb, publicUser } from "./db.js";
import { createAuth } from "./auth.js";
import { createApi, reportResults, clientIp, relayShape } from "./api.js";
import { Lobby } from "../shared/lobby.js";
import { BRAND } from "../shared/brand.js";
import { masteryLevel } from "../shared/data/builds.js";

const PACK = { br: b => promisify(brotliCompress)(b, { params: { [Z.BROTLI_PARAM_QUALITY]: 6, [Z.BROTLI_PARAM_SIZE_HINT]: b.length } }), gzip: b => promisify(gzip)(b, { level: 7 }) };
const PACKED = new Set([".html", ".js", ".css", ".json", ".svg", ".webmanifest"]); // les images et polices sont déjà compressées
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
};

// Morceau de fichier demandé par le lecteur audio (« octets 0 à la fin ») : Safari refuse de lire un son si le serveur
// ne sait pas répondre par morceaux. null = envoyer le fichier entier ; false = morceau impossible.
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || "").trim()); if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return m[1] && m[2] && +m[2] < +m[1] ? null : start >= size || (!m[1] && !+m[2]) ? false : [start, end];
}

export async function createServer({ port = 8787, host = "0.0.0.0", dataFile = path.join(ROOT, "data", "lableague.json"), distDir = path.join(ROOT, "dist"), log = console.log, onSuperseded = null } = {}) {
  const db = await openDb(dataFile, { onSuperseded });
  const auth = createAuth(db);
  const lobby = new Lobby({ onResults: entries => reportResults(db, entries) });
  const api = createApi({ db, auth, getRooms: () => lobby.publicRooms(), getOnline: () => lobby.clients.size });

  // Fichiers texte compressés une seule fois (le code du jeu pèse 3 fois moins lourd à télécharger), gardés en mémoire
  const packed = new Map();
  async function pack(file, body, mtime, accept) {
    const enc = body.length > 1024 && PACKED.has(path.extname(file).toLowerCase()) ? (/\bbr\b/.test(accept) ? "br" : /\bgzip\b/.test(accept) ? "gzip" : null) : null; if (!enc) return [body, null];
    const key = enc + ":" + file, hit = packed.get(key); if (hit?.mtime === mtime) return [await hit.data, enc];
    const data = PACK[enc](body); packed.set(key, { mtime, data }); data.catch(() => packed.delete(key)); return [await data, enc];
  }

  async function serveStatic(req, res) {
    const url = new URL(req.url, "http://x");
    let rel = decodeURIComponent(url.pathname);
    if (rel.includes("\0")) { res.writeHead(400).end(); return; }
    let file = path.normalize(path.join(distDir, rel));
    if (file !== distDir && !file.startsWith(distDir + path.sep)) { res.writeHead(403).end(); return; }
    try { const st = await stat(file); if (st.isDirectory()) file = path.join(file, "index.html"); }
    catch {
      // fichier du jeu absent (ancienne version) : vraie erreur 404, jamais la page d'accueil à la place d'un script
      if (/^\/assets\/|\.(js|css|webmanifest|png|webp|svg|woff2|mp3)$/.test(rel)) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }).end("Fichier introuvable."); return; }
      file = path.join(distDir, "index.html"); // application monopage
    }
    try {
      const mtime = (await stat(file)).mtimeMs, [body, enc] = await pack(file, await readFile(file), mtime, String(req.headers["accept-encoding"] || ""));
      const ext = path.extname(file).toLowerCase();
      const immutable = file.includes(`${path.sep}assets${path.sep}`);
      const hsts = req.headers["x-forwarded-proto"] === "https" ? { "strict-transport-security": "max-age=15552000" } : {};
      const media = ext === ".mp3", r = media && req.method === "GET" ? parseRange(req.headers.range, body.length) : null, part = r ? body.subarray(r[0], r[1] + 1) : body;
      if (r === false) { res.writeHead(416, { "content-range": `bytes */${body.length}` }).end(); return; }
      res.writeHead(r ? 206 : 200, { "content-type": MIME[ext] || "application/octet-stream", "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache", vary: "accept-encoding", ...(media ? { "accept-ranges": "bytes" } : {}), ...(r ? { "content-range": `bytes ${r[0]}-${r[1]}/${body.length}` } : {}), ...(enc ? { "content-encoding": enc } : {}), "content-length": part.length, ...SECURITY_HEADERS, ...hsts });
      res.end(req.method === "HEAD" ? undefined : part);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Client non construit : lancez « npm run build ».");
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (await api(req, res)) return;
      if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405).end(); return; }
      await serveStatic(req, res);
    } catch (e) { console.error("[http]", e); if (!res.headersSent) res.writeHead(500).end(); }
  });

  // ── Temps réel ───────────────────────────────────────────
  const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 8 * 1024 });
  let seq = 0;
  // un message diffusé à toute une salle n'est sérialisé qu'une fois
  const jsonCache = new WeakMap();
  const serialize = msg => { let j = jsonCache.get(msg); if (!j) { j = JSON.stringify(msg); jsonCache.set(msg, j); } return j; };
  const perIp = new Map(); const MAX_PER_IP = 8, MAX_TOTAL = 3000;
  wss.on("connection", (ws, req) => {
    // plafonds de connexions (par IP et global)
    const ip = clientIp(req);
    if ((perIp.get(ip) || 0) >= MAX_PER_IP || wss.clients.size > MAX_TOTAL) { ws.close(1013, "busy"); return; }
    perIp.set(ip, (perIp.get(ip) || 0) + 1);
    ws.on("close", () => { const n = (perIp.get(ip) || 1) - 1; if (n <= 0) perIp.delete(ip); else perIp.set(ip, n); });
    const id = "c" + (++seq).toString(36) + randomBytes(3).toString("hex");
    let client = null; ws.isAlive = true;
    let bucket = 90, last = Date.now(); // limitation : ~60 messages/s en régime, rafale de 90
    ws.on("pong", () => { ws.isAlive = true; });
    const send = msg => { if (ws.readyState === 1) ws.send(serialize(msg)); };
    ws.on("message", async raw => {
      const now = Date.now(); bucket = Math.min(90, bucket + (now - last) * 0.06); last = now;
      if (--bucket < 0) return;
      let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (!msg || typeof msg !== "object") return;
      if (!client) {
        if (msg.t !== "hello") return;
        const user = typeof msg.token === "string" ? await Promise.resolve(auth.userFromToken(msg.token)).catch(() => null) : null;
        const guestId = typeof msg.guestId === "string" && /^[a-z0-9]{8,32}$/i.test(msg.guestId) ? msg.guestId : randomBytes(8).toString("hex");
        const guestName = typeof msg.name === "string" ? msg.name.replace(/[^\p{L}\p{N}_\-. ]/gu, "").trim().slice(0, 20) : "";
        client = user
          ? { id, pseudo: user.pseudo, userId: user.id, elo: user.stats?.manager?.elo ?? 1000, club: user.club, send, levelOf: c => masteryLevel(db.getUserById(user.id)?.career?.mastery?.[c] || 0) }
          : { id, pseudo: guestName ? `${guestName} (invité)` : `Invité-${guestId.slice(0, 4).toUpperCase()}`, guestId, send };
        lobby.connect(client);
        send({ t: "welcome", id, pseudo: client.pseudo, guest: !user, guestId: client.guestId || null, user: user ? publicUser(user) : null });
        return;
      }
      try { lobby.handle(id, msg); } catch (e) { console.error("[ws]", e); }
    });
    ws.on("close", () => { if (client) try { lobby.disconnect(id); } catch (e) { console.error("[ws] fermeture", e); } });
    ws.on("error", () => {});
  });
  const heartbeat = setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 20000);
  heartbeat.unref();

  await new Promise(r => server.listen(port, host, r));
  const address = server.address();
  log(`${BRAND.name} en ligne sur http://${host === "0.0.0.0" ? "localhost" : host}:${address?.port ?? port}`); // certains hébergeurs remplacent le port par une liaison interne

  async function close() {
    clearInterval(heartbeat); lobby.shutdown();
    for (const ws of wss.clients) ws.terminate();
    await new Promise(r => wss.close(r));
    await new Promise(r => server.close(r));
    api.close?.();
    await db.close();
  }
  return { server, port: address?.port ?? port, lobby, db, close };
}

// Lancement réel (npm start, ou app.cjs chez un hébergeur qui charge lui-même l'application)
export async function start() {
  process.on("uncaughtException", e => console.error("[fatal évité]", e));
  process.on("unhandledRejection", e => console.error("[promesse rejetée]", e));
  const asked = process.env.PORT || "8787", port = /^\d+$/.test(asked) ? Number(asked) : asked;
  const dataFile = process.env.DATA_FILE || path.join(process.env.DATA_DIR || path.join(ROOT, "data"), "lableague.json");
  let app = null; const stop = async why => { console.log(`${why} : arrêt propre…`); await app?.close(); process.exit(0); };
  app = await createServer({ port, host: process.env.HOST || "0.0.0.0", dataFile, onSuperseded: () => setImmediate(stop, "Une version plus récente a pris le relais") });
  // aide au réglage de TRUST_PROXY : combien de relais devant l'application ? (aucune adresse n'est écrite dans le journal)
  app.server.once("request", req => console.log(`Relais dans X-Forwarded-For : ${relayShape(req.headers["x-forwarded-for"])} ; TRUST_PROXY=${process.env.TRUST_PROXY ?? "1"}`));
  process.on("SIGINT", () => stop("SIGINT"));
  process.on("SIGTERM", () => stop("SIGTERM"));
  return app;
}

// Lancement direct : node server/index.js
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) start().catch(e => { console.error(e); process.exit(1); });
