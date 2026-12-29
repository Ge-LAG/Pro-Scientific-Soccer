// Navigation à la manette dans les menus : croix ou stick gauche = élément voisin, A = valider, B = retour,
// LB / RB = rubrique précédente / suivante. En match, la manette pilote le joueur : la navigation est suspendue.
let suspended = false;
export const suspendPadNav = v => { suspended = v; };

const SELECTOR = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), summary, [role=button][tabindex], [role=link][tabindex]";
const visible = el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== "hidden" && !el.closest("[aria-hidden=true]"); };
// calque du dessus : fenêtre modale, sinon menu de match, sinon la page
const layer = () => [...document.querySelectorAll(".modal-back, .hud-menu")].pop() || document.body;
const items = root => [...root.querySelectorAll(SELECTOR)].filter(el => el.tabIndex !== -1 && visible(el));

// Voisin le plus proche dans une direction : distance dans l'axe + pénalité d'écart latéral
export function nearest(from, list, dx, dy) {
  let best = null, bs = Infinity; const cx = (from.left + from.right) / 2, cy = (from.top + from.bottom) / 2;
  for (const it of list) {
    const r = it.rect, x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; const along = (x - cx) * dx + (y - cy) * dy; if (along < 6) continue;
    // écart latéral : nul si les deux éléments se recouvrent sur l'axe perpendiculaire
    const gap = dx ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right), off = Math.abs(dx ? y - cy : x - cx);
    const s = along + gap * 3 + off * 0.35; if (s < bs) { bs = s; best = it; }
  }
  return best;
}

function focus(el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); }
function move(dx, dy) {
  const root = layer(), list = items(root), cur = document.activeElement;
  if (!cur || cur === document.body || !root.contains(cur)) { const first = root.querySelector("[data-autofocus]") || (root === document.body && list.find(e => e.closest("main"))) || list[0]; if (first) focus(first); return; }
  if (dx && cur.type === "range") { const s = +cur.step || 1, set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(cur, String(Math.max(+cur.min, Math.min(+cur.max, +cur.value + dx * s)))); cur.dispatchEvent(new Event("input", { bubbles: true })); return; }
  if (dx && cur.tagName === "SELECT") { const n = cur.selectedIndex + dx; if (n >= 0 && n < cur.options.length) { cur.selectedIndex = n; cur.dispatchEvent(new Event("change", { bubbles: true })); } return; }
  const b = nearest(cur.getBoundingClientRect(), list.filter(e => e !== cur).map(el => ({ el, rect: el.getBoundingClientRect() })), dx, dy);
  if (b) focus(b.el); else if (dy) window.scrollBy({ top: dy * 220, behavior: "smooth" });
}
function back() { const b = layer().querySelector("[data-back]"); if (b) b.click(); else if (layer() !== document.body) window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape" })); else if (location.hash && location.hash !== "#/") history.back(); }
function tab(d) { const l = [...document.querySelectorAll(".nav button")], i = l.findIndex(b => b.classList.contains("active")); const n = l[(i + d + l.length) % l.length]; if (n && layer() === document.body) { n.click(); focus(n); } }

export function startPadNav() {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return () => {};
  let raf = 0, prev = [], dir = "", next = 0;
  const mark = on => { if (on) document.documentElement.dataset.nav = "pad"; else delete document.documentElement.dataset.nav; };
  const off = () => mark(false); window.addEventListener("pointermove", off); window.addEventListener("keydown", off);
  const loop = () => {
    raf = requestAnimationFrame(loop); const pad = [...navigator.getGamepads()].find(p => p && p.connected); if (!pad) { prev = []; return; }
    const b = pad.buttons.map(x => x.pressed || x.value > 0.5), was = prev, hit = i => b[i] && !was[i]; const fresh = was.length > 0; prev = b;
    if (suspended || document.querySelector(".kbd.cap")) { dir = ""; return; } // en match, ou pendant la réaffectation d'un bouton
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0; const d = b[12] || ay < -0.6 ? "u" : b[13] || ay > 0.6 ? "d" : b[14] || ax < -0.6 ? "l" : b[15] || ax > 0.6 ? "r" : "";
    const now = performance.now();
    if (d && (d !== dir || now > next)) { next = now + (d !== dir ? 380 : 130); mark(true); move(d === "l" ? -1 : d === "r" ? 1 : 0, d === "u" ? -1 : d === "d" ? 1 : 0); }
    dir = d; if (!fresh) return;
    if (hit(0) || hit(9)) { mark(true); const el = document.activeElement; if (el && el !== document.body && layer().contains(el)) el.click(); else move(0, 1); }
    if (hit(1)) back(); if (hit(4)) tab(-1); if (hit(5)) tab(1);
  };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", off); window.removeEventListener("keydown", off); };
}
