import test from "node:test";
import assert from "node:assert/strict";
import { seed, reserve } from "../src/domain.mjs";
import {
  nextSlot,
  restock,
  summary,
  estimate,
  suggestParts,
} from "../src/automation.mjs";

test("siguiente espacio respeta bahía, vehículo, citas canceladas y días bloqueados", () => {
  const d = seed(),
    date = "2099-06-10";
  d.appointments = [{ ...d.appointments[0], date, time: "09:15" }];
  const find = (v) => nextSlot(d, v, date, "09:00");
  assert.equal(find("v2").resource, "Bahía 02");
  assert.equal(find("v1").time, "10:00");
  d.appointments[0].status = "Cancelada";
  assert.equal(find("v1").time, "09:00");
  d.agendaEvents = [{ date, kind: "Día ocupado" }];
  const result = find("v1");
  assert.equal(result.date, "2099-06-11");
  assert.equal(
    reserve(
      d.appointments,
      { ...result, vehicle: "v1", service: "Revisión" },
      d.agendaEvents,
    ).status,
    "Confirmada",
  );
});
test("reposición y reporte se calculan sin alterar existencias ni sumar presupuestos a caja", () => {
  const d = seed();
  assert.deepEqual(
    restock(d.inventory).map((x) => x.units),
    [2],
  );
  const period = d.ledger[0].date.slice(0, 7);
  assert.deepEqual(summary(d, period), {
    orders: 3,
    delivered: 0,
    appointments: 3,
    canceled: 0,
    pending: 1,
    authorized: 180000,
    income: 180000,
    expense: 65000,
    balance: 115000,
  });
  assert.equal(summary(d, "2098-02").orders, 0);
  assert.equal(d.inventory[1].stock, 2);
});
test("cotización en centavos, refacciones sugeridas y cantidades válidas", () => {
  const d = seed();
  assert.equal(
    suggestParts("Revisión de FRÉNOS", d.inventory)[0].sku,
    "FRE-002",
  );
  assert.equal(estimate("120.15", [{ qty: 3, price: "0.10" }]), 12045);
  assert.throws(() => estimate("10", [{ qty: 1.5, price: "9" }]));
  assert.throws(() => estimate("0", []));
  assert.throws(() => estimate("1", [{ qty: 2, price: "90071992547409" }]));
});
