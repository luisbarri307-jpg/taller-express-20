import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeScan, validateScanInput, BODY_TYPES } from "../lib/vehicle-scan.mjs";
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
  const corolla = { make: "Toyota", model: "Corolla", plate: "XYZ987" };
  assert.equal(vehiclePreview(corolla, { body: "suv" }).specs[3], "suv");
  // Con modelo real, el real tiene prioridad y conserva proporciones de respaldo.
  const versa = vehiclePreview({ make: "Nissan", model: "Versa", plate: "XYZ987" }, { body: "suv" });
  assert.equal(versa.kind, "real");
  assert.ok(versa.specs);
  assert.notEqual(vehicleKey(car), vehicleKey({ ...car, plate: "OTRA1" }), "cada vehículo tiene su propia clave");
});
