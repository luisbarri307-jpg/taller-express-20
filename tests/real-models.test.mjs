import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { REAL_MODELS, realModelFor } from "../src/real-models.mjs";
import { MAINTENANCE, maintenanceFor } from "../src/maintenance-catalog.mjs";
import { vehiclePreview } from "../src/vehicle-preview.mjs";

const glbJson = async (file) => {
  const glb = await readFile(new URL("../public" + file, import.meta.url));
  return JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
};

test("cada modelo real existe, pesa poco, tiene licencia comercial y sus materiales", async () => {
  for (const model of REAL_MODELS) {
    const { size } = await stat(new URL("../public" + model.file, import.meta.url));
    assert.ok(size < 2_000_000, model.id + " pesa " + size);
    assert.match(model.file, /-v\d+\.glb$/);
    const json = await glbJson(model.file);
    assert.match(json.asset.extras?.license ?? "", /^CC-BY-4\.0/, "solo CC BY (uso comercial con atribución)");
    assert.doesNotMatch(json.asset.extras.license, /NC/);
    const materials = new Set(json.materials.map((m) => m.name));
    for (const name of [...model.paint, ...Object.values(model.parts).flat()])
      assert.ok(materials.has(name), `${model.id}: falta el material ${name}`);
    assert.ok(model.author && model.source && model.license);
  }
});

test("detecta el modelo real por marca y modelo, sin confundir otros autos", () => {
  assert.equal(realModelFor({ make: "Nissan", model: "Versa" })?.id, "nissan-versa");
  assert.equal(realModelFor({ make: "NISSAN", model: "versa sense 2019" })?.id, "nissan-versa");
  assert.equal(realModelFor({ make: "Nissan", model: "Tiida" })?.id, "nissan-versa");
  assert.equal(realModelFor({ make: "Nissan", model: "Sentra" }), undefined);
  assert.equal(realModelFor({ make: "Toyota", model: "Versa" }), undefined);
  const preview = vehiclePreview({ make: "Nissan", model: "Versa", plate: "ABC123" });
  assert.equal(preview.kind, "real");
  assert.equal(preview.model.id, "nissan-versa");
});

test("el mantenimiento por pieza es coherente y no inventa precios", () => {
  const ids = new Set();
  for (const item of MAINTENANCE) {
    assert.ok(item.id && item.title && item.tasks.length, item.id);
    assert.ok(!ids.has(item.id));
    ids.add(item.id);
    for (const task of item.tasks) {
      assert.ok(task.what && task.when, item.id);
      assert.doesNotMatch(task.what + task.when, /\$\s?\d/, "sin precios");
    }
  }
  const versa = REAL_MODELS.find((m) => m.id === "nissan-versa");
  const items = maintenanceFor(versa);
  assert.ok(items.some((i) => i.id === "llantas" && i.highlight.length > 0), "llantas se resaltan en el modelo");
  assert.ok(items.some((i) => i.id === "motor" && i.highlight.length === 0), "motor no detallado: sin resaltado");
});
