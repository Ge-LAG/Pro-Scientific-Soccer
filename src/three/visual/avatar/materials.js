// Matériaux partagés des avatars : PBR réaliste (tissu photographique), contour très fin (ombre portée).
import * as THREE from "three";
import { cached } from "../util.js";
import { photoTexture } from "../photoTextures.js";

// Rampe stylisée fluide (64 paliers, LinearFilter) : ombres profondes et modelé athlétique sans bandes cartoon
export function toonGradient() {
  return cached("av:toonRamp", () => {
    const n = 64, data = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      // courbe en S douce : ombres nettes (44..255) avec transition modelée façon PBR stylisé
      const s = t * t * (3 - 2 * t);
      data[i] = Math.round(44 + 211 * Math.pow(s, 0.85));
    }
    const t = new THREE.DataTexture(data, n, 1, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  });
}

// Matériau principal (rendu réaliste) : PBR physique (MeshStandardMaterial) à couleurs par sommet, micro-texture de
// tissu photographique (ForgeGUI, projection triplanaire dans le repère de pose : elle suit le corps animé), léger
// voile de contre-jour neutre ; la lueur des power-ups (aGlow) reste émissive.
export function bodyMaterial(quality) {
  const rim = quality === "low" ? 0.04 : 0.08;
  const weave = quality === "low" ? 0 : 1;
  return cached(`av:body:${quality}`, () => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.0 });
    const U = { uFabric: { value: null }, uFabricOn: { value: 0 } };
    if (weave) {
      const f = photoTexture("fabric", { aniso: 4, onReady: t => { U.uFabric.value = t; U.uFabricOn.value = 1; } });
      U.uFabric.value = f.texture;
    }
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aGlow;\nvarying float vGlow;\nvarying vec3 vPoseP;\nvarying vec3 vPoseN;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow; vPoseP = position; vPoseN = normal;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vGlow;\nvarying vec3 vPoseP;\nvarying vec3 vPoseN;\nuniform sampler2D uFabric;\nuniform float uFabricOn;")
        .replace("#include <color_fragment>", `#include <color_fragment>
  ${weave ? `if (uFabricOn > 0.5) {
    vec3 bw = pow(abs(normalize(vPoseN)), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
    vec3 pp = vPoseP / 0.07;
    float f = texture2D(uFabric, pp.yz).r * bw.x + texture2D(uFabric, pp.xz).r * bw.y + texture2D(uFabric, pp.xy).r * bw.z;
    diffuseColor.rgb *= mix(1.0, 0.82 + 0.3 * f, 0.55 * (1.0 - vGlow));
  }` : ""}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * vGlow * 1.15;
  float rimF = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
  totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.55, 0.9, rimF) * ${rim.toFixed(2)} * (1.0 - vGlow);`);
    };
    m.customProgramCacheKey = () => `labRealPbr${quality}`;
    return m;
  });
}

// Contour graphique fin (silhouette nette à distance compétitive, sans trait épais façon BD/cartoon)
export function outlineMaterial() {
  return cached("av:outline", () => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color("#0b0d10") }, uWidth: { value: 0.0011 } }]),
    vertexShader: `
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
uniform float uWidth;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  vec3 n = normalize(normalMatrix * objectNormal);
  float d = clamp(-mvPosition.z, 0.5, 60.0);
  mvPosition.xyz += n * uWidth * (0.45 + d * 0.08);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `
uniform vec3 uColor;
#include <common>
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
    side: THREE.BackSide,
    // la coque projette aussi l'ombre de l'avatar : faces arrière dans la carte d'ombre, comme un maillage ordinaire
    shadowSide: THREE.BackSide,
    fog: true,
  }));
}

// Verres tactiques réfléchissants (lunettes de labo, visière)
export function lensMaterial(hex) {
  return cached(`av:lens:${hex}`, () => new THREE.MeshStandardMaterial({
    color: hex, roughness: 0.12, metalness: 0.72, transparent: true, opacity: 0.46, depthWrite: false, emissive: hex, emissiveIntensity: 0.55,
  }));
}

// Étoiles d'étourdissement
export function starMaterial() {
  return cached("av:star", () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}
