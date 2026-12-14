import test from "node:test";
import assert from "node:assert/strict";
import { parseTriage, triage, triageInput } from "../lib/triage.mjs";
test("orientación solo utiliza síntomas y vehículo, sin datos extra", () => {
  const input = {
    car: "Nissan Versa",
    symptoms: "vibración",
    plate: "ABC",
    customer: "nombre",
  };
  assert.deepEqual(triageInput(input), {
    car: input.car,
    symptoms: input.symptoms,
  });
  for (const symptoms of [null, [], "  ", "a".repeat(2001)])
    assert.throws(() => triageInput({ symptoms }), { status: 400 });
});
test("Gemini usa respuesta estructurada y recupera un primer intento incompleto", async () => {
  const sample = {
    priority: "Pronta",
    causes: ["Desgaste"],
    inspection: "Inspección profesional",
    question: "¿Desde cuándo?",
  };
  let n = 0;
  const ai = {
    models: {
      generateContent: async () => ({
        text: ++n === 1 ? "{}" : JSON.stringify(sample),
      }),
    },
  };
  assert.deepEqual(await triage(ai, { symptoms: "Ruido extraño" }), sample);
  assert.equal(n, 2);
  assert.throws(() => parseTriage({ ...sample, priority: "Seguro circular" }));
  await assert.rejects(
    triage(
      {
        models: {
          generateContent: async () => {
            throw Error("error privado");
          },
        },
      },
      { symptoms: "Ruido extraño" },
    ),
    { status: 503 },
  );
});

test("sugerencias limitadas al catálogo y sin precios propuestos por el modelo", async () => {
  const { recommendParts } = await import("../lib/triage.mjs");
  const ai = {
    models: { generateContent: async () => ({ text: "[1,1,8,-1,0.2,0]" }) },
  };
  const input = { service: "Afinación", parts: ["Bujía", "Filtro"] };
  assert.deepEqual(await recommendParts(ai, input), { indices: [1, 0] });
  await assert.rejects(recommendParts(ai, { ...input, parts: [""] }), {
    status: 400,
  });
});
test("las recomendaciones de cotización requieren administración y el diagnóstico requiere sesión", async (t) => {
  const { handler } = await import("../lib/workshop.mjs");
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  globalThis.fetch = async (url) =>
    Response.json(
      url.endsWith("/user") ? { id: "c" } : [{ role: "cliente", id: "c" }],
    );
  for (const [url, cookie, status] of [
    ["/api/triage", "", 401],
    ["/api/quote-parts", "te_session=prueba", 403],
  ]) {
    const res = { setHeader() {}, end() {}, statusCode: 200 };
    await handler(
      {
        method: "POST",
        url,
        headers: { origin: "http://127.0.0.1:5190", cookie },
        body: {},
      },
      res,
    );
    assert.equal(res.statusCode, status);
  }
});
