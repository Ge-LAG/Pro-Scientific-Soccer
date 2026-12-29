// Images des scientifiques (rendues à partir des avatars 3D par scripts/portraits/render.mjs)
const files = import.meta.glob("../assets/{portraits,heroes}/*.webp", { eager: true, query: "?url", import: "default" });
export const portraitOf = id => files[`../assets/portraits/${id}.webp`] || null; // buste, 240 × 240
export const heroOf = id => files[`../assets/heroes/${id}.webp`] || null;        // en pied, 620 × 860
