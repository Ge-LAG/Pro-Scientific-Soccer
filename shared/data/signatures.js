// Frappes signatures « Eurêka » : une par scientifique, déclenchée quand sa jauge Eurêka est pleine.
// path  : trajectoire (voir signatureOffset) — la physique est identique pour tous (vitesse, difficulté d'arrêt voisines),
//         seule la FORME de la trajectoire et l'habillage changent : aucune signature n'est meilleure qu'une autre.
// motif : particules et symboles affichés par le client (src/three/signatureVisuals.js).

const S = (id, path, motif, icon, color, color2, glyphs, fr, en) => ({ id, path, motif, icon, color, color2, glyphs, fr: { name: fr[0], desc: fr[1] }, en: { name: en[0], desc: en[1] } });

export const SIGNATURES = {
  roland: S("roland", "rocket", "code", "⌨️", "#00F0FF", "#0A5BFF", ["0", "1", "{", "}", ";", "</>"], ["Mise en production", "Déployée un vendredi à 18 h, sans test : personne ne peut plus rien arrêter."], ["Ship It Friday", "Deployed at 6 pm on a Friday, untested: nobody can stop it now."]),
  loic: S("loic", "rocket", "vector", "🚀", "#FF6B35", "#FFD166", ["→", "F", "m·a", "v²", "½", "Σ"], ["Canon de Newton", "Force = masse × accélération. Le gardien fournit la masse."], ["Newton's Cannon", "Force = mass × acceleration. The keeper provides the mass."]),
  david: S("david", "helix", "dna", "🧬", "#B8FF00", "#00E5A0", ["A", "T", "G", "C"], ["Double hélice", "Le ballon s'enroule sur lui-même comme un brin d'ADN."], ["Double Helix", "The ball coils around itself like a strand of DNA."]),
  thibault: S("thibault", "split", "atom", "⚛️", "#8B5CF6", "#F0ABFC", ["e⁻", "n⁰", "p⁺", "α", "β", "γ"], ["Réaction en chaîne", "Un ballon part, trois arrivent. Un seul est réel."], ["Chain Reaction", "One ball leaves, three arrive. Only one is real."]),
  henry: S("henry", "loop", "loop", "♾️", "#22D3EE", "#A7F3D0", ["while", "∞", "++", "();"], ["Boucle infinie", "Une boucle complète avant de sortir… par la lucarne."], ["Infinite Loop", "One full loop before the break; … into the top corner."]),
  romain: S("romain", "zigzag", "bolt", "⚡", "#00CCFF", "#FFF59D", ["Ω", "V", "A", "Hz", "µF"], ["Court-circuit", "Le ballon suit l'arc électrique, pas la ligne droite."], ["Short Circuit", "The ball follows the electric arc, not the straight line."]),
  theo: S("theo", "spiral", "math", "🐚", "#FFD700", "#FFF3B0", ["φ", "1", "1", "2", "3", "5", "8", "13"], ["Spirale de Fibonacci", "1, 1, 2, 3, 5, 8… but."], ["Fibonacci Spiral", "1, 1, 2, 3, 5, 8… goal."]),
  franck: S("franck", "pulse", "ecg", "🫀", "#66FF66", "#FF4D6D", ["♥", "bpm", "200 J", "+"], ["Électrochoc", "« On dégage ! » Le tracé cardiaque passe au-dessus de la défense."], ["Defibrillation", "“Clear!” The heartbeat line jumps over the defence."]),
  aurelien: S("aurelien", "ghost", "smoke", "🧪", "#FF00E5", "#7CFFCB", ["H₂O", "NaCl", "pH", "C₆H₆"], ["Sublimation", "De solide à gazeux : le ballon s'évapore, puis réapparaît au fond."], ["Sublimation", "From solid to gas: the ball evaporates, then reappears in the net."]),
  lucien: S("lucien", "split", "clone", "🖥️", "#38BDF8", "#C4B5FD", ["Ctrl", "C", "V", "×3"], ["Copier-coller", "Trois instances du ballon, une seule en production."], ["Copy-Paste", "Three instances of the ball, only one in production."]),
  joffrey: S("joffrey", "accel", "curve", "📈", "#FFD700", "#39FF14", ["%", "€", "↗", "eˣ", "Δ"], ["Croissance exponentielle", "Démarre doucement, finit par faire exploser le compteur."], ["Exponential Growth", "Starts slowly, ends up off the charts."]),
  yacine: S("yacine", "homing", "stamp", "📑", "#FF3366", "#FFFFFF", ["§", "OK", "✓", "Art. 1", "€"], ["Subvention exceptionnelle", "Dossier validé : le ballon est aidé jusqu'au but."], ["Exceptional Grant", "Application approved: the ball gets help all the way to goal."]),
  djilani: S("djilani", "ghost", "lock", "🐴", "#39FF14", "#0AFFEF", ["🔒", "root", "#!", "0x7F", "sudo"], ["Cheval de Troie", "Il a l'air inoffensif. Il est déjà dans le système."], ["Trojan Horse", "It looks harmless. It is already in the system."]),
  mederic: S("mederic", "blink", "bolt", "💸", "#9D4EDD", "#00F0FF", ["€", "IBAN", "ms", "⇄"], ["Virement instantané", "Débité au milieu du terrain, crédité dans la lucarne."], ["Instant Transfer", "Debited at midfield, credited in the top corner."]),
  guillaume: S("guillaume", "dive", "wheat", "🥐", "#C8843F", "#FFE0A3", ["🌾", "180°", "g", "levain", "🥖"], ["Pousse au levain", "Ça monte, ça monte… et ça retombe juste derrière le gardien."], ["Sourdough Rise", "It rises and rises… then drops right behind the keeper."]),
  patrice: S("patrice", "bank", "deal", "📊", "#FF8C00", "#FFE066", ["KPI", "ROI", "B2B", "Q4", "↗"], ["Effet de levier", "Un appui sur la paroi, et le rendement du ballon est démultiplié."], ["Leverage", "A bounce off the wall and the ball's returns multiply."]),
};
Object.setPrototypeOf(SIGNATURES, null);
export const getSignature = charId => SIGNATURES[charId] || null;
export const sigText = (charId, lang = "fr") => { const s = getSignature(charId); return s ? s[lang === "en" ? "en" : "fr"] : null; };

