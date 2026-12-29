// Préparation du scientifique (RPG) : talents et crampons. Règle d'or de la Vision : aucun joueur n'est meilleur qu'un autre.
// Chaque choix est donc un COMPROMIS (un avantage, un inconvénient) ; la progression débloque des styles, pas de la puissance.
export const NEUTRAL = Object.freeze({
  green: 1,     // largeur de la zone verte de frappe
  power: 1,     // puissance de frappe
  err: 1,       // dispersion des frappes
  curl: 1,      // effet Magnus après la frappe
  aerial: 1,    // précision des têtes, volées et retournés
  passErr: 1,   // dispersion des passes
  dodge: 0,     // esquive des gestes techniques
  tackle: 1,    // allonge des tacles
  ctrl: 0,      // allonge du contrôle (m)
  speed: 1, accel: 1,
  stamUse: 1,   // endurance consommée
  eureka: 1,    // vitesse de remplissage de la jauge Eurêka
  puCd: 1,      // recharge des power-ups
  sigWin: 1,    // durée de la fenêtre « geste parfait » de la frappe signature
});

const T = (id, icon, mods, fr, en) => ({ id, icon, mods, fr: { name: fr[0], plus: fr[1], minus: fr[2] }, en: { name: en[0], plus: en[1], minus: en[2] } });

// Quatre paliers ; à chaque palier, un talent au choix parmi trois (niveau de maîtrise requis : `level`).
export const TALENT_TIERS = [
  { id: "shot", level: 2, fr: "Frappe", en: "Shooting", options: [
    T("sniper", "🎯", { green: 1.25, power: 0.95 }, ["Pointeur laser", "Zone verte 25 % plus large", "Frappes 5 % moins puissantes"], ["Laser pointer", "Green zone 25% wider", "Shots 5% weaker"]),
    T("cannon", "💥", { power: 1.07, green: 0.84 }, ["Gros calibre", "Frappes 7 % plus puissantes", "Zone verte 16 % plus étroite"], ["Big bore", "Shots 7% stronger", "Green zone 16% narrower"]),
    T("magnus", "🌀", { curl: 1.4, err: 1.08 }, ["Aérodynamicien", "Effet Magnus 40 % plus marqué", "Dispersion des frappes +8 %"], ["Aerodynamicist", "Magnus effect 40% stronger", "Shot spread +8%"]),
  ] },
  { id: "tech", level: 4, fr: "Technique", en: "Technique", options: [
    T("juggler", "🤹", { aerial: 1.35, passErr: 1.12 }, ["Apesanteur", "Têtes, volées et retournés 35 % plus précis", "Passes 12 % moins précises"], ["Zero gravity", "Headers, volleys and bicycle kicks 35% sharper", "Passes 12% less accurate"]),
    T("artist", "🪄", { dodge: 0.08, tackle: 0.93 }, ["Tour de passe-passe", "Gestes techniques plus difficiles à contrer", "Allonge des tacles −7 %"], ["Sleight of foot", "Skill moves harder to stop", "Tackle reach −7%"]),
    T("metronome", "🎼", { passErr: 0.72, dodge: -0.06 }, ["Métronome", "Passes 28 % plus précises", "Gestes techniques plus lisibles"], ["Metronome", "Passes 28% more accurate", "Skill moves easier to read"]),
  ] },
  { id: "body", level: 6, fr: "Physique", en: "Physical", options: [
    T("marathon", "🫁", { stamUse: 0.84, accel: 0.92 }, ["Aérobie", "Sprint 16 % moins coûteux", "Accélération −8 %"], ["Aerobic", "Sprint costs 16% less", "Acceleration −8%"]),
    T("burst", "🐆", { accel: 1.13, stamUse: 1.12 }, ["Anaérobie", "Accélération +13 %", "Sprint 12 % plus coûteux"], ["Anaerobic", "Acceleration +13%", "Sprint costs 12% more"]),
    T("rock", "🪨", { tackle: 1.08, speed: 0.985 }, ["Centre de gravité", "Allonge des tacles +8 %", "Vitesse −1,5 %"], ["Centre of gravity", "Tackle reach +8%", "Speed −1.5%"]),
  ] },
  { id: "lab", level: 8, fr: "Laboratoire", en: "Laboratory", options: [
    T("genius", "💡", { eureka: 1.2, puCd: 1.08 }, ["Pensée latérale", "Jauge Eurêka 20 % plus rapide", "Power-ups 8 % plus lents à recharger"], ["Lateral thinking", "Eureka gauge 20% faster", "Power-ups recharge 8% slower"]),
    T("overclock", "🔋", { puCd: 0.88, eureka: 0.86 }, ["Surcadençage", "Power-ups 12 % plus rapides à recharger", "Jauge Eurêka 14 % plus lente"], ["Overclocking", "Power-ups recharge 12% faster", "Eureka gauge 14% slower"]),
    T("focus", "🧘", { sigWin: 1.4, err: 1.05 }, ["Concentration", "Fenêtre du geste parfait 40 % plus longue", "Dispersion des frappes +5 %"], ["Focus", "Perfect-timing window 40% longer", "Shot spread +5%"]),
  ] },
];
export const TALENTS = Object.assign(Object.create(null), Object.fromEntries(TALENT_TIERS.flatMap(t => t.options.map(o => [o.id, { ...o, tier: t.id }]))));

