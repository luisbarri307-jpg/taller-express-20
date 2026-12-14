import { useState, useEffect, useRef } from "react";
import { ScanLine } from "lucide-react";

type Assessment = {
  priority: string;
  causes: string[];
  inspection: string;
  question: string;
};
type Car = { id: string; make: string; model: string };
export function Triage({
  vehicles = [],
  symptoms,
  car,
}: {
  vehicles?: Car[];
  symptoms?: string;
  car?: Pick<Car, "make" | "model"> | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const version = useRef(0);
  const [result, setResult] = useState<Assessment>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const form = ref.current?.closest("form");
    const reset = (e: Event) => {
      if (
        e.type === "input" &&
        !["description", "vehicle_id"].includes(
          (e.target as HTMLInputElement).name,
        )
      )
        return;
      version.current++;
      setPending(false);
      setResult(undefined);
      setError("");
    };
    form?.addEventListener("input", reset);
    form?.addEventListener("reset", reset);
    return () => {
      version.current++;
      form?.removeEventListener("input", reset);
      form?.removeEventListener("reset", reset);
    };
  }, [symptoms]);
  async function evaluate() {
    const form = ref.current?.closest("form");
    const data = form ? new FormData(form) : null;
    const selected =
      car ?? vehicles.find((x) => x.id === data?.get("vehicle_id"));
    const text = String(symptoms ?? data?.get("description") ?? "").trim();
    if (data && !selected) return setError("Selecciona el vehículo primero.");
    if (text.length < 5) return setError("Describe qué notas y cuándo ocurre.");
    setError("");
    setResult(undefined);
    if (
      /sin frenos|no (?:le )?frena\b|sale humo|huele a gasolina|pierde combustible|olor a gasolina/i.test(
        text,
      )
    )
      return setError(
        "Posible emergencia. Evita circular y solicita asistencia profesional inmediata. Si hay peligro, llama al 911.",
      );
    setPending(true);
    const current = ++version.current;
    try {
      const response = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symptoms: text,
          car: selected ? selected.make + " " + selected.model : "",
        }),
        signal: AbortSignal.timeout(47000),
      });
      const json = await response.json();
      if (current !== version.current) return;
      if (!response.ok)
        setError(json.error || "La orientación no está disponible.");
      else setResult(json);
    } catch {
      if (current === version.current)
        setError("No se pudo conectar. Puedes continuar sin IA.");
    } finally {
      if (current === version.current) setPending(false);
    }
  }
  return (
    <div className="te-tool wide" ref={ref}>
      <div className="te-row">
        <strong>
          <ScanLine size={18} /> Diagnóstico preliminar
        </strong>
        <button
          type="button"
          className="outline"
          disabled={pending}
          onClick={evaluate}
        >
          {pending ? "Analizando…" : "Analizar síntomas"}
        </button>
      </div>
      <small>
        Al pulsar, se envían los síntomas y el modelo a Gemini. Omite datos
        personales. El taller debe confirmar las causas.
      </small>
      <div aria-live="polite">
        {error && <p role="alert">{error}</p>}
        {result && (
          <div className="te-triage">
            <b>Prioridad estimada · {result.priority}</b>
            {result.priority === "Urgente" && (
              <p>Solicita asistencia profesional inmediata. Evita circular.</p>
            )}
            <h4>Posibles causas</h4>
            <ul>
              {result.causes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
            <h4>Revisión sugerida al taller</h4>
            <p>{result.inspection}</p>
            <h4>Para precisar el problema</h4>
            <p>{result.question}</p>
          </div>
        )}
      </div>
    </div>
  );
}
