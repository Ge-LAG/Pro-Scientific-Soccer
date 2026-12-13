// Textures photographiques du rendu réaliste (générées avec ForgeGUI, retouchées : éclairage aplani, raccord en
// mosaïque sans couture ; fichiers servis depuis public/textures/, préchargés par le Service Worker pour le hors-ligne).
// Chargement asynchrone et paresseux : la texture existe tout de suite (1 texel neutre) et se remplit quand l'image
// arrive ; `onReady` prévient les matériaux (passage du rendu procédural au rendu photo sans recompilation).
// Sous Node (tests, pas d'Image) : rien n'est chargé, le rendu procédural reste en place.
import * as THREE from "three";

export const PHOTO = {
  grass: "/textures/grass.jpg", // gazon naturel tondu, vue de dessus (≈ 2,5 m par motif)
  soil: "/textures/soil.jpg",   // terre tassée et herbe sèche (usure, cicatrices)
  crowd: "/textures/crowd.jpg", // tribune garnie de nuit (anneau supérieur du stade)
  sky: "/textures/sky.jpg",     // ciel nocturne et halo de la ville (équirectangulaire 2:1)
  concrete: "/textures/concrete.jpg", // béton banché (tribunes, murs)
  fabric: "/textures/fabric.jpg",     // maille polyester des maillots (micro-relief)
};

const cache = new Map();
const canLoad = () => typeof window !== "undefined" && typeof Image !== "undefined" && typeof document?.createElementNS === "function";

/**
 * Texture photo partagée (une seule par fichier pour toute la session, marquée userData.shared : disposeTree ne la
 * libère jamais). Les options (aniso, repeat) sont celles du PREMIER appel pour ce fichier : un appelant qui a besoin
 * d'autres réglages clone la texture dans onReady.
 * @param {keyof PHOTO} key
 * @param {{ repeat?: boolean, aniso?: number, onReady?: (t: THREE.Texture) => void }} [o]
 * @returns {{ texture: THREE.Texture, ready: () => boolean, off: () => void }}  off() : annule onReady (fin de match)
 */
export function photoTexture(key, { repeat = true, aniso = 8, onReady } = {}) {
  let e = cache.get(key);
  if (!e) {
    const texture = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    texture.userData.shared = true;
    texture.needsUpdate = true;
    e = { texture, loaded: false, waiters: new Set() };
    cache.set(key, e);
    if (canLoad()) {
      const entry = e;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = aniso;
        if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.userData.shared = true;
        t.needsUpdate = true;
        entry.texture = t; entry.loaded = true;
        const ws = [...entry.waiters]; entry.waiters.clear();
        for (const w of ws) { try { w(t); } catch { /* matériau libéré entre-temps */ } }
      };
      // échec (hors ligne sans cache, erreur serveur) : rendu procédural conservé ; l'entrée est oubliée pour qu'un
      // prochain stade retente le chargement, et aucun rappel n'est retenu
      img.onerror = () => { entry.waiters.clear(); if (cache.get(key) === entry) cache.delete(key); };
      img.src = PHOTO[key];
    }
  }
  const entry = e;
  let cb = null;
  if (onReady) {
    if (entry.loaded) { cb = () => onReady(entry.texture); queueMicrotask(() => { if (cb) cb(); }); }
    else { cb = onReady; entry.waiters.add(cb); }
  }
  return { get texture() { return entry.texture; }, ready: () => entry.loaded, off: () => { if (cb) entry.waiters.delete(cb); cb = null; } };
}
