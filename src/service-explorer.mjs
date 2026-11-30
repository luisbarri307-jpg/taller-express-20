// Inicio Express 3D: catálogo de sistemas, selección persistente y reglas de despiece.
// Sin dependencias del navegador para poder probarlo con node:test.
//
// Las piezas (`parts`) son nombres de nodos de public/models/deportivo-interactivo.glb
// («Car Concept», CC BY 4.0). Es un modelo de referencia: la correspondencia entre un
// sistema y una pieza es semántica, no geométrica. Cuando el modelo no tiene la pieza
// real (suspensión, transmisión, climatización) el sistema se marca `approximate` y la
// interfaz lo dice expresamente.
//
// `anchor` es la posición del hotspot como fracción de la caja del vehículo:
// x 0→1 izquierda→derecha, y 0→1 piso→techo, z 0→1 trasera→frente (el frente está en +Z).

/** @template {{parts: string[]}} T @param {T[]} list @returns {readonly any[]} */
const freeze = (list) =>
  Object.freeze(list.map((item) => Object.freeze({ ...item, parts: Object.freeze([...item.parts]) })));

/**
 * @typedef {{
 *   id: string, label: string, summary: string, detail: string,
 *   parts: readonly string[], anchor: readonly number[],
 *   approximate: boolean, zone: string
 * }} ExplorerSystem
 */

/** @type {readonly ExplorerSystem[]} */
export const EXPLORER_SYSTEMS = freeze([
  {
    id: "motor",
    label: "Motor",
    summary: "Fallas, ruidos, pérdida de potencia o testigo encendido.",
    detail: "Diagnóstico del motor, encendido, inyección y fugas visibles.",
    parts: ["Engine", "BodyHood"],
    anchor: [0.5, 0.72, 0.86],
    approximate: false,
    zone: "motor",
  },
  {
    id: "frenos",
    label: "Frenos",
    summary: "Rechinido, vibración o pedal largo al frenar.",
    detail: "Discos, balatas y revisión del sistema de frenado.",
    parts: [
      "WheelFrontLBrakeDisc",
      "WheelFrontLBrakePad",
      "WheelFrontRBrakeDisc",
      "WheelFrontRBrakePad",
      "WheelRearLBrakeDisc",
      "WheelRearLBrakePad",
      "WheelRearRBrakeDisc",
      "WheelRearRBrakePad",
    ],
    anchor: [0.93, 0.3, 0.21],
    approximate: false,
    zone: "ruedas_delanteras",
  },
  {
    id: "suspension",
    label: "Suspensión",
    summary: "Golpeteo en baches, inclinación o desgaste irregular.",
    detail: "Amortiguadores, bujes y componentes de dirección.",
    parts: ["Axles"],
    anchor: [0.9, 0.52, 0.79],
    approximate: true,
    zone: "inferior",
  },
  {
    id: "neumaticos",
    label: "Neumáticos",
    summary: "Ponchaduras, desgaste, alineación y balanceo.",
    detail: "Llantas, rines, presión, alineación y balanceo.",
    parts: ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"],
    anchor: [0.99, 0.18, 0.78],
    approximate: false,
    zone: "ruedas_delanteras",
  },
  {
    id: "electricidad",
    label: "Electricidad",
    summary: "Batería, luces, arranque o tablero sin respuesta.",
    detail: "Batería, alternador, iluminación y cableado.",
    parts: ["BodyHeadlights", "BodyTaillights", "BodyTurnsignalsRear", "InteriorDashMid"],
    anchor: [0.78, 0.5, 0.99],
    approximate: false,
    zone: "frente",
  },
  {
    id: "carroceria",
    label: "Carrocería",
    summary: "Golpes, abolladuras y ajuste de puertas o cofre.",
    detail: "Hojalatería, puertas, cofre, cajuela y paneles.",
    parts: ["BodyDoorLColor1", "BodyDoorRColor1", "BodyRoofPanel", "BodyRearPanelsColor1", "BodyPanelsColor2"],
    anchor: [0.99, 0.55, 0.5],
    approximate: false,
    zone: "general",
  },
  {
    id: "pintura",
    label: "Pintura",
    summary: "Rayones, decoloración, pulido y detallado.",
    detail: "Retoque, pintura de paneles, pulido y protección.",
    parts: ["BodyRoofPanel", "BodyPanelsColor2", "BodyDoorLColor1", "BodyDoorRColor1"],
    anchor: [0.62, 0.97, 0.38],
    approximate: false,
    zone: "general",
  },
  {
    id: "transmision",
    label: "Transmisión",
    summary: "Cambios bruscos, patinado o ruido en el tren motriz.",
    detail: "Caja, embrague, flechas y tren motriz.",
    parts: ["Axles"],
    anchor: [0.82, 0.08, 0.52],
    approximate: true,
    zone: "inferior",
  },
  {
    id: "climatizacion",
    label: "Climatización",
    summary: "Aire acondicionado sin enfriar, olores o calefacción.",
    detail: "Aire acondicionado, calefacción y ventilación.",
    parts: ["InteriorDashMid", "InteriorDashSides", "BodyHoodTopgrill"],
    anchor: [0.36, 0.8, 0.64],
    approximate: true,
    zone: "interior",
  },
  {
    id: "mantenimiento",
    label: "Mantenimiento",
    summary: "Afinación, aceite, filtros y revisión preventiva.",
    detail: "Servicio preventivo según kilometraje y uso.",
    parts: ["Engine", "BodyWindshieldWipers"],
    anchor: [0.22, 0.7, 0.9],
    approximate: false,
    zone: "motor",
  },
]);

