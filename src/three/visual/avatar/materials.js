// Matériaux partagés des avatars : un seul matériau « physique » pour tout le personnage. Chaque sommet indique son
// aspect (tissu, peau, cuir, métal, cheveux...) ; le shader ajoute plis du tissu, mailles, grain de peau et ombres de contact.
import * as THREE from "three";
import { cached } from "../util.js";
import skinUrl from "./skin-detail.jpg";

// Rampe toon : 4 paliers nets (NearestFilter), encore utilisée par les verres
export function toonGradient() {
  return cached("av:toonRamp", () => {
    const t = new THREE.DataTexture(new Uint8Array([72, 138, 205, 255]), 4, 1, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  });
}
// Grain de peau (variation de teinte : joues, nez, paupières) ; gris neutre tant que l'image n'est pas chargée
const skinDetail = () => cached("av:skinDetail", () => {
  const u = { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) };
  u.value.needsUpdate = true;
  new THREE.TextureLoader().load(skinUrl, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; u.value = t; }, undefined, () => {});
  return u;
});

const NOISE = `
float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float labHeight(vec3 p, float k, float px) {
  float fine = smoothstep(.0045, .0012, px);
  if (k < 1.5) { vec3 q = p + .02 * vec3(n3(p * 9.), 0., n3(p * 9. + 7.)); return .0062 * n3(q * vec3(21., 7., 21.)) + .0022 * n3(q * vec3(44., 26., 44.) + 3.); }
  if (k < 3.5) return .0011 * fine * sin(p.y * 520.) * sin((p.x + p.z) * 520.) + .002 * n3(p * 20.);
  if (k < 4.5) return fine * .004 * n3(p * vec3(150., 60., 150.)) + .005 * n3(p * vec3(46., 26., 46.));
  return fine * .0016 * n3(p * vec3(300., 36., 300.)) + .0028 * n3(p * vec3(95., 18., 95.));
}`;

export function bodyMaterial(quality) {
  const low = quality === "low";
  return cached(`av:body:${quality}`, () => {
    const m = low ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
    m.onBeforeCompile = sh => {
      sh.uniforms.uSkin = skinDetail();
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aGlow;\nattribute vec4 aSurf;\nattribute vec2 aSkinUv;\nvarying float vGlow;\nvarying vec4 vSurf;\nvarying vec2 vSkinUv;\nvarying vec3 vRest;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow; vSurf = aSurf; vSkinUv = aSkinUv; vRest = position;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying float vGlow;\nvarying vec4 vSurf;\nvarying vec2 vSkinUv;\nvarying vec3 vRest;\nuniform sampler2D uSkin;\n${low ? "" : NOISE}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
  vec3 skinTex = texture2D(uSkin, max(vSkinUv, 0.)).rgb * 2.;
  if (vSkinUv.x >= 0.) diffuseColor.rgb *= mix(vec3(1.), skinTex, .85);
  ${low ? "" : "float labH = vSurf.w < .5 || abs(vSurf.w - 2.) < .5 ? 0. : labHeight(vRest, vSurf.w, length(fwidth(vRest))); if (vSurf.w > 3.5) diffuseColor.rgb *= .78 + 80. * labH;"}`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSurf.y;")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurf.z;")
        .replace("#include <normal_fragment_maps>", low ? "#include <normal_fragment_maps>" : `#include <normal_fragment_maps>
  if (vSurf.w > .5 && abs(vSurf.w - 2.) > .5) {
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec3 gr = sign(det) * (dFdx(labH) * r1 + dFdy(labH) * r2);
    float fade = smoothstep(26., 6., length(vViewPosition)) * (vSurf.w > 4.5 ? .45 : 1.);
    normal = normalize(mix(normal, normalize(abs(det) * normal - gr), fade));
  }`)
        .replace("#include <aomap_fragment>", `float labAo = vSurf.x;
  reflectedLight.indirectDiffuse *= labAo;
  reflectedLight.directDiffuse *= .45 + .55 * labAo;
  ${low ? "" : "reflectedLight.directSpecular *= labAo;"}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * vGlow;
  float rimF = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
  totalEmissiveRadiance += diffuseColor.rgb * pow(rimF, 3.) * ${low ? "0.25" : "0.4"} * (1.0 - vGlow);`);
    };
    m.customProgramCacheKey = () => `labBody${quality}`;
    return m;
  });
}

// Verres translucides (lunettes de labo, visière)
export function lensMaterial(hex) {
  return cached(`av:lens:${hex}`, () => new THREE.MeshToonMaterial({
    color: hex, gradientMap: toonGradient(), transparent: true, opacity: 0.38, depthWrite: false, emissive: hex, emissiveIntensity: 0.35,
  }));
}

// Étoiles d'étourdissement
export function starMaterial() {
  return cached("av:star", () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}
