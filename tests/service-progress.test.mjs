import test from "node:test";
import assert from "node:assert/strict";
import { vehiclePreview } from "../src/vehicle-preview.mjs";
import {
  hasSpecificModel,
  searchVehicles,
  vehicleCatalog,
} from "../src/vehicle-catalog.mjs";
import { validateServiceProgress } from "../src/validation.mjs";
import { realModelFor } from "../src/real-models.mjs";

test("el directorio solo tiene autos con modelo 3D y busca sin acentos", () => {
  const titles = new Set(
    vehicleCatalog.map(({ make, model }) => make + " " + model),
  );
  assert.equal(titles.size, vehicleCatalog.length);
  assert.ok(titles.size >= 30);
  for (const car of vehicleCatalog)
    assert.ok(
      hasSpecificModel(car) || realModelFor(car),
      car.make + " " + car.model + " no tiene modelo 3D",
    );
  assert.deepEqual(searchVehicles("nissan versa"), [
    { make: "Nissan", model: "Versa" },
  ]);
  assert.deepEqual(
    searchVehicles("jetta").map((car) => car.model),
    ["Jetta", "Jetta Sportline"],
  );
  assert.deepEqual(searchVehicles("seat leon"), [], "sin modelo 3D no aparece");
  assert.deepEqual(searchVehicles("desconocido"), []);
});

test("el modelo 3D específico requiere identificar la versión Challenger R/T", () => {
  assert.equal(
    hasSpecificModel({ make: "DODGE", model: "Challenger RT" }),
    true,
  );
  assert.equal(hasSpecificModel({ make: "Dodge", model: "Challenger" }), false);
  assert.equal(
    hasSpecificModel({ make: "Dodge", model: "Challenger Hellcat" }),
    false,
  );
  assert.equal(hasSpecificModel(null), false);
});

test("el avance valida etapa, zona y texto y descarta campos de control", () => {
  const entry = {
    phase: "diagnostico",
    zone: "ruedas_delanteras",
    title: "  Revisión de llantas  ",
    note: "Encontramos desgaste irregular.",
  };
  assert.deepEqual(
    validateServiceProgress({ ...entry, id: "forzado", customer_id: "otro" }),
    {
      ...entry,
      title: "Revisión de llantas",
    },
  );
  for (const change of [
    { phase: "entregado" },
    { zone: "constructor" },
    { title: " " },
    { note: "<script>" },
    { note: "x".repeat(2001) },
  ]) {
    assert.throws(() => validateServiceProgress({ ...entry, ...change }), {
      status: 400,
    });
  }
});
test("todos los autos del catálogo tienen una vista 3D y los perfiles no se comparten", () => {
  const previews = vehicleCatalog.map(vehiclePreview);
  assert.equal(
    new Set(previews.map((entry) => entry.id)).size,
    vehicleCatalog.length,
  );
  assert.equal(previews.filter((entry) => entry.kind === "exact").length, 1);
  assert.equal(
    previews.filter((entry) => entry.kind === "real").length,
    vehicleCatalog.length - 1,
  );
  for (const { specs } of previews.filter(
    (entry) => entry.kind === "reference",
  )) {
    assert.equal(specs.length, 4);
    assert.ok(
      specs.slice(0, 3).every((value) => Number.isFinite(value) && value > 0),
    );
  }
  const versa = vehiclePreview({ make: "Nissan", model: "Versa" });
  const ranger = vehiclePreview({ make: "Ford", model: "Ranger" });
  assert.equal(versa.specs[3], "sedan");
  assert.equal(ranger.specs[3], "pickup");
  assert.equal(
    vehiclePreview({ make: "Toyota", model: "Supra MK4" }).kind,
    "generic",
  );
});