const byId = new Map(EXPLORER_SYSTEMS.map((system) => [system.id, system]));
const order = new Map(EXPLORER_SYSTEMS.map((system, index) => [system.id, index]));

export const SELECTION_STORAGE_KEY = "taller-express:service-selection";
const SELECTION_VERSION = 1;

/** @param {unknown} id @returns {ExplorerSystem | undefined} */
export function systemById(id) {
  return typeof id === "string" ? byId.get(id) : undefined;
}

/** Ids válidos, únicos y en el orden del catálogo. Nunca lanza.
 * @param {unknown} value @returns {string[]} */
export function normalizeSelection(value) {
  if (!Array.isArray(value)) return [];
  const unique = new Set(value.filter((id) => typeof id === "string" && byId.has(id)));
  return [...unique].sort((a, b) => order.get(a) - order.get(b));
}

/** @param {unknown} selection @param {string} id @returns {string[]} */
export function toggleSystem(selection, id) {
  const current = normalizeSelection(selection);
  if (!byId.has(id)) return current;
  return current.includes(id)
    ? current.filter((item) => item !== id)
    : normalizeSelection([...current, id]);
}

/** @param {unknown} selection @returns {string} */
export function serializeSelection(selection) {
  return JSON.stringify({ version: SELECTION_VERSION, systems: normalizeSelection(selection) });
}

/** @param {unknown} raw @returns {string[]} */
export function parseStoredSelection(raw) {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return [];
    if (data.version !== SELECTION_VERSION || !Array.isArray(data.systems)) return [];
    return normalizeSelection(data.systems);
  } catch {
    return [];
  }
}

/** Uno de los servicios que acepta el servidor (validation.mjs SERVICES).
 * @param {unknown} selection @returns {string} */
export function suggestedService(selection) {
  const ids = normalizeSelection(selection);
  if (!ids.length || ids.length >= 5) return "Revisión general";
  if (ids.length === 1 && ids[0] === "mantenimiento") return "Mantenimiento";
  return "Diagnóstico";
}

/** Texto inicial editable para la descripción de la solicitud.
 * @param {unknown} selection @returns {string} */
export function requestDraft(selection) {
  const ids = normalizeSelection(selection);
  if (!ids.length) return "";
  return "Sistemas a revisar: " + ids.map((id) => byId.get(id).label).join(", ") + ". ";
}

// Despiece: desplazamiento en unidades de escena (el auto mide 4.5 de largo).
// outX/outZ se aplican hacia el lado donde está la pieza; up es vertical.
/** @typedef {{ outX: number, outZ: number, up: number, delay: number }} ExplodeSpec */
/** @type {Readonly<Record<string, ExplodeSpec>>} */
export const EXPLODE_PLAN = Object.freeze({
  BodyHood: Object.freeze({ outX: 0, outZ: 0.55, up: 0.95, delay: 0 }),
  Engine: Object.freeze({ outX: 0, outZ: 0.3, up: 0.5, delay: 0.12 }),
  BodyDoorLColor1: Object.freeze({ outX: 0.85, outZ: 0, up: 0.05, delay: 0.05 }),
  BodyDoorRColor1: Object.freeze({ outX: 0.85, outZ: 0, up: 0.05, delay: 0.05 }),
  BodyRoofPanel: Object.freeze({ outX: 0, outZ: 0, up: 0.75, delay: 0.1 }),
  BodyRearPanelsColor1: Object.freeze({ outX: 0, outZ: 0.7, up: 0.15, delay: 0.08 }),
  BodyWindshield: Object.freeze({ outX: 0, outZ: 0.2, up: 0.45, delay: 0.14 }),
  BodyWindshieldGasket: Object.freeze({ outX: 0, outZ: 0.2, up: 0.45, delay: 0.14 }),
  BodyWindshieldWipers: Object.freeze({ outX: 0, outZ: 0.35, up: 0.3, delay: 0.16 }),
  BodyWindshieldWipersBase: Object.freeze({ outX: 0, outZ: 0.35, up: 0.3, delay: 0.16 }),
  WheelFrontL: Object.freeze({ outX: 0.8, outZ: 0, up: 0, delay: 0.18 }),
  WheelFrontR: Object.freeze({ outX: 0.8, outZ: 0, up: 0, delay: 0.18 }),
  WheelRearL: Object.freeze({ outX: 0.8, outZ: 0, up: 0, delay: 0.2 }),
  WheelRearR: Object.freeze({ outX: 0.8, outZ: 0, up: 0, delay: 0.2 }),
  Axles: Object.freeze({ outX: 0, outZ: 0, up: -0.4, delay: 0.22 }),
});

/** @param {number} value */
const clamp01 = (value) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
/** @param {number} value */
const clean = (value) => Math.round(value * 1e4) / 1e4 + 0;

/** Desplazamiento de una pieza según su centro (relativo al centro del auto) y el avance 0..1.
 * @param {ExplodeSpec} spec @param {{x:number,y:number,z:number}} center @param {number} progress
 * @returns {{x:number,y:number,z:number}} */
export function explodeOffset(spec, center, progress) {
  const t = clamp01(progress);
  return {
    x: clean(Math.sign(center.x) * spec.outX * t),
    y: clean(spec.up * t),
    z: clean(Math.sign(center.z) * spec.outZ * t),
  };
}

/** Avance escalonado de una pieza dentro de la animación global.
 * @param {number} progress @param {number} [delay] @returns {number} */
export function stagger(progress, delay = 0) {
  const t = clamp01(progress);
  const span = 1 - delay;
  return span <= 0 ? (t >= 1 ? 1 : 0) : clamp01((t - delay) / span);
}

/** @param {number} t @returns {number} */
export const easeInOut = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
