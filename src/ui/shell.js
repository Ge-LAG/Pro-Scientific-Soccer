// Rubriques de la navigation (barre du haut sur ordinateur, barre d'onglets sur téléphone)
export const NAV = [
  { to: "/", key: "nav.home", icon: "🏠", tab: true, match: p => p === "/" },
  { to: "/arena", key: "nav.arena", icon: "🏟️", tab: true, match: p => p.startsWith("/arena") },
  { to: "/manager", key: "nav.manager", icon: "🧠", match: p => p.startsWith("/manager") },
  { to: "/training", key: "nav.training", icon: "🎓", tab: true, match: p => p === "/training" },
  { to: "/career", key: "nav.career", icon: "📈", tab: true, match: p => p === "/career" },
  { to: "/roster", key: "nav.roster", icon: "🧑‍🔬", tab: true, match: p => p.startsWith("/roster") || p.startsWith("/player") || p.startsWith("/look") },
  { to: "/powerups", key: "nav.powerups", icon: "⚡", match: p => p === "/powerups" },
  { to: "/club", key: "nav.club", icon: "🛡️", match: p => p === "/club" },
  { to: "/leaderboard", key: "nav.leaderboard", icon: "🏆", match: p => p === "/leaderboard" || p.startsWith("/u/") },
  { to: "/help", key: "nav.help", icon: "❔", match: p => p === "/help" },
];
