// Base de conocimiento del asistente (RAG). Solo hechos de la plataforma y del
// proceso del taller; nada de precios, horarios ni promesas que el taller no haya
// confirmado. Cada fragmento es corto para que la recuperación sea precisa.
import { EXPLORER_SYSTEMS } from "../src/service-explorer.mjs";

/** @typedef {{ id: string, title: string, text: string, audience?: string[] }} Chunk */

const BASE = [
  {
    id: "taller-identidad",
    title: "Qué es Taller Express",
    text: "Taller Express es un taller automotriz con una plataforma en línea para clientes, trabajadores y administración. El cliente registra sus vehículos, solicita servicios, sigue el avance y conversa con el taller. El diagnóstico y la cotización siempre los confirma el taller después de revisar el vehículo.",
  },
  {
    id: "registrar-vehiculo",
    title: "Cómo registrar un vehículo",
    text: "Para registrar un vehículo: entra como cliente, abre Mi taller → Vehículos y pulsa Agregar vehículo. Escribe marca, modelo y placa, o elígelo del directorio de modelos. La placa se guarda sin guiones ni espacios y no puede repetirse en tu cuenta. Después usa Ver auto en 3D para verlo en el visor.",
    audience: ["cliente"],
  },
  {
    id: "visor-3d-vehiculo",
    title: "Modelo 3D de tu vehículo",
    text: "El visor muestra un modelo 3D generado con las proporciones del tipo de carrocería de tu vehículo (sedán, SUV, pickup, hatchback, coupé). Es una representación, no un escaneo de tu auto. Puedes elegir el color de la vista. El Dodge Challenger R/T tiene un modelo específico con licencia.",
  },
  {
    id: "solicitar-servicio",
    title: "Cómo solicitar un servicio",
    text: "Para solicitar un servicio: en Mi taller → Solicitudes elige el vehículo, el tipo de servicio (Diagnóstico, Mantenimiento o Revisión general) y describe qué notas: ruido, vibración, testigo encendido, cuándo pasa. Puedes adjuntar una foto JPG, PNG o WebP. Si antes elegiste sistemas en el explorador 3D del inicio, se agregan solos a la descripción.",
    audience: ["cliente"],
  },
  {
    id: "explorador-3d",
    title: "Explorador 3D del inicio",
    text: "En el inicio, la sección Explorar en 3D permite girar un auto de referencia, abrirlo en despiece, usar rayos X y tocar sistemas (motor, frenos, suspensión, neumáticos, electricidad, carrocería, pintura, transmisión, climatización, mantenimiento). Los sistemas elegidos se guardan en el navegador y llegan al formulario de solicitud al iniciar sesión.",
  },
  {
    id: "etapas-servicio",
    title: "Etapas de un servicio",
    text: "Cada servicio avanza por cuatro etapas: Recibida (el taller tiene tu solicitud), Diagnóstico (se revisa el vehículo), Reparación (se trabaja en él) y Listo (puedes recogerlo). El trabajador asignado o la administración cambian la etapa; el cliente la ve en Mi taller y puede recibir avisos por correo.",
  },
  {
    id: "seguimiento-avances",
    title: "Avances y zonas del vehículo",
    text: "El trabajador publica avances con título, nota y zona del vehículo (motor, frente, trasera, ruedas, interior, parte inferior). En la ficha del servicio el cliente ve esos avances y la zona resaltada en el modelo 3D.",
  },
  {
    id: "mensajes-taller",
    title: "Cómo escribir al taller",
    text: "Para conversar con el taller abre Mensajes en Mi taller o el botón de mensajes dentro de la ficha del servicio. Puedes enviar texto y fotos. Los mensajes del cliente llegan al trabajador asignado o a administración, y las respuestas pueden avisarse por correo.",
  },
  {
    id: "fotos-revision",
    title: "Fotos y revisión automática",
    text: "Las fotos de una solicitud se revisan automáticamente para comprobar que muestran un vehículo; la clasificación puede equivocarse. Las fotos aprobadas solo las ven el cliente, el trabajador asignado y administración.",
  },
  {
    id: "cotizacion-autorizacion",
    title: "Cotización y autorización",
    text: "El taller prepara la cotización después del diagnóstico. Ningún trabajo adicional se hace sin autorización del cliente. El asistente no puede dar precios: los importes los define el taller en la cotización.",
  },
  {
    id: "roles-permisos",
    title: "Roles y privacidad",
    text: "Hay tres perfiles: cliente (sus vehículos y servicios), trabajador (solo servicios asignados) y administrador (todo el taller). Cada persona solo ve la información que su perfil permite; el asistente usa únicamente esos mismos datos.",
  },
  {
    id: "trabajador-flujo",
    title: "Flujo del trabajador",
    text: "El trabajador entra con la cuenta que registró el taller, abre Servicios asignados, revisa los datos del vehículo, publica avances por zona, cambia la etapa y escribe al cliente o a administración desde Mensajes.",
    audience: ["trabajador", "administrador"],
  },
  {
    id: "admin-flujo",
    title: "Flujo del administrador",
    text: "El administrador ve todas las solicitudes, asigna trabajadores, cambia roles y abre el Centro de control (operación) con agenda, cotizaciones, inventario, caja y avisos.",
    audience: ["administrador"],
  },
  {
    id: "seguridad-urgente",
    title: "Situaciones de riesgo",
    text: "Si el auto se queda sin frenos, sale humo, huele a gasolina, se enciende el testigo de temperatura en rojo o la dirección falla: detente en un lugar seguro, apaga el motor y pide ayuda o una grúa. No sigas conduciendo para llegar al taller.",
  },
  {
    id: "sintoma-frenos",
    title: "Síntomas de frenos",
    text: "Rechinido al frenar suele indicar balatas gastadas; vibración en el pedal o el volante, discos deformados; pedal largo o esponjoso, aire o fuga en el sistema hidráulico. Son orientaciones: el taller confirma con inspección. Un pedal que se va al fondo es una urgencia.",
  },
  {
    id: "sintoma-motor",
    title: "Síntomas de motor",
    text: "Testigo de motor encendido, pérdida de potencia, tirones o consumo alto pueden venir de encendido, inyección, sensores o mezcla. Un testigo parpadeante o sobrecalentamiento requiere detenerse. El taller usa escáner OBD-II y pruebas para diagnosticar.",
  },
  {
    id: "sintoma-suspension",
    title: "Síntomas de suspensión y dirección",
    text: "Golpeteo en baches, el auto se inclina o rebota, desgaste irregular de llantas o volante desalineado suelen apuntar a amortiguadores, bujes, rótulas o alineación.",
  },
  {
    id: "sintoma-electrico",
    title: "Síntomas eléctricos",
    text: "Arranque lento, luces débiles o tablero intermitente suelen venir de batería, terminales o alternador. Si el auto no arranca, una prueba de batería y carga es el primer paso.",
  },
  {
    id: "sintoma-transmision",
    title: "Síntomas de transmisión",
    text: "Cambios bruscos, patinado, ruido al acelerar o fugas rojizas bajo el auto pueden indicar problemas de transmisión o embrague. Conviene no forzarla y solicitar diagnóstico.",
  },
  {
    id: "sintoma-clima",
    title: "Aire acondicionado y calefacción",
    text: "Si el aire no enfría, puede faltar gas refrigerante, fallar el compresor o el electroventilador. Olores al encenderlo suelen deberse a filtro de cabina sucio.",
  },
  {
    id: "mantenimiento-preventivo",
    title: "Mantenimiento preventivo",
    text: "El mantenimiento preventivo incluye aceite y filtros, revisión de frenos, niveles, llantas, batería y luces. La frecuencia depende del manual del fabricante, el kilometraje y el uso; el taller la confirma para cada vehículo.",
  },
  {
    id: "cuenta-acceso",
    title: "Cuenta y acceso",
    text: "Las cuentas públicas nacen como cliente. Se entra con correo y contraseña o con Google si está activo. La sesión caduca en una hora por seguridad. Los trabajadores usan la cuenta que registró el taller.",
  },
];

