// Contrôles de l'Arène : préréglages de touches (positions physiques KeyboardEvent.code), libellés selon la
// disposition du clavier (AZERTY / QWERTY / QWERTZ, détection automatique), manette, réaffectation.

// Actions affectables (ordre d'affichage dans les réglages).
export const ACTIONS = ["up", "down", "left", "right", "sprint", "shoot", "pass", "lob", "skill", "tackle", "press", "ult", "switch", "call", "pu1", "pu2", "cam", "board", "menu", "mute"];
export const MOVE_ACTIONS = ["up", "down", "left", "right"];
// actions présentées dans l'aide (le déplacement y a sa propre ligne)
export const HELP_ACTIONS = ACTIONS.filter(a => !MOVE_ACTIONS.includes(a));
// « Couper le son » : clavier seulement, traitée par le moteur audio (audio/hotkey.js) sur toute page de match, Manager compris
export const KEY_ONLY_ACTIONS = ["mute"];
// Actions ponctuelles (front montant) ; les autres sont maintenues (déplacement, sprint, tir chargé, pressing, tableau).
export const EDGE_ACTIONS = ["pass", "lob", "skill", "tackle", "switch", "call", "pu1", "pu2", "ult", "cam", "menu"];

// Préréglages clavier. « arrows » : déplacement aux flèches (main droite), actions sous la main gauche posée
// sur la rangée de repos (auriculaire → index : lob, passe, tir, crochet), rangée du haut pour les actions
// « méta » (changer de joueur, appel, power-ups), pouce sur Espace pour le sprint maintenu.
// En défense (touches contextuelles), les mêmes doigts servent : Passe maintenue = pressing, Tir = tacle.
export const KEY_PRESETS = {
  arrows: {
    up: ["ArrowUp"], down: ["ArrowDown"], left: ["ArrowLeft"], right: ["ArrowRight"],
    sprint: ["Space", "ShiftLeft"], shoot: ["KeyD"], pass: ["KeyS"], lob: ["KeyA"], skill: ["KeyF"],
    ult: ["KeyG"], tackle: ["KeyX"], press: ["KeyZ"], switch: ["KeyQ"], call: ["KeyW"], pu1: ["KeyE"], pu2: ["KeyR"],
    cam: ["KeyC"], board: ["Tab"], menu: ["Escape"], mute: ["KeyM"],
  },
  // clavier + souris (style tir à la 3e personne) : ZQSD / WASD, souris pour la caméra et la visée
  wasd: {
    up: ["KeyW"], down: ["KeyS"], left: ["KeyA"], right: ["KeyD"],
    sprint: ["ShiftLeft"], shoot: ["Space"], pass: ["KeyE"], lob: ["KeyF"], skill: ["KeyQ"],
    ult: ["KeyG"], tackle: ["KeyC", "ControlLeft"], press: ["KeyV"], switch: ["KeyX"], call: ["KeyZ"], pu1: ["KeyR"], pu2: ["KeyT"],
    cam: ["KeyB"], board: ["Tab"], menu: ["Escape"], mute: ["KeyM"],
  },
};

// « Couper le son » par défaut = la lettre M du clavier réel : position KeyM en QWERTY / QWERTZ, Semicolon en AZERTY.
export const MUTE_DEFAULT_CODES = Object.freeze(["KeyM", "Semicolon"]);
export function muteDefaultCode(layout = "auto") {
  if (layout === "auto" && layoutMap) for (const c of MUTE_DEFAULT_CODES) { try { if (String(layoutMap.get(c) || "").toLowerCase() === "m") return c; } catch { /* carte illisible */ } }
  return effectiveLayout(layout) === "azerty" ? "Semicolon" : "KeyM";
}
// réaffectée par le joueur ? (une liste égale à la touche par défaut de la disposition ne compte pas)
export function muteRemapped(controls) {
  const k = controls?.keys?.mute; if (!Array.isArray(k)) return false;
  const codes = [...new Set(k.filter(x => typeof x === "string" && x))];
  return !(codes.length === 1 && codes[0] === muteDefaultCode({ ...DEFAULT_CONTROLS, ...controls }.layout));
}
// Table à enregistrer après la réaffectation d'UNE action : « couper le son » n'est pas figée tant que le joueur ne l'a
// pas réaffectée elle-même (sa position suit la disposition du clavier).
export function keysWith(controls, resolvedKeys, action, list) {
  const out = { ...(resolvedKeys || {}), [action]: list };
  if (action !== "mute" && !Array.isArray(controls?.keys?.mute)) delete out.mute;
  return out;
}

