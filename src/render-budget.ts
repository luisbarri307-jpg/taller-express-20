import type * as THREE from "three";

// Ajustes de costo de render compartidos por los visores 3D.
// Objetivo: que una gráfica integrada en una ventana grande no congele la página.

/**
 * Resolución inicial: nítida pero acotada (el costo crece con el cuadrado). En el
 * celular no hay MSAA y las pantallas son de 2× o 3×: a 1× el auto se veía en
 * escalones, así que se usa 1.5×.
 */
export function initialPixelRatio(compact: boolean) {
  return Math.min(devicePixelRatio, compact ? 1.5 : 1.25);
}

/** MSAA solo cuando la densidad de píxeles no lo hace innecesario. */
export function wantsAntialias(compact: boolean) {
  return !compact && devicePixelRatio < 1.5;
}

/**
 * Devuelve un material barato de compilar y de dibujar. En Windows (Direct3D) cada
 * variante de MeshPhysicalMaterial tarda cientos de milisegundos en compilarse y bloquea
 * la página; por eso todo pasa a MeshStandardMaterial salvo la pintura, que conserva el
 * barniz. El vidrio con transmisión (que dibuja la escena dos veces) pasa a transparencia.
 * Las texturas se comparten con el original; solo se libera el material reemplazado.
 */
export function lightMaterial(
  T: typeof THREE,
  material: THREE.Material,
  keepClearcoat: boolean,
): THREE.Material {
  if (!(material instanceof T.MeshPhysicalMaterial)) return material;
  const glass = material.transmission > 0;
  if (keepClearcoat && !glass) {
    material.iridescence = 0;
    material.sheen = 0;
    material.transmission = 0;
    material.side = T.DoubleSide;
    return material;
  }
  const standard = new T.MeshStandardMaterial();
  standard.copy(material);
  standard.name = material.name;
  // Un solo lado de dibujo para todo el auto: cada combinación es otro sombreador que
  // Direct3D tarda cientos de milisegundos en preparar.
  standard.side = T.DoubleSide;
  if (glass) {
    standard.transparent = true;
    standard.opacity = Math.min(material.opacity, 0.32);
    standard.depthWrite = false;
  }
  material.dispose();
  return standard;
}

/** Sombra de contacto suave pintada en una textura: sin mapa de sombras en tiempo real. */
export function contactShadow(T: typeof THREE, width: number, depth: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  gradient.addColorStop(0, "rgba(0,0,0,0.75)");
  gradient.addColorStop(0.55, "rgba(0,0,0,0.38)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new T.CanvasTexture(canvas);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -1;
  return mesh;
}

/**
 * Vigila el intervalo entre cuadros mientras hay animación. El visor dibuja con tope de
 * ~30 fps; si el equipo ni siquiera sostiene ~22 fps, baja la resolución por pasos
 * (hasta 0.75×).
 */
export function adaptiveResolution(
  renderer: THREE.WebGLRenderer,
  onDegrade: (pixelRatio: number) => void,
) {
  const samples: number[] = [];
  let last = 0;
  return (now: number) => {
    if (last && now - last < 1000) samples.push(now - last);
    last = now;
    if (samples.length < 24) return;
    const sorted = [...samples].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    samples.length = 0;
    const current = renderer.getPixelRatio();
    if (median > 45 && current > 0.75) {
      const next = Math.max(0.75, Math.round((current - 0.25) * 100) / 100);
      renderer.setPixelRatio(next);
      onDegrade(next);
    }
  };
}

/**
 * Convierte los atributos cuantizados (enteros de 8/16 bits de Meshopt) a Float32.
 * Direct3D crea una variante de sombreador por cada combinación de formatos de vértice;
 * con todo en flotante, el auto completo usa unas pocas variantes.
 */
export function uniformVertexFormats(T: typeof THREE, root: THREE.Object3D) {
  const seen = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    const geometry = (o as THREE.Mesh).geometry;
    if (!(o as THREE.Mesh).isMesh || !geometry || seen.has(geometry)) return;
    seen.add(geometry);
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      const source = attribute as THREE.BufferAttribute;
      if (source.array instanceof Float32Array && !source.normalized) continue;
      const out = new Float32Array(source.count * source.itemSize);
      for (let i = 0; i < source.count; i++)
        for (let c = 0; c < source.itemSize; c++)
          out[i * source.itemSize + c] = source.getComponent(i, c);
      geometry.setAttribute(name, new T.BufferAttribute(out, source.itemSize));
    }
  });
}

/** Clave aproximada del sombreador que three.js generará para una malla. */
function programKey(mesh: THREE.Mesh) {
  const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshPhysicalMaterial;
  const g = mesh.geometry;
  return [
    m.type,
    m.customProgramCacheKey?.() ?? "",
    m.map && "map",
    m.normalMap && "nrm",
    m.roughnessMap && "rgh",
    m.metalnessMap && "met",
    m.aoMap && "ao",
    m.emissiveMap && "emi",
    m.alphaMap && "alpha",
    m.transparent && "transp",
    m.side,
    m.clearcoat > 0 && "cc",
    m.vertexColors && "vc",
    m.alphaTest > 0 && "at",
    g.attributes.tangent && "tan",
    g.attributes.uv1 && "uv1",
    g.attributes.color && "col",
    ...Object.entries(g.attributes).map(
      ([name, a]) =>
        name + ":" + (a as THREE.BufferAttribute).array.constructor.name + (a as THREE.BufferAttribute).itemSize,
    ),
  ].join("|");
}

// Cede el hilo entre pasos. Si la pestaña no se dibuja (oculta o tapada) no hay cuadros:
// el temporizador evita que la preparación se detenga.
const nextFrame = () =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      cancelAnimationFrame(raf);
      resolve();
    }, 60);
    const raf = requestAnimationFrame(() => {
      clearTimeout(timer);
      setTimeout(resolve, 0);
    });
  });

/**
 * Prepara en la GPU cada variante de sombreador por separado, una por cuadro y en un
 * solo píxel fuera de vista. En Windows la traducción a Direct3D de todas a la vez
 * bloqueaba la página varios segundos; repartida, ningún bloqueo es largo.
 */
export async function warmUpShaders(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  isCancelled: () => boolean,
  onProgress?: (done: number, total: number) => void,
) {
  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const representatives = new Map<string, THREE.Mesh>();
  for (const mesh of meshes) {
    const key = programKey(mesh);
    if (!representatives.has(key)) representatives.set(key, mesh);
  }
  const visibility = meshes.map((mesh) => mesh.visible);
  let done = 0;
  for (const rep of representatives.values()) {
    if (isCancelled()) break;
    const culled = rep.frustumCulled;
    meshes.forEach((mesh) => (mesh.visible = mesh === rep));
    rep.frustumCulled = false;
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 1, 1);
    renderer.setViewport(0, 0, 1, 1);
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    rep.frustumCulled = culled;
    meshes.forEach((mesh, i) => (mesh.visible = visibility[i]));
    onProgress?.(++done, representatives.size);
    await nextFrame();
  }
  const canvas = renderer.domElement;
  renderer.setViewport(0, 0, canvas.width / renderer.getPixelRatio(), canvas.height / renderer.getPixelRatio());
  return representatives.size;
}
