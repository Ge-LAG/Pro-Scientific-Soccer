// Club : contrôle des valeurs reçues et couleurs portées en match (maillot, short, écusson).
const HEX = /^#[0-9a-fA-F]{6}$/;
export function sanitizeClub(c, fallback) {
  if (!c || typeof c !== "object") return fallback;
  const hex = v => (typeof v === "string" && HEX.test(v) ? v : null);
  const name = typeof c.name === "string" ? c.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 24) : "";
  const colors = Array.isArray(c.colors) ? c.colors.map(hex) : [];
  return { name: name || fallback.name, colors: [colors[0] || fallback.colors[0], colors[1] || fallback.colors[1]], crest: typeof c.crest === "string" ? [...c.crest].slice(0, 2).join("") : fallback.crest };
}

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// écart perçu entre deux couleurs (0 = identiques, environ 765 = noir et blanc)
export function colorGap(a, b) { const [r, g, u] = rgb(a), [R, G, U] = rgb(b), m = (r + R) / 2; return Math.sqrt((2 + m / 256) * (r - R) ** 2 + 4 * (g - G) ** 2 + (2 + (255 - m) / 256) * (u - U) ** 2); }

// équipe telle qu'elle est portée en match
export const kitOf = club => ({ name: club.name, color: club.colors[0], color2: club.colors[1], crest: club.crest });
// adversaire : garde sa couleur si elle se distingue bien, sinon prend la première qui convient
export function rivalColor(color, wanted) { return [wanted, "#FF00E5", "#FFD700", "#00F0FF", "#FF3366"].find(c => colorGap(c, color) > 260) || wanted; }
