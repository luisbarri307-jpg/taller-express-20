import { useState, type ReactNode } from "react";
import {
  CarFront,
  CheckCircle2,
  Flag,
  Search,
  Wrench,
} from "lucide-react";
import "./portal-summary.css";

const steps = [
  { label: "Recepción", icon: CarFront },
  { label: "Diagnóstico", icon: Search },
  { label: "Reparación", icon: Wrench },
  { label: "Listo", icon: Flag },
];

/** Solo la foto real que subió el cliente; nunca una imagen de otro auto. */
function VehiclePhoto({ photo }: { photo: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <span className="garage-media">
      <img src={photo} alt="Foto del vehículo para este servicio" onError={() => setFailed(true)} />
    </span>
  );
}

/** Placa con aspecto de matrícula: el elemento distintivo del portal. */
function Plate({ value }: { value: string }) {
  return (
    <span className="te-plate" aria-label={"Placa " + value}>
      <span className="te-plate-band" aria-hidden="true">MÉXICO</span>
      <span className="te-plate-number">{value}</span>
    </span>
  );
}

export function PortalSummary({
  caption,
  emptyVehicle,
  vehicle,
  plate,
  photo,
  service,
  actions,
  onVehicle,
}: {
  caption: string;
  emptyVehicle: string;
  vehicle?: string;
  plate?: string;
  photo?: string;
  service?: { name: string; state: string; step: number; open: () => void };
  actions: ReactNode;
  onVehicle?: () => void;
}) {
  return (
    <div className="garage-summary">
      <section className="garage-hero" data-photo={!!photo} aria-labelledby="garage-vehicle">
        {photo && <VehiclePhoto key={photo} photo={photo} />}
        <div className="garage-identity">
          <p className="garage-caption">{caption}</p>
          {plate && <Plate value={plate} />}
          <h2 id="garage-vehicle">{vehicle || emptyVehicle}</h2>
          {service && <p className="garage-state" data-step={service.step}>{service.state}</p>}
          {onVehicle && (
            <button type="button" className="outline btn-sm" onClick={onVehicle}>
              Ver en 3D
            </button>
          )}
        </div>
      </section>
      <section
        className="garage-progress"
        aria-labelledby="garage-progress-title"
      >
        <div className="garage-progress-heading">
          <div>
            <h2 id="garage-progress-title">Estado del servicio</h2>
            <p>
              {service?.name || "Aquí verás el avance cuando haya un servicio."}
            </p>
          </div>
          {service && (
            <button type="button" className="primary btn-sm" onClick={service.open}>
              Ver ficha del servicio
            </button>
          )}
        </div>
        {service && service.step >= 0 && (
          <>
            <progress
              aria-label="Etapa del servicio"
              aria-valuetext={service.state}
              max={steps.length}
              value={service.step + 1}
            />
            <ol className="garage-steps">
              {steps.map(({ label, icon: Icon }, index) => (
                <li
                  key={label}
                  data-complete={index < service.step}
                  aria-current={index === service.step ? "step" : undefined}
                >
                  {index < service.step ? (
                    <CheckCircle2 aria-hidden="true" />
                  ) : (
                    <Icon aria-hidden="true" />
                  )}
                  <span>{label}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      <nav className="garage-actions" aria-label="Accesos rápidos">
        {actions}
      </nav>
    </div>
  );
}
