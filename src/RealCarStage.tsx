import { preservePageScroll } from "./viewer-scroll.mjs";
import { useEffect, useMemo, useRef, useState } from "react";
import { Boxes, Info, RotateCcw, Wrench } from "lucide-react";
import { explodeSpecFor, type RealModel } from "./real-models.mjs";
import { maintenanceFor } from "./maintenance-catalog.mjs";
import { easeInOut, explodeOffset, stagger } from "./service-explorer.mjs";
import { autoExplode, type ExplodePiece } from "./explode-geometry";
import {
  contactShadow,
  initialPixelRatio,
  lightMaterial,
  uniformVertexFormats,
  wantsAntialias,
  warmUpShaders,
} from "./render-budget";
import "./real-car.css";

const PAINTS = [
  ["#3b3e46", "Grafito"],
  ["#0e0f12", "Negro"],
  ["#e9eaec", "Blanco"],
  ["#9aa0a8", "Plata"],
  ["#8a1c1c", "Rojo"],
  ["#1f3a68", "Azul"],
  ["#c8551c", "Naranja"],
] as const;

type Api = {
  paint: (color: string) => void;
  explode: (level: number) => void;
  highlight: (materials: string[]) => void;
  reset: () => void;
};

/**
 * Visor de un modelo 3D real (con licencia) del vehículo del cliente:
 * color de su auto, despiece de las piezas que el modelo trae separadas y
 * mantenimiento por pieza con resaltado en el modelo.
 */
