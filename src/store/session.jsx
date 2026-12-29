// Session joueur : compte (pseudo + mot de passe, jeton), club, préférences, connexion de jeu active.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createLocalConnection, createWsConnection } from "../net/connection.js";
import { cleanCareer, cleanSoloEntry, hasProgress } from "../../shared/career.js";
import { applySoloResult, applyDrillResult, defaultStats } from "../../shared/progression.js";
import { masteryLevel, sanitizeBuild } from "../../shared/data/builds.js";
import { createOutbox, isOffline } from "../net/outbox.js";
import { withAudioDefaults } from "../audio/settings.js";
import { useAudioSettingsSync } from "../audio/lazy.js";
import { DEFAULT_AUDIO } from "../audio/mix.js";

const SessionCtx = createContext(null);
const ls = {
  get: (k, d = null) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
};

const outbox = createOutbox(ls); // actions faites sans réseau par un joueur connecté
export const DEFAULT_CLUB = { name: "Labo Alpha", colors: ["#00f0ff", "#0a0a12"], crest: "🧬", formation: "2-2", strategy: "equilibre" };
export const DEFAULT_SETTINGS = { volume: 0.7, quality: "auto", adaptiveQuality: true, sensitivity: 1, invertY: false, camera: "near", showHelp: true, voice: true, hints: true,
  // son : volume par famille, sourdine, commentaire et sous-titres, voix des joueurs (off | few | all)
  muted: false, muteWhenHidden: true, reducedAudio: null, audio: { ...DEFAULT_AUDIO }, subtitles: true, voiceRate: 1.1, voiceFr: null, voiceEn: null, barks: "few" };