const SYSTEMS = EXPLORER_SYSTEMS.map((system) => ({
  id: "sistema-" + system.id,
  title: "Servicio de " + system.label.toLowerCase(),
  text: `${system.label}: ${system.detail} Síntomas habituales: ${system.summary}${system.approximate ? " En el modelo 3D se muestra como zona de referencia." : ""}`,
}));

/** @type {readonly Chunk[]} */
export const KNOWLEDGE = Object.freeze([...BASE, ...SYSTEMS]);

const STOP = new Set(
  "a al algo como con de del el en es esta este la las lo los mi mis me para por que se si su sus un una y o mas hay tengo puedo como cual cuales donde cuando".split(" "),
);
const normalize = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9ñ ]+/g, " ");
const stem = (word) => (word.length > 5 ? word.slice(0, 5) : word);
const terms = (text) =>
  normalize(text)
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(stem);

const index = KNOWLEDGE.map((chunk) => new Set(terms(chunk.title + " " + chunk.title + " " + chunk.text)));
const documentFrequency = new Map();
for (const set of index) for (const term of set) documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);

/** Puntaje léxico (IDF) de cada fragmento para la consulta. */
export function lexicalScores(query, chunks = KNOWLEDGE) {
  const q = new Set(terms(query));
  return chunks.map((_, i) => {
    let score = 0;
    for (const term of q)
      if (index[i]?.has(term)) score += Math.log(1 + KNOWLEDGE.length / (documentFrequency.get(term) ?? 1));
    return score;
  });
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * Recupera los fragmentos más útiles. Con embeddings combina similitud semántica
 * (peso principal) y léxica; sin ellos usa solo la léxica.
 * @param {string} query
 * @param {number[] | null} queryVector
 * @param {number[][] | null} vectors  uno por fragmento de KNOWLEDGE
 * @param {number} k
 * @param {string} [role]
 */
export function retrieve(query, queryVector, vectors, k = 4, role) {
  const lexical = lexicalScores(query);
  const maxLex = Math.max(...lexical, 1e-9);
  const scored = KNOWLEDGE.map((chunk, i) => {
    const semantic = queryVector && vectors?.[i] ? cosine(queryVector, vectors[i]) : 0;
    const lex = lexical[i] / maxLex;
    const score = queryVector && vectors ? semantic * 0.75 + lex * 0.25 : lex;
    return { chunk, score };
  }).filter(({ chunk }) => !role || !chunk.audience || chunk.audience.includes(role));
  return scored
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ chunk }) => chunk);
}
