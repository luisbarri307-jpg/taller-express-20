// Modelos 3D reales por marca y modelo (con licencia comercial CC BY).
// Cada entrada declara qué materiales son pintura y qué piezas existen, porque
// los archivos de terceros no traen nombres útiles. Créditos en
// public/models/real/CREDITOS.md y dentro de cada archivo.

const normalize = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * @typedef {{
 *   id: string, label: string, make: string, models: string[], body: string,
 *   file: string, frontAxis: "+z" | "-z", author: string, license: string, source: string,
 *   paint: string[], parts: Record<string, string[]>, note?: string
 * }} RealModel
 */

/** @type {readonly RealModel[]} */
export const REAL_MODELS = Object.freeze([
  {
    id: "nissan-versa",
    label: "Nissan Versa / Tiida (hatchback)",
    make: "nissan",
    models: ["versa", "tiida"],
    body: "hatch",
    file: "/models/real/nissan-versa-v1.glb",
    frontAxis: "-z",
    author: "Velrifea",
    license: "CC BY 4.0",
    source: "https://sketchfab.com/3d-models/free-nissan-versa-18-sl-2010-3745e5e9b3ef4bacb1a9476b5f15c2c6",
    paint: ["Material.003", "Material.023"],
    parts: {
      llantas: ["Material.022"],
      rines: ["Material.037"],
      cristales: ["Material.028"],
      calaveras: ["Material.026"],
      faros: ["Material.014"],
      limpiaparabrisas: ["Material.031"],
    },
    note: "Modelo de referencia hatchback; la versión sedán comparte mecánica.",
  },
]);

/** Modelo real para un vehículo, si existe. La marca debe coincidir exactamente. */
export function realModelFor(vehicle) {
  if (!vehicle) return undefined;
  const make = normalize(vehicle.make);
  const model = normalize(vehicle.model);
  return REAL_MODELS.find(
    (entry) => entry.make === make && entry.models.some((name) => model.startsWith(name)),
  );
}
