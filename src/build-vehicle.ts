import type * as Three from "three";

// Generador procedural de vehículos para autos sin modelo con licencia.
// Construye la carrocería por secciones (loft) con perfiles por tipo de carrocería,
// arcos de rueda, cabina de vidrio, rines, faros y detalles. Es una representación
// con las proporciones del modelo, no un escaneo del auto del cliente.
// Ejes: largo en Z (frente en +Z), ancho en X, alto en Y.

type Specs = [number, number, number, string];

export const DEFAULT_PAINT = "#3b3e46";

type Body = {
  cabin: [number, number, number, number]; // base trasera, techo trasero, techo delantero, base parabrisas (fracción de largo, 0 = atrás)
  belt: number; // altura de cintura / H
  rearDeck: number; // altura del cofre trasero / cintura
  noseTop: number; // altura del frente / cintura
  axles: [number, number];
  wheel: number; // radio / H
  clearance: number; // altura libre / radio
  roofSide: number; // ancho del techo / ancho
  boxy: number; // exponente de la superelipse (más alto = más cuadrado)
};

const BODIES: Record<string, Body> = {
  sedan: { cabin: [0.2, 0.31, 0.6, 0.72], belt: 0.62, rearDeck: 0.97, noseTop: 0.8, axles: [0.2, 0.79], wheel: 0.215, clearance: 0.52, roofSide: 0.74, boxy: 3.6 },
  hatch: { cabin: [0.05, 0.12, 0.6, 0.73], belt: 0.61, rearDeck: 0.98, noseTop: 0.8, axles: [0.17, 0.81], wheel: 0.205, clearance: 0.55, roofSide: 0.76, boxy: 3.8 },
  coupe: { cabin: [0.14, 0.34, 0.56, 0.7], belt: 0.6, rearDeck: 0.95, noseTop: 0.74, axles: [0.19, 0.79], wheel: 0.235, clearance: 0.42, roofSide: 0.7, boxy: 3.4 },
  suv: { cabin: [0.05, 0.1, 0.65, 0.76], belt: 0.6, rearDeck: 0.99, noseTop: 0.86, axles: [0.18, 0.8], wheel: 0.225, clearance: 0.78, roofSide: 0.8, boxy: 5.5 },
  utility: { cabin: [0.04, 0.06, 0.7, 0.79], belt: 0.58, rearDeck: 1, noseTop: 0.9, axles: [0.17, 0.81], wheel: 0.225, clearance: 0.85, roofSide: 0.86, boxy: 7 },
  pickup: { cabin: [0.42, 0.45, 0.66, 0.75], belt: 0.6, rearDeck: 1, noseTop: 0.9, axles: [0.17, 0.81], wheel: 0.23, clearance: 0.85, roofSide: 0.8, boxy: 6 },
};

/** Anillo de superelipse con el fondo ligeramente aplanado. */
function superRing(halfWidth: number, bottom: number, top: number, n: number, points = 28) {
  const ring: [number, number][] = [];
  const cy = (top + bottom) / 2;
  const b = Math.max((top - bottom) / 2, 0.001);
  for (let k = 0; k < points; k++) {
    const t = (k / points) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    const x = halfWidth * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = cy + b * Math.sign(s) * Math.abs(s) ** (2 / (s < 0 ? n + 3 : n));
    ring.push([x, y]);
  }
  return ring;
}

