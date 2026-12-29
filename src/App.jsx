import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { I18nProvider, useI18n, LANGS } from "./i18n/index.jsx";
import { SessionProvider, useSession } from "./store/session.jsx";
import { ToastProvider, Spinner, Icon } from "./ui/components.jsx";
import { useUiSounds } from "./ui/uiSounds.js";
import Logo from "./ui/Logo.jsx";
import { BRAND, footerParams } from "../shared/brand.js";
import { GameProvider, useGame } from "./game/GameProvider.jsx";
import Home from "./pages/Home.jsx";
import Roster from "./pages/Roster.jsx";
import PlayerDetail from "./pages/PlayerDetail.jsx";
import PowerUps from "./pages/PowerUps.jsx";
import Club from "./pages/Club.jsx";
import Account from "./pages/Account.jsx";
import Profile from "./pages/Profile.jsx";
import Leaderboard from "./pages/Leaderboard.jsx";
import Help from "./pages/Help.jsx";
import Settings from "./pages/Settings.jsx";
import ManagerHub from "./pages/manager/ManagerHub.jsx";
import ManagerRoomPage from "./pages/manager/ManagerRoomPage.jsx";
import SeasonPage from "./pages/manager/SeasonPage.jsx";
import ArenaHub from "./pages/arena/ArenaHub.jsx";
import Career from "./pages/Career.jsx";
import TrainingHub from "./pages/TrainingHub.jsx";
import { NAV } from "./ui/shell.js";
import { reloadOnChunkError } from "./net/reload.js";
import { startPadNav } from "./ui/padNav.js";
import { UpdateBanner } from "./ui/UpdateBanner.jsx";
// Three.js chargé à la demande ; si les fichiers ont changé (nouvelle version déployée), on recharge la page une fois.
const ArenaRoomPage = lazy(() => import("./pages/arena/ArenaRoomPage.jsx").catch(reloadOnChunkError));
const LookEditor = lazy(() => import("./pages/LookEditor.jsx").catch(reloadOnChunkError));
const Bench = lazy(() => import("./pages/Bench.jsx").catch(reloadOnChunkError));

