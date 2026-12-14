import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from "react";
import { AlertTriangle, Camera, CheckCircle2, ImagePlus, ScanLine } from "lucide-react";
import { shrinkPhoto } from "./photo-utils";
import { vehiclePreview } from "./vehicle-preview.mjs";
import "./vehicle-scan.css";

const CarStage = lazy(() => import("./CarStage"));
const RealCarStage = lazy(() => import("./RealCarStage"));

type Scan = {
  is_vehicle: boolean;
  make: string;
  model: string;
  body_type: string;
  color_name: string;
  color_hex: string;
  confidence: number;
  notes: string;
};

export const BODY_LABELS: Record<string, string> = {
  sedan: "Sedán",
  hatch: "Hatchback",
  coupe: "Coupé",
  suv: "SUV",
  utility: "Utilitario",
  pickup: "Pickup",
};

const CONFIDENT = 0.6;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Registro con foto (AI Scan): analiza la foto con IA, sugiere marca y modelo y
 * genera al momento el modelo 3D con la carrocería y el color detectados.
 * Escribe la carrocería y el color en campos ocultos `scan_body` y `scan_color`
 * que el formulario guarda junto al vehículo.
 */
export function VehicleScan({ disabled }: { disabled: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const analysisId = useRef(0);
  const [photo, setPhoto] = useState("");
  const [state, setState] = useState<"idle" | "analyzing" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [scan, setScan] = useState<Scan | null>(null);
  const [accepted, setAccepted] = useState(false);

  // El formulario se reinicia al guardar: el análisis también.
  useEffect(() => {
    const form = root.current?.closest("form");
    const clear = () => {
      analysisId.current++;
      // En campos ocultos reset() no borra el valor asignado: se limpian a mano.
      for (const name of ["scan_body", "scan_color"]) {
        const field = form?.elements.namedItem(name);
        if (field instanceof HTMLInputElement) field.value = "";
      }
      setPhoto("");
      setScan(null);
      setAccepted(false);
      setState("idle");
      setError("");
    };
    form?.addEventListener("reset", clear);
    return () => {
      analysisId.current++;
      form?.removeEventListener("reset", clear);
    };
  }, []);

  function fill(result: Scan, withNames: boolean) {
    const fields = root.current?.closest("form")?.elements;
    const set = (name: string, value: string) => {
      const field = fields?.namedItem(name);
      if (field instanceof HTMLInputElement) field.value = value;
    };
    if (withNames) {
      if (result.make) set("make", result.make);
      if (result.model) set("model", result.model);
    }
    set("scan_body", result.body_type);
    set("scan_color", result.color_hex);
    setAccepted(true);
  }

  async function analyze(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file || disabled || state === "analyzing") return;
    const id = ++analysisId.current;
    const fields = root.current?.closest("form")?.elements;
    for (const name of ["scan_body", "scan_color"]) {
      const field = fields?.namedItem(name);
      if (field instanceof HTMLInputElement) field.value = "";
    }
    setPhoto("");
    setScan(null);
    setAccepted(false);
    setError("");
    if (!PHOTO_TYPES.includes(file.type) || !file.size || file.size > 15_000_000) {
      setError("Elige una foto JPG, PNG o WebP de hasta 15 MB.");
      setState("error");
      return;
    }
    setState("analyzing");
    try {
      const image = await shrinkPhoto(file, 1024, 0.82);
      if (id !== analysisId.current) return;
      setPhoto(image);
      const res = await fetch("/api/vehicle-scan", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: image }),
      });
      const json = await res.json().catch(() => ({}));
      if (id !== analysisId.current) return;
      if (!res.ok || !json.ok) throw new Error(json.error || "No pudimos analizar la foto.");
      const result = json.data as Scan;
      setScan(result);
      setState("done");
      // Solo se aceptan fotos de autos: si no lo es, se descarta la imagen.
      if (!result.is_vehicle) setPhoto("");
      
    } catch (failure) {
      if (id !== analysisId.current) return;
      setError(
        (failure as Error).message +
          " Puedes escribir marca y modelo a mano: el 3D se genera igual.",
      );
      setState("error");
    }
  }

  const preview =
    scan && accepted
      ? vehiclePreview(
          { make: scan.make || "Vehículo", model: scan.model || "escaneado" },
          { body: scan.body_type },
        )
      : null;

  return (
    <div className="vehicle-scan wide" ref={root}>
      <input type="hidden" name="scan_body" />
      <input type="hidden" name="scan_color" />
      <div className="scan-head">
        <span className="scan-badge">
          <ScanLine size={16} aria-hidden="true" /> Registro con foto
        </span>
        <h3>Identifica tu auto con una foto</h3>
        <p className="muted">
          Gemini analiza la imagen y sugiere marca, modelo, carrocería y color. Tú revisas los
          datos antes de guardar. La foto solo se usa para este análisis y no
          se guarda.
        </p>
      </div>

      <div className="scan-body">
        <div className="scan-picker">
          <div className={"scan-drop" + (photo ? " has-photo" : "")}>
            {photo ? (
              <img src={photo} alt="Foto de tu auto para el análisis" />
            ) : (
              <span className="scan-empty">
                <small>Que se vea el auto completo, de frente o de lado.</small>
              </span>
            )}
          </div>
          <button type="button" className="outline" disabled={disabled || state === "analyzing"} onClick={() => gallery.current?.click()}>
            <ImagePlus size={16} aria-hidden="true" /> Elegir de galería
          </button>
          <button type="button" className="outline" disabled={disabled || state === "analyzing"} onClick={() => camera.current?.click()}>
            <Camera size={16} aria-hidden="true" /> Tomar foto
          </button>
          <input ref={gallery} type="file" accept={PHOTO_TYPES.join(",")} hidden onChange={analyze} />
          <input ref={camera} type="file" accept={PHOTO_TYPES.join(",")} capture="environment" hidden onChange={analyze} />
        </div>

        <div className="scan-result" id="scan-status" role="status" aria-live="polite">
          {state === "idle" && (
            <p className="muted">
              Opcional. Si prefieres, escribe marca y modelo abajo.
            </p>
          )}
          {state === "analyzing" && (
            <p className="scan-working">
              <span className="scan-spinner" aria-hidden="true" /> Analizando tu foto…
            </p>
          )}
          {state === "error" && (
            <p className="scan-warning">
              <AlertTriangle size={16} aria-hidden="true" /> {error}
            </p>
          )}
          {scan && !scan.is_vehicle && (
            <p className="scan-warning">
              <AlertTriangle size={16} aria-hidden="true" /> No parece una foto de un
              auto completo. Prueba con otra donde se vea todo el vehículo.
            </p>
          )}
          {scan && scan.is_vehicle && (
            <>
              <dl className="scan-facts">
                <div>
                  <dt>Vehículo</dt>
                  <dd>{[scan.make, scan.model].filter(Boolean).join(" ") || "Sin identificar"}</dd>
                </div>
                <div>
                  <dt>Carrocería</dt>
                  <dd>{BODY_LABELS[scan.body_type] ?? scan.body_type}</dd>
                </div>
                <div>
                  <dt>Color</dt>
                  <dd>
                    <span className="scan-swatch" style={{ background: scan.color_hex }} aria-hidden="true" />
                    {scan.color_name || scan.color_hex}
                  </dd>
                </div>
                <div>
                  <dt>Confianza</dt>
                  <dd>{Math.round(scan.confidence * 100)} %</dd>
                </div>
              </dl>
              {accepted ? (
                <p className="scan-ok">
                  <CheckCircle2 size={16} aria-hidden="true" /> Datos aplicados. Revísalos abajo antes de guardar.
                </p>
              ) : (
                <div className="scan-confirm">
                  {scan.confidence < CONFIDENT && <p className="scan-warning"><AlertTriangle size={16}/> Identificación incierta. Verifica la marca y el modelo.</p>}
                  {scan.notes && <p>{scan.notes}</p>}
                  {scan.make && scan.model && <button type="button" className="primary btn-sm" disabled={disabled} onClick={()=>fill(scan,true)}>Aplicar datos y ver en 3D</button>}
                  <button type="button" className="outline btn-sm" disabled={disabled} onClick={() => fill(scan, false)}>
                    Usar carrocería y color
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {preview && scan && (
        <div className="scan-stage">
          <div className="scan-viewport">
            <Suspense fallback={<p className="muted">Preparando tu auto en 3D…</p>}>
              {preview.kind === "real" && preview.model ? (
                <RealCarStage model={preview.model} vehicleKey={"scan-preview-"+scan.color_hex} color={scan.color_hex} />
              ) : (
                <CarStage key={scan.body_type + scan.color_hex} preview={preview} color={scan.color_hex} />
              )}
            </Suspense>
          </div>
          <p className="muted scan-caption">
            Modelo 3D generado con la carrocería y el color de tu foto. Es una
            representación, no un escaneo exacto.
          </p>
        </div>
      )}
    </div>
  );
}
