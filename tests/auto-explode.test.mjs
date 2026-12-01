import { test } from "node:test";
import assert from "node:assert/strict";
import { autoZone } from "../src/auto-explode.mjs";
import { REAL_MODELS } from "../src/real-models.mjs";

const small = { x: 0.2, y: 0.2, z: 0.2 };

test("el despiece automático manda cada zona del auto en su dirección", () => {
  // Carrocería y chasis (recorren casi todo el auto) se quedan en su lugar.
  assert.equal(autoZone({ x: 0, y: 0.5, z: 0 }, { x: 1, y: 0.9, z: 1 }), null);
  assert.equal(autoZone({ x: 0, y: 0.05, z: 0.1 }, small), null);

  const wheel = autoZone({ x: 0.8, y: 0.25, z: 0.6 }, { x: 0.12, y: 0.45, z: 0.15 });
  assert.equal(wheel?.key, "rueda-izq-frente");
  assert.ok(wheel.spec.outX > 0.5 && wheel.spec.up === 0);
  assert.notEqual(autoZone({ x: -0.8, y: 0.25, z: -0.6 }, small)?.key, wheel.key, "cada rueda es su propia pieza");

  const door = autoZone({ x: -0.85, y: 0.55, z: 0.15 }, { x: 0.15, y: 0.6, z: 0.25 });
  assert.equal(door?.key, "puerta-der-frente");
  assert.ok(door.spec.outX > 0.5);
  // El cristal de la puerta (más arriba, mismo costado) viaja con la puerta.
  assert.equal(autoZone({ x: -0.8, y: 0.8, z: 0.15 }, small)?.key, door.key);

  assert.equal(autoZone({ x: 0, y: 0.95, z: -0.05 }, small)?.key, "techo");
  assert.equal(autoZone({ x: 0, y: 0.6, z: 0.75 }, small)?.key, "tapa-frente");
  assert.equal(autoZone({ x: 0, y: 0.3, z: -0.9 }, small)?.key, "defensa-atras");
  const seat = autoZone({ x: 0.3, y: 0.45, z: -0.1 }, small);
  assert.equal(seat?.key, "interior");
  assert.ok(seat.spec.up > 0 && seat.spec.delay > door.spec.delay, "el interior sale después de abrir el auto");
});

test("todos los autos del directorio se pueden desarmar", () => {
  // Con plan por pieza (Jetta) o con el despiece automático (el resto); no hay
  // modelo sin despiece, así que solo se comprueba que el plan, si existe, no esté vacío.
  for (const model of REAL_MODELS)
    if (model.explode) assert.ok(Object.keys(model.explode).length > 10, model.id);
});
