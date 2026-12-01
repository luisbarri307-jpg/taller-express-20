// Mantenimiento por pieza. Son referencias generales de la industria: cada
// fabricante define sus intervalos en el manual del vehículo, y el taller los
// confirma. Nada de precios.

/** @typedef {{ what: string, when: string }} Task */
/** @typedef {{ id: string, title: string, parts: string[], tasks: Task[] }} MaintenanceItem */

/** @type {readonly MaintenanceItem[]} */
export const MAINTENANCE = Object.freeze([
  {
    id: "llantas",
    title: "Llantas y rines",
    parts: ["llantas", "rines"],
    tasks: [
      { what: "Revisar presión, incluida la de refacción", when: "Cada mes y antes de viajes" },
      { what: "Rotación de llantas", when: "Cada 10,000 km aprox." },
      { what: "Alineación y balanceo", when: "Cada 10,000–15,000 km o si el volante vibra o se jala" },
      { what: "Cambio de llantas", when: "Con dibujo menor a 1.6 mm o a los 5–6 años" },
    ],
  },
  {
    id: "frenos",
    title: "Frenos",
    parts: ["rines"],
    tasks: [
      { what: "Revisión de balatas y discos", when: "Cada 10,000 km o si rechinan o vibran" },
      { what: "Cambio de líquido de frenos", when: "Cada 2 años aprox." },
    ],
  },
  {
    id: "motor",
    title: "Motor y aceite",
    parts: [],
    tasks: [
      { what: "Cambio de aceite y filtro", when: "Cada 5,000–10,000 km o 6–12 meses, según el aceite y el manual" },
      { what: "Filtro de aire", when: "Cada 15,000–20,000 km; antes si circulas en polvo" },
      { what: "Bujías", when: "Cada 30,000–100,000 km según el tipo" },
      { what: "Refrigerante", when: "Revisar nivel cada mes; cambio cada 2–5 años" },
    ],
  },
  {
    id: "luces",
    title: "Luces",
    parts: ["faros", "calaveras"],
    tasks: [
      { what: "Revisar faros, direccionales y luces de freno", when: "Cada mes" },
      { what: "Ajuste de altura de faros", when: "Si deslumbran o alumbran poco" },
    ],
  },
  {
    id: "visibilidad",
    title: "Cristales y limpiaparabrisas",
    parts: ["cristales", "limpiaparabrisas"],
    tasks: [
      { what: "Cambio de plumas limpiaparabrisas", when: "Cada 6–12 meses o si dejan rayas" },
      { what: "Revisar estrellados del parabrisas", when: "En cada servicio" },
    ],
  },
  {
    id: "electrico",
    title: "Batería y sistema eléctrico",
    parts: [],
    tasks: [
      { what: "Prueba de batería y terminales", when: "Cada 6 meses; cambio cada 3–5 años" },
    ],
  },
  {
    id: "clima",
    title: "Aire acondicionado",
    parts: [],
    tasks: [
      { what: "Filtro de cabina", when: "Cada 15,000–20,000 km o cada año" },
      { what: "Revisión de gas y compresor", when: "Si no enfría bien" },
    ],
  },
]);

/**
 * Mantenimiento con las piezas que el modelo real sí tiene para resaltarlas.
 * `highlight` son nombres de material; vacío si el modelo no detalla esa pieza.
 * @param {{ parts: Record<string, string[]> }} model
 */
export function maintenanceFor(model) {
  return MAINTENANCE.map((item) => ({
    ...item,
    highlight: item.parts.flatMap((part) => model.parts[part] ?? []),
  }));
}