// Manette (mapping « standard » de l'API Gamepad, noms Xbox) : A passe, B tir, X lob, Y geste technique,
// LB changer de joueur, RB / LT power-ups, RT sprint, R3 frappe signature, croix ↑ appel, Select caméra, Start menu ;
// stick droit poussé d'un coup sec avec le ballon = geste technique dans cette direction (sinon : caméra) ;
// en défense : A maintenu = pressing, B = tacle (touches contextuelles), sinon croix ← pressing / → tacle.
export const PAD_DEFAULT = {
  sprint: [7], shoot: [1], pass: [0], lob: [2], skill: [3, 10], tackle: [15], press: [14], switch: [4], call: [12], ult: [11],
  pu1: [5], pu2: [6], cam: [8], board: [13], menu: [9],
};
export const PAD_BUTTONS = 17;
const PAD_NAMES = {
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "L3", "R3", "↑", "↓", "←", "→", "Xbox"],
  ps: ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Share", "Options", "L3", "R3", "↑", "↓", "←", "→", "PS"],
};
export const padLabel = (i, style = "xbox") => (PAD_NAMES[style] || PAD_NAMES.xbox)[i] ?? "#" + i;

export const DEFAULT_CONTROLS = {
  preset: "arrows",    // arrows | wasd
  layout: "auto",      // auto | azerty | qwerty | qwertz (libellés des touches)
  keys: null,          // réaffectations personnalisées { action: [codes] } (null = préréglage)
  pad: null,           // réaffectations manette { action: [boutons] }
  padStyle: "xbox",    // xbox | ps (libellés)
  contextKeys: true,   // adversaire au ballon : Passe maintenue = pressing, Tir = tacle
  mouseCamera: null,   // null = selon le préréglage (activé pour « wasd »)
  camAssist: true,     // sans souris : la caméra s'oriente doucement vers le but adverse
  stickSkills: true,   // manette : stick droit = gestes techniques avec le ballon
  autoSwitch: null,     // null = selon l'appareil (tactile : pass, sinon off) ; off | pass (suivre le ballon après une passe) | assist (+ défense)
  vibration: true,
};

const onTouch = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
export function controlsOf(settings) { const c = { ...DEFAULT_CONTROLS, ...(settings?.controls || {}) }; c.autoSwitch ??= onTouch() ? "pass" : "off"; return c; }

// Tables effectives : touche → actions, action → touches, action → boutons de manette.
export function resolveBindings(controls) {
  const c = { ...DEFAULT_CONTROLS, ...(controls || {}) };
  const preset = KEY_PRESETS[c.preset] || KEY_PRESETS.arrows;
  const keys = {}, pad = {};
  for (const a of ACTIONS) {
    const k = c.keys?.[a]; keys[a] = Array.isArray(k) ? k.filter(x => typeof x === "string").slice(0, 3) : a === "mute" ? [muteDefaultCode(c.layout)] : [...(preset[a] || [])];
    const b = c.pad?.[a]; pad[a] = KEY_ONLY_ACTIONS.includes(a) ? [] : Array.isArray(b) ? b.filter(x => Number.isInteger(x) && x >= 0 && x < PAD_BUTTONS).slice(0, 3) : [...(PAD_DEFAULT[a] || [])];
  }
  const keyToActions = new Map();
  for (const a of ACTIONS) for (const code of keys[a]) { if (!keyToActions.has(code)) keyToActions.set(code, []); keyToActions.get(code).push(a); }
  const mouseCamera = c.mouseCamera ?? c.preset === "wasd";
  return { keys, pad, keyToActions, mouseCamera, camAssist: c.camAssist !== false, stickSkills: c.stickSkills !== false, contextKeys: c.contextKeys, autoSwitch: c.autoSwitch ?? "off", vibration: c.vibration, padStyle: c.padStyle, preset: c.preset };
}

