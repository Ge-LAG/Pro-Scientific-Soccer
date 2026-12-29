// Match de l'Arène en 3D plein écran : relie la vue 3D (src/three/arenaView.js), la salle (serveur ou locale) et l'habillage (Hud.jsx).
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/index.jsx";
import { useSession, useConnMessages } from "../../store/session.jsx";
import { useGame } from "../../game/GameProvider.jsx";
import { Card, Kicker, Avatar, Seg } from "../../ui/components.jsx";
import { createArenaView } from "../../three/arenaView.js";
import { getPlayer, getPowerUp, narrText, puText } from "../../../shared/data/content.js";
import { CamBar } from "../../ui/CamBar.jsx";
import { useBindings } from "../../ui/bindings.js";
import { useMatchCommentary } from "../../audio/useCommentary.js";
import { Subtitles } from "../../audio/Subtitles.jsx";
import { useMatchCrowd, useMuteKey } from "../../audio/useAudio.js";
import { reducedFxOn } from "../../ui/reducedFx.js";
import { suspendPadNav } from "../../ui/padNav.js";
import { TouchControls, buzz } from "./TouchControls.jsx";
import { EndScreen } from "./EndScreen.jsx";
import { HighlightBar } from "./HighlightBar.jsx";
import { ContextKeys, DrillBug, HelpList, LiveGauges, MiniMap, PlayerPanel, Popups, ScoreBug, SignatureBanner, Training } from "./Hud.jsx";
import "./arena.css";

const FEED_TYPES = new Set(["SAVE", "TACKLE", "POWERUP", "FOUL", "FREEKICK", "PENALTY", "POST", "FIREWALL", "HALFTIME", "SECOND_HALF", "END", "SIG_SAVE"]);
const DONE = { MY_PASS: "pass", SHOT: "shoot", TACKLE: "tackle", POWERUP: "power", GOAL: "score", SKILL: "skill" };
const SHOT_KINDS = new Set(["header", "volley", "bicycle", "chip", "first"]);
const coarse = () => typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
const isFull = () => !!document.fullscreenElement;

