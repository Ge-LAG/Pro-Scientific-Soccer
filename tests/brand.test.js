// Marque « Pro Scientific Soccer » : un seul nom partout (page, manifeste, textes, serveur), logo accessible, icônes valides.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BRAND, brandTagline, footerParams, isBrandPseudo, shareLine } from "../shared/brand.js";
import { logoNode, treeToReact } from "../src/ui/logoElement.js";
import { drawBrandLockup, drawWordmark } from "../src/ui/brandCanvas.js";
import { cardInfo } from "../src/ui/cardModel.js";
import { PLAYERS } from "../shared/data/content.js";
import { openDb } from "../server/db.js";
import { createAuth } from "../server/auth.js";
import fr from "../src/i18n/fr.js";
import en from "../src/i18n/en.js";

const ROOT = path.join(import.meta.dirname, ".."), read = f => readFileSync(path.join(ROOT, f), "utf8");
const svg = (o = {}) => renderToStaticMarkup(treeToReact(createElement, logoNode({ variant: "full", size: 42, theme: "dark", animated: false, idBase: "t1", className: "", ...o })));
// contexte de dessin factice : compte les tracés et vérifie que toutes les coordonnées sont des nombres
const canvas = () => { const n = { fill: 0 }; return new Proxy({ n, globalAlpha: 1 }, { get: (o, k) => (k in o ? o[k] : k === "createLinearGradient" ? () => ({ addColorStop() {} }) : (...a) => { if (k === "fill") n.fill++; for (const v of a) if (typeof v === "number") assert.ok(Number.isFinite(v), String(k)); }), set: (o, k, v) => { o[k] = v; return true; } }); };

test("un seul nom : page, application installée, textes FR et EN", () => {
  assert.equal(BRAND.name, "Pro Scientific Soccer"); const html = read("index.html"), man = JSON.parse(read("public/manifest.webmanifest"));
  assert.match(html, /<title>Pro Scientific Soccer<\/title>/); assert.equal(man.name, BRAND.name); assert.equal(man.short_name, BRAND.short);
  for (const [name, s] of [["index.html", html], ["manifeste", JSON.stringify(man)], ["fr", Object.values(fr).join("\n")], ["en", Object.values(en).join("\n")]]) assert.doesNotMatch(s, /lab ?league/i, name);
  const old = []; const walk = d => { for (const f of readdirSync(path.join(ROOT, d))) { const p = `${d}/${f}`; if (statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (/\.(jsx?|css)$/.test(f) && /lab league/i.test(read(p))) old.push(p); } }; walk("src"); assert.deepEqual(old, [], "ancien nom affiché dans le code");
});

test("pied de page et partage d'un résultat", () => {
  assert.equal(brandTagline("en"), "Where science meets football"); assert.equal(brandTagline("xx"), brandTagline("fr"));
  for (const [lang, d] of [["fr", fr], ["en", en]]) { const s = d["footer.text"].replace(/\{(\w+)\}/g, (_, k) => footerParams(lang)[k]); assert.match(s, /^Pro Scientific Soccer · /); assert.doesNotMatch(s, /[{}]|undefined/); }
  assert.equal(shareLine({ name: "Alpha", score: 2 }, { name: "Oméga", score: 1 }), "Pro Scientific Soccer — Alpha 2-1 Oméga");
});

test("logo : titre accessible, ou caché s'il est décoratif ; deux logos sur une page ne partagent aucun identifiant", () => {
  for (const variant of ["full", "compact", "mark"]) {
    const s = svg({ variant }); assert.match(s, /role="img"/); assert.match(s, /Pro Scientific Soccer/); assert.doesNotMatch(s, /NaN|undefined/);
    const ids = [...s.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length); for (const m of s.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]), m[1]);
    const other = [...svg({ variant, idBase: "t2" }).matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.ok(!other.some(x => ids.includes(x)));
  }
  assert.match(svg({ decorative: true }), /aria-hidden="true"/);
});

test("logo du stade 3D : dessiné sur l'écran géant et les panneaux, aux bonnes proportions", () => {
  const g = canvas(), a = drawBrandLockup(g, 512, 40, 230, { align: "center" }), b = drawWordmark(g, 0, 0, 48);
  assert.ok(g.n.fill > 30); assert.ok(a.width / a.height > 2 && a.width < 1000, `${a.width}`); assert.ok(b.width / b.height > 8, `${b.width}`);
});

test("icônes : présentes et aux tailles annoncées", () => {
  for (const [f, size] of [["icon-180.png", 180], ["icon-192.png", 192], ["icon-512.png", 512], ["icon-maskable.png", 512]]) { const b = readFileSync(path.join(ROOT, "public", f)); assert.equal(b.toString("latin1", 1, 4), "PNG"); assert.equal(b.readUInt32BE(16), size, f); assert.equal(b.readUInt32BE(20), size, f); }
  assert.ok(existsSync(path.join(ROOT, "public/favicon.ico"))); assert.match(read("public/favicon.svg"), /^<svg/);
});

test("pseudos réservés : ni l'ancien ni le nouveau nom du jeu ne peuvent être pris", async () => {
  for (const p of ["PSS", "Pro_Scientific.Soccer", "Lab-League"]) assert.ok(isBrandPseudo(p), p); assert.ok(!isBrandPseudo("Passe"));
  const dir = mkdtempSync(path.join(tmpdir(), "pss-")), db = await openDb(path.join(dir, "d.json")), auth = createAuth(db);
  await assert.rejects(auth.register("Pro.Soccer", "motdepasse1"), e => e.code === "PSEUDO_RESERVED"); await db.close?.(); rmSync(dir, { recursive: true, force: true });
});

test("cartes des scientifiques : six caractéristiques, un poste, un archétype et un emblème pour chacun", () => {
  const icons = read("src/ui/icons.jsx");
  for (const p of PLAYERS) { const c = cardInfo(p); assert.equal(c.stats.length, 6); for (const s of c.stats) { assert.ok(s.value >= 1 && s.value <= 100, `${p.id} ${s.code}`); assert.ok(fr["card.code." + s.code]); } assert.ok(fr["card.role." + c.fit.role]); assert.ok(c.archetype.fr && c.archetype.en); for (const i of [c.emblem, c.archetypeIcon]) assert.match(icons, new RegExp(`(^|[\\s{,])"?${i}"?:`, "m"), i); }
});