export const SIG_WINDUP = 0.95;               // s : armement (caméra cinéma, adversaires ralentis)
export const SIG_WINDOW = [0.58, 0.82];       // s : fenêtre du « geste parfait » pendant l'armement
export const EUREKA_MAX = 100;

// durée du vol selon la distance (même vitesse moyenne pour toutes les signatures)
export const signatureDuration = d => Math.max(0.42, Math.min(1.25, d / 23));

// Décalage par rapport à la ligne droite tireur → cible, à l'instant k ∈ [0, 1] :
// { f : avancement réel [0, 1], s : décalage latéral (m), y : hauteur ajoutée (m) }. Nul au départ et à l'arrivée.
export function signatureOffset(path, k, side = 1, dist = 14) {
  const pi = Math.PI, amp = Math.min(1, dist / 12), env = Math.sin(pi * k);
  switch (path) {
    case "helix": return { f: k, s: Math.sin(k * pi * 5) * 0.75 * amp * env * side, y: 0.5 * env + (1 - Math.cos(k * pi * 5)) * 0.3 * env };
    case "zigzag": { const n = 5, u = k * n, tri = 2 * Math.abs(2 * (u / 2 - Math.floor(u / 2 + 0.5))) - 1; return { f: k, s: tri * 1.0 * amp * env * side, y: 0.35 * env }; }
    case "spiral": { const r = 1.5 * amp * (1 - k) * Math.min(1, k * 4); return { f: k, s: Math.cos(k * pi * 5) * r * side, y: 0.6 * env + (1 + Math.sin(k * pi * 5)) * r * 0.45 }; }
    case "loop": { // boucle verticale complète au milieu du parcours
      const a = 0.34, b = 0.66; if (k <= a) return { f: k * 1.32, s: 0, y: 0 }; if (k >= b) return { f: 1 - (1 - k) * 1.32, s: 0, y: 0.15 * Math.sin((k - b) / (1 - b) * pi) };
      const t = (k - a) / (b - a), R = 1.15; return { f: a * 1.32 + (1 - 2 * (a * 1.32)) * t + Math.sin(t * 2 * pi) * R / Math.max(8, dist), s: 0, y: (1 - Math.cos(t * 2 * pi)) * R };
    }
    case "pulse": { const p = (k * 3) % 1, beat = k > 0.12 && k < 0.9 ? (p < 0.35 ? Math.sin(p / 0.35 * pi) * 1.5 : p < 0.5 ? -0.05 : 0) : 0; return { f: k, s: 0, y: beat * amp + 0.15 * env }; }
    case "accel": return { f: k * k * (0.55 + 0.45 * k), s: 1.1 * amp * env * side, y: 0.55 * env };
    case "homing": return { f: k, s: 2.6 * amp * Math.sin(pi * k) * (1 - k * 0.4) * side, y: 0.8 * env };
    case "blink": { const f = k < 0.42 ? k * 0.85 : k < 0.5 ? 0.357 + (k - 0.42) / 0.08 * 0.34 : 0.697 + (k - 0.5) / 0.5 * 0.303; return { f, s: (k < 0.42 ? -0.4 : 0.8) * env * side * amp, y: 0.4 * env }; }
    case "dive": return { f: k, s: 0, y: 2.6 * amp * Math.sin(pi * Math.pow(k, 0.72)) };
    case "split": return { f: k, s: 0.35 * env * side, y: 0.45 * env };
    case "ghost": return { f: k, s: 0.9 * amp * Math.sin(pi * 2 * k) * side, y: 0.35 * env };
    case "bank": return { f: k, s: 0, y: 0.3 * env }; // la paroi est gérée par la simulation (point de rebond)
    default: return { f: 1 - Math.pow(1 - k, 1.15), s: 0, y: 0.25 * env }; // rocket
  }
}

