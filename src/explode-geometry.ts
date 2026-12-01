import type * as THREE from "three";
import { autoZone } from "./auto-explode.mjs";
import { explodeOffset } from "./service-explorer.mjs";

export type ExplodePiece = { object: THREE.Object3D; offset: THREE.Vector3; delay: number };

/**
 * Separa cada malla del auto en islas de geometría conectada y las agrupa por
 * zona (puertas, ruedas, techo, interior…). Las zonas que se mueven pasan a
 * mallas nuevas que comparten los atributos del original (sin copiar vértices);
 * la malla original conserva lo que se queda en su lugar. Se ejecuta una sola
 * vez, al primer «Desarmar», para no retrasar la carga del modelo.
 */
export function autoExplode(T: typeof THREE, car: THREE.Object3D, meshes: THREE.Mesh[]): ExplodePiece[] {
  car.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(car);
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  const pieces: ExplodePiece[] = [];
  const point = new T.Vector3();

  const zoneOf = (min: THREE.Vector3, max: THREE.Vector3) => {
    const c = min.clone().add(max).multiplyScalar(0.5);
    return autoZone(
      { x: (c.x - center.x) / (size.x / 2), y: (c.y - box.min.y) / size.y, z: (c.z - center.z) / (size.z / 2) },
      { x: (max.x - min.x) / size.x, y: (max.y - min.y) / size.y, z: (max.z - min.z) / size.z },
    );
  };
  const offsetOf = (zone: NonNullable<ReturnType<typeof autoZone>>, min: THREE.Vector3, max: THREE.Vector3) => {
    const c = min.clone().add(max).multiplyScalar(0.5).sub(center);
    const off = explodeOffset(zone.spec, c, 1);
    return new T.Vector3(off.x, off.y, off.z);
  };

  for (const mesh of meshes) {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute("position");
    // Mallas con huesos o varios materiales: se mueven completas.
    if (!position || Array.isArray(mesh.material) || (mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      const b = new T.Box3().setFromObject(mesh);
      const zone = zoneOf(b.min, b.max);
      if (zone) pieces.push({ object: mesh, offset: offsetOf(zone, b.min, b.max), delay: zone.spec.delay });
      continue;
    }
    const count = position.count;
    const index = geometry.index;
    const triangles = (index ? index.count : count) / 3;
    const vertex = (i: number) => (index ? index.getX(i) : i);

    // Islas: unión de vértices por triángulo y por posición (las costuras de UV
    // duplican vértices en el mismo punto). También debe coincidir la normal:
    // los archivos comprimidos redondean posiciones y dos paneles que solo se
    // tocan quedarían unidos en una sola pieza.
    const normal = geometry.getAttribute("normal");
    const parent = new Int32Array(count);
    for (let i = 0; i < count; i++) parent[i] = i;
    const find = (i: number) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    const join = (a: number, b: number) => {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    };
    // Clave numérica (más rápida que texto); cada cubeta confirma la posición exacta.
    const welded = new Map<number, number[]>();
    const q = new Int32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = (q[i * 3] = Math.round(position.getX(i) * 1e4));
      const y = (q[i * 3 + 1] = Math.round(position.getY(i) * 1e4));
      const z = (q[i * 3 + 2] = Math.round(position.getZ(i) * 1e4));
      const key = ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0;
      const bucket = welded.get(key);
      if (!bucket) {
        welded.set(key, [i]);
        continue;
      }
      const same = bucket.find(
        (j) =>
          q[j * 3] === x &&
          q[j * 3 + 1] === y &&
          q[j * 3 + 2] === z &&
          (!normal ||
            normal.getX(i) * normal.getX(j) + normal.getY(i) * normal.getY(j) + normal.getZ(i) * normal.getZ(j) >
              0.999 * Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) *
                Math.hypot(normal.getX(j), normal.getY(j), normal.getZ(j))),
      );
      if (same === undefined) bucket.push(i);
      else join(i, same);
    }
    for (let t = 0; t < triangles; t++) {
      join(vertex(t * 3), vertex(t * 3 + 1));
      join(vertex(t * 3), vertex(t * 3 + 2));
    }

    // Caja de cada isla en coordenadas del mundo.
    const islands = new Map<number, { min: THREE.Vector3; max: THREE.Vector3 }>();
    for (let i = 0; i < count; i++) {
      const root = find(i);
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const island = islands.get(root);
      if (island) {
        island.min.min(point);
        island.max.max(point);
      } else islands.set(root, { min: point.clone(), max: point.clone() });
    }

    // Triángulos por zona; las islas de una misma zona se mueven juntas.
    type Group = { zone: ReturnType<typeof autoZone>; indices: number[]; min: THREE.Vector3; max: THREE.Vector3 };
    const groups = new Map<string, Group>();
    const zoneOfRoot = new Map<number, Group>();
    for (const [root, island] of islands) {
      const zone = zoneOf(island.min, island.max);
      const key = zone?.key ?? "fijo";
      let group = groups.get(key);
      if (!group) {
        group = { zone, indices: [], min: island.min.clone(), max: island.max.clone() };
        groups.set(key, group);
      }
      group.min.min(island.min);
      group.max.max(island.max);
      zoneOfRoot.set(root, group);
    }
    for (let t = 0; t < triangles; t++) {
      const a = vertex(t * 3);
      zoneOfRoot.get(find(a))!.indices.push(a, vertex(t * 3 + 1), vertex(t * 3 + 2));
    }

    const list = [...groups.values()];
    // La malla original se queda con la parte fija (o con la primera zona).
    const keep = groups.get("fijo") ?? list[0];
    for (const group of list) {
      let object: THREE.Mesh = mesh;
      if (list.length > 1) {
        const part = group === keep ? geometry : new T.BufferGeometry();
        if (group !== keep) {
          for (const [name, attribute] of Object.entries(geometry.attributes)) part.setAttribute(name, attribute);
        }
        part.setIndex(group.indices);
        part.computeBoundingBox();
        part.computeBoundingSphere();
        if (group !== keep) {
          object = new T.Mesh(part, mesh.material);
          object.name = mesh.name;
          object.position.copy(mesh.position);
          object.quaternion.copy(mesh.quaternion);
          object.scale.copy(mesh.scale);
          object.castShadow = mesh.castShadow;
          object.receiveShadow = mesh.receiveShadow;
          mesh.parent!.add(object);
          object.updateMatrixWorld(true);
        }
      }
      if (group.zone)
        pieces.push({ object, offset: offsetOf(group.zone, group.min, group.max), delay: group.zone.spec.delay });
    }
  }
  return pieces;
}
