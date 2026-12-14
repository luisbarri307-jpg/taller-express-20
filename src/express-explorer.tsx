import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BatteryCharging,
  Boxes,
  Car,
  Check,
  Cog,
  Disc3,
  Droplet,
  Info,
  Paintbrush,
  Plus,
  RotateCcw,
  ScanEye,
  Settings2,
  Snowflake,
  Waves,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  EXPLORER_SYSTEMS,
  suggestedService,
  systemById,
} from "./service-explorer.mjs";
import { useServiceSelection } from "./service-selection";
import type { StageLook } from "./ExpressStage";
import "./express-explorer.css";

const ExpressStage = lazy(() => import("./ExpressStage"));

const ICONS: Record<string, LucideIcon> = {
  motor: Cog,
  frenos: Disc3,
  suspension: Waves,
  neumaticos: Car,
  electricidad: BatteryCharging,
  carroceria: Boxes,
  pintura: Paintbrush,
  transmision: Settings2,
  climatizacion: Snowflake,
  mantenimiento: Droplet,
};

const PAINTS = [
  { value: "#515158", label: "Grafito" },
  { value: "#121215", label: "Negro obsidiana" },
  { value: "#d8d8dc", label: "Blanco perla" },
  { value: "#e85a12", label: "Naranja Express" },
] as const;

type StageState = "idle" | "loading" | "ready" | "error" | "unsupported";

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return reduced;
}