export function ArenaGame({ room, init, end, onLeave }) {
  const { t, lang } = useI18n(); const { conn, settings, setSettings } = useSession(); const game = useGame();
  const hostRef = useRef(null); const viewRef = useRef(null);
  const [hud, setHud] = useState(null); const [feed, setFeed] = useState([]); const [banner, setBanner] = useState(null); const [emote, setEmote] = useState(null);
  const [pops, setPops] = useState([]); const [sig, setSig] = useState(null); const [drillScore, setDrillScore] = useState(0); const [tape, setTape] = useState(null); // tape : temps fort affiché
  const [goals, setGoals] = useState({}); // entraînement guidé : objectifs atteints
  // commentaire en direct (voix et sous-titres), sauf dans les ateliers
  const comm = useMatchCommentary({ t, lang, paused: !!room.paused, getSlots: () => slotsRef.current, teams: init.teams });
  const done = k => setGoals(g => (g[k] ? g : { ...g, [k]: true }));
  const slots = room.slots; const mySlot = room.you.slot; const slotsRef = useRef(slots); slotsRef.current = slots;
  const mySlotRef = useRef(mySlot); mySlotRef.current = mySlot;
  const keys = useBindings(); const tr = useRef(t); tr.current = t;
  const isTouch = hud ? hud.device === "touch" : coarse(); // l'affichage suit le dernier appareil utilisé
  const vibrate = keys.controls.vibration;
  const spectator = mySlot == null;
  const [specCam, setSpecCam] = useState(settings.specCam || "auto"); const [follow, setFollow] = useState(-1);
  // liste complète des commandes : F1 (l'écran n'affiche sinon que les touches utiles à l'instant)
  const [helpOn, setHelpOn] = useState(false);
  const [calm, setCalm] = useState(true); useEffect(() => { const h = setTimeout(() => setCalm(false), 14000); return () => clearTimeout(h); }, []); // conseils de départ
  useEffect(() => { const k = e => { if (e.code === "F1") { e.preventDefault(); setHelpOn(v => !v); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);

  // annonce flottante au-dessus d'un joueur
  const pop = (slot, text, color, extra = {}) => {
    const p = viewRef.current?.screenOf(slot, 2.15); if (!p) return; const key = Math.random();
    setPops(l => [...l.slice(-3), { key, text, color, x: Math.max(0.12, Math.min(0.88, p.x)), y: Math.max(0.16, Math.min(0.8, p.y)), ...extra }]); setTimeout(() => setPops(l => l.filter(x => x.key !== key)), 1100);
  };
  const onMine = ev => {
    const T = tr.current, vib = p => buzz(settingsRef.current.controls?.vibration !== false && viewRef.current?.device() === "touch", p);
    if (ev.type === "SHOT") { const kind = SHOT_KINDS.has(ev.kind) ? T("shot." + ev.kind) : null; if (ev.timing === "perfect") { pop(ev.slot, T("shot.perfect"), "#B8FF00", { kind: "big", sub: kind }); vib(40); } else if (kind) pop(ev.slot, kind, "#fff"); }
    else if (ev.type === "SKILL") { if (ev.ok === false) { pop(ev.slot, T("shot.countered"), "#FF3366"); vib(60); } else { pop(ev.slot, T("skill." + (ev.move || "cut")), "#FF7BF2", { kind: ev.combo > 1 ? "big" : "", sub: ev.combo > 1 ? T("hud.combo", { n: ev.combo }) : null }); vib(16); } }
    else if (ev.type === "EUREKA") { pop(ev.slot, "EURÊKA !", "#FFD700", { kind: "big", sub: T("hud.eurekaReady") }); vib([30, 40, 60]); }
    else if (ev.type === "TACKLE" || ev.type === "INTERCEPT") pop(ev.slot, T(ev.type === "TACKLE" ? "shot.won" : "shot.read"), "#00F0FF");
    else if (ev.type === "SIG_TIMING") { pop(ev.slot, T(ev.res === "perfect" ? "shot.sigPerfect" : "shot.sigOk"), ev.res === "perfect" ? "#B8FF00" : "#FFD700", { kind: "big" }); if (ev.res === "perfect") vib([20, 30, 80]); }
    else if (ev.type === "GOAL" && !ev.own) vib([60, 50, 60, 50, 160]);
  };

  useEffect(() => {
    const v = createArenaView(hostRef.current, {
      slots: init.slots, teams: init.teams, mySlot, settings: { ...settings, specCam }, interactive: !spectator,
      highlights: !room.opts.drill, onTape: setTape,
      onInput: m => conn?.send({ t: "a.in", ...m }),
      onSwitch: to => conn?.send({ t: "a.switch", to }),
      onMenu: open => conn?.send({ t: "a.pause", on: open }), // le serveur ne suspend qu'en solo contre les bots
      getRtt: () => conn?.rtt || 0,
      onHud: h => { setHud(h); if (!room.opts.drill) comm.hud(h); const ms = mySlotRef.current; if (h.me) { if (h.players[ms] && (h.players[ms].flags & 1)) done("sprint"); if (h.me.hasBall && h.phase === "play") done("control"); } },
      onEvent: ev => {
        const ms = mySlotRef.current;
        if (ev.slot === ms && DONE[ev.type]) done(DONE[ev.type]);
        if (ev.type === "EMOTE_KEY") { game.send({ t: "emote", e: ["👏", "🔥", "😱", "😂", "GG"][ev.n - 1] }); return; }
        if (ev.local) return;
        if (!room.opts.drill) comm.event(ev);
        if (ev.slot === ms && ms != null) onMine(ev);
        if (ev.type === "DRILL") { setDrillScore(ev.score); pop(ms, `+${ev.add}`, "#B8FF00", { kind: "big" }); }
        if (ev.type === "SIGNATURE") { const s = { charId: slotsRef.current[ev.slot]?.charId, mine: ev.slot === ms, at: Date.now() }; setSig(s); setTimeout(() => setSig(x => (x === s ? null : x)), ev.slot === ms ? 1500 : 1900); }
        if (ev.type === "GOAL") { const b = { ev, at: Date.now() }; setBanner(b); setTimeout(() => setBanner(x => (x === b ? null : x)), room.opts.drill ? 900 : 3000); }
        if (FEED_TYPES.has(ev.type) && !room.opts.drill) setFeed(f => [...f.slice(-2), { ...ev, key: Math.random() }]);
      },
    });
    viewRef.current = v;
    const unlock = () => v.unlockAudio(); window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); v.dispose(); viewRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { viewRef.current?.setSlots(slots); }, [slots]);
  // pause confirmée par la salle : la vue se fige ; reconnexion à un match en pause : menu rouvert
  useEffect(() => { viewRef.current?.setPaused(!!room.paused); if (room.paused) viewRef.current?.setMenu(true); }, [room.paused]);
  // changement de joueur (validé par le serveur) : la vue suit le nouveau joueur contrôlé
  const firstSlot = useRef(mySlot);
  useEffect(() => { viewRef.current?.setMySlot(mySlot); if (mySlot !== firstSlot.current) done("switch"); }, [mySlot]); // eslint-disable-line react-hooks/exhaustive-deps
  const settingsRef = useRef(settings); settingsRef.current = settings;
  useEffect(() => { viewRef.current?.setSettings(settings); }, [settings]);
  useConnMessages(conn, m => {
    if (m.t === "a.snap") viewRef.current?.pushSnapshot(m.s, m.ev);
    if (m.t === "emote") { setEmote(m); setTimeout(() => setEmote(null), 1800); }
  });
  // retirer les entrées du fil au bout de 5 s
  useEffect(() => { const h = setInterval(() => setFeed(f => (f.length ? f.filter(x => Date.now() - (x.shownAt ||= Date.now()) < 5000) : f)), 1000); return () => clearInterval(h); }, []);
  // manette : elle pilote le jeu pendant l'action, et les menus dès qu'un menu est ouvert
  const inMenu = !!hud?.menu || room.phase === "ended";
  useEffect(() => { suspendPadNav(!inMenu); return () => suspendPadNav(false); }, [inMenu]);
  // son : la foule applaudit à la fin puis se tait ; sous le menu de pause, le match s'entend étouffé
  useMatchCrowd(room.phase === "ended"); const muteKey = useMuteKey(), muffled = !!hud?.menu && room.phase !== "ended";
  useEffect(() => { viewRef.current?.setAudioMenu(muffled); }, [muffled]);
  const [full, setFull] = useState(isFull); useEffect(() => { const f = () => setFull(isFull()); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  const toggleFull = () => { if (isFull()) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch?.(() => {}); };

  const nameOf = s => (slots[s]?.human ? slots[s].pseudo : getPlayer(slots[s]?.charId)?.nom) || "?";
  const evText = ev => {
    const p = ev.slot >= 0 ? getPlayer(slots[ev.slot]?.charId) : null;
    if (ev.n) return narrText(ev.n, { joueur: p?.nom || "", pu: ev.pu ? puText(getPowerUp(ev.pu) || p.powerUp, lang).nom : "" }, lang);
    if (ev.type === "SIG_SAVE") return t("ev.sigSave", { name: p?.nom || "" });
    if (ev.type === "FREEKICK") return t("arena.freekickFor", { name: p?.nom || "" });
    if (ev.type === "PENALTY") return t("arena.penaltyFor", { name: p?.nom || "" });
    if (ev.type === "FOUL") return t("arena.foulBy", { name: p?.nom || "" });
    if (ev.type === "GOAL" && ev.own) return t("arena.ownGoal");
    if (ev.type === "FIREWALL") return t("arena.firewall", { name: p?.nom });
    if (ev.type === "POST") return t("ev.post", { name: p?.nom || "" });
    return t("ev." + ({ HALFTIME: "halftime", SECOND_HALF: "secondHalf", END: "end" }[ev.type] || "end"));
  };
  const myChar = mySlot != null ? getPlayer(slots[mySlot].charId) : null;
  const me = hud?.me; const menu = hud?.menu; const ended = room.phase === "ended"; const live = !menu && !ended;
  const T = init.teams; const keeper = mySlot != null && mySlot % 5 === 0;
  // coéquipiers pilotés par un bot : on peut en prendre le contrôle
  const mates = mySlot != null && !room.opts.drill ? slots.filter(s => s.team === slots[mySlot].team) : [];
  const canSwitch = mates.some(s => !s.human && !s.left);
  const one = a => (hud?.usingPad ? keys.padOf(a) : keys.keyOf(a));
  const again = () => { const kind = game.joined?.kind, o = room.opts; onLeave(); if (kind === "local") setTimeout(() => game.create("local", "arena", o.drill ? { drill: o.drill, charId: o.charId } : { botLevel: o.botLevel, halfSeconds: o.halfSeconds, training: o.training, autostart: o.autostart, charId: slots[mySlot]?.charId }), 50); };

  return (
    <div className={"arena-root" + (isTouch ? " is-touch" : "") + (hud?.replay || tape ? " in-replay" : "") + (tape ? " in-tape" : "") + (sig?.mine || (hud?.sg && hud.sg.p === mySlot) ? " in-sig" : "")}>
      <div ref={hostRef} className="arena-view" />
      <div className="hud">
        {hud && <MiniMap hud={hud} slots={slots} teams={T} mySlot={mySlot} />}
        <ScoreBug hud={hud} teams={T} room={room} t={t} />
        {room.opts.drill && <DrillBug room={room} hud={hud} score={drillScore} t={t} lang={lang} />}
        {me && myChar && !ended && <PlayerPanel hud={hud} char={myChar} keys={keys} touch={isTouch} t={t} lang={lang} onPower={a => viewRef.current?.touch.btn.add(a)} />}
        {me && canSwitch && live && !isTouch && (
          <div className="hud-team" role="group" aria-label={t("arena.switchTitle")}>
            {mates.map(s => { const p = getPlayer(s.charId); const cur = s.slot === mySlot; const st = hud?.players?.[s.slot];
              return (
                <button key={s.slot} type="button" tabIndex={-1} className={"hud-mate" + (cur ? " cur" : "") + (s.human && !cur ? " human" : "")} disabled={s.human || s.left} title={s.human && !cur ? `👤 ${s.pseudo}` : s.left ? t("arena.reserved") : cur ? t("arena.youControl") : t("arena.switchTo", { name: p.nom })} onClick={() => viewRef.current?.switchTo(s.slot)} style={{ "--pc": p.color }}>
                  <Avatar player={p} size={32} showNum={false} ring={cur ? "#fff" : undefined} />
                  <span className="hud-mate-bar"><span style={{ width: `${st?.stamina ?? 100}%` }} /></span>
                  {hud?.owner === s.slot && <span className="hud-mate-ball">⚽</span>}
                </button>
              ); })}
          </div>
        )}
        {spectator && !ended && <CamBar mode={specCam} follow={follow} slots={slots} onMode={m => { setSpecCam(m); viewRef.current?.setCam(m); setSettings({ specCam: m }); }} onFollow={s => { setFollow(s); viewRef.current?.setFollow(s); if (s >= 0) setSpecCam("player"); }} onZoom={d => viewRef.current?.zoomCam(d)} />}
        {room.opts.training && !ended && hud && <Training goals={goals} t={t} keys={keys} hud={hud} touch={isTouch} />}
        {/* mêmes phrases que les sous-titres du commentaire : le fil ne s'affiche que si ceux-ci sont coupés */}
        <div className="hud-feed" aria-live="polite">{(room.opts.drill || settings.subtitles === false) && feed.map(ev => <div key={ev.key} className="hud-line" style={{ "--c": ev.team === 1 || (ev.slot >= 0 && slots[ev.slot]?.team === 1) ? T[1].color : T[0].color }}>{evText(ev)}</div>)}</div>
        {me && live && !isTouch && settings.showHelp && !hud.replay && !helpOn && !sig?.mine && <ContextKeys hud={hud} keys={keys} keeper={keeper} canSwitch={canSwitch} t={t} />}
        {live && !isTouch && !spectator && calm && hud && !room.opts.training && <div className="hud-tip">{keys.mouse && !hud.locked && !hud.usingPad ? "🖱️ " + t("arena.clickToPlay") + " · " : ""}<kbd>F1</kbd> {t("hud.allKeys")}</div>}
        {helpOn && live && !isTouch && <div className="hud-help"><b>{hud?.usingPad ? "🎮 " + t("controls.padTitle") : "⌨️ " + t("controls.kbTitle")}</b><HelpList keys={keys} pad={hud?.usingPad} t={t} /><small className="muted">{t("controls.helpToggle")}</small></div>}
        {hud?.locked && <div className="crosshair" />}
        {live && mySlot != null && <LiveGauges viewRef={viewRef} mySlot={mySlot} prompt={isTouch ? t("touch.now") : one("shoot").split(" / ")[0]} />}
        <Popups list={pops} />
        <SignatureBanner sig={sig} lang={lang} />
        {hud?.replay && !tape && !ended && <div className="replay-badge">▶ {t("arena.replay")} {!isTouch && <span className="tiny">{t("arena.replaySkip", { pass: one("pass"), menu: one("menu") })}</span>}</div>}
        {hud?.phase === "setpiece" && hud.sp && !hud.replay && (
          <div className="setpiece-banner" style={{ borderColor: T[hud.sp.tm].color }}>
            <div className="h2" style={{ margin: 0, color: hud.sp.k === "penalty" ? "var(--coral)" : "var(--gold)" }}>{hud.sp.k === "penalty" ? "🎯 " + t("arena.penalty") : "🚩 " + t("arena.freekick")}</div>
            <div className="small">{nameOf(hud.sp.p)} · <span className="num">{Math.ceil(hud.sp.r)}s</span></div>
            {hud.sp.p === mySlot && !isTouch && <div className="tiny">{t("arena.spHint", { move: hud.usingPad ? t("controls.leftStick") : keys.moveKeys, shoot: one("shoot"), pass: one("pass") })}</div>}
            {hud.sp.k === "penalty" && keeper && slots[mySlot].team !== hud.sp.tm && !isTouch && <div className="tiny">{t("arena.penaltyKeeper", { dive: one("tackle") })}</div>}
          </div>
        )}
        {banner && !hud?.replay && <div className="hud-center"><div className="goal-flash">{t("mr.goal")}</div>{!room.opts.drill && <div className="goal-who" style={{ color: T[banner.ev.team].color }}>{banner.ev.own ? t("arena.ownGoal") : nameOf(banner.ev.slot)}{banner.ev.assist >= 0 ? <small> · 🅰️ {nameOf(banner.ev.assist)}</small> : ""}{["header", "volley", "bicycle", "chip", "signature"].includes(banner.ev.how) && <em>{t("shot." + banner.ev.how)}</em>}</div>}</div>}
        {hud?.phase === "halftime" && !banner && <div className="hud-center"><div className="hud-big">{t("mr.halftime")}</div></div>}
        {hud?.phase === "kickoff" && hud.clock >= room.opts.halfSeconds - 1 && <div className="hud-center"><div className="hud-big" style={{ animation: "pop .5s" }}>{t("arena.kickoff")}</div></div>}
        {!room.opts.drill && <Subtitles sub={comm.subtitle} label={t("comm.region")} concealed={!!menu || ended || !!hud?.replay} />}
        {settings.muted && live && <button type="button" className="hud-muted" tabIndex={-1} title={t("arena.muted")} aria-label={t("arena.unmute")} onClick={() => setSettings({ muted: false })}>🔇</button>}
        {emote && <div className="emote-float">{emote.e} <span className="small">{emote.from}</span></div>}
        {hud?.board && <Scoreboard slots={slots} hud={hud} teams={T} keyBoard={one("board")} />}
        {isTouch && viewRef.current && hud && live && !spectator && <TouchControls touch={viewRef.current.touch} hud={hud} t={t} lang={lang} keeper={keeper} canSwitch={canSwitch} vibrate={vibrate} hint={calm} onMenu={() => viewRef.current?.setMenu(true)} />}
        {isTouch && spectator && !ended && <button type="button" className="tc-menu" aria-label={t("touch.menu")} onClick={() => viewRef.current?.setMenu(true)}>☰</button>}
        {tape && <HighlightBar tape={tape} teams={T} onNext={() => (tape.i + 1 < tape.n ? viewRef.current?.playHighlight(tape.i + 1) : viewRef.current?.stopHighlights())} onStop={() => viewRef.current?.stopHighlights()} />}
        {(menu || ended) && !tape && (
          <div className="hud-menu">
            {ended && end ? <EndScreen end={end} clips={hud?.clips || 0} onHighlights={() => viewRef.current?.playHighlight(0)} slots={slots} mySlot={mySlot} local={game.joined?.kind === "local"} training={room.opts.training} onLeave={onLeave} again={again} rematch={game.joined?.kind === "online" ? room.rematch : null} onRematch={() => game.send({ t: "a.rematch" })} onJoinRematch={code => game.send({ t: "room.join", code })} />
              : ended ? <Card elevated><p>{t("common.loading")}</p></Card> : (
              <Card elevated className="pause">
                <div className="h2">{room.canPause ? "⏸ " + t("arena.menu") : "☰ " + t("arena.menuLive")}</div>
                <p className={"small mb8" + (room.paused ? "" : " muted")} role="status">{room.paused ? t("arena.pausedNote") : room.canPause ? t("arena.pausing") : t("arena.liveNote")}</p>
                <div className="pause-actions">
                  <button className="btn lime big" data-autofocus data-back onClick={() => viewRef.current?.setMenu(false)}>▶ {t("arena.resume")}</button>
                  {room.opts.drill && <button className="btn ghost" onClick={again}>🔄 {t("drill.again")}</button>}
                  {document.documentElement.requestFullscreen && <button className="btn ghost" onClick={toggleFull}>⛶ {t(full ? "hud.exitFull" : "hud.full")}</button>}
                  <button className="btn danger" onClick={onLeave}>✕ {t("mr.leave")}</button>
                </div>
                <details className="mt16"><summary>🎮 {t("help.controls")}</summary>{isTouch ? <p className="small" style={{ lineHeight: 1.6 }}>{t("touch.guide")}</p> : <HelpList keys={keys} pad={hud?.usingPad} t={t} />}</details>
                <details open={!isTouch}><summary>⚙️ {t("nav.settings")}</summary>
                  <div className="label mt8">{t("settings.volume")}</div>
                  <input className="range" type="range" min="0" max="1" step="0.05" value={settings.volume} aria-label={t("settings.volume")} onChange={e => setSettings({ volume: +e.target.value })} />
                  <div className="row mt8"><label className="row small"><input type="checkbox" checked={!!settings.muted} onChange={e => setSettings({ muted: e.target.checked })} /> {t("settings.mute")}</label>{!isTouch && <span className="tiny muted">{muteKey.text}</span>}</div>
                  <label className="row small mt8"><input type="checkbox" checked={settings.voice !== false} onChange={e => setSettings({ voice: e.target.checked })} /> {t("settings.voice")}</label>
                  <label className="row small mt8"><input type="checkbox" checked={settings.subtitles !== false} onChange={e => setSettings({ subtitles: e.target.checked })} /> {t("settings.subtitles")}</label>
                  {!isTouch && <><div className="label mt8">{t("settings.sensitivity")} — {settings.sensitivity.toFixed(1)}</div>
                  <input className="range" type="range" min="0.3" max="2.5" step="0.1" value={settings.sensitivity} aria-label={t("settings.sensitivity")} onChange={e => setSettings({ sensitivity: +e.target.value })} /></>}
                  <label className="row small mt8"><input type="checkbox" checked={reducedFxOn(settings)} onChange={e => setSettings({ reducedFx: e.target.checked })} /> {t("settings.reducedFx")}</label>
                  <label className="row small mt8"><input type="checkbox" checked={vibrate} onChange={e => setSettings({ controls: { ...keys.controls, vibration: e.target.checked } })} /> {t("ctl.vibration")}</label>
                  <div className="label mt16">{t("settings.camera")}</div>
                  <Seg value={hud?.cam || "near"} onChange={v => viewRef.current?.setCam(v)} options={[{ value: "near", label: t("settings.cam.near") }, { value: "far", label: t("settings.cam.far") }, { value: "broadcast", label: t("settings.cam.broadcast") }]} />
                  {!isTouch && <p className="tiny muted mt8">{t("arena.camHint", { key: one("cam") })}</p>}
                  <div className="label mt16">{t("settings.autoSwitch")}</div>
                  <Seg value={keys.controls.autoSwitch} onChange={v => setSettings({ controls: { ...keys.controls, autoSwitch: v } })} options={["off", "pass", "assist"].map(v => ({ value: v, label: t("settings.autoSwitch." + v) }))} />
                </details>
                <div className="row mt16">{["👏", "🔥", "😱", "😂", "GG"].map(e => <button key={e} className="btn small ghost" onClick={() => game.send({ t: "emote", e })}>{e}</button>)}</div>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Scoreboard({ slots, hud, teams, keyBoard }) {
  const { t } = useI18n();
  return (
    <div className="hud-center" style={{ pointerEvents: "none" }}>
      <Card elevated style={{ width: "min(700px, 94vw)" }}>
        <div className="grid g2">{[0, 1].map(team => <div key={team}><Kicker color={teams[team].color}>{teams[team].name}</Kicker>{slots.filter(s => s.team === team).map(s => { const p = getPlayer(s.charId); return <div key={s.slot} className="row nowrap small mb8"><Avatar player={p} size={24} showNum={false} /><span className="grow">{p.nom}</span><span className="tiny muted">{s.human ? "👤 " + s.pseudo : "🤖"}</span><span className="num tiny">{hud.players[s.slot]?.stamina}%</span></div>; })}</div>)}</div>
        <p className="tiny muted center">{t("arena.boardHint", { key: keyBoard })}</p>
      </Card>
    </div>
  );
}