export const BOOTS = [
  { ...T("standard", "👟", {}, ["Crampons de série", "Aucun effet", "Aucun défaut"], ["Stock boots", "No effect", "No drawback"]), level: 1, color: null },
  { ...T("feather", "🪶", { speed: 1.02, ctrl: -0.04 }, ["Aérogel", "Vitesse +2 %", "Contrôle de balle un peu plus court"], ["Aerogel", "Speed +2%", "Slightly shorter ball control"]), level: 1, color: "#E0F7FF" },
  { ...T("velcro", "🦎", { ctrl: 0.07, power: 0.96 }, ["Pattes de gecko", "Contrôle de balle plus long (+7 cm)", "Frappes −4 %"], ["Gecko pads", "Longer ball control (+7 cm)", "Shots −4%"]), level: 3, color: "#7CFF6B" },
  { ...T("anvil", "⚒️", { power: 1.05, accel: 0.94 }, ["Tungstène", "Frappes +5 %", "Accélération −6 %"], ["Tungsten", "Shots +5%", "Acceleration −6%"]), level: 5, color: "#FF9F43" },
  { ...T("claws", "🦀", { tackle: 1.07, speed: 0.985 }, ["Pinces de crabe", "Allonge des tacles +7 %", "Vitesse −1,5 %"], ["Crab claws", "Tackle reach +7%", "Speed −1.5%"]), level: 7, color: "#FF4D6D" },
];
export const BOOTS_BY_ID = Object.assign(Object.create(null), Object.fromEntries(BOOTS.map(b => [b.id, b])));

// Célébrations : purement cosmétiques, débloquées par la maîtrise (null = au hasard).
export const CELEBRATIONS = [
  { id: "random", level: 1, icon: "🎲", fr: "Au hasard", en: "Random" },
  { id: "jumpPump", level: 1, icon: "🙌", fr: "Bond de joie", en: "Jump for joy" },
  { id: "kneeSlide", level: 1, icon: "🛝", fr: "Glissade à genoux", en: "Knee slide" },
  { id: "dab", level: 2, icon: "😎", fr: "Dab du doctorant", en: "PhD dab" },
  { id: "robot", level: 3, icon: "🤖", fr: "Robot", en: "Robot" },
  { id: "archer", level: 4, icon: "🏹", fr: "Tir à l'arc", en: "Archer" },
  { id: "microscope", level: 5, icon: "🔬", fr: "Coup d'œil au microscope", en: "Microscope peek" },
  { id: "airplane", level: 6, icon: "✈️", fr: "Avion", en: "Airplane" },
  { id: "eureka", level: 8, icon: "🛁", fr: "Eurêka d'Archimède", en: "Archimedes' Eureka" },
];
export const CELEBRATION_IDS = CELEBRATIONS.map(c => c.id);

