import { preservePageScroll } from "./viewer-scroll.mjs";
import { useEffect, useRef, type RefObject } from "react";
import {
  EXPLODE_PLAN,
  EXPLORER_SYSTEMS,
  easeInOut,
  explodeOffset,
  stagger,
  systemById,
} from "./service-explorer.mjs";
import { HOME_MODEL } from "./models.mjs";
import {
  adaptiveResolution,
  contactShadow,
  initialPixelRatio,
  lightMaterial,
  uniformVertexFormats,
  wantsAntialias,
  warmUpShaders,
} from "./render-budget";

// Escena del Inicio Express 3D. Se carga de forma diferida y solo cuando la sección
// está cerca de la vista. Toda la interacción accesible vive fuera del lienzo
// (lista 2D); el lienzo es una mejora progresiva.

export type StageLook = {
  selection: string[];
  focus: string | null;
  level: number;
  xray: boolean;
  paint: string;
  reducedMotion: boolean;
};

type StageApi = {
  update: (look: StageLook) => void;
  reset: () => void;
};

const MODEL = HOME_MODEL;
const HOME = { x: 5.4, y: 2.3, z: 5.6 };
export const ORANGE_PAINT = "#e85a12";

export default function ExpressStage({
  look,
  hotspots,
  resetSignal,
  onStatus,
}: {
  look: StageLook;
  hotspots: RefObject<HTMLDivElement | null>;
  resetSignal: number;
  onStatus: (state: "loading" | "ready" | "error", message: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<StageApi | null>(null);
  const latest = useRef(look);
  latest.current = look;
  const status = useRef(onStatus);
  status.current = onStatus;

  useEffect(() => {
    api.current?.update(look);
  }, [look]);
  useEffect(() => {
    if (resetSignal) api.current?.reset();
  }, [resetSignal]);

  useEffect(() => {
    let disposed = false;
    const abort = new AbortController();
    let cleanup = () => {};
    async function init() {
      status.current("loading", "Cargando vehículo 3D…");
      const [T, { GLTFLoader }, { OrbitControls }, { RoomEnvironment }, meshopt] =
        await Promise.all([
          import("three"),
          import("three/addons/loaders/GLTFLoader.js"),
          import("three/addons/controls/OrbitControls.js"),
          import("three/addons/environments/RoomEnvironment.js"),
          import("three/addons/libs/meshopt_decoder.module.js"),
        ]);
      if (disposed || !host.current) return;
      const el = host.current;

      const compact = matchMedia("(max-width: 700px)").matches;
      const renderer = new T.WebGLRenderer({
        antialias: wantsAntialias(compact),
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(initialPixelRatio(compact));
      // La verificación de errores consulta la GPU de forma síncrona por cada sombreador y
      // en Windows/Direct3D obliga a esperar su traducción: segundos de página congelada.
      renderer.debug.checkShaderErrors = false;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      // Sin mapa de sombras en tiempo real: se usa una sombra de contacto pintada.
      renderer.shadowMap.enabled = false;
      renderer.domElement.setAttribute(
        "aria-label",
        "Vehículo 3D de referencia. Arrastra para girar 360°, Ctrl + rueda o pellizco para acercar. Con el visor enfocado usa las flechas e Inicio para restablecer.",
      );
      renderer.domElement.setAttribute("role", "img");
      renderer.domElement.tabIndex = 0;
      el.append(renderer.domElement);

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(32, 1, 0.1, 100);
      camera.position.set(HOME.x, HOME.y, HOME.z);
      const controls = new OrbitControls(camera, renderer.domElement);
      const releasePageScroll = preservePageScroll(renderer.domElement);
      controls.target.set(0, 0.6, 0);
      controls.enablePan = false;
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.minDistance = 3.2;
      controls.maxDistance = 11;
      controls.minPolarAngle = 0.2;
      controls.maxPolarAngle = Math.PI / 2 + 0.35;
      controls.autoRotateSpeed = 0.55;
      controls.update();

      const pmrem = new T.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      const env = pmrem.fromScene(room, 0.04);
      scene.environment = env.texture;
      room.dispose();
      pmrem.dispose();
      const key = new T.DirectionalLight(0xfff1de, 3.6);
      key.position.set(3, 7, 4);
      const rim = new T.DirectionalLight(0xffd7c2, 0.9);
      rim.position.set(-5, 2.5, -4);
      scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x24242a, 1.6));

      const floor = new T.Mesh(
        new T.CircleGeometry(4.2, 72),
        new T.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0.4, roughness: 0.6, envMapIntensity: 0.35 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.02;
      const ring = new T.Mesh(
        new T.RingGeometry(3.05, 3.09, 96),
        new T.MeshBasicMaterial({ color: 0xff5b22, transparent: true, opacity: 0.85 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.005;
      scene.add(floor, ring);

      // ---- Bucle de render bajo demanda --------------------------------------
      let frame = 0;
      let visible = true;
      let activeUntil = 0;
      // Sin giro automático continuo: en gráficas integradas dibujar sin pausa dejaba sin
      // turno al resto de la página. Se dibuja solo al interactuar o durante animaciones.
      let autoRotate = false;
      // No se dibuja hasta terminar la compilación asíncrona: un cuadro antes la forzaría síncrona.
      let drawing = false;
      let lastDraw = 0;
      const tweens = new Set<(now: number) => boolean>();
      let afterFrame = () => {};
      const watchFrames = adaptiveResolution(renderer, () => {
        autoRotate = false;
        el.dataset.quality = String(renderer.getPixelRatio());
      });
      const loop = (now: number) => {
        frame = 0;
        if (disposed || !visible || document.hidden) return;
        // Tope de ~30 cuadros por segundo: suficiente para girar con suavidad y deja
        // tiempo libre al hilo principal.
        if (now - lastDraw < 30) {
          frame = requestAnimationFrame(loop);
          return;
        }
        lastDraw = now;
        watchFrames(now);
        for (const step of tweens) if (step(now)) tweens.delete(step);
        controls.autoRotate = autoRotate;
        controls.update();
        if (!drawing) return;
        renderer.render(scene, camera);
        afterFrame();
        if (tweens.size || autoRotate || now < activeUntil)
          frame = requestAnimationFrame(loop);
      };
      const kick = (ms = 0) => {
        activeUntil = Math.max(activeUntil, performance.now() + ms);
        if (!frame && !disposed) frame = requestAnimationFrame(loop);
      };
      const tween = (duration: number, apply: (t: number) => void) => {
        if (latest.current.reducedMotion || duration <= 0) {
          apply(1);
          kick(50);
          return;
        }
        const start = performance.now();
        tweens.add((now) => {
          const t = Math.min(1, (now - start) / duration);
          apply(t);
          return t >= 1;
        });
        kick(200);
      };
      controls.addEventListener("change", () => kick(120));
      controls.addEventListener("start", () => {
        autoRotate = false;
        kick(600);
      });
      const visibility = () => kick(50);
      document.addEventListener("visibilitychange", visibility);
      const intersection = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) kick(50);
      });
      intersection.observe(el);
      // En formatos verticales el auto (más largo que alto) necesita más distancia.
      let framing = 1;
      const resize = () => {
        if (!el.clientWidth || !el.clientHeight) return;
        camera.aspect = el.clientWidth / el.clientHeight;
        const next = Math.min(1.9, Math.max(1, 1.45 / camera.aspect));
        if (next !== framing) {
          camera.position.sub(controls.target).multiplyScalar(next / framing).add(controls.target);
          framing = next;
        }
        controls.maxDistance = 11 * framing;
        // En vertical la barra de botones ocupa la parte baja: el auto sube para
        // quedar centrado en el espacio libre y no pegado a la barra.
        if (camera.aspect < 1)
          camera.setViewOffset(el.clientWidth, el.clientHeight, 0, el.clientHeight * 0.12, el.clientWidth, el.clientHeight);
        else camera.clearViewOffset();
        camera.updateProjectionMatrix();
        renderer.setSize(el.clientWidth, el.clientHeight);
        kick(50);
      };
      const resizer = new ResizeObserver(resize);
      resizer.observe(el);
      const contextLost = (event: Event) => {
        event.preventDefault();
        status.current("error", "El navegador detuvo el visor 3D. Puedes seguir con la lista de servicios.");
      };
      renderer.domElement.addEventListener("webglcontextlost", contextLost);
      const keyboard = (e: KeyboardEvent) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home"].includes(e.key)) return;
        e.preventDefault();
        autoRotate = false;
        if (e.key === "Home") return api.current?.reset();
        const offset = camera.position.clone().sub(controls.target);
        const s = new T.Spherical().setFromVector3(offset);
        if (e.key === "ArrowLeft") s.theta -= 0.18;
        if (e.key === "ArrowRight") s.theta += 0.18;
        if (e.key === "ArrowUp") s.phi = Math.max(controls.minPolarAngle, s.phi - 0.12);
        if (e.key === "ArrowDown") s.phi = Math.min(controls.maxPolarAngle, s.phi + 0.12);
        camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(s));
        kick(300);
      };
      renderer.domElement.addEventListener("keydown", keyboard);

      const release = (root: InstanceType<typeof T.Object3D>) =>
        root.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          o.geometry.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
            m.dispose();
          }
        });
      cleanup = () => {
        cancelAnimationFrame(frame);
        resizer.disconnect();
        intersection.disconnect();
        document.removeEventListener("visibilitychange", visibility);
        renderer.domElement.removeEventListener("webglcontextlost", contextLost);
        renderer.domElement.removeEventListener("keydown", keyboard);
        releasePageScroll();
        controls.dispose();
        release(scene);
        env.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
      resize();

      // ---- Modelo ------------------------------------------------------------
      const response = await fetch(MODEL, { signal: abort.signal });
      if (!response.ok) throw new Error("Modelo no disponible");
      const buffer = await response.arrayBuffer();
      if (disposed) return;
      status.current("loading", "Preparando piezas…");
      const loader = new GLTFLoader().setMeshoptDecoder(meshopt.MeshoptDecoder);
      const car = (await loader.parseAsync(buffer, "/models/")).scene;
      if (disposed) return release(car);
      uniformVertexFormats(T, car);
      status.current("loading", "Preparando materiales…");
      const box = new T.Box3().setFromObject(car);
      const size = box.getSize(new T.Vector3());
      car.scale.multiplyScalar(4.5 / Math.max(size.x, size.z));
      car.updateMatrixWorld(true);
      box.setFromObject(car);
      const center = box.getCenter(new T.Vector3());
      car.position.x -= center.x;
      car.position.z -= center.z;
      car.position.y -= box.min.y;
      scene.add(car);
      car.updateMatrixWorld(true);

      // Frenos visibles al retirar las ruedas: los discos y balatas pasan al padre
      // de la rueda conservando su posición en el mundo.
      for (const wheel of ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"]) {
        const node = car.getObjectByName(wheel);
        if (!node?.parent) continue;
        for (const part of ["BrakeDisc", "BrakePad"]) {
          const piece = car.getObjectByName(wheel + part);
          if (piece) node.parent.attach(piece);
        }
      }
      car.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(car);
      const carCenter = bounds.getCenter(new T.Vector3());
      const extent = bounds.getSize(new T.Vector3());
      controls.target.set(0, extent.y * 0.42, 0);
      const shadow = contactShadow(T, extent.x * 1.35, extent.z * 1.12);
      shadow.position.y = 0.002;
      scene.add(shadow);

      // Material propio por malla para poder resaltar una pieza sin teñir las demás.
      type Look = {
        mesh: InstanceType<typeof T.Mesh>;
        material: InstanceType<typeof T.MeshStandardMaterial>;
        baseColor: InstanceType<typeof T.Color>;
        baseEmissive: InstanceType<typeof T.Color>;
        baseIntensity: number;
        baseOpacity: number;
        baseTransparent: boolean;
        ghost: boolean;
        shell: boolean;
        paint: 0 | 1 | 2;
      };
      const looks: Look[] = [];
      car.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        const source = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!(source instanceof T.MeshStandardMaterial)) return;
        const name = source.name || "";
        const material = lightMaterial(T, source.clone(), name.startsWith("Paint")) as InstanceType<
          typeof T.MeshStandardMaterial
        >;
        o.material = material;
        looks.push({
          mesh: o,
          material,
          baseColor: material.color.clone(),
          baseEmissive: material.emissive.clone(),
          baseIntensity: material.emissiveIntensity,
          baseOpacity: material.opacity,
          baseTransparent: material.transparent,
          ghost: false,
          shell: /^(Paint|Glass|Panel Sides|Mirror)/.test(name),
          paint: name.startsWith("Paint 1") ? 1 : name.startsWith("Paint 2") ? 2 : 0,
        });
      });
      const lookByMesh = new Map(looks.map((l) => [l.mesh, l]));
      const meshesOf = (partName: string) => {
        const node = car.getObjectByName(partName);
        const found: Look[] = [];
        node?.traverse((o) => {
          const l = lookByMesh.get(o as InstanceType<typeof T.Mesh>);
          if (l) found.push(l);
        });
        return found;
      };
      const systemMeshes = new Map(
        EXPLORER_SYSTEMS.map((s) => [s.id, new Set(s.parts.flatMap(meshesOf))]),
      );

      // Despiece: posiciones locales de reposo y destino por pieza.
      const exploded = Object.entries(EXPLODE_PLAN).flatMap(([name, spec]) => {
        const node = car.getObjectByName(name);
        if (!node?.parent) return [];
        const pieceBox = new T.Box3().setFromObject(node);
        const pieceCenter = pieceBox.getCenter(new T.Vector3()).sub(carCenter);
        const off = explodeOffset(spec, pieceCenter, 1);
        const worldRest = node.getWorldPosition(new T.Vector3());
        const worldOut = worldRest.clone().add(new T.Vector3(off.x, off.y, off.z));
        const rest = node.position.clone();
        const out = node.parent.worldToLocal(worldOut);
        return [{ name, node, rest, out, delay: spec.delay, offset: new T.Vector3(off.x, off.y, off.z) }];
      });
      let explodeProgress = 0;
      const applyExplode = (p: number) => {
        explodeProgress = p;
        for (const piece of exploded)
          piece.node.position.lerpVectors(piece.rest, piece.out, easeInOut(stagger(p, piece.delay)));
      };

      // Hotspots: ancla estable en fracciones de la caja del auto + desplazamiento
      // de su pieza principal durante el despiece.
      const anchors = new Map(
        EXPLORER_SYSTEMS.map((s) => {
          const [fx, fy, fz] = s.anchor;
          const base = new T.Vector3(
            bounds.min.x + fx * extent.x,
            bounds.min.y + fy * extent.y,
            bounds.min.z + fz * extent.z,
          );
          const piece = exploded.find((e) => s.parts.includes(e.name));
          return [s.id, { base, piece }];
        }),
      );
      const projected = new T.Vector3();
      const updateHotspots = () => {
        const layer = hotspots.current;
        if (!layer) return;
        const w = el.clientWidth;
        const h = el.clientHeight;
        const centerDistance = camera.position.distanceTo(carCenter);
        for (const node of layer.querySelectorAll<HTMLElement>("[data-hotspot]")) {
          const anchor = anchors.get(node.dataset.hotspot || "");
          if (!anchor) continue;
          projected.copy(anchor.base);
          if (anchor.piece)
            projected.addScaledVector(
              anchor.piece.offset,
              easeInOut(stagger(explodeProgress, anchor.piece.delay)),
            );
          const behind = camera.position.distanceTo(projected) > centerDistance + 0.35;
          projected.project(camera);
          const off = projected.z > 1 || Math.abs(projected.x) > 1.05 || Math.abs(projected.y) > 1.05;
          node.style.transform = `translate3d(${((projected.x + 1) / 2) * w}px, ${((1 - projected.y) / 2) * h}px, 0)`;
          node.dataset.behind = behind ? "true" : "false";
          node.hidden = off;
        }
      };
      afterFrame = updateHotspots;

      // ---- Apariencia (selección, enfoque, rayos X, pintura) -------------------
      const orange = new T.Color("#ff5b22");
      const paintAccent = new T.Color("#ef650c");
      const graphite = new T.Color("#515158");
      const applyLook = (state: StageLook) => {
        const selected = new Set(state.selection.flatMap((id) => [...(systemMeshes.get(id) || [])]));
        const focused = state.focus ? systemMeshes.get(state.focus) || new Set() : new Set();
        const paint = new T.Color(state.paint);
        for (const l of looks) {
          const m = l.material;
          if (l.paint === 1) m.color.copy(paint);
          else if (l.paint === 2)
            m.color.copy(state.paint.toLowerCase() === ORANGE_PAINT ? graphite : paintAccent);
          else m.color.copy(l.baseColor);
          const lit = focused.has(l) ? 1.1 : selected.has(l) ? 0.55 : 0;
          if (lit) {
            m.emissive.copy(orange);
            m.emissiveIntensity = lit;
          } else {
            m.emissive.copy(l.baseEmissive);
            m.emissiveIntensity = l.baseIntensity;
          }
          const ghost = state.xray && l.shell && !lit;
          // Solo la transparencia cambia el sombreador; color y emisión no requieren recompilar.
          if (ghost !== l.ghost) {
            l.ghost = ghost;
            m.transparent = ghost || l.baseTransparent;
            m.opacity = ghost ? 0.14 : l.baseOpacity;
            m.depthWrite = !ghost && !l.baseTransparent;
            m.needsUpdate = true;
          }
        }
      };

      // ---- Cámara contextual ---------------------------------------------------
      const flyTo = (position: InstanceType<typeof T.Vector3>, target: InstanceType<typeof T.Vector3>) => {
        const fromPos = camera.position.clone();
        const fromTarget = controls.target.clone();
        tween(950, (t) => {
          const k = easeInOut(t);
          camera.position.lerpVectors(fromPos, position, k);
          controls.target.lerpVectors(fromTarget, target, k);
        });
      };
      const home = () => {
        const target = new T.Vector3(0, extent.y * 0.42, 0);
        const position = new T.Vector3(HOME.x, HOME.y, HOME.z)
          .sub(target)
          .multiplyScalar(framing)
          .add(target);
        flyTo(position, target);
      };
      const focusOn = (id: string) => {
        const anchor = anchors.get(id);
        const system = systemById(id);
        if (!anchor || !system) return;
        const point = anchor.base.clone();
        const dir = point.clone().sub(carCenter);
        dir.y = Math.max(dir.y, 0.35) * 0.6;
        if (dir.lengthSq() < 1e-3) dir.set(1, 0.4, 1);
        dir.normalize();
        const distance = 5.2 * framing;
        const target = carCenter.clone().lerp(point, 0.55);
        const position = target.clone().addScaledVector(dir, distance);
        position.y = Math.max(position.y, 0.6);
        flyTo(position, target);
      };

      let previous: StageLook | null = null;
      let motion=0;
      const update = (state: StageLook) => {
        applyLook(state);
        if (state.reducedMotion) autoRotate = false;
        if (!previous && state.level) applyExplode(state.level/100);
        if (previous && previous.level !== state.level) {
          const from = explodeProgress;
          const to = state.level/100;
          const turn=++motion;
          tween(1300 * Math.abs(to - from), (t) => {if(turn===motion) applyExplode(from + (to - from) * t)});
        }
        if (previous && previous.focus !== state.focus) {
          autoRotate = false;
          if (state.focus) focusOn(state.focus);
          else home();
        }
        previous = state;
        kick(120);
      };
      api.current = {
        update,
        reset: () => {
          autoRotate = false;
          home();
        },
      };
      // Compila los sombreadores (normal y rayos X) sin bloquear la página antes del
      // primer cuadro; en Windows/Direct3D compilarlos en el render congelaba la pestaña.
      status.current("loading", "Preparando sombreadores…");
      const precompile = async (state: StageLook) => {
        applyLook(state);
        try {
          await renderer.compileAsync(scene, camera);
        } catch {
          // Navegadores sin compilación asíncrona: se compila en el primer render.
        }
      };
      const warm = async (state: StageLook) => {
        await precompile(state);
        if (disposed) return;
        await warmUpShaders(renderer, scene, camera, () => disposed, (done, total) =>
          status.current("loading", `Preparando el vehículo… ${Math.round((done / total) * 100)} %`),
        );
      };
      await warm({ ...latest.current, xray: !latest.current.xray });
      if (disposed) return;
      await warm(latest.current);
      if (disposed) return;
      update(latest.current);
      drawing = true;
      // Entrada cinematográfica breve y finita en lugar de un giro permanente.
      if (!latest.current.reducedMotion) {
        const start = camera.position.clone().sub(controls.target);
        const startAngle = Math.atan2(start.x, start.z);
        const radius = Math.hypot(start.x, start.z);
        tween(1800, (t) => {
          const angle = startAngle - 0.6 * (1 - easeInOut(t));
          camera.position.set(
            controls.target.x + Math.sin(angle) * radius,
            controls.target.y + start.y,
            controls.target.z + Math.cos(angle) * radius,
          );
        });
      }
      kick(400);
      status.current("ready", "Vehículo listo");
    }
    init().catch((error) => {
      if (disposed || (error as Error).name === "AbortError") return;
      status.current("error", "No se pudo cargar el vehículo 3D. La lista de servicios sigue disponible.");
    });
    return () => {
      disposed = true;
      abort.abort();
      api.current = null;
      cleanup();
    };
  }, [hotspots]);

  return <div className="express-canvas" ref={host} />;
}