export function ExpressExplorer({ signedIn }: { signedIn: boolean }) {
  const { selection, toggle, clear } = useServiceSelection();
  const reducedMotion = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const hotspots = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [level,setLevel]=useState(0);
  const exploded=level>0;
  const [xray, setXray] = useState(false);
  const [paint, setPaint] = useState<string>(PAINTS[0].value);
  const [stage, setStage] = useState<StageState>("idle");
  const [message, setMessage] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const saveData = useMemo(
    () =>
      !!(navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData,
    [],
  );
  const [wanted, setWanted] = useState(false);

  // El 3D solo se descarga cuando la sección se acerca a la vista y nunca bloquea
  // el resto de la página. Con ahorro de datos espera a que la persona lo pida.
  useEffect(() => {
    if (!supportsWebGL()) {
      setStage("unsupported");
      return;
    }
    if (saveData || !section.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setWanted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(section.current);
    return () => observer.disconnect();
  }, [saveData]);

  const look: StageLook = useMemo(
    () => ({ selection, focus, level, xray, paint, reducedMotion }),
    [selection, focus, level, xray, paint, reducedMotion],
  );
  const focused = focus ? systemById(focus) : undefined;
  const showStage = wanted && stage !== "unsupported";
  const service = suggestedService(selection);
  const target = signedIn ? "#mi-taller/solicitudes" : "#acceso/cliente";

  function choose(id: string) {
    setFocus((current) => (current === id ? null : id));
  }

  return (
    <section
      className="express section"
      id="explorar"
      ref={section}
      aria-labelledby="express-title"
    >
      <div className="section-top">
        <p className="eyebrow">01 — INICIO EXPRESS 3D</p>
        <h2 id="express-title">
          Explora tu auto.
          <br />
          <em>Elige qué atender.</em>
        </h2>
        <p>
          Gira el vehículo 360°, ábrelo en despiece y toca cada sistema para
          armar tu solicitud. Tu selección se conserva al iniciar sesión.
        </p>
      </div>

      <div className="express-layout">
        <div
          className="express-stage"
          data-state={stage}
          data-exploded={exploded}
        >
          {showStage && (
            <Suspense fallback={null}>
              <ExpressStage
                key={attempt}
                look={look}
                hotspots={hotspots}
                resetSignal={resetSignal}
                onStatus={(state, text) => {
                  setStage(state);
                  setMessage(text);
                }}
              />
            </Suspense>
          )}
          {showStage && (
            <div className="express-hotspots" ref={hotspots} aria-hidden="true">
              {EXPLORER_SYSTEMS.map((s, index) => (
                <button
                  key={s.id}
                  type="button"
                  tabIndex={-1}
                  data-hotspot={s.id}
                  data-selected={selection.includes(s.id)}
                  data-focused={focus === s.id}
                  hidden
                  onClick={() => choose(s.id)}
                >
                  <span className="hotspot-dot">
                    {selection.includes(s.id) ? (
                      <Check size={12} strokeWidth={3} />
                    ) : (
                      String(index + 1).padStart(2, "0")
                    )}
                  </span>
                  <span className="hotspot-label">{s.label}</span>
                </button>
              ))}
            </div>
          )}

          {stage !== "ready" && (
            <div className="express-placeholder" role="status">
              {stage === "unsupported" ? (
                <p>
                  Este navegador no puede mostrar el vehículo 3D. Usa la lista de
                  sistemas: ofrece las mismas opciones.
                </p>
              ) : stage === "error" ? (
                <>
                  <p>{message}</p>
                  <button
                    type="button"
                    className="outline"
                    onClick={() => {
                      setStage("loading");
                      setAttempt((n) => n + 1);
                    }}
                  >
                    Reintentar <RotateCcw size={16} />
                  </button>
                </>
              ) : !showStage && saveData ? (
                <>
                  <p>Ahorro de datos activo. El modelo 3D pesa cerca de 2 MB.</p>
                  <button
                    type="button"
                    className="outline"
                    onClick={() => setWanted(true)}
                  >
                    Cargar vista 3D
                  </button>
                </>
              ) : (
                <>
                  <span className="express-loader" aria-hidden="true" />
                  <p>{message || "Preparando el vehículo 3D…"}</p>
                </>
              )}
            </div>
          )}

          <div className="express-toolbar" role="toolbar" aria-label="Controles del vehículo 3D">
            <button
              type="button"
              aria-pressed={exploded}
              disabled={stage !== "ready"}
              onClick={() => setLevel(exploded?0:100)}
            >
              <Boxes size={16} /> {exploded ? "Ensamblar" : "Despiece"}
            </button>
            <button
              type="button"
              aria-pressed={xray}
              disabled={stage !== "ready"}
              onClick={() => setXray((v) => !v)}
            >
              <ScanEye size={16} /> Rayos X
            </button>
            <button
              type="button"
              disabled={stage !== "ready"}
              onClick={() => {
                setFocus(null);
                setLevel(0);
                setXray(false);
                setResetSignal((n) => n + 1);
              }}
            >
              <RotateCcw size={16} /> Restablecer
            </button>
            <fieldset className="express-paints" disabled={stage !== "ready"}>
              <legend>Color de la vista</legend>
              {PAINTS.map((p) => (
                <label key={p.value} title={p.label}>
                  <input
                    type="radio"
                    name="express-paint"
                    value={p.value}
                    checked={paint === p.value}
                    onChange={() => setPaint(p.value)}
                  />
                  <span style={{ background: p.value }} />
                  <span className="sr-only">{p.label}</span>
                </label>
              ))}
            </fieldset>
            {exploded && <label className="te-range">Separación
              <input type="range" min="0" max="100" step="5" value={level} onChange={e=>setLevel(Number(e.target.value))}/>
              <output>{level}%</output>
            </label>}
          </div>

          {focused && (
            <aside className="express-focus" aria-live="polite">
              <p className="eyebrow">Sistema seleccionado</p>
              <h3>{focused.label}</h3>
              <p>{focused.detail}</p>
              {focused.approximate && (
                <p className="express-note">
                  <Info size={14} aria-hidden="true" /> Zona de referencia: el
                  modelo no detalla esta pieza.
                </p>
              )}
              <div className="express-focus-actions">
                <button
                  type="button"
                  className={selection.includes(focused.id) ? "outline" : "primary"}
                  onClick={() => toggle(focused.id)}
                >
                  {selection.includes(focused.id) ? (
                    <>
                      Quitar de mi solicitud <X size={16} />
                    </>
                  ) : (
                    <>
                      Agregar a mi solicitud <Plus size={16} />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setFocus(null)}
                >
                  Cerrar
                </button>
              </div>
            </aside>
          )}
          <p className="express-credit">
            Modelo de referencia «Car Concept» (CC BY 4.0). No representa tu
            vehículo ni un diagnóstico.
          </p>
        </div>

        <div className="express-panel">
          <h3 id="express-list-title">Sistemas del vehículo</h3>
          <p className="muted">
            Toca un sistema para verlo en el auto. Usa el botón de la derecha
            para agregarlo a tu solicitud.
          </p>
          <p className="muted">Desliza hacia arriba o abajo para recorrer la página. Gira el auto arrastrando horizontalmente; acerca con Ctrl + rueda o con dos dedos.</p>
          <ul className="express-list" aria-labelledby="express-list-title">
            {EXPLORER_SYSTEMS.map((s) => {
              const Icon = ICONS[s.id] || Cog;
              const picked = selection.includes(s.id);
              return (
                <li key={s.id} data-selected={picked} data-focused={focus === s.id}>
                  <button
                    type="button"
                    className="express-item"
                    aria-expanded={focus === s.id}
                    onClick={() => choose(s.id)}
                  >
                    <Icon size={20} aria-hidden="true" />
                    <span>
                      <strong>{s.label}</strong>
                      <small>{s.summary}</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="express-pick"
                    aria-pressed={picked}
                    aria-label={(picked ? "Quitar " : "Agregar ") + s.label}
                    onClick={() => toggle(s.id)}
                  >
                    {picked ? <Check size={18} /> : <Plus size={18} />}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="express-summary" aria-live="polite">
            {selection.length ? (
              <>
                <p>
                  <strong>{selection.length}</strong>{" "}
                  {selection.length === 1 ? "sistema elegido" : "sistemas elegidos"}
                  {" · "}
                  <span className="muted">servicio sugerido: {service}</span>
                </p>
                <div className="express-chips">
                  {selection.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggle(id)}
                      aria-label={"Quitar " + systemById(id)?.label}
                    >
                      {systemById(id)?.label} <X size={12} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                <div className="express-summary-actions">
                  <a className="primary" href={target}>
                    {signedIn ? "Continuar con mi solicitud" : "Entrar para solicitar"}{" "}
                    <ArrowUpRight size={18} />
                  </a>
                  <button type="button" className="text-button" onClick={clear}>
                    Vaciar selección
                  </button>
                </div>
                <p className="muted express-fineprint">
                  El taller confirma el diagnóstico y la cotización después de
                  revisar tu vehículo.
                </p>
              </>
            ) : (
              <p className="muted">
                Aún no eliges sistemas. Puedes solicitar una revisión general
                desde tu cuenta.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
