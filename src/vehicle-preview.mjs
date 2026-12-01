import { hasSpecificModel } from "./vehicle-catalog.mjs";
import { realModelFor } from "./real-models.mjs";

// Proporciones típicas (largo, ancho, alto en metros y carrocería) de autos comunes en
// México. No forman parte del directorio (solo autos con modelo 3D con licencia); sirven
// para el auto aproximado cuando el cliente escribe un modelo sin archivo 3D.
/** @type {[string, string, number, number, number, string][]} */
const references = [
  ["Audi", "A3", 4.5, 1.82, 1.42, "sedan"],
  ["Audi", "A4", 4.76, 1.85, 1.43, "sedan"],
  ["Audi", "Q3", 4.48, 1.85, 1.59, "suv"],
  ["BMW", "Serie 3", 4.71, 1.83, 1.44, "sedan"],
  ["BMW", "X1", 4.5, 1.84, 1.64, "suv"],
  ["BMW", "X3", 4.76, 1.92, 1.66, "suv"],
  ["Chevrolet", "Aveo", 4.49, 1.7, 1.49, "sedan"],
  ["Chevrolet", "Onix", 4.47, 1.73, 1.47, "sedan"],
  ["Chevrolet", "S10 Max", 5.37, 1.9, 1.81, "pickup"],
  ["Chevrolet", "Spark", 3.64, 1.6, 1.48, "hatch"],
  ["Chevrolet", "Tracker", 4.27, 1.79, 1.63, "suv"],
  ["Chevrolet", "Trax", 4.54, 1.83, 1.56, "suv"],
  ["Dodge", "Attitude", 4.31, 1.67, 1.51, "sedan"],
  ["Dodge", "Challenger R/T", 5.03, 1.92, 1.46, "coupe"],
  ["Dodge", "Journey", 4.89, 1.84, 1.69, "suv"],
  ["Ford", "Escape", 4.59, 1.88, 1.68, "suv"],
  ["Ford", "F-150", 5.89, 2.03, 1.95, "pickup"],
  ["Ford", "Fiesta", 4.04, 1.73, 1.48, "hatch"],
  ["Ford", "Focus", 4.38, 1.83, 1.45, "hatch"],
  ["Ford", "Mustang", 4.81, 1.92, 1.4, "coupe"],
  ["Ford", "Ranger", 5.37, 1.92, 1.88, "pickup"],
  ["Honda", "City", 4.55, 1.75, 1.47, "sedan"],
  ["Honda", "Civic", 4.67, 1.8, 1.41, "sedan"],
  ["Honda", "CR-V", 4.69, 1.87, 1.68, "suv"],
  ["Honda", "HR-V", 4.57, 1.84, 1.61, "suv"],
  ["Hyundai", "Creta", 4.33, 1.79, 1.63, "suv"],
  ["Hyundai", "Grand i10", 3.81, 1.68, 1.52, "hatch"],
  ["Hyundai", "Tucson", 4.64, 1.86, 1.66, "suv"],
  ["Kia", "Forte", 4.64, 1.8, 1.44, "sedan"],
  ["Kia", "K3", 4.55, 1.77, 1.47, "sedan"],
  ["Kia", "Rio", 4.07, 1.73, 1.45, "hatch"],
  ["Kia", "Seltos", 4.39, 1.8, 1.63, "suv"],
  ["Kia", "Sportage", 4.66, 1.86, 1.67, "suv"],
  ["Mazda", "Mazda2", 4.06, 1.7, 1.5, "hatch"],
  ["Mazda", "Mazda3", 4.66, 1.8, 1.44, "sedan"],
  ["Mazda", "CX-30", 4.4, 1.8, 1.54, "suv"],
  ["Mazda", "CX-5", 4.58, 1.85, 1.68, "suv"],
  ["Nissan", "March", 3.83, 1.67, 1.52, "hatch"],
  ["Nissan", "NP300", 5.26, 1.85, 1.83, "pickup"],
  ["Nissan", "Sentra", 4.64, 1.82, 1.45, "sedan"],
  ["Nissan", "Tsuru", 4.33, 1.66, 1.39, "sedan"],
  ["Nissan", "Versa", 4.5, 1.74, 1.46, "sedan"],
  ["Nissan", "X-Trail", 4.66, 1.84, 1.72, "suv"],
  ["Renault", "Duster", 4.34, 1.8, 1.68, "suv"],
  ["Renault", "Kwid", 3.73, 1.58, 1.49, "hatch"],
  ["SEAT", "Arona", 4.15, 1.78, 1.54, "suv"],
  ["SEAT", "Ibiza", 4.06, 1.78, 1.44, "hatch"],
  ["SEAT", "León", 4.37, 1.8, 1.46, "hatch"],
  ["Suzuki", "Jimny", 3.65, 1.65, 1.73, "utility"],
  ["Suzuki", "Swift", 3.86, 1.74, 1.49, "hatch"],
  ["Suzuki", "Vitara", 4.18, 1.78, 1.61, "suv"],
  ["Toyota", "Avanza", 4.4, 1.73, 1.69, "utility"],
  ["Toyota", "Corolla", 4.63, 1.78, 1.44, "sedan"],
  ["Toyota", "Hilux", 5.33, 1.86, 1.82, "pickup"],
  ["Toyota", "RAV4", 4.6, 1.86, 1.69, "suv"],
  ["Toyota", "Yaris", 4.43, 1.74, 1.48, "sedan"],
  ["Volkswagen", "Golf", 4.28, 1.79, 1.46, "hatch"],
  ["Volkswagen", "Jetta", 4.74, 1.8, 1.46, "sedan"],
  ["Volkswagen", "Polo", 4.08, 1.75, 1.45, "hatch"],
  ["Volkswagen", "Saveiro", 4.49, 1.71, 1.57, "pickup"],
  ["Volkswagen", "Taos", 4.47, 1.84, 1.62, "suv"],
  ["Volkswagen", "Vento", 4.39, 1.7, 1.47, "sedan"],
];
const key = (text) =>
  text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const previews = new Map(
  references.map(([make, model, ...specs], index) => [
    key(make + model),
    { car: { make, model }, specs: /** @type {[number, number, number, string]} */ (specs), version: index },
  ]),
);