// ── Maîtrise : une par scientifique, de 1 à 10 ──
export const MASTERY_XP = [0, 60, 150, 280, 450, 670, 940, 1270, 1660, 2120]; // XP cumulée pour atteindre le niveau i + 1
export const MASTERY_MAX = MASTERY_XP.length;
export function masteryLevel(xp) { let l = 1; const v = Number.isFinite(xp) ? xp : 0; for (let i = 0; i < MASTERY_XP.length; i++) if (v >= MASTERY_XP[i]) l = i + 1; return l; }
export function masteryProgress(xp) { const l = masteryLevel(xp); const a = MASTERY_XP[l - 1], b = MASTERY_XP[l]; return { level: l, xp: Math.max(0, Math.floor(xp || 0)), from: a, to: b ?? a, ratio: b ? Math.min(1, ((xp || 0) - a) / (b - a)) : 1 }; }
// Titres affichés à côté du nom, par niveau de maîtrise
export const MASTERY_TITLES = [
  { level: 1, fr: "Paillasse", en: "Bench" }, { level: 3, fr: "Protocole validé", en: "Validated protocol" }, { level: 5, fr: "Publié", en: "Published" },
  { level: 7, fr: "Cité 1 000 fois", en: "Cited 1,000 times" }, { level: 9, fr: "Référence mondiale", en: "World reference" }, { level: 10, fr: "Loi de la nature", en: "Law of nature" },
];
export const masteryTitle = (level, lang = "fr") => { let t = MASTERY_TITLES[0]; for (const m of MASTERY_TITLES) if (level >= m.level) t = m; return t[lang === "en" ? "en" : "fr"]; };

export const defaultBuild = () => ({ talents: {}, boots: "standard", celebration: "random" });

// Préparation valide pour un niveau de maîtrise : clés inconnues ignorées, choix non débloqués retirés.
export function sanitizeBuild(b, level = 1) {
  const out = defaultBuild(); if (!b || typeof b !== "object" || Array.isArray(b)) return out;
  const own = (o, k) => (o && typeof o === "object" && Object.hasOwn(o, k) ? o[k] : undefined);
  const tal = own(b, "talents");
  for (const t of TALENT_TIERS) { const id = own(tal, t.id); if (typeof id === "string" && level >= t.level && t.options.some(o => o.id === id)) out.talents[t.id] = id; }
  const boots = own(b, "boots"); if (typeof boots === "string" && BOOTS_BY_ID[boots] && level >= BOOTS_BY_ID[boots].level) out.boots = boots;
  const cel = own(b, "celebration"); const c = CELEBRATIONS.find(x => x.id === cel); if (c && level >= c.level) out.celebration = c.id;
  return out;
}

const cache = new Map();
// Effets cumulés d'une préparation (multiplicateurs, et ajouts pour dodge / ctrl)
export function modsOf(build) {
  if (!build) return NEUTRAL;
  const ids = [...Object.values(build.talents || {}), "b:" + build.boots].join(","); let m = cache.get(ids);
  if (m) return m;
  m = { ...NEUTRAL };
  const add = mods => { for (const k in mods) if (k === "dodge" || k === "ctrl") m[k] += mods[k]; else m[k] *= mods[k]; };
  for (const id of Object.values(build.talents || {})) if (TALENTS[id]) add(TALENTS[id].mods);
  if (BOOTS_BY_ID[build.boots]) add(BOOTS_BY_ID[build.boots].mods);
  cache.set(ids, Object.freeze(m)); return m;
}