export function buildVehicle(
  T: typeof Three,
  [length, width, height, kind]: Specs,
  _version: number,
  color: string = DEFAULT_PAINT,
) {
  const body = BODIES[kind] ?? BODIES.sedan;
  const group = new T.Group();
  const paint = new T.MeshPhysicalMaterial({
    name: "Paint body",
    color,
    metalness: 0.62,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const glass = new T.MeshStandardMaterial({ name: "Glass", color: 0x0d1117, metalness: 0.2, roughness: 0.06 });
  const trim = new T.MeshStandardMaterial({ name: "Trim", color: 0x111214, roughness: 0.62, metalness: 0.2 });
  const rubber = new T.MeshStandardMaterial({ name: "Rubber", color: 0x101011, roughness: 0.9 });
  const alloy = new T.MeshStandardMaterial({ name: "Alloy", color: 0xb7bcc4, metalness: 0.9, roughness: 0.28 });
  const chrome = new T.MeshStandardMaterial({ name: "Chrome", color: 0xdadde2, metalness: 1, roughness: 0.12 });
  const disc = new T.MeshStandardMaterial({ name: "Disc", color: 0x6d7076, metalness: 0.85, roughness: 0.45 });
  const caliper = new T.MeshStandardMaterial({ name: "Caliper", color: 0xff5b22, roughness: 0.4, metalness: 0.3 });
  const headlight = new T.MeshStandardMaterial({ name: "Headlight", color: 0xe9f3ff, emissive: 0xdbeaff, emissiveIntensity: 1.4, roughness: 0.1 });
  const taillight = new T.MeshStandardMaterial({ name: "Taillight", color: 0x7a0b0b, emissive: 0xff2a1f, emissiveIntensity: 1.2, roughness: 0.2 });
  const plate = new T.MeshStandardMaterial({ name: "Plate", color: 0xf2f2f0, roughness: 0.5 });
  group.userData.paint = paint;

  const H = height, W = width, L = length;
  const r = H * body.wheel;
  const ground = r * body.clearance;
  const belt = H * body.belt;
  const zAt = (t: number) => -L / 2 + t * L;

  function add(geometry: Three.BufferGeometry, material: Three.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }

  /** Une anillos consecutivos en una malla cerrada con tapas. */
  function loft(rings: { z: number; ring: [number, number][] }[], material: Three.Material) {
    const n = rings[0].ring.length;
    const positions: number[] = [];
    const index: number[] = [];
    for (const { z, ring } of rings) for (const [x, y] of ring) positions.push(x, y, z);
    for (let s = 0; s < rings.length - 1; s++)
      for (let k = 0; k < n; k++) {
        const a = s * n + k, b = s * n + ((k + 1) % n);
        index.push(a, b, a + n, b, b + n, a + n);
      }
    for (const [ringIndex, flip] of [[0, true], [rings.length - 1, false]] as const) {
      const { z, ring } = rings[ringIndex];
      const cx = ring.reduce((sum, p) => sum + p[0], 0) / n;
      const cy = ring.reduce((sum, p) => sum + p[1], 0) / n;
      const center = positions.length / 3;
      positions.push(cx, cy, z);
      for (let k = 0; k < n; k++) {
        const a = ringIndex * n + k, b = ringIndex * n + ((k + 1) % n);
        if (flip) index.push(center, b, a);
        else index.push(center, a, b);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return add(geometry, material);
  }

  // ---- Carrocería inferior con arcos de rueda ---------------------------------
  const [rearAxle, frontAxle] = body.axles;
  const archHalf = (r * 1.18) / L;
  const stations: number[] = [0, 0.012, 0.04, 0.09];
  for (const axle of [rearAxle, frontAxle])
    for (const d of [-1.15, -0.85, -0.5, 0, 0.5, 0.85, 1.15]) stations.push(axle + d * archHalf);
  stations.push(0.35, 0.5, 0.62, 0.91, 0.96, 0.988, 1);
  stations.sort((a, b) => a - b);
  const deckAt = (t: number) => {
    // Altura superior de la carrocería: cajuela atrás, cofre adelante, nariz más baja.
    const rear = belt * body.rearDeck;
    const front = belt * body.noseTop;
    if (t < 0.05) return rear * (0.86 + 0.14 * (t / 0.05));
    if (t > 0.93) return front + (belt * 0.93 - front) * ((1 - t) / 0.07);
    const hood = t > body.cabin[3] ? belt - (belt - belt * 0.93) * ((t - body.cabin[3]) / (0.93 - body.cabin[3])) : belt;
    return t < body.cabin[0] ? rear + (belt - rear) * (t / Math.max(body.cabin[0], 0.05)) : hood;
  };
  const bottomAt = (t: number) => {
    let bottom = ground;
    for (const axle of [rearAxle, frontAxle]) {
      const d = Math.abs(t - axle) / archHalf;
      if (d < 1.05) bottom = Math.max(bottom, ground + (r * 2.05 - ground) * Math.sqrt(Math.max(0, 1 - (d / 1.05) ** 2)));
    }
    if (t < 0.05) bottom += (r * 0.35) * (1 - t / 0.05);
    if (t > 0.95) bottom += (r * 0.3) * ((t - 0.95) / 0.05);
    return bottom;
  };
  const halfWidthAt = (t: number) => {
    const end = Math.min(t, 1 - t);
    return (W / 2) * (end < 0.12 ? 0.84 + 0.16 * Math.sin((end / 0.12) * (Math.PI / 2)) : 1);
  };
  loft(
    stations.map((t) => ({
      z: zAt(t),
      ring: superRing(halfWidthAt(t) * (t === 0 || t === 1 ? 0.9 : 1), bottomAt(t), Math.max(deckAt(t), bottomAt(t) + 0.04), body.boxy),
    })),
    paint,
  );

  // Fondo y pasos de rueda oscuros (rellenan el corte de los arcos).
  add(new T.BoxGeometry(W * 0.86, 0.05, L * 0.86), trim, 0, ground + 0.03, 0);
  for (const axle of [rearAxle, frontAxle]) {
    const well = add(new T.CylinderGeometry(r * 1.06, r * 1.06, W * 0.84, 28, 1, true), trim, 0, r, zAt(axle));
    well.rotation.z = Math.PI / 2;
  }

  // ---- Cabina: vidrio, techo y pilares ---------------------------------------
  const [c0, c1, c2, c3] = body.cabin;
  const roofW = (W / 2) * body.roofSide;
  const cabinRing = (t: number, top: number) => {
    const baseW = halfWidthAt(t) * 0.93;
    const ring: [number, number][] = [];
    const steps = 9;
    for (let k = 0; k <= steps; k++) {
      // Lado derecho: de la cintura al techo con caída hacia dentro (tumblehome).
      const u = k / steps;
      const y = belt - 0.02 + (top - belt + 0.02) * u;
      const x = baseW + (roofW - baseW) * (u ** 1.6) - (u > 0.85 ? (u - 0.85) * roofW * 0.35 : 0);
      ring.push([x, y]);
    }
    for (let k = steps; k >= 0; k--) ring.push([-ring[k][0], ring[k][1]]);
    return ring;
  };
  const roofTop = H * 0.985;
  const cabinStations: [number, number][] = [
    [c0, belt + 0.03],
    [c0 + (c1 - c0) * 0.5, belt + (roofTop - belt) * 0.72],
    [c1, roofTop],
    [(c1 + c2) / 2, roofTop * 1.005],
    [c2, roofTop],
    [c2 + (c3 - c2) * 0.55, belt + (roofTop - belt) * 0.6],
    [c3, belt + 0.03],
  ];
  loft(cabinStations.map(([t, top]) => ({ z: zAt(t), ring: cabinRing(t, top) })), glass);
  // Techo pintado y pilares.
  const roof = loft(
    [c1 - 0.015, c1, (c1 + c2) / 2, c2, c2 + 0.01].map((t, i, all) => ({
      z: zAt(t),
      ring: superRing(roofW * (i === 0 || i === all.length - 1 ? 0.9 : 0.98), roofTop - 0.025, roofTop + 0.012, 6, 20),
    })),
    paint,
  );
  roof.position.y += 0.002;
  for (const side of [-1, 1]) {
    // Pilar B y moldura inferior de ventanas.
    add(new T.BoxGeometry(0.035, roofTop - belt, 0.07), trim, side * (roofW + (halfWidthAt(0.5) * 0.93 - roofW) * 0.45), (roofTop + belt) / 2, zAt((c1 + c2) / 2));
    add(new T.BoxGeometry(0.012, 0.018, L * (c3 - c0) * 0.92), chrome, side * halfWidthAt(0.5) * 0.935, belt + 0.01, zAt((c0 + c3) / 2));
    // Espejo.
    const mirror = add(new T.BoxGeometry(0.16, 0.08, 0.1), paint, side * (halfWidthAt(c3) + 0.06), belt + 0.08, zAt(c3) - 0.08);
    mirror.rotation.y = side * 0.12;
    // Manijas.
    for (const t of [0.42, 0.6]) add(new T.BoxGeometry(0.012, 0.022, 0.13), chrome, side * (halfWidthAt(t) + 0.004), belt * 0.9, zAt(t));
  }

  // ---- Caja de pickup ---------------------------------------------------------
  if (kind === "pickup") {
    const bedTop = belt + H * 0.08;
    const bedLen = L * (c0 - 0.03);
    const bedZ = zAt(0.015) + bedLen / 2;
    for (const side of [-1, 1]) add(new T.BoxGeometry(0.05, bedTop - belt + 0.04, bedLen), paint, side * (W / 2 - 0.05), (bedTop + belt) / 2, bedZ);
    add(new T.BoxGeometry(W - 0.1, bedTop - belt + 0.04, 0.05), paint, 0, (bedTop + belt) / 2, zAt(0.015));
    add(new T.BoxGeometry(W - 0.12, 0.02, bedLen), trim, 0, belt + 0.005, bedZ);
  }
  if (kind === "suv" || kind === "utility") {
    for (const side of [-1, 1]) add(new T.BoxGeometry(0.03, 0.03, L * (c2 - c1) * 1.05), chrome, side * roofW * 0.82, roofTop + 0.035, zAt((c1 + c2) / 2));
  }

  // ---- Frente y parte trasera -------------------------------------------------
  const front = zAt(1), rear = zAt(0);
  const noseY = belt * body.noseTop;
  for (const side of [-1, 1]) {
    const lamp = add(new T.BoxGeometry(W * 0.2, H * 0.045, 0.06), headlight, side * W * 0.31, noseY * 0.9, front - 0.04);
    lamp.rotation.y = side * -0.18;
    add(new T.BoxGeometry(W * 0.16, 0.012, 0.03), headlight, side * W * 0.31, noseY * 0.82, front - 0.03);
    // Escapes.
    const pipe = add(new T.CylinderGeometry(0.035, 0.035, 0.12, 14), chrome, side * W * 0.26, ground + 0.08, rear + 0.02);
    pipe.rotation.x = Math.PI / 2;
  }
  add(new T.BoxGeometry(W * 0.5, H * 0.1, 0.05), trim, 0, noseY * 0.62, front - 0.02);
  add(new T.BoxGeometry(W * 0.8, H * 0.035, 0.04), taillight, 0, belt * body.rearDeck * 0.86, rear + 0.02);
  for (const side of [-1, 1]) add(new T.BoxGeometry(W * 0.14, H * 0.07, 0.045), taillight, side * W * 0.36, belt * body.rearDeck * 0.8, rear + 0.03);
  add(new T.BoxGeometry(0.42, 0.11, 0.015), plate, 0, noseY * 0.4, front + 0.005);
  add(new T.BoxGeometry(0.42, 0.11, 0.015), plate, 0, belt * 0.55, rear - 0.005);

  // ---- Ruedas -----------------------------------------------------------------
  const tireWidth = W * 0.13;
  const tireProfile = [
    new T.Vector2(r * 0.64, -tireWidth / 2),
    new T.Vector2(r * 0.93, -tireWidth / 2),
    new T.Vector2(r, -tireWidth * 0.3),
    new T.Vector2(r, tireWidth * 0.3),
    new T.Vector2(r * 0.93, tireWidth / 2),
    new T.Vector2(r * 0.64, tireWidth / 2),
  ];
  const tireGeometry = new T.LatheGeometry(tireProfile, 36);
  for (const side of [-1, 1])
    for (const axle of [rearAxle, frontAxle]) {
      const wheel = new T.Group();
      wheel.position.set(side * (W / 2 - tireWidth * 0.55), r, zAt(axle));
      const tire = new T.Mesh(tireGeometry, rubber);
      tire.rotation.z = Math.PI / 2;
      wheel.add(tire);
      const face = side * (tireWidth / 2 - 0.012);
      const barrel = new T.Mesh(new T.CylinderGeometry(r * 0.64, r * 0.64, tireWidth * 0.9, 28, 1, true), trim);
      barrel.rotation.z = Math.PI / 2;
      wheel.add(barrel);
      const brake = new T.Mesh(new T.CylinderGeometry(r * 0.5, r * 0.5, 0.03, 28), disc);
      brake.rotation.z = Math.PI / 2;
      brake.position.x = face - side * 0.05;
      wheel.add(brake);
      const pinch = new T.Mesh(new T.BoxGeometry(0.05, r * 0.36, r * 0.22), caliper);
      pinch.position.set(face - side * 0.035, r * 0.28, -r * 0.18);
      wheel.add(pinch);
      const lip = new T.Mesh(new T.TorusGeometry(r * 0.63, 0.012, 8, 36), alloy);
      lip.rotation.y = Math.PI / 2;
      lip.position.x = face;
      wheel.add(lip);
      for (let k = 0; k < 5; k++) {
        const spoke = new T.Mesh(new T.BoxGeometry(0.03, r * 0.56, r * 0.11), alloy);
        spoke.position.set(face, 0, 0);
        spoke.rotation.x = (k / 5) * Math.PI * 2;
        spoke.translateY(r * 0.3);
        wheel.add(spoke);
      }
      const cap = new T.Mesh(new T.CylinderGeometry(r * 0.13, r * 0.13, 0.04, 18), chrome);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = face;
      wheel.add(cap);
      group.add(wheel);
    }

  return group;
}
