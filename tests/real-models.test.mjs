import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { REAL_MODELS, explodeSpecFor, realModelFor } from "../src/real-models.mjs";
import { normalizeScan } from "../lib/vehicle-scan.mjs";
import { MAINTENANCE, maintenanceFor } from "../src/maintenance-catalog.mjs";
import { vehiclePreview } from "../src/vehicle-preview.mjs";

const glbJson = async (file) => {
  const glb = await readFile(new URL("../public" + file, import.meta.url));
  return JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
};

test("cada modelo real existe, pesa poco, declara su licencia real y sus materiales", async () => {
  for (const model of REAL_MODELS) {
    const { size } = await stat(new URL("../public" + model.file, import.meta.url));
    assert.ok(size < 2_000_000, model.id + " pesa " + size);
    assert.match(model.file, /-v\d+\.glb$/);
    const json = await glbJson(model.file);
    // La licencia declarada debe ser la del archivo; las no comerciales quedan marcadas.
    const fileLicense = json.asset.extras?.license ?? "";
    const plain = (text) => text.replace(/[\s-]/g, "").toUpperCase();
    assert.ok(plain(fileLicense).startsWith(plain(model.license)), `${model.id}: ${fileLicense} ≠ ${model.license}`);
    assert.equal(model.commercial, !/NC/.test(fileLicense), model.id + ": marca comercial incorrecta");
    const materials = new Set(json.materials.map((m) => m.name));
    for (const name of [...model.paint, ...Object.values(model.parts).flat()])
      assert.ok(materials.has(name), `${model.id}: falta el material ${name}`);
    assert.ok(model.author && model.source && model.license);
  }
});

test("el despiece completo solo nombra piezas que existen en el modelo", async () => {
  for (const id of ["vw-jetta", "vw-jetta-sportline"])
    assert.ok(REAL_MODELS.find((m) => m.id === id)?.explode, id + " se desarma completo");
  for (const model of REAL_MODELS.filter((m) => m.explode)) {
    const names = (await glbJson(model.file)).nodes.map((n) => n.name ?? "");
    for (const [key, spec] of Object.entries(model.explode)) {
      assert.ok(
        names.some((name) => explodeSpecFor(model, name) === spec),
        `${model.id}: ningún nodo usa ${key}`,
      );
      assert.ok(spec.delay >= 0 && spec.delay < 1, `${model.id}: retraso de ${key}`);
    }
    for (const part of ["Ext_Door_FL#Car_Paint_CarPaint_0", "Ext_Trunk_Lid#Car_Paint_CarPaint_0", "Ext_Brake_FL_Rotor_Atlas_0"])
      assert.equal(!!explodeSpecFor(model, part), true, `${model.id}: ${part} no se desarma`);
    // La carrocería y el interior base se quedan en su lugar.
    assert.equal(explodeSpecFor(model, "Ext_Body#Car_Paint_CarPaint_0"), undefined);
    assert.equal(explodeSpecFor(model, "Int#Material_Atlas_Atlas_0"), undefined);
    assert.notEqual(explodeSpecFor(model, "Ext_Door_Limiter_FL"), undefined);
  }
});

test("reconoce el auto aunque la IA repita la marca en el modelo", () => {
  assert.equal(realModelFor({ make: "Volkswagen", model: "Volkswagen Jetta" })?.id, "vw-jetta");
  assert.equal(realModelFor({ make: "VW", model: "VW Jetta Sportline" })?.id, "vw-jetta-sportline");
  assert.equal(realModelFor({ make: "Volkswagen", model: "Jetta Sportline 2025" })?.id, "vw-jetta-sportline");
  const scan = normalizeScan({ is_vehicle: true, make: "Volkswagen", model: "Volkswagen Jetta", body_type: "sedan" });
  assert.equal(scan.make + " " + scan.model, "Volkswagen Jetta");
  assert.equal(scan.catalog_id, "vw-jetta");
  const unknown = normalizeScan({ is_vehicle: true, make: "Seat", model: "Seat Ibiza", body_type: "hatch" });
  assert.equal(unknown.model, "Ibiza");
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