async function api(path, { method = "GET", body, token } = {}) {
  const r = await fetch(path, { method, headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await r.json(); } catch { /* réponse vide */ }
  if (!r.ok) { const e = new Error(data?.error || "NETWORK"); e.code = data?.error || "NETWORK"; e.status = r.status; throw e; }
  return data;
}

// envoi d'un élément de la boîte d'envoi vers le compte
const sendTo = token => (kind, x) => (kind === "patch" ? api("/api/me", { method: "PATCH", token, body: x }) : api("/api/me/" + kind, { method: "POST", token, body: kind === "solo" ? { entry: x.entry } : { id: x.id, score: x.score } }));

// Progression d'un invité : même forme et mêmes règles qu'un compte, gardée dans le navigateur (reprise à la création du compte)
const loadGuest = () => { const g = ls.get("ll.guest") || {}; return { xp: Number.isFinite(g.xp) ? Math.max(0, Math.min(1e6, g.xp)) : 0, achievements: Array.isArray(g.achievements) ? g.achievements.filter(x => typeof x === "string") : [], stats: defaultStats(), history: Array.isArray(g.history) ? g.history.slice(0, 30) : [], career: cleanCareer(g.career) }; };

export function SessionProvider({ children }) {
  const [token, setToken] = useState(() => ls.get("ll.token"));
  // dernier état connu du compte : gardé pour jouer sans réseau
  const [user, setUserState] = useState(() => (ls.get("ll.token") ? ls.get("ll.user") : null)); const userRef = useRef(user);
  const setUser = useCallback(u => { userRef.current = typeof u === "function" ? u(userRef.current) : u; ls.set("ll.user", userRef.current); setUserState(userRef.current); }, []);
  const [club, setClubState] = useState(() => ls.get("ll.club", DEFAULT_CLUB));
  const [settings, setSettingsState] = useState(() => withAudioDefaults(ls.get("ll.settings", {}), DEFAULT_SETTINGS));
  const [guestName, setGuestNameState] = useState(() => ls.get("ll.guestName", ""));
  // personnalisation de SES scientifiques : apparence (visible de tous) et 2 power-ups emportés
  const [looks, setLooksState] = useState(() => ls.get("ll.looks", {}));
  const [loadouts, setLoadoutsState] = useState(() => ls.get("ll.loadouts", {}));
  // répartition des points de caractéristiques de chaque scientifique (budget identique pour tous)
  const [statAlloc, setStatAllocState] = useState(() => ls.get("ll.statAlloc", {}));
  const [guest, setGuest] = useState(loadGuest);
  // carrière affichée et utilisée en match : celle du compte, sinon celle de l'invité
  const career = useMemo(() => (user ? cleanCareer(user.career) : guest.career), [user, guest]);
  const careerRef = useRef(career); careerRef.current = career;
  const profileRef = useRef({ looks, loadouts, statAlloc }); // toujours à jour (modifié par les setters, hors rendu)
  const [serverUp, setServerUp] = useState(null);
  const [conn, setConn] = useState(null);
  const connRef = useRef(null);

  const [online, setOnline] = useState(null);
  useEffect(() => {
    const f = () => api("/api/health").then(h => { setServerUp(true); setOnline(h.online ?? null); }, () => setServerUp(false));
    const off = () => setServerUp(false); window.addEventListener("online", f); window.addEventListener("offline", off);
    f(); const h = setInterval(f, 30000); return () => { clearInterval(h); window.removeEventListener("online", f); window.removeEventListener("offline", off); };
  }, []);
  // compte : envoie d'abord ce qui a été fait sans réseau, puis relit l'état du serveur (qui fait foi)
  const synced = useRef(null), retry = useRef(null), syncing = useRef(null);
  const syncAccount = useCallback(async tk => {
    if (syncing.current === tk) return; syncing.current = tk; clearTimeout(retry.current); const uid = userRef.current?.id; let wait = 0;
    const again = ms => { if (tokenRef.current === tk) retry.current = setTimeout(() => syncAccount(tk), ms); };
    try {
      if (uid && outbox.size(uid)) ({ wait } = await outbox.flush(uid, sendTo(tk)));
      if (tokenRef.current !== tk) return; if (wait) return again(wait);
      const d = await api("/api/me", { token: tk }); if (tokenRef.current !== tk) return;
      if (outbox.hasPatch(d.user.id)) return again(1000); // un choix vient d'être fait : l'envoyer avant de relire le compte, sinon il serait annulé à l'écran
      synced.current = tk; setUser(d.user); if (d.user.club) setClubState(c => ({ ...c, ...d.user.club })); adoptProfile(d.user, tk);
    } catch (e) { if (e.status === 401 && tokenRef.current === tk) { setToken(null); ls.set("ll.token", null); } else again(30000); }
    finally { syncing.current = null; }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tokenRef = useRef(token); tokenRef.current = token;
  useEffect(() => { if (!token) { setUser(null); return; } syncAccount(token); return () => clearTimeout(retry.current); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (serverUp && token && (synced.current !== token || (userRef.current && outbox.size(userRef.current.id)))) syncAccount(token); }, [serverUp]); // eslint-disable-line react-hooks/exhaustive-deps
  // modification du compte : notée tout de suite, envoyée après `delay` ms de calme ; gardée si le réseau manque
  const patchTimer = useRef(null);
  const patchMe = useCallback((body, delay = 0) => {
    const uid = userRef.current?.id, tk = tokenRef.current; if (!tk) return;
    if (!uid) { api("/api/me", { method: "PATCH", token: tk, body }).catch(() => {}); return; }
    outbox.addPatch(uid, body); clearTimeout(patchTimer.current);
    patchTimer.current = setTimeout(() => {
      if (userRef.current?.id !== uid || tokenRef.current !== tk) return; // compte quitté : partira à la prochaine connexion
      outbox.flushPatch(uid, sendTo(tk)).then(({ wait }) => { if (!wait || tokenRef.current !== tk) return; clearTimeout(retry.current); retry.current = setTimeout(() => syncAccount(tk), wait); }, () => {});
    }, delay);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (pseudo, password, register = false) => {
    const d = await api(register ? "/api/auth/register" : "/api/auth/login", { method: "POST", body: { pseudo, password } });
    dropConn(); ls.set("ll.token", d.token); setToken(d.token); setUser(d.user); adoptProfile(d.user, d.token);
    // nouveau compte : la progression faite en invité est reprise (plafonnée par le serveur), puis l'invité repart de zéro
    if (register) { const g = loadGuest(); if (hasProgress(g.career) || g.xp > 0) api("/api/me/import", { method: "POST", token: d.token, body: { career: g.career, xp: g.xp } }).then(r => { setUser(r.user); ls.set("ll.guest", null); setGuest(loadGuest()); }).catch(() => {}); }
    if (d.user.club) setClubState(c => ({ ...c, ...d.user.club }));
    else api("/api/me", { method: "PATCH", token: d.token, body: { club: toServerClub(ls.get("ll.club", DEFAULT_CLUB)) } }).catch(() => {});
    return d.user;
  }, []);
  const logout = useCallback(async () => { if (userRef.current && token) await outbox.flushPatch(userRef.current.id, sendTo(token)).catch(() => {}); try { await api("/api/auth/logout", { method: "POST", token }); } catch { /* hors ligne */ } ls.set("ll.token", null); setToken(null); setUser(null); dropConn(); }, [token]);
  const deleteAccount = useCallback(async password => { await api("/api/me", { method: "DELETE", token, body: { password } }); if (userRef.current) outbox.clear(userRef.current.id); ls.set("ll.token", null); setToken(null); setUser(null); dropConn(); }, [token]);
  const changePassword = useCallback(async (oldPassword, newPassword) => { const d = await api("/api/me/password", { method: "POST", token, body: { oldPassword, newPassword } }); if (d?.token) { ls.set("ll.token", d.token); setToken(d.token); } return d; }, [token]);
  const refreshUser = useCallback(() => token && api("/api/me", { token }).then(d => setUser(d.user)).catch(() => {}), [token]);

  const setClub = useCallback(c => { setClubState(c); ls.set("ll.club", c); if (token) patchMe({ club: toServerClub(c) }); }, [token]);
  // réglages : enregistrés dans le navigateur, et sur le compte (retrouvés sur un autre appareil)
  const setSettings = useCallback(patch => setSettingsState(s => {
    const n = { ...s, ...patch }; ls.set("ll.settings", n); if (token) patchMe({ settings: n }, 900);
    return n;
  }), [token]);
  useAudioSettingsSync(settings, setSettings); // réglages → moteur audio (chargé à la demande, démarré au premier geste)
  const setGuestName = useCallback(n => { setGuestNameState(n); ls.set("ll.guestName", n); }, []);

  // profil du compte : le serveur fait foi s'il a des données, sinon on y envoie les préférences locales
  function adoptProfile(u, tk) {
    const hasLooks = u.looks && Object.keys(u.looks).length, hasLo = u.loadouts && Object.keys(u.loadouts).length, hasSt = u.statAlloc && Object.keys(u.statAlloc).length; // (u.stats = progression, à ne pas confondre)
    const known = u.settings && typeof u.settings === "object" ? Object.fromEntries(Object.entries(u.settings).filter(([k]) => k !== "quality" && k !== "adaptiveQuality")) : {}; // la qualité graphique dépend de l'appareil
    if (Object.keys(known).length) setSettingsState(s => { const n = withAudioDefaults({ ...s, ...known }, DEFAULT_SETTINGS); ls.set("ll.settings", n); return n; });
    const body = {}; if (!hasLooks && Object.keys(profileRef.current.looks).length) body.looks = profileRef.current.looks; if (!hasLo && Object.keys(profileRef.current.loadouts).length) body.loadouts = profileRef.current.loadouts;
    if (!hasSt && Object.keys(profileRef.current.statAlloc || {}).length) body.statAlloc = profileRef.current.statAlloc;
    if (hasSt) { profileRef.current = { ...profileRef.current, statAlloc: u.statAlloc }; setStatAllocState(u.statAlloc); ls.set("ll.statAlloc", u.statAlloc); }
    if (hasLooks) { profileRef.current = { ...profileRef.current, looks: u.looks }; setLooksState(u.looks); ls.set("ll.looks", u.looks); }
    if (hasLo) { profileRef.current = { ...profileRef.current, loadouts: u.loadouts }; setLoadoutsState(u.loadouts); ls.set("ll.loadouts", u.loadouts); }
    if (Object.keys(body).length) api("/api/me", { method: "PATCH", token: tk, body }).catch(() => {});
    if (hasLooks || hasLo || hasSt) connRef.current?.send({ t: "profile", ...profileRef.current, builds: careerRef.current.builds }); // connexion déjà ouverte
  }
  // envoi différé (dernier état gagnant) : connexion de jeu après 300 ms de calme, compte après 800 ms
  const wsTimer = useRef(null);
  const pushProfile = useCallback(() => {
    clearTimeout(wsTimer.current);
    wsTimer.current = setTimeout(() => connRef.current?.send({ t: "profile", ...profileRef.current, builds: careerRef.current.builds }), 300);
    if (token) patchMe(profileRef.current, 800);
  }, [token]);
  const setLook = useCallback((charId, look) => {
    const n = { ...profileRef.current.looks }; if (look) n[charId] = look; else delete n[charId];
    profileRef.current = { ...profileRef.current, looks: n };
    setLooksState(n); ls.set("ll.looks", n); pushProfile();
  }, [pushProfile]);
  const setCharStats = useCallback((charId, st) => {
    const n = { ...(profileRef.current.statAlloc || {}) }; if (st) n[charId] = st; else delete n[charId];
    profileRef.current = { ...profileRef.current, statAlloc: n };
    setStatAllocState(n); ls.set("ll.statAlloc", n); pushProfile();
  }, [pushProfile]);
  const setLoadout = useCallback((charId, ids) => {
    const n = { ...profileRef.current.loadouts, [charId]: ids };
    profileRef.current = { ...profileRef.current, loadouts: n };
    setLoadoutsState(n); ls.set("ll.loadouts", n); pushProfile();
  }, [pushProfile]);
  // ── Carrière : préparation d'un scientifique, matchs solo, ateliers ──
  const profileMsg = () => ({ t: "profile", ...profileRef.current, builds: careerRef.current.builds });
  const saveGuest = g => { ls.set("ll.guest", { xp: g.xp, achievements: g.achievements, history: g.history, career: g.career }); setGuest(g); return g; };
  const setBuild = useCallback((charId, patch) => {
    const c = careerRef.current, b = sanitizeBuild({ ...c.builds[charId], ...patch }, masteryLevel(c.mastery[charId] || 0)); const builds = { ...c.builds, [charId]: b };
    careerRef.current = { ...c, builds };
    if (token) { setUser(u => (u ? { ...u, career: { ...u.career, builds } } : u)); patchMe({ builds }, 500); }
    else { const g = loadGuest(); g.career.builds = builds; saveGuest(g); }
    connRef.current?.send({ ...profileMsg(), builds }); return b;
  }, [token]);
  // sans réseau : la récompense est calculée ici avec les mêmes règles, et le résultat attend dans la boîte d'envoi
  const later = (run, apply) => { const u = structuredClone(userRef.current), r = apply(u); if (!r) return null; outbox.addRun(u.id, run); setUser(u); setServerUp(false); return { ...r, queued: true }; };
  // renvoie la récompense (XP, maîtrise, missions, succès)
  const reportSolo = useCallback(async entry => {
    if (token) {
      try { const r = await api("/api/me/solo", { method: "POST", token, body: { entry } }); setUser(r.user); return r; }
      catch (e) { const c = cleanSoloEntry(entry); if (!isOffline(e) || !userRef.current || !c) throw e; return later({ kind: "solo", entry }, u => applySoloResult(u, c)); }
    }
    const g = loadGuest(), e = cleanSoloEntry(entry); if (!e) return null; const r = applySoloResult(g, e); saveGuest(g); return { ...r, guest: true };
  }, [token]);
  const reportDrill = useCallback(async (id, score) => {
    if (token) {
      try { const r = await api("/api/me/drill", { method: "POST", token, body: { id, score } }); setUser(r.user); return r; }
      catch (e) { if (!isOffline(e) || !userRef.current) throw e; return later({ kind: "drill", id, score }, u => applyDrillResult(u, id, score)); }
    }
    const g = loadGuest(), r = applyDrillResult(g, id, score); if (r) saveGuest(g); return r && { ...r, guest: true };
  }, [token]);
  const saveLang = useCallback(lang => { if (token) patchMe({ lang }); }, [token]);

  function dropConn() { connRef.current?.close(); connRef.current = null; setConn(null); }
  // Connexion de jeu : locale (solo) ou en ligne ; une seule active à la fois.
  const openConnection = useCallback(kind => {
    const cur = connRef.current;
    if (cur && cur.kind === kind && cur.status !== "closed") return cur;
    cur?.close();
    const pseudo = user?.pseudo || guestName || "Manager";
    const getProfile = () => ({ ...profileRef.current, builds: careerRef.current.builds, ...(!user && club ? { club } : {}) });
    const levelOf = id => masteryLevel(careerRef.current.mastery[id] || 0);
    const c = kind === "local" ? createLocalConnection({ pseudo, club, getProfile, levelOf }) : createWsConnection({ token, guestId: readGuestId(), name: guestName, getProfile });
    connRef.current = c; setConn(c);
    return c;
  }, [user, guestName, club, token]);

  const value = useMemo(() => ({ token, user, club, settings, guestName, serverUp, online, conn, looks, loadouts, statAlloc, setLook, setLoadout, setCharStats, login, logout, deleteAccount, changePassword, refreshUser, career, guest, setBuild, reportSolo, reportDrill, setClub, setSettings, setGuestName, saveLang, openConnection, closeConnection: dropConn, api: (p, o = {}) => api(p, { ...o, token }) }),
    [career, guest, setBuild, reportSolo, reportDrill, token, user, club, settings, guestName, serverUp, online, conn, looks, loadouts, statAlloc, setLook, setLoadout, setCharStats, login, logout, deleteAccount, changePassword, refreshUser, setClub, setSettings, setGuestName, saveLang, openConnection]);
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

function readGuestId() { try { return localStorage.getItem("ll.guestId"); } catch { return null; } }
function toServerClub(c) { return { name: c.name, colors: c.colors, crest: c.crest, formation: c.formation, strategy: c.strategy, squad: [] }; }

export const useSession = () => useContext(SessionCtx);

// Abonnement aux messages de la connexion active.
export function useConnMessages(conn, handler) {
  const ref = useRef(handler); ref.current = handler;
  useEffect(() => (conn ? conn.subscribe(m => ref.current(m)) : undefined), [conn]);
}