// Routeur minimal par ancre (#/chemin) : liens partageables, rechargement sûr.
function useHashRoute() {
  const read = () => (location.hash.replace(/^#/, "") || "/");
  const [path, setPath] = useState(read);
  useEffect(() => { const f = () => { setPath(read()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const navigate = useCallback(p => { if (read() !== p) location.hash = p; }, []);
  return [path, navigate];
}

function Shell({ path, navigate }) {
  const { t, lang, setLang } = useI18n();
  const { user, serverUp, settings, setSettings } = useSession();
  const game = useGame();
  const seg = path.split("/").filter(Boolean);
  useEffect(() => { if (seg[0] === "join" && seg[1]) game.join(seg[1].toUpperCase()); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  let page;
  switch (seg[0]) {
    case undefined: page = <Home navigate={navigate} />; break;
    case "roster": page = <Roster navigate={navigate} />; break;
    case "player": page = <PlayerDetail id={seg[1]} navigate={navigate} />; break;
    case "powerups": page = <PowerUps navigate={navigate} />; break;
    case "club": page = <Club navigate={navigate} />; break;
    case "account": page = <Account navigate={navigate} />; break;
    case "profile": page = <Profile navigate={navigate} />; break;
    case "u": page = <Profile pseudo={decodeURIComponent(seg[1] || "")} navigate={navigate} />; break;
    case "leaderboard": page = <Leaderboard navigate={navigate} />; break;
    case "help": page = <Help navigate={navigate} />; break;
    case "settings": page = <Settings navigate={navigate} />; break;
    case "look": page = <Suspense fallback={<Spinner label={t("common.loading")} />}><LookEditor id={seg[1]} tab={seg[2]} navigate={navigate} /></Suspense>; break;
    case "career": page = <Career navigate={navigate} />; break;
    case "training": page = <TrainingHub navigate={navigate} />; break;
    case "bench": page = <Suspense fallback={<Spinner label={t("common.loading")} />}><Bench navigate={navigate} /></Suspense>; break;
    case "manager": page = seg[1] === "play" ? <ManagerRoomPage navigate={navigate} /> : seg[1] === "season" ? <SeasonPage navigate={navigate} /> : <ManagerHub navigate={navigate} />; break;
    case "arena": page = seg[1] === "play" ? <Suspense fallback={<Spinner label={t("common.loading")} />}><ArenaRoomPage navigate={navigate} /></Suspense> : <ArenaHub navigate={navigate} />; break;
    case "join": page = <Spinner label={t("common.joining")} />; break;
    default: page = <Home navigate={navigate} />;
  }
  const fullscreenGame = seg[0] === "arena" && seg[1] === "play" && game.room?.phase === "playing";

  return (
    <div className="app">
      {!path.includes("/play") && <UpdateBanner />}
      {!fullscreenGame && (
        <header className="header">
          <div className="brand" onClick={() => navigate("/")} role="link" tabIndex={0} onKeyDown={e => e.key === "Enter" && navigate("/")} aria-label={BRAND.name + " — " + t("nav.home")}><Logo variant="full" size={42} decorative /><Logo variant="mark" size={40} decorative /></div>
          <nav className="nav" aria-label={t("nav.label")}>{NAV.map(n => <button key={n.to} className={n.match(path) ? "active" : ""} aria-current={n.match(path) ? "page" : undefined} onClick={() => navigate(n.to)}>{t(n.key)}</button>)}</nav>
          <div className="header-right">
            {serverUp === false && <span className="chip off-chip" role="status" title={t("net.offlineNote")}>📴 <span>{t("net.offline")}</span></span>}
            {game.joined && !path.includes("/play") && <button className="btn small magenta" onClick={() => navigate(game.joined.mode === "manager" ? "/manager/play" : "/arena/play")}>● {t("nav.backToMatch")}</button>}
            <select className="select" style={{ width: "auto", padding: "6px 8px", fontSize: 13 }} value={lang} onChange={e => setLang(e.target.value)} aria-label={t("settings.language")}>{LANGS.map(l => <option key={l.id} value={l.id}>{l.id.toUpperCase()}</option>)}</select>
            <button className="btn small ghost" onClick={() => navigate(user ? "/profile" : "/account")}><Icon name="user" /> {user ? user.pseudo : t("nav.login")}</button>
            <button className="btn small ghost icon" data-sound="none" aria-pressed={!settings.muted} onClick={() => setSettings({ muted: !settings.muted })} aria-label={t(settings.muted ? "nav.soundOff" : "nav.soundOn")} title={t(settings.muted ? "nav.soundOff" : "nav.soundOn")}><Icon name={settings.muted ? "mute" : "volume"} /></button>
            <button className="btn small ghost icon" onClick={() => navigate("/settings")} aria-label={t("nav.settings")} title={t("nav.settings")}><Icon name="settings" /></button>
          </div>
        </header>
      )}
      <main className="main">{page}</main>
      {!fullscreenGame && <footer className="footer"><div className="morelinks">{NAV.filter(n => !n.tab).map(n => <button key={n.to} className="linkbtn" onClick={() => navigate(n.to)}><Icon name={n.icon} /> {t(n.key)}</button>)}</div>{t("footer.text", footerParams(lang))}</footer>}
      {!fullscreenGame && <nav className="tabbar" aria-label={t("nav.label")}>{NAV.filter(n => n.tab).map(n => <button key={n.to} className={n.match(path) ? "active" : ""} aria-current={n.match(path) ? "page" : undefined} onClick={() => navigate(n.to)}><i aria-hidden="true"><Icon name={n.icon} /></i>{t(n.key)}</button>)}</nav>}
    </div>
  );
}

function WithGame() {
  const [path, navigate] = useHashRoute();
  useEffect(() => startPadNav(), []); // menus pilotables à la manette
  useUiSounds(); // sons des boutons, un seul écouteur pour toute l'application
  return <GameProvider navigate={navigate}><Shell path={path} navigate={navigate} /></GameProvider>;
}

function LangSync({ children }) {
  return children;
}

export default function App() {
  return (
    <SessionProvider>
      <LangBridge />
    </SessionProvider>
  );
}

// La langue choisie est aussi enregistrée sur le compte (si connecté).
function LangBridge() {
  const { saveLang } = useSession();
  return (
    <I18nProvider onChange={saveLang}>
      <ToastProvider><LangSync><WithGame /></LangSync></ToastProvider>
    </I18nProvider>
  );
}
