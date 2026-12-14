import { amount, today, totals, validDate } from "./domain.mjs";

export function nextSlot(
  data,
  vehicle,
  start,
  clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Mexico_City",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date()),
) {
  if (!vehicle || !validDate(start)) return null;
  const now = today();
  const cursor = new Date((start < now ? now : start) + "T12:00:00Z");
  const blocked = new Set(
    data.agendaEvents
      .filter((e) => e.kind === "Día ocupado")
      .map((e) => e.date),
  );
  const minutes = (time) =>
    Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  for (let i = 0; i < 60; i++, cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const date = cursor.toISOString().slice(0, 10);
    if (blocked.has(date)) continue;
    const confirmed = data.appointments.filter(
      (a) => a.status === "Confirmada" && a.date === date,
    );
    for (let m = 540; m <= 1050; m += 30) {
      const time =
        String(Math.floor(m / 60)).padStart(2, "0") + (m % 60 ? ":30" : ":00");
      if (date === now && time + ":00" < clock) continue;
      for (const resource of ["Bahía 01", "Bahía 02"]) {
        if (
          !confirmed.some(
            (a) =>
              (a.resource === resource || a.vehicle === vehicle) &&
              Math.abs(minutes(a.time) - m) < 30,
          )
        )
          return { date, time, resource };
      }
    }
  }
  return null;
}

/** @param {import("./domain.mjs").InventoryItem[]} inventory */
export function restock(inventory) {
  return inventory
    .filter((i) => i.stock < i.min)
    .map((i) => ({ ...i, units: i.min - i.stock }))
    .sort((a, b) => b.units - a.units);
}
const normalize = (text) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** @param {string} service @param {import("./domain.mjs").InventoryItem[]} inventory */
export function suggestParts(service, inventory) {
  const rules = [
    [/fren|balata|disco/, /balata|disco de freno|liquido de freno/],
    [/afina|mantenimiento|aceite/, /aceite|filtro de aire|bujia/],
    [/bateria|arranque/, /bateria|acumulador/],
    [/enfria|radiador/, /refrigerante|anticongelante|radiador/],
    [/suspension|amortiguador/, /amortiguador|rotula/],
  ];
  return inventory.filter((i) =>
    rules.some(
      ([match, part]) =>
        match.test(normalize(service)) && part.test(normalize(i.name)),
    ),
  );
}
export function estimate(labor, parts) {
  let total = Number(labor) === 0 ? 0 : amount(labor);
  for (const { qty, price } of parts) {
    if (!Number.isSafeInteger(qty) || qty < 1)
      throw Error("Revisa las cantidades.");
    total += qty * amount(price);
  }
  if (!Number.isSafeInteger(total) || total <= 0)
    throw Error("Revisa el importe total.");
  return total;
}
export function summary(data, period) {
  const within = (x) => x.date.slice(0, 7) === period;
  const orders = data.orders.filter(within);
  const ids = new Set(orders.map((x) => x.id));
  const quotes = data.quotes.filter((x) => ids.has(x.order));
  const appointments = data.appointments.filter(within);
  return {
    orders: orders.length,
    delivered: orders.filter((x) => x.stage === "Entregado").length,
    appointments: appointments.filter((x) => x.status === "Confirmada").length,
    canceled: appointments.filter((x) => x.status === "Cancelada").length,
    pending: quotes.filter((x) => x.status === "Pendiente").length,
    authorized: quotes
      .filter((x) => x.status === "Autorizada")
      .reduce((n, x) => n + x.cents, 0),
    ...totals(data.ledger.filter(within)),
  };
}