// Position du ballon pendant une frappe signature (partagée par la simulation et le rendu : trajectoire fluide côté client).
// f = { x0,y0,z0, x1,y1,z1, T, side, path, bx?, bz? } ; k ∈ [0, 1] ; out = { x, y, z }.
export function flightPos(f, k, out = {}) {
  k = Math.max(0, Math.min(1, k));
  const dx = f.x1 - f.x0, dz = f.z1 - f.z0, d = Math.hypot(dx, dz) || 1;
  const o = signatureOffset(f.path, k, f.side, d);
  let x, z;
  if (f.path === "bank" && Number.isFinite(f.bx)) { // une bande : tireur → paroi → but
    const d1 = Math.hypot(f.bx - f.x0, f.bz - f.z0), d2 = Math.hypot(f.x1 - f.bx, f.z1 - f.bz), kb = d1 / (d1 + d2);
    if (o.f < kb) { const u = o.f / kb; x = f.x0 + (f.bx - f.x0) * u; z = f.z0 + (f.bz - f.z0) * u; } else { const u = (o.f - kb) / (1 - kb); x = f.bx + (f.x1 - f.bx) * u; z = f.bz + (f.z1 - f.bz) * u; }
  } else { x = f.x0 + dx * o.f - dz / d * o.s; z = f.z0 + dz * o.f + dx / d * o.s; }
  out.x = x; out.z = Math.max(-11.88, Math.min(11.88, z)); out.y = Math.max(0.11, f.y0 + (f.y1 - f.y0) * o.f + o.y);
  return out;
}
