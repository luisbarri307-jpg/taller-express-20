// Despiece automático para modelos sin plan por pieza (los archivos de terceros
// no nombran sus piezas). Cada isla de geometría se asigna a una zona del auto
// según dónde está; todas las islas de una zona se mueven juntas, como una pieza.

/** @typedef {import("./service-explorer.mjs").ExplodeSpec} ExplodeSpec */

/**
 * Zona de una isla. `center` va normalizado al auto: x de -1 a 1 (lados),
 * y de 0 (piso) a 1 (techo), z de -1 a 1 (frente en +z). `size` es la fracción
 * del ancho (x), alto (y) y largo (z) del auto que ocupa la isla.
 * Devuelve null para lo que se queda en su lugar (carrocería, piso, chasis).
 * @param {{x:number,y:number,z:number}} center @param {{x:number,y:number,z:number}} size
 * @returns {{ key: string, spec: ExplodeSpec } | null}
 */
export function autoZone(center, size) {
  // Piezas que recorren casi todo el auto: son la carrocería o el chasis.
  if (size.z > 0.6 || (size.x > 0.85 && size.z > 0.35)) return null;
  const ax = Math.abs(center.x);
  const az = Math.abs(center.z);
  const side = center.x >= 0 ? "izq" : "der";
  const end = center.z >= 0 ? "frente" : "atras";
  const zone = (/** @type {string} */ key, /** @type {ExplodeSpec} */ spec) => ({ key, spec });

  if (center.y < 0.45 && ax > 0.5 && az > 0.3 && size.y < 0.65)
    return zone(`rueda-${side}-${end}`, { outX: 1.0, outZ: 0, up: 0, delay: 0.18 });
  if (ax > 0.55) {
    if (az < 0.42)
      return zone(`puerta-${side}-${end}`, { outX: 1.0, outZ: 0, up: 0.05, delay: end === "frente" ? 0.04 : 0.08 });
    return zone(`costado-${side}-${end}`, { outX: 0.6, outZ: 0.25, up: 0.05, delay: 0.08 });
  }
  if (center.y > 0.72) {
    if (az < 0.25) return zone("techo", { outX: 0, outZ: 0, up: 1.0, delay: 0.1 });
    return zone(`cristal-${end}`, { outX: 0, outZ: 0.45, up: 0.7, delay: 0.14 });
  }
  if (az > 0.55) {
    if (center.y > 0.45) return zone(`tapa-${end}`, { outX: 0, outZ: 0.45, up: 0.6, delay: 0.06 });
    return zone(`defensa-${end}`, { outX: 0, outZ: 0.8, up: 0.05, delay: 0.06 });
  }
  if (center.y > 0.15) return zone("interior", { outX: 0, outZ: 0, up: 0.55, delay: 0.22 });
  return null;
}
