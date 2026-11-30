import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EXPLORER_SYSTEMS,
  EXPLODE_PLAN,
  SELECTION_STORAGE_KEY,
  explodeOffset,
  normalizeSelection,
  parseStoredSelection,
  requestDraft,
  serializeSelection,
  suggestedService,
  systemById,
  toggleSystem,
} from "../src/service-explorer.mjs";
import { SERVICES, validateRequest, invalidText } from "../src/validation.mjs";

const REQUIRED = [
  "motor",
  "frenos",
  "suspension",
  "neumaticos",
  "electricidad",
  "carroceria",
  "pintura",
  "transmision",
  "climatizacion",
  "mantenimiento",
];

test("el catálogo 3D cubre los diez sistemas del plan con datos completos", () => {
  assert.deepEqual(
    EXPLORER_SYSTEMS.map((s) => s.id),
    REQUIRED,
  );
  for (const s of EXPLORER_SYSTEMS) {
    assert.ok(s.label && s.summary && s.detail, s.id);
    assert.ok(Array.isArray(s.parts) && s.parts.length > 0, s.id);
    assert.equal(s.anchor.length, 3, s.id);
    for (const v of s.anchor) assert.ok(v >= 0 && v <= 1, s.id);
    assert.equal(typeof s.approximate, "boolean", s.id);
    // Copy shown to people must pass the same text filter as forms.
    assert.ok(!invalidText.test(s.label + s.summary + s.detail), s.id);
  }
  assert.ok(Object.isFrozen(EXPLORER_SYSTEMS));
});

test("los sistemas sin pieza dedicada en el modelo se marcan como aproximados", () => {
  for (const id of ["suspension", "transmision", "climatizacion"])
    assert.equal(systemById(id).approximate, true, id);
  for (const id of ["motor", "neumaticos", "frenos"])
    assert.equal(systemById(id).approximate, false, id);
  assert.equal(systemById("inexistente"), undefined);
});

test("la selección alterna, conserva el orden del catálogo e ignora ids ajenos", () => {
  let s = toggleSystem([], "pintura");
  s = toggleSystem(s, "motor");
  assert.deepEqual(s, ["motor", "pintura"]);
  assert.deepEqual(toggleSystem(s, "motor"), ["pintura"]);
  assert.deepEqual(toggleSystem(s, "__proto__"), s);
  const before = [...s];
  toggleSystem(s, "frenos");
  assert.deepEqual(s, before, "no muta la selección original");
});

test("normaliza selecciones dañadas sin lanzar errores", () => {
  assert.deepEqual(normalizeSelection(null), []);
  assert.deepEqual(normalizeSelection("motor"), []);
  assert.deepEqual(
    normalizeSelection(["frenos", "frenos", 4, "x", "motor", { id: "pintura" }]),
    ["motor", "frenos"],
  );
});

test("la selección persistida se recupera y rechaza versiones o JSON inválidos", () => {
  const raw = serializeSelection(["frenos", "motor"]);
  assert.deepEqual(JSON.parse(raw), { version: 1, systems: ["motor", "frenos"] });
  assert.deepEqual(parseStoredSelection(raw), ["motor", "frenos"]);
  for (const bad of [
    null,
    "",
    "{",
    "null",
    "[]",
    JSON.stringify({ version: 2, systems: ["motor"] }),
    JSON.stringify({ version: 1, systems: "motor" }),
  ])
    assert.deepEqual(parseStoredSelection(bad), [], String(bad));
  assert.match(SELECTION_STORAGE_KEY, /^taller-express:/);
});

test("el servicio sugerido siempre pertenece al catálogo del servidor", () => {
  assert.equal(suggestedService([]), "Revisión general");
  assert.equal(suggestedService(["mantenimiento"]), "Mantenimiento");
  assert.equal(suggestedService(["motor", "frenos"]), "Diagnóstico");
  assert.equal(suggestedService(REQUIRED), "Revisión general");
  for (const ids of [[], ["mantenimiento"], ["motor"], REQUIRED])
    assert.ok(SERVICES.includes(suggestedService(ids)));
});

