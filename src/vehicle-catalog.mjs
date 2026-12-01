import { REAL_MODELS } from "./real-models.mjs";

// Directorio: solo autos con modelo 3D propio y licencia registrada (créditos en
// public/models/real/CREDITOS.md y public/models/CHALLENGER-LICENSE.md).
export const vehicleCatalog = [
  { make: "Dodge", model: "Challenger R/T" },
  ...REAL_MODELS.map((entry) => ({ make: entry.brand, model: entry.name })),
].sort((a, b) =>
  (a.make + " " + a.model).localeCompare(b.make + " " + b.model, "es"),
);

const normalize = (value) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

export function searchVehicles(query) {
  const words = normalize(query).split(/\s+/);
  return vehicleCatalog.filter(({ make, model }) =>
    words.every((word) => normalize(make + " " + model).includes(word)),
  );
}

export function hasSpecificModel(vehicle) {
  return (
    !!vehicle &&
    normalize(vehicle.make) === "dodge" &&
    normalize(vehicle.model).replace(/[\s/.-]/g, "") === "challengerrt"
  );
}

export const repairZones = {
  general: "Revisión general",
  motor: "Zona del motor",
  frente: "Parte delantera",
  trasera: "Parte trasera",
  ruedas_delanteras: "Ruedas delanteras",
  ruedas_traseras: "Ruedas traseras",
  interior: "Habitáculo",
  inferior: "Parte inferior",
};
