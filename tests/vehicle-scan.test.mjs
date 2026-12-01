import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeScan, validateScanInput, scanVehicle, BODY_TYPES } from "../lib/vehicle-scan.mjs";
import { vehiclePreview, vehicleKey } from "../src/vehicle-preview.mjs";

test("normaliza la respuesta del modelo sin confiar en ella", () => {
  const ok = normalizeScan({ is_vehicle: true, make: "Nissan", model: "Versa", body_type: "sedan", color_hex: "#B00020", confidence: 0.83, notes: "Vista frontal" });
  assert.deepEqual(
    { make: ok.make, model: ok.model, body: ok.body_type, color: ok.color_hex, c: ok.confidence },
    { make: "Nissan", model: "Versa", body: "sedan", color: "#b00020", c: 0.83 },
  );
  const bad = normalizeScan({ is_vehicle: "sí", make: "<script>", model: "x".repeat(300), body_type: "tanque", color_hex: "red", confidence: 7 });
  assert.equal(bad.is_vehicle, false);
  assert.equal(bad.make, "");
  assert.ok(bad.model.length <= 80);
  assert.ok(BODY_TYPES.includes(bad.body_type));
  assert.match(bad.color_hex, /^#[0-9a-f]{6}$/);
  assert.equal(bad.confidence, 1);
  assert.equal(normalizeScan(null).is_vehicle, false);
});

test("valida la foto: formato y tamaño", () => {
  assert.throws(() => validateScanInput({}), /JPG, PNG o WebP/);
  assert.throws(() => validateScanInput({ imageBase64: "data:image/gif;base64,R0lG" }), /JPG, PNG o WebP/);
  assert.throws(() => validateScanInput({ imageBase64: "data:image/jpeg;base64," + "A".repeat(5_600_001) }), /4 MB/);
  assert.equal(validateScanInput({ imageBase64: "data:image/webp;base64,UklG" }).mimeType, "image/webp");
});

test("la carrocería detectada por IA define el modelo 3D aunque el catálogo diga otra", () => {
  const car = { make: "Marca", model: "Desconocido", plate: "ABC123" };
  assert.equal(vehiclePreview(car).specs[3], "sedan");
  assert.equal(vehiclePreview(car, { body: "pickup" }).specs[3], "pickup");
  const forte = { make: "Kia", model: "Forte", plate: "XYZ987" };
  assert.equal(vehiclePreview(forte, { body: "suv" }).specs[3], "suv");
  // Con modelo real, el real tiene prioridad y conserva proporciones de respaldo.
  const versa = vehiclePreview({ make: "Nissan", model: "Versa", plate: "XYZ987" }, { body: "suv" });
  assert.equal(versa.kind, "real");
  assert.ok(versa.specs);
  assert.notEqual(vehicleKey(car), vehicleKey({ ...car, plate: "OTRA1" }), "cada vehículo tiene su propia clave");
});

test("la IA usa el nombre exacto del directorio para abrir el modelo 3D del auto", () => {
  const jetta = normalizeScan({ is_vehicle: true, make: "VW", model: "Jetta Sportline 2025", body_type: "sedan", color_hex: "#ffffff", confidence: 0.9 });
  assert.deepEqual([jetta.make, jetta.model, jetta.catalog_id], ["Volkswagen", "Jetta Sportline", "vw-jetta-sportline"]);
  const civic = normalizeScan({ is_vehicle: true, make: "Honda", model: "Civic Type R FL5", body_type: "hatch", color_hex: "#ffffff", confidence: 0.8 });
  assert.equal(civic.catalog_id, "honda-civic-type-r");
  assert.equal(vehiclePreview(civic).kind, "real");
  const otro = normalizeScan({ is_vehicle: true, make: "Kia", model: "Rio", body_type: "sedan", color_hex: "#ffffff", confidence: 0.8 });
  assert.deepEqual([otro.make, otro.model, otro.catalog_id], ["Kia", "Rio", ""], "otros autos conservan lo que dijo la IA");
  const pieza = normalizeScan({ is_vehicle: false, make: "Toyota", model: "Corolla", body_type: "sedan", color_hex: "#ffffff", confidence: 0.2 });
  assert.equal(pieza.catalog_id, "", "sin auto completo no se asigna modelo");
});

test("el aviso a la IA lista los autos con modelo 3D", async () => {
  const calls = [];
  const ai = { models: { generateContent: async (request) => { calls.push(request); return { text: JSON.stringify({ is_vehicle: true, make: "Toyota", model: "Corolla", body_type: "sedan", color_hex: "#c0c0c0", confidence: 0.9 }) }; } } };
  const result = await scanVehicle(ai, { mimeType: "image/jpeg", data: "AAAA" }, ["modelo-falso"]);
  const prompt = calls[0].contents[0].parts[0].text;
  for (const name of ["Toyota Corolla", "Honda Civic Type R", "Volkswagen Jetta Sportline", "Dodge Challenger R/T"]) assert.ok(prompt.includes(name), name);
  assert.equal(result.catalog_id, "toyota-corolla");
});

test("un pico de demanda o una respuesta cortada se reintenta antes de rendirse", async () => {
  const used = [];
  const answers = [
    () => { throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'); },
    () => ({ text: '{"is_vehicle": true, "make": "Nis' }),
    () => ({ text: JSON.stringify({ is_vehicle: true, make: "Nissan", model: "Versa", body_type: "hatch", confidence: 0.95 }) }),
  ];
  const ai = { models: { generateContent: async ({ model }) => { used.push(model); return answers[used.length - 1](); } } };
  const result = await scanVehicle(ai, { mimeType: "image/png", data: "AAAA" }, ["rapido", "respaldo"], 0);
  assert.deepEqual(used, ["rapido", "rapido", "respaldo"], "dos intentos por modelo");
  assert.equal(result.catalog_id, "nissan-versa");
  const never = { models: { generateContent: async () => { throw new Error("caído"); } } };
  await assert.rejects(scanVehicle(never, { mimeType: "image/png", data: "AAAA" }, ["a"], 0), /caído/);
});
