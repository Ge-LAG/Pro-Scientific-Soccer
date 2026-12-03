// Séries (BO3) et tournois à élimination directe (4 ou 8 équipes) entre amis (T-008). Module pur.

export const TOURNEY_FORMATS = ["bo3", "cup4", "cup8"];
export const DEFAULT_LAB_TEAMS = [
  "Labo Alpha", "Labo Oméga", "CERN United", "Pasteur FC",
  "Quantum Nova", "Curie Athletic", "Tesla Sparks", "Darwin Rovers",
];

const clean = (s, max = 24) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max) : "");

export function createTournament({ name = "Coupe du Labo", format = "cup4", teams = [] } = {}) {
  const fmt = TOURNEY_FORMATS.includes(format) ? format : "cup4";
  const count = fmt === "bo3" ? 2 : fmt === "cup8" ? 8 : 4;
  const list = [];
  for (let i = 0; i < count; i++) {
    const base = clean(teams[i], 24) || DEFAULT_LAB_TEAMS[i % DEFAULT_LAB_TEAMS.length];
    // noms uniques : les vainqueurs se suivent par leur nom dans le tableau (deux « Labo » → « Labo », « Labo 2 »)
    let nm = base, k = 2;
    while (list.includes(nm)) nm = `${base.slice(0, 21)} ${k++}`;
    list.push(nm);
  }
  const id = "trn_" + Math.random().toString(36).slice(2, 10);
  const title = clean(name, 36) || "Coupe du Labo";

  if (fmt === "bo3") {
    return {
      id, name: title, format: fmt, createdAt: Date.now(), teams: list, champion: null,
      series: { wins: [0, 0], target: 2 },
      rounds: [[
        { id: "m1", a: list[0], b: list[1], scoreA: null, scoreB: null, winner: null },
        { id: "m2", a: list[0], b: list[1], scoreA: null, scoreB: null, winner: null },
        { id: "m3", a: list[0], b: list[1], scoreA: null, scoreB: null, winner: null },
      ]],
    };
  }

  const rounds = [];
  let cur = [];
  for (let i = 0; i < count; i += 2) {
    cur.push({ id: `r0m${i / 2}`, a: list[i], b: list[i + 1], scoreA: null, scoreB: null, winner: null });
  }
  rounds.push(cur);
  let r = 1;
  while (cur.length > 1) {
    const next = [];
    for (let i = 0; i < cur.length; i += 2) {
      next.push({ id: `r${r}m${i / 2}`, a: null, b: null, scoreA: null, scoreB: null, winner: null });
    }
    rounds.push(next);
    cur = next;
    r++;
  }
  return { id, name: title, format: fmt, createdAt: Date.now(), teams: list, champion: null, rounds };
}

export function recordTournamentMatch(tourney, matchId, scoreA, scoreB, tieWinner = 0) {
  if (!tourney || !Array.isArray(tourney.rounds)) return tourney;
  const sa = Math.max(0, Math.min(99, Math.floor(Number(scoreA) || 0)));
  const sb = Math.max(0, Math.min(99, Math.floor(Number(scoreB) || 0)));
  const rounds = tourney.rounds.map(r => r.map(m => ({ ...m })));

  if (tourney.format === "bo3") {
    const m = rounds[0].find(x => x.id === matchId);
    if (!m || !m.a || !m.b) return tourney;
    m.scoreA = sa; m.scoreB = sb;
    m.winner = sa > sb ? m.a : sb > sa ? m.b : (tieWinner === 1 ? m.b : m.a);
    let w0 = 0, w1 = 0;
    for (const x of rounds[0]) {
      if (x.winner === tourney.teams[0]) w0++;
      else if (x.winner === tourney.teams[1]) w1++;
    }
    const target = tourney.series?.target || 2;
    const champion = w0 >= target ? tourney.teams[0] : w1 >= target ? tourney.teams[1] : null;
    return { ...tourney, rounds, series: { wins: [w0, w1], target }, champion };
  }

  let foundR = -1, foundIdx = -1;
  for (let r = 0; r < rounds.length; r++) {
    const idx = rounds[r].findIndex(m => m.id === matchId);
    if (idx >= 0) { foundR = r; foundIdx = idx; break; }
  }
  if (foundR < 0) return tourney;
  const m = rounds[foundR][foundIdx];
  if (!m.a || !m.b) return tourney;
  m.scoreA = sa; m.scoreB = sb;
  m.winner = sa > sb ? m.a : sb > sa ? m.b : (tieWinner === 1 ? m.b : m.a);

  // Propager les vainqueurs jusqu'à la finale : un match aval dont l'affiche change perd son résultat,
  // et ainsi de suite (un quart modifié invalide la demie ET la finale concernées, jamais les autres).
  for (let r = foundR + 1; r < rounds.length; r++) {
    rounds[r].forEach((nm, i) => {
      const a = rounds[r - 1][2 * i]?.winner || null, b = rounds[r - 1][2 * i + 1]?.winner || null;
      if (nm.a !== a || nm.b !== b) Object.assign(nm, { a, b, scoreA: null, scoreB: null, winner: null });
    });
  }
  const finalMatch = rounds[rounds.length - 1][0];
  const champion = finalMatch?.winner || null;
  return { ...tourney, rounds, champion };
}