export default function RealCarStage({
  model,
  vehicleKey,
  color,
}: {
  model: RealModel;
  vehicleKey: string;
  color?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const colorKey = "taller-express:vehicle-color:" + vehicleKey;
  const [paint, setPaint] = useState(() => {
    try {
      const saved = localStorage.getItem(colorKey);
      if (saved && /^#[0-9a-f]{6}$/i.test(saved)) return saved;
    } catch {
      // Sin almacenamiento: color por defecto.
    }
    return color && /^#[0-9a-f]{6}$/i.test(color) ? color : PAINTS[0][0];
  });
  const [status, setStatus] = useState("Cargando el modelo de tu auto…");
  const [level,setLevel]=useState(0);
  const exploded=level>0;
  const [selected, setSelected] = useState<string | null>(null);
  const items = useMemo(() => maintenanceFor(model), [model]);
  const latestPaint = useRef(paint);
  latestPaint.current = paint;

  useEffect(() => {
    let disposed = false;
    const abort = new AbortController();
    let cleanup = () => {};
    (async () => {
      const [T, { GLTFLoader }, { OrbitControls }, { RoomEnvironment }, meshopt] = await Promise.all([
        import("three"),
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/controls/OrbitControls.js"),
        import("three/addons/environments/RoomEnvironment.js"),
        import("three/addons/libs/meshopt_decoder.module.js"),
      ]);
      if (disposed || !host.current) return;
      const el = host.current;
      const compact = matchMedia("(max-width: 700px)").matches;
      const renderer = new T.WebGLRenderer({ antialias: wantsAntialias(compact), alpha: true });
      renderer.setPixelRatio(initialPixelRatio(compact));
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.debug.checkShaderErrors = false;
      el.append(renderer.domElement);
      renderer.domElement.setAttribute("aria-label", "Modelo 3D de tu vehículo. Arrastra para girar.");
      renderer.domElement.tabIndex = 0;

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(32, 1, 0.05, 100);
      camera.position.set(5, 2.2, 5.4);
      const controls = new OrbitControls(camera, renderer.domElement);
      const releasePageScroll = preservePageScroll(renderer.domElement);
      controls.enablePan = false;
      controls.enableDamping = true;
      controls.minDistance = 3;
      controls.maxDistance = 11;
      controls.maxPolarAngle = Math.PI / 2 + 0.25;
      const pmrem = new T.PMREMGenerator(renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = env.texture;
      pmrem.dispose();
      const key = new T.DirectionalLight(0xffffff, 2.2);
      key.position.set(3, 6, 4);
      scene.add(key, new T.HemisphereLight(0xffffff, 0x2a2a30, 1.2));

      // Bucle bajo demanda (dibuja solo al interactuar o animar).
      let frame = 0;
      let until = 0;
      let drawing = false;
      const tweens = new Set<(now: number) => boolean>();
      const loop = (now: number) => {
        frame = 0;
        if (disposed || document.hidden) return;
        for (const step of tweens) if (step(now)) tweens.delete(step);
        controls.update();
        if (drawing) renderer.render(scene, camera);
        if (tweens.size || now < until) frame = requestAnimationFrame(loop);
      };
      const kick = (ms = 150) => {
        until = Math.max(until, performance.now() + ms);
        if (!frame && !disposed) frame = requestAnimationFrame(loop);
      };
      controls.addEventListener("change", () => kick(150));
      const resize = () => {
        if (!el.clientWidth || !el.clientHeight) return;
        camera.aspect = el.clientWidth / el.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(el.clientWidth, el.clientHeight);
        kick(60);
      };
      const observer = new ResizeObserver(resize);
      observer.observe(el);
      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        releasePageScroll();
        controls.dispose();
        scene.traverse((o) => {
          const mesh = o as InstanceType<typeof T.Mesh>;
          if (!mesh.isMesh) return;
          mesh.geometry.dispose();
          (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => m.dispose());
        });
        env.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
      resize();

      const response = await fetch(model.file, { signal: abort.signal });
      if (!response.ok) throw new Error("Modelo no disponible");
      const loader = new GLTFLoader().setMeshoptDecoder(meshopt.MeshoptDecoder);
      const car = (await loader.parseAsync(await response.arrayBuffer(), "/models/real/")).scene;
      if (disposed) return;
      if (model.frontAxis === "-z") car.rotation.y = Math.PI;
      const box = new T.Box3().setFromObject(car);
      const size = box.getSize(new T.Vector3());
      car.scale.multiplyScalar(4.4 / Math.max(size.x, size.z));
      car.updateMatrixWorld(true);
      box.setFromObject(car);
      const center = box.getCenter(new T.Vector3());
      car.position.sub(new T.Vector3(center.x, box.min.y, center.z));
      uniformVertexFormats(T, car);
      scene.add(car);
      car.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(car);
      const extent = bounds.getSize(new T.Vector3());
      controls.target.set(0, extent.y * 0.42, 0);
      const shadow = contactShadow(T, extent.x * 1.35, extent.z * 1.12);
      shadow.position.y = 0.002;
      scene.add(shadow);

      // Materiales por nombre (los de terceros no nombran las piezas).
      const byName = new Map<string, InstanceType<typeof T.MeshStandardMaterial>[]>();
      const meshes: { mesh: InstanceType<typeof T.Mesh>; material: string }[] = [];
      car.traverse((o) => {
        const mesh = o as InstanceType<typeof T.Mesh>;
        if (!mesh.isMesh) return;
        const source = mesh.material as InstanceType<typeof T.MeshStandardMaterial>;
        const name = source.name;
        const light = lightMaterial(T, source, model.paint.includes(name)) as InstanceType<typeof T.MeshStandardMaterial>;
        light.name = name;
        mesh.material = light;
        byName.set(name, [...(byName.get(name) ?? []), light]);
        meshes.push({ mesh, material: name });
      });
      const unique = (name: string) => [...new Set(byName.get(name) ?? [])];
      const setPaint = (hex: string) => {
        for (const name of model.paint)
          for (const m of unique(name)) {
            m.map = null;
            m.color.set(hex);
            m.metalness = 0.6;
            m.roughness = 0.3;
            m.needsUpdate = true;
          }
        kick(60);
      };
      setPaint(latestPaint.current);

      // Despiece completo, como el auto del inicio: con plan por nodo cuando el
      // modelo nombra sus piezas; si no, automático por zonas de la geometría.
      const plan = model.explode;
      const specFor = (mesh: InstanceType<typeof T.Object3D>) => {
        for (let o: InstanceType<typeof T.Object3D> | null = mesh; o && o !== car; o = o.parent) {
          const spec = explodeSpecFor(model, o.name);
          if (spec) return spec;
        }
      };
      const planned = (): ExplodePiece[] =>
        meshes.flatMap(({ mesh }) => {
          const spec = specFor(mesh);
          if (!spec) return [];
          const c = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
          const off = explodeOffset(spec, c, 1);
          return [{ object: mesh, offset: new T.Vector3(off.x, off.y, off.z), delay: spec.delay }];
        });
      let moves: {
        object: InstanceType<typeof T.Object3D>;
        rest: InstanceType<typeof T.Vector3>;
        out: InstanceType<typeof T.Vector3>;
        delay: number;
      }[] = [];
      let prepared = false;
      const prepare = () => {
        prepared = true;
        const pieces = plan ? planned() : autoExplode(T, car, meshes.map((m) => m.mesh));
        moves = pieces
          .filter((p) => p.offset.lengthSq() > 0)
          .map(({ object, offset, delay }) => {
            const rest = object.position.clone();
            const out = object.parent!.worldToLocal(object.getWorldPosition(new T.Vector3()).add(offset));
            return { object, rest, out, delay };
          });
      };
      let progress = 0;
      const duration = 1300;
      // En pantallas angostas (celular) el despiece necesita más distancia para caber.
      let zoomOut = 1.3;
      const animate = (to: number) => {
        if (!prepared) prepare();
        tweens.clear();
        const from = progress;
        const start = performance.now();
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Con el despiece completo la cámara se aleja para que todas las piezas quepan.
        if (to > from) zoomOut = camera.aspect < 0.9 ? 1.5 : 1.3;
        const view = camera.position.clone().sub(controls.target);
        const fromDistance = view.length();
        const toDistance = T.MathUtils.clamp(
          fromDistance * (1 + to * (zoomOut - 1)) / (1 + from * (zoomOut - 1)),
          controls.minDistance,
          controls.maxDistance,
        );
        tweens.add((now) => {
          const t = reduce ? 1 : Math.min(1, (now - start) / (duration * Math.abs(to - from) || 1));
          progress = from + (to - from) * t;
          if (toDistance !== fromDistance)
            camera.position
              .copy(controls.target)
              .add(view.clone().setLength(fromDistance + (toDistance - fromDistance) * easeInOut(t)));
          for (const m of moves)
            m.object.position.lerpVectors(m.rest, m.out, easeInOut(stagger(progress, m.delay)));
          return t >= 1;
        });
        kick(200);
      };

      const orange = new T.Color("#ff6b1a");
      // Emisión original (faros, calaveras) para restaurarla al quitar el resaltado.
      const base = new Map<InstanceType<typeof T.MeshStandardMaterial>, [InstanceType<typeof T.Color>, number]>();
      for (const [name] of byName)
        for (const m of unique(name)) base.set(m, [m.emissive.clone(), m.emissiveIntensity]);
      const highlight = (materials: string[]) => {
        const lit = new Set(materials);
        for (const [name] of byName)
          for (const m of unique(name)) {
            const [emissive, intensity] = base.get(m)!;
            m.emissive.copy(lit.has(name) ? orange : emissive);
            m.emissiveIntensity = lit.has(name) ? 0.7 : intensity;
          }
        kick(60);
      };

      setStatus("Preparando tu auto…");
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        // Sin compilación asíncrona: se compila al dibujar.
      }
      if (disposed) return;
      await warmUpShaders(renderer, scene, camera, () => disposed);
      if (disposed) return;
      drawing = true;
      api.current = {
        paint: setPaint,
        explode: animate,
        highlight,
        reset: () => {
          tweens.clear();
          progress=0;
          for(const m of moves) m.object.position.copy(m.rest);
          camera.position.set(5, 2.2, 5.4);
          controls.target.set(0, extent.y * 0.42, 0);
          kick(300);
        },
      };
      setStatus("");
      kick(300);
      // El despiece automático se prepara en un momento libre: «Desarmar» responde al instante.
      const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 1200));
      idle(() => {
        if (!disposed && !prepared) prepare();
      });
    })().catch((error) => {
      if (!disposed && error?.name !== "AbortError")
        setStatus("No se pudo cargar el modelo de tu auto. Intenta de nuevo más tarde.");
    });
    return () => {
      disposed = true;
      abort.abort();
      api.current = null;
      cleanup();
    };
  }, [model]);

  const current = items.find((item) => item.id === selected);

  return (
    <div className="real-car">
      <div className="real-stage">
        <div className="real-canvas" ref={host} />
        {status && (
          <div className="real-status" role="status">
            {status}
          </div>
        )}
        <div className="real-toolbar">
          <button
            type="button"
            className="outline btn-sm"
            aria-pressed={exploded}
            disabled={!!status}
            onClick={() => {
              setLevel(exploded ? 0 : 100);
              api.current?.explode(exploded ? 0 : 1);
            }}
          >
            <Boxes size={16} aria-hidden="true" /> {exploded ? "Ensamblar" : "Desarmar"}
          </button>
          <button
            type="button"
            className="outline btn-sm"
            disabled={!!status}
            onClick={() => {setLevel(0);setSelected(null);api.current?.highlight([]);api.current?.reset();}}
            aria-label="Restablecer vista"
          >
            <RotateCcw size={16} aria-hidden="true" />
          </button>
          <div className="real-paints" role="radiogroup" aria-label="Color de tu auto">
            {PAINTS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={paint === value}
                aria-label={label}
                title={label}
                style={{ background: value }}
                disabled={!!status}
                onClick={() => {
                  setPaint(value);
                  api.current?.paint(value);
                  try {
                    localStorage.setItem(colorKey, value);
                  } catch {
                    // Sin almacenamiento: solo esta vista.
                  }
                }}
              />
            ))}
          </div>
        </div>
        <label className="te-range">Separación
          <input type="range" min="0" max="100" step="5" value={level} disabled={!!status}
            onChange={e=>{const n=Number(e.target.value);setLevel(n);api.current?.explode(n/100)}}/>
          <output>{level}%</output>
        </label>
        <p className="real-credit">
          Modelo «{model.label}» de{" "}
          <a href={model.source} target="_blank" rel="noreferrer">
            {model.author}
          </a>{" "}
          ({model.license}). Las marcas pertenecen a sus titulares.
        </p>
      </div>

      <aside className="real-maintenance" aria-labelledby="maintenance-title">
        <h4 id="maintenance-title">
          <Wrench size={16} aria-hidden="true" /> Mantenimiento requerido
        </h4>
        <p className="muted">Toca una pieza para verla en tu auto.</p>
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-expanded={selected === item.id}
                onClick={() => {
                  const next = selected === item.id ? null : item.id;
                  setSelected(next);
                  api.current?.highlight(next ? item.highlight : []);
                }}
              >
                {item.title}
              </button>
              {selected === item.id && (
                <div className="real-tasks">
                  {item.highlight.length === 0 && (
                    <p className="real-note">
                      <Info size={14} aria-hidden="true" /> Esta pieza no está detallada en el modelo 3D.
                    </p>
                  )}
                  <ul>
                    {item.tasks.map((task) => (
                      <li key={task.what}>
                        <strong>{task.what}</strong>
                        <span>{task.when}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
        {current && (
          <p className="real-disclaimer">
            Referencia general. Los intervalos exactos están en el manual de tu
            vehículo; el taller los confirma en cada servicio.
          </p>
        )}
      </aside>
    </div>
  );
}
