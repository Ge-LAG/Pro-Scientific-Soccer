// Textures photographiques du rendu réaliste (générées avec ForgeGUI, retouchées : éclairage aplani, raccord en
// mosaïque sans couture ; fichiers servis depuis public/textures/, mis en cache par le Service Worker).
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
 * @param {keyof PHOTO} key
 * @param {{ repeat?: boolean, aniso?: number, onReady?: (t: THREE.Texture) => void }} [o]
 * @returns {{ texture: THREE.Texture, ready: () => boolean }}
 */
export function photoTexture(key, { repeat = true, aniso = 8, onReady } = {}) {
  let e = cache.get(key);
  if (!e) {
    const texture = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    texture.needsUpdate = true;
    e = { texture, loaded: false, waiters: [] };
    cache.set(key, e);
    if (canLoad()) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = aniso;
        if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.needsUpdate = true;
        e.texture.dispose();
        e.texture = t; e.loaded = true;
        for (const w of e.waiters.splice(0)) { try { w(t); } catch { /* matériau libéré entre-temps */ } }
      };
      img.onerror = () => { e.waiters.length = 0; }; // hors ligne sans cache : on garde le rendu procédural
      img.src = PHOTO[key];
    }
  }
  if (onReady) { if (e.loaded) queueMicrotask(() => onReady(e.texture)); else e.waiters.push(onReady); }
  return { get texture() { return e.texture; }, ready: () => e.loaded };
}
