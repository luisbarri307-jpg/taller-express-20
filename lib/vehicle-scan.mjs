import "dotenv/config";
import { REAL_MODELS, realModelFor } from "../src/real-models.mjs";
// AI Scan: identifica marca, modelo, carrocería y color a partir de una foto del
// cliente para generar su modelo 3D. La foto solo se usa para esta consulta; no
// se guarda. El resultado siempre se muestra como sugerencia editable.

const fail = (status, message) => Object.assign(new Error(message), { status });

export const BODY_TYPES = ["sedan", "hatch", "coupe", "suv", "utility", "pickup"];

export const SCAN_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_vehicle: { type: "BOOLEAN", description: "true si la foto muestra un automóvil, camioneta o pickup como sujeto principal" },
    make: { type: "STRING", description: "Marca probable, p. ej. Nissan. Vacío si no se distingue." },
    model: { type: "STRING", description: "Modelo probable, p. ej. Versa. Vacío si no se distingue." },
    body_type: { type: "STRING", enum: BODY_TYPES, description: "Tipo de carrocería" },
    color_name: { type: "STRING", description: "Color principal de la carrocería en español" },
    color_hex: { type: "STRING", description: "Color principal de la carrocería en hexadecimal #rrggbb, sin reflejos" },
    confidence: { type: "NUMBER", description: "Confianza en marca y modelo, de 0 a 1" },
    notes: { type: "STRING", description: "Observaciones breves en español (vista de la foto, daños visibles). Máximo 160 caracteres." },
  },
  required: ["is_vehicle", "body_type", "color_hex", "confidence"],
};

const TEXT = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&+()/'’-]{0,79}$/u;
const clean = (value, max) =>
  typeof value === "string" ? value.replace(/[<>\u0000-\u001F\u007F]/g, "").trim().slice(0, max) : "";

/** Normaliza la respuesta del modelo: nunca confía en ella sin validar. */
export function normalizeScan(raw) {
  const data = raw && typeof raw === "object" ? raw : {};
  const tagged = (value) => typeof value === "string" && /[<>]/.test(value);
  const make = tagged(data.make) ? "" : clean(data.make, 50);
  const rawModel = tagged(data.model) ? "" : clean(data.model, 80);
  // La IA a veces repite la marca en el modelo («Volkswagen Jetta»): se quita.
  const model =
    make && rawModel.toLowerCase().startsWith(make.toLowerCase() + " ")
      ? rawModel.slice(make.length).trim()
      : rawModel;
  const confidence = Math.min(1, Math.max(0, Number(data.confidence) || 0));
  const color = /^#[0-9a-f]{6}$/i.test(data.color_hex ?? "") ? data.color_hex.toLowerCase() : "#3b3e46";
  // Si coincide con un auto del directorio, se usa su nombre exacto para abrir su modelo 3D.
  const known = data.is_vehicle === true ? realModelFor({ make, model }) : undefined;
  return {
    is_vehicle: data.is_vehicle === true,
    make: known ? known.brand : TEXT.test(make) ? make : "",
    model: known ? known.name : TEXT.test(model) ? model : "",
    catalog_id: known?.id ?? "",
    body_type: BODY_TYPES.includes(data.body_type) ? data.body_type : "sedan",
    color_name: clean(data.color_name, 40),
    color_hex: color,
    confidence: Math.round(confidence * 100) / 100,
    notes: clean(data.notes, 160),
  };
}

const IMAGE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

export function validateScanInput(input) {
  const match = input && typeof input.imageBase64 === "string" && input.imageBase64.match(IMAGE);
  if (!match) throw fail(400, "Sube una foto JPG, PNG o WebP de tu auto.");
  if (match[2].length > 5_600_000) throw fail(413, "La foto supera 4 MB. Usa una más ligera.");
  return { mimeType: match[1], data: match[2] };
}

const PROMPT = `Identifica el vehículo de la foto para crear su modelo 3D en un taller automotriz de México.
Devuelve marca y modelo solo si se distinguen (emblema, forma característica); si dudas, deja vacío y baja la confianza.
El color es el de la pintura de la carrocería, sin reflejos ni sombras.
Clasifica la carrocería en: sedan, hatch (hatchback), coupe, suv (SUV/crossover), utility (todoterreno compacto o van pequeña) o pickup.
is_vehicle=true solo si se ve el vehículo completo o casi completo (al menos una vista frontal, lateral o trasera de la carrocería). Si solo se ve una pieza (rin, faro, motor, interior, detalle de pintura) o no hay vehículo, is_vehicle=false y confianza baja.
El taller tiene modelo 3D de estos autos; si la foto muestra uno de ellos, escribe la marca y el modelo tal como aparecen aquí: ${[
  "Dodge Challenger R/T",
  ...REAL_MODELS.map((entry) => entry.brand + " " + entry.name),
].join("; ")}. Si es otro auto, escribe su marca y modelo reales; no lo fuerces a esta lista.`;

/**
 * Llama a Gemini con salida estructurada y devuelve el resultado normalizado.
 * Cada modelo se intenta dos veces: los picos de demanda (503) y las respuestas
 * cortadas son pasajeros, y el modelo de respaldo suele fallar a la vez.
 */
export async function scanVehicle(ai, image, models = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"], pause = 700) {
  let lastError;
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (lastError && pause) await new Promise((done) => setTimeout(done, pause));
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: PROMPT }, { inlineData: { mimeType: image.mimeType, data: image.data } }] }],
          // Margen amplio: los modelos que razonan gastan salida antes del JSON.
          config: { responseMimeType: "application/json", responseSchema: SCAN_SCHEMA, temperature: 0.1, maxOutputTokens: 2048 },
        });
        return { ...normalizeScan(JSON.parse(response.text ?? "{}")), modelUsed: model };
      } catch (error) {
        lastError = error;
      }
    }
  }
  throw lastError ?? new Error("Sin respuesta del modelo");
}
