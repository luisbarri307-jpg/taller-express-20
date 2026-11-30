// Optimiza un GLB conservando jerarquía, nombres y pivotes (despiece, puertas y zonas dependen de ellos).
// Herramienta de mantenimiento, no es dependencia de la app. En una carpeta aparte:
//   npm install @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer sharp
//   node <ruta>/tools/optimize-model.mjs <entrada.glb> <salida.glb> tools/model-deportivo.json
// Reglas: { maxTexture, default: {ratio, error}, rules: [{ match, ratio, error, lockBorder? }] };
// `match` es una expresión regular sobre "<nodo>|<material>" de cada primitiva.
// Al publicar un resultado, usa un nombre nuevo (-vN) y actualiza src/models.mjs.
import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplifyPrimitive, textureCompress, meshopt } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

const [input, output, rulesFile] = process.argv.slice(2);
const config = JSON.parse(readFileSync(rulesFile, "utf8"));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();
// Pivotes (nodos sin malla) y jerarquía deben quedar idénticos; las mallas hoja cambian por la cuantización.
const signature = () =>
  root.listNodes().map((n) => [
    n.getName(),
    n.getParentNode()?.getName() || "",
    n.getMesh() ? "malla" : [...n.getTranslation(), ...n.getRotation()].map((v) => v.toFixed(4)).join(","),
  ].join("|")).sort();
const before = signature();

await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: false, keepExtras: true }), weld());
const owner = new Map();
for (const n of root.listNodes()) if (n.getMesh()) owner.set(n.getMesh(), n.getName() || "");
for (const mesh of root.listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const key = owner.get(mesh) + "|" + (prim.getMaterial()?.getName() || "");
    const rule = config.rules.find((r) => new RegExp(r.match).test(key)) || config.default;
    if (rule.ratio < 1)
      simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: rule.ratio, error: rule.error, lockBorder: rule.lockBorder !== false });
  }
await doc.transform(
  prune({ keepLeaves: true, keepAttributes: false, keepExtras: true }),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [config.maxTexture, config.maxTexture], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: "high" }),
);
const after = signature();
const diff = before.filter((x) => !after.includes(x)).concat(after.filter((x) => !before.includes(x)).map((x) => "+ " + x));
if (diff.length) {
  console.error(diff.slice(0, 12).join("\n"));
  throw new Error("Cambió la jerarquía o un pivote; no se escribe la salida.");
}
await io.write(output, doc);
console.log("ok", output);