test("el borrador de solicitud pasa la validación existente del servidor", () => {
  assert.equal(requestDraft([]), "");
  const draft = requestDraft(["frenos", "motor"]);
  assert.match(draft, /Motor, Frenos/);
  const checked = validateRequest({
    vehicle_id: "11111111-1111-4111-8111-111111111111",
    service: suggestedService(["frenos", "motor"]),
    description: draft + "Ruido al frenar.",
  });
  assert.equal(checked.service, "Diagnóstico");
  assert.ok(requestDraft(REQUIRED).length < 2000);
});

test("el despiece aleja cada pieza hacia su lado y es reversible", () => {
  const door = EXPLODE_PLAN.BodyDoorLColor1;
  const right = explodeOffset(door, { x: 0.9, y: 0.6, z: 0.1 }, 1);
  const left = explodeOffset(door, { x: -0.9, y: 0.6, z: 0.1 }, 1);
  assert.ok(right.x > 0 && left.x < 0);
  assert.deepEqual(explodeOffset(door, { x: 0.9, y: 0.6, z: 0.1 }, 0), {
    x: 0,
    y: 0,
    z: 0,
  });
  const hood = explodeOffset(EXPLODE_PLAN.BodyHood, { x: 0, y: 0.9, z: 1.6 }, 1);
  assert.ok(hood.y > 0 && hood.z > 0);
  // Progress outside 0..1 is clamped so a late frame cannot overshoot.
  assert.deepEqual(
    explodeOffset(door, { x: 1, y: 0, z: 0 }, 3),
    explodeOffset(door, { x: 1, y: 0, z: 0 }, 1),
  );
  for (const s of EXPLORER_SYSTEMS)
    for (const part of s.parts)
      assert.equal(typeof part, "string", s.id);
});

test("todas las piezas citadas existen en el modelo licenciado del inicio", async () => {
  const { readFile } = await import("node:fs/promises");
  const { HOME_MODEL } = await import("../src/models.mjs");
  const glb = await readFile(new URL("../public" + HOME_MODEL, import.meta.url));
  assert.equal(glb.toString("utf8", 0, 4), "glTF");
  const length = glb.readUInt32LE(12);
  const json = JSON.parse(glb.toString("utf8", 20, 20 + length));
  const names = new Set(json.nodes.map((node) => node.name));
  for (const s of EXPLORER_SYSTEMS)
    for (const part of s.parts) assert.ok(names.has(part), s.id + ": " + part);
  for (const part of Object.keys(EXPLODE_PLAN))
    assert.ok(names.has(part), "despiece: " + part);
});

test("el escalonado respeta el retraso y termina en 1", async () => {
  const { stagger, easeInOut } = await import("../src/service-explorer.mjs");
  assert.equal(stagger(0.1, 0.2), 0);
  assert.equal(stagger(1, 0.2), 1);
  assert.ok(stagger(0.6, 0.2) > 0 && stagger(0.6, 0.2) < 1);
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  assert.equal(easeInOut(Number.NaN), 0);
});

test("los modelos publicados existen, conservan piezas clave y respetan su presupuesto de peso", async () => {
  const { readFile, stat } = await import("node:fs/promises");
  const { HOME_MODEL, CHALLENGER_MODEL } = await import("../src/models.mjs");
  const budget = { [HOME_MODEL]: 1_500_000, [CHALLENGER_MODEL]: 850_000 };
  for (const [model, max] of Object.entries(budget)) {
    assert.match(model, /-v\d+\.glb$/, "nombre versionado para la caché inmutable");
    const url = new URL("../public" + model, import.meta.url);
    const { size } = await stat(url);
    assert.ok(size <= max, model + " pesa " + size + " bytes");
    const glb = await readFile(url);
    const json = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
    assert.ok(json.asset.copyright || json.asset.extras?.license, model + " sin atribución");
  }
  const home = await readFile(new URL("../public" + HOME_MODEL, import.meta.url));
  const names = new Set(
    JSON.parse(home.toString("utf8", 20, 20 + home.readUInt32LE(12))).nodes.map((n) => n.name),
  );
  // Puertas del visor del portal.
  for (const door of ["BodyDoorLColor1", "BodyDoorRColor1"]) assert.ok(names.has(door), door);
});