// Conflits : touches affectées à plusieurs actions (hors combinaisons voulues du préréglage).
export function conflicts(keys) {
  const seen = new Map(), out = new Set();
  for (const a of ACTIONS) for (const k of keys[a] || []) { if (seen.has(k) && seen.get(k) !== a) { out.add(k); } else seen.set(k, a); }
  return out;
}

// ── Libellés des touches selon la disposition ───────────────────────
const SPECIAL = {
  fr: { Space: "Espace", ShiftLeft: "Maj G", ShiftRight: "Maj D", ControlLeft: "Ctrl G", ControlRight: "Ctrl D", AltLeft: "Alt", Tab: "Tab", Escape: "Échap", Enter: "Entrée", Backspace: "Retour", CapsLock: "Verr. Maj" },
  en: { Space: "Space", ShiftLeft: "L-Shift", ShiftRight: "R-Shift", ControlLeft: "L-Ctrl", ControlRight: "R-Ctrl", AltLeft: "Alt", Tab: "Tab", Escape: "Esc", Enter: "Enter", Backspace: "Backspace", CapsLock: "Caps" },
};
const ARROWS = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };
// différences par rapport au QWERTY (positions physiques → caractère gravé)
const LAYOUTS = {
  qwerty: {},
  azerty: { KeyQ: "A", KeyA: "Q", KeyW: "Z", KeyZ: "W", KeyM: ",", Semicolon: "M", Comma: ";", Period: ":", Slash: "!", Digit1: "&", Digit2: "é", Digit3: "\"", Digit4: "'", Digit5: "(", BracketLeft: "^", Quote: "ù", Backquote: "²" },
  qwertz: { KeyY: "Z", KeyZ: "Y", Semicolon: "Ö", Quote: "Ä", BracketLeft: "Ü", Minus: "ß" },
};
let layoutMap = null; // disposition réelle fournie par le navigateur (Keyboard API, Chrome/Edge)

// Détection : Keyboard API si disponible, sinon langue du navigateur.
export async function detectLayout() {
  if (typeof navigator === "undefined") return "qwerty";
  try {
    const m = await navigator.keyboard?.getLayoutMap?.();
    if (m && m.size) {
      layoutMap = m;
      const q = m.get("KeyQ"), y = m.get("KeyY");
      return q === "a" ? "azerty" : y === "z" ? "qwertz" : "qwerty";
    }
  } catch { /* API indisponible (Firefox, Safari, iframe) */ }
  const lang = (navigator.language || "").toLowerCase();
  if (/^fr(-(fr|be|lu|mc))?$/.test(lang)) return "azerty";
  if (/^de|^fr-ch|^cs|^sk|^hu|^sl|^hr/.test(lang)) return "qwertz";
  return "qwerty";
}

export function codeLabel(code, layout = "qwerty", lang = "fr") {
  if (!code) return "—";
  if (ARROWS[code]) return ARROWS[code];
  const sp = (SPECIAL[lang] || SPECIAL.fr)[code]; if (sp) return sp;
  if (layout === "auto" && layoutMap?.get(code)) return layoutMap.get(code).toUpperCase();
  const L = LAYOUTS[layout === "auto" ? guessedLayout : layout] || {};
  if (L[code]) return L[code].toUpperCase();
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return "Pav " + code.slice(6);
  if (code.startsWith("F") && /^F\d+$/.test(code)) return code;
  return code.replace(/(Left|Right)$/, "");
}
let guessedLayout = "qwerty";
detectLayout().then(l => { guessedLayout = l; }).catch(() => {});
export const effectiveLayout = layout => (layout === "auto" ? guessedLayout : layout);