/** Clave estable por vehículo: marca + modelo + placa (la placa es única por cliente). */
export function vehicleKey(vehicle) {
  return key(vehicle.make + vehicle.model) + (vehicle.plate ? ":" + key(vehicle.plate) : "");
}

/** Proporciones típicas por carrocería, para la detectada por IA. */
const BODY_SPECS = {
  sedan: [4.52, 1.78, 1.46, "sedan"],
  hatch: [4.1, 1.75, 1.48, "hatch"],
  coupe: [4.6, 1.85, 1.35, "coupe"],
  suv: [4.6, 1.85, 1.68, "suv"],
  utility: [3.9, 1.72, 1.75, "utility"],
  pickup: [5.3, 1.9, 1.82, "pickup"],
};

/**
 * @param {{make:string, model:string, plate?:string} | null | undefined} vehicle
 * @param {{body?: string, noReal?: boolean}} [look] carrocería detectada por AI Scan (tiene prioridad); noReal evita el modelo real
 */
export function vehiclePreview(vehicle, look) {
  if (!vehicle) return null;
  const id = vehicleKey(vehicle);
  if (hasSpecificModel(vehicle)) return { id, kind: "exact" };
  // Modelo real con licencia para esta marca y modelo: tiene prioridad sobre los generados.
  const real = look?.noReal ? undefined : realModelFor(vehicle);
  if (real) {
    // Proporciones de respaldo (zonas de servicio y vistas sin el modelo real).
    const base = previews.get(key(vehicle.make + vehicle.model));
    return { id, kind: "real", model: real, specs: base?.specs ?? BODY_SPECS[real.body], version: base?.version ?? 0 };
  }
  const scanned = look?.body && BODY_SPECS[look.body];
  if (scanned) {
    const base = previews.get(key(vehicle.make + vehicle.model));
    // Si el catálogo conoce el modelo, se conservan sus medidas con la carrocería detectada.
    const specs = base && base.specs[3] === look.body ? base.specs : scanned;
    return { id, kind: "scanned", specs, version: base?.version ?? 0 };
  }
  const matched =
    previews.get(key(vehicle.make + vehicle.model)) ??
    [...previews.values()].find(
      ({ car }) =>
        key(car.make) === key(vehicle.make) &&
        key(vehicle.model).startsWith(key(car.model)),
    );
  if (matched)
    return {
      id,
      kind: "reference",
      specs: matched.specs,
      version: matched.version,
    };
  const version = [...id].reduce(
    (sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0,
    0,
  );
  const body = /escalade|suburban|tahoe|suv|cherokee/.test(id)
    ? "suv"
    : /supra|mustang|camaro|coupe/.test(id)
      ? "coupe"
      : /pickup|ram|silverado/.test(id)
        ? "pickup"
        : "sedan";
  /** @type {Record<string, [number, number, number, string]>} */
  const fallback = {
    suv: [4.94, 1.96, 1.79, body],
    coupe: [4.45, 1.85, 1.32, body],
    pickup: [5.3, 1.91, 1.81, body],
    sedan: [4.52, 1.78, 1.46, body],
  };
  return { id, kind: "generic", specs: fallback[body], version };
}
