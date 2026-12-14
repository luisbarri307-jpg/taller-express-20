import { useState } from "react";
import { Download, Calculator, CalendarClock, PackageOpen } from "lucide-react";
import {
  estimate,
  nextSlot,
  restock,
  suggestParts,
  summary,
} from "./automation.mjs";
import { money, seed } from "./domain.mjs";

type Data = ReturnType<typeof seed>;
type Line = { id: string; qty: number; price: string };

function download(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const s = String(value);
          const prefix =
            typeof value === "string" && /^[\s]*[=+@-]/.test(s) ? "'" : "";
          return '"' + prefix + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Replenishment({ data }: { data: Data }) {
  const list = restock(data.inventory);
  return (
    <section className="te-tool">
      <div className="te-row">
        <strong>
          <PackageOpen size={18} /> Reposición sugerida
        </strong>
        {list.length > 0 && (
          <button
            className="secondary"
            onClick={() =>
              download("Reposicion", [
                ["SKU", "Refacción", "Existencia", "Mínimo", "Por reponer"],
                ...list.map((i) => [i.sku, i.name, i.stock, i.min, i.units]),
              ])
            }
          >
            <Download size={16} /> Lista de compra
          </button>
        )}
      </div>
      {list.length ? (
        <div className="te-numbers">
          {list.map((x) => (
            <span key={x.id}>
              {x.name} · {x.sku}
              <b>+{x.units} uds.</b>
            </span>
          ))}
        </div>
      ) : (
        <p>Las existencias cubren los mínimos registrados.</p>
      )}
    </section>
  );
}

export function PeriodReport({ data, month }: { data: Data; month: string }) {
  const r = summary(data, month);
  const rows: [string, number][] = [
    ["Órdenes", r.orders],
    ["Entregadas", r.delivered],
    ["Citas confirmadas", r.appointments],
    ["Canceladas", r.canceled],
    ["Cotizaciones pendientes", r.pending],
    ["Autorizado (MXN)", r.authorized / 100],
  ];
  return (
    <section className="te-tool">
      <div className="te-row">
        <strong>Informe mensual · {month}</strong>
        <button
          className="secondary"
          onClick={() =>
            download("Taller-" + month, [
              ["Periodo", "Indicador", "Valor"],
              ...[
                ...rows,
                ["Ingresos (MXN)", r.income / 100],
                ["Gastos (MXN)", r.expense / 100],
                ["Balance (MXN)", r.balance / 100],
              ].map((row) => [month, ...row]),
            ])
          }
        >
          <Download size={16} /> Informe CSV
        </button>
      </div>
      <div className="te-numbers">
        {rows.map(([label, value], i) => (
          <span key={label}>
            {label}
            <b>{i === 5 ? money(r.authorized) : value}</b>
          </span>
        ))}
      </div>
      <small>
        Las cotizaciones corresponden a las órdenes abiertas en el mes. Solo los
        cobros registrados cuentan como ingresos.
      </small>
    </section>
  );
}

export function FindSlot({ data }: { data: Data }) {
  const [message, setMessage] = useState("");
  return (
    <div className="te-tool">
      <button
        type="button"
        className="secondary"
        onClick={(e) => {
          const form = e.currentTarget.form!;
          const field = (name: string) =>
            form.elements.namedItem(name) as HTMLInputElement;
          const result = nextSlot(
            data,
            field("vehicle").value,
            field("date").value,
          );
          if (!result)
            return setMessage(
              "Verifica la fecha y el vehículo. No se encontró espacio en los próximos 60 días.",
            );
          for (const [key, value] of Object.entries(result))
            field(key).value = value;
          setMessage(
            "Horario sugerido a partir de la fecha elegida. Revisa los datos antes de confirmar.",
          );
        }}
      >
        <CalendarClock size={16} /> Buscar primer horario libre
      </button>
      <small role="status">{message}</small>
    </div>
  );
}

export function QuoteBuilder({
  data,
  id,
  live,
}: {
  data: Data;
  id: string;
  live: boolean;
}) {
  const order = data.orders.find((x) => x.id === id);
  const [lines, setLines] = useState<Line[]>([]);
  const [labor, setLabor] = useState("");

  const [message, setMessage] = useState("");
  const [ideas, setIdeas] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState("");
  if (!order) return null;
  const catalog = data.inventory;
  const matched = suggestParts(order.service, catalog);
  const suggested = [
    ...new Set([...matched, ...catalog.filter((i) => ideas.includes(i.id))]),
  ];
  const ask = async () => {
    const parts = [...new Set([...matched, ...catalog])].slice(0, 80);
    setLoading(true);
    try {
      const response = await fetch("/api/quote-parts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service: order.service,
          parts: parts.map((x) => x.name),
        }),
        signal: AbortSignal.timeout(24000),
      });
      const json = await response.json();
      if (!response.ok) throw Error();
      const ids = json.indices.map((n: number) => parts[n].id);
      setIdeas(ids);
      setHint(
        ids.length
          ? "Gemini marcó posibles piezas. Revisa la compatibilidad."
          : "Gemini no encontró coincidencias claras.",
      );
    } catch {
      setHint(
        "Gemini no está disponible. Puedes elegir las piezas manualmente.",
      );
    } finally {
      setLoading(false);
    }
  };
  const related = new Set(
    data.orders
      .filter(
        (o) =>
          o.service.trim().toLowerCase() === order.service.trim().toLowerCase(),
      )
      .map((o) => o.id),
  );
  const previous = data.quotes
    .filter((q) => q.status === "Autorizada" && related.has(q.order))
    .at(-1);
  const add = (id: string) => {
    if (!id || lines.some((l) => l.id === id)) return;
    setLines([...lines, { id, qty: 1, price: "" }]);
    setMessage("");
  };
  const edit = (id: string, change: Partial<Line>) => {
    setMessage("");
    setLines(lines.map((l) => (l.id === id ? { ...l, ...change } : l)));
  };
  let cents = 0;
  try {
    cents = estimate(labor, lines);
  } catch {
    /* Borrador incompleto. */
  }
  return (
    <details className="te-tool" open>
      <summary>
        <Calculator size={17} /> Preparar desglose
      </summary>
      <small>
        {previous
          ? "Último importe autorizado para este servicio · " +
            money(previous.cents)
          : "Captura precios en MXN. Confirma la compatibilidad de cada pieza."}
      </small>
      {live && catalog.length > 0 && (
        <>
          <button
            type="button"
            className="secondary"
            disabled={loading}
            onClick={ask}
          >
            {loading ? "Revisando…" : "Sugerir piezas con Gemini"}
          </button>
          <small role="status">
            {hint ||
              "Consulta el servicio y hasta 80 nombres de refacciones. Los precios los define el taller."}
          </small>
        </>
      )}
      {suggested.length > 0 && (
        <div className="te-chips">
          Sugerencias{" "}
          {suggested.map((x) => (
            <button
              type="button"
              key={x.id}
              disabled={lines.some((l) => l.id === x.id)}
              onClick={() => add(x.id)}
            >
              + {x.name}
              {ideas.includes(x.id) ? " · IA" : ""}
            </button>
          ))}
        </div>
      )}
      <label>
        Mano de obra
        <input
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={labor}
          onChange={(e) => {
            setLabor(e.target.value);
            setMessage("");
          }}
        />
      </label>
      {catalog.length > 0 && (
        <label>
          Agregar refacción
          <select value="" onChange={(e) => add(e.target.value)}>
            <option value="">Selecciona del inventario</option>
            {catalog.map((i) => (
              <option
                key={i.id}
                value={i.id}
                disabled={lines.some((l) => l.id === i.id)}
              >
                {i.name} · {i.sku}
              </option>
            ))}
          </select>
        </label>
      )}
      {lines.map((l) => {
        const part = catalog.find((i) => i.id === l.id)!;
        return (
          <div key={l.id}>
            <div className="te-row">
              <b>{part.name}</b>
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setLines(lines.filter((x) => x !== l));
                  setMessage("");
                }}
              >
                Quitar
              </button>
            </div>
            <small>
              {part.stock} disponibles{" "}
              {part.stock < l.qty
                ? "· Faltan " + (l.qty - part.stock) + " unidades"
                : ""}
            </small>
            <div className="form-grid">
              <label>
                Cantidad
                <input
                  type="number"
                  min="1"
                  value={l.qty || ""}
                  onChange={(e) => edit(l.id, { qty: Number(e.target.value) })}
                />
              </label>
              <label>
                Precio unitario
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={l.price}
                  onChange={(e) => edit(l.id, { price: e.target.value })}
                />
              </label>
            </div>
          </div>
        );
      })}
      <div className="te-row">
        <b>{cents ? money(cents) : "Faltan importes"}</b>
        <button
          type="button"
          className="secondary"
          disabled={!cents}
          onClick={(e) => {
            const form = e.currentTarget.form!;
            const concept = form.elements.namedItem(
              "concept",
            ) as HTMLTextAreaElement;
            const text = [
              "Mano de obra " + money(Math.round(Number(labor) * 100)),
              ...lines.map(
                (l) =>
                  l.qty +
                  " × " +
                  catalog.find((i) => i.id === l.id)!.sku +
                  " a " +
                  money(Math.round(Number(l.price) * 100)),
              ),
            ].join(" · ");
            if (text.length > concept.maxLength)
              return setMessage(
                "El desglose supera el límite del concepto. Resume las partidas manualmente.",
              );
            concept.value = text;
            concept.focus();
            (form.elements.namedItem("amount") as HTMLInputElement).value = (
              cents / 100
            ).toFixed(2);
            setMessage(
              "Desglose aplicado. Revisa el concepto y el total antes de guardar.",
            );
          }}
        >
          Aplicar al borrador
        </button>
      </div>
      <small role="status">
        {message || "No se reservan ni descuentan piezas al cotizar."}
      </small>
    </details>
  );
}
