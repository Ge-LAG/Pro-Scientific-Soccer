// Ateliers d'entraînement : 60 secondes, un thème, un record, trois médailles (déroulement : shared/action/drills.js).
const D = (id, icon, char, medals, max, fr, en, keys) => ({ id, icon, char, medals, max, keys, fr: { name: fr[0], desc: fr[1], unit: fr[2] }, en: { name: en[0], desc: en[1], unit: en[2] } });
export const DRILL_SECONDS = 60;
export const DRILLS = [
  D("green", "🎯", "loic", [6, 11, 16], 200, ["Zone verte", "Le gardien est réveillé, toi aussi ? Frappe, relâche dans le vert : 1 point le but, 2 si la frappe est parfaite.", "pts"], ["Green zone", "Shoot and release in the green: 1 point per goal, 2 if the shot is perfect.", "pts"], ["shoot"]),
  D("aerial", "🤸", "franck", [3, 6, 9], 200, ["Apesanteur", "Un distributeur automatique de centres. Appuie sur Tir juste avant le contact : tête, volée ou retourné. 1 point le but, 2 si c'est acrobatique.", "pts"], ["Zero gravity", "An automatic cross dispenser. Press Shoot just before contact: header, volley or bicycle. 1 point per goal, 2 if acrobatic.", "pts"], ["shoot"]),
  D("dribble", "🪄", "david", [5, 9, 13], 200, ["Tunnel de dribbles", "Élimine les défenseurs un par un avec des gestes techniques. 1 point par défenseur passé, 1 de plus en enchaînement.", "pts"], ["Dribble tunnel", "Beat defenders one by one with skill moves. 1 point per defender, 1 more when chaining.", "pts"], ["skill", "sprint"]),
  D("defense", "🛡️", "djilani", [4, 7, 10], 200, ["Revue par les pairs", "Un attaquant arrive avec une idée douteuse : récupère le ballon, au tacle ou au pressing. 1 point par récupération.", "pts"], ["Peer review", "An attacker shows up with a dubious idea: win the ball by tackling or pressing. 1 point per recovery.", "pts"], ["tackle", "press"]),
  D("signature", "💡", "yacine", [3, 5, 7], 100, ["Eurêka en série", "Jauge Eurêka toujours pleine : déclenche ta signature et appuie sur Tir au bon moment. 1 point le but, 2 si le geste est parfait.", "pts"], ["Serial Eureka", "Your Eureka gauge is always full: unleash your signature and press Shoot at the right moment. 1 point per goal, 2 if perfect.", "pts"], ["ult", "shoot"]),
];
export const DRILL_BY_ID = Object.assign(Object.create(null), Object.fromEntries(DRILLS.map(d => [d.id, d])));
export const medalOf = (d, score) => (score >= d.medals[2] ? 3 : score >= d.medals[1] ? 2 : score >= d.medals[0] ? 1 : 0); // 0 aucune, 1 bronze, 2 argent, 3 or
export const MEDALS = ["", "🥉", "🥈", "🥇"];
