// Modelos 3D reales por marca y modelo. Son los únicos autos del directorio.
// Cada entrada declara qué materiales son pintura y qué piezas existen, porque
// los archivos de terceros no traen nombres útiles. Créditos en
// public/models/real/CREDITOS.md y dentro de cada archivo (asset.extras).
// `commercial: false` marca licencias no comerciales (CC BY-NC-SA): el
// propietario decidió usarlas; deben retirarse si el sitio pasa a uso comercial.

const normalize = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * @typedef {{
 *   id: string, label: string, brand: string, name: string, year?: number,
 *   make: string, models: string[], body: string,
 *   file: string, frontAxis: "+z" | "-z", author: string, license: string, commercial: boolean,
 *   source: string, paint: string[], parts: Record<string, string[]>, note?: string,
 *   explode?: Readonly<Record<string, import("./service-explorer.mjs").ExplodeSpec>>
 * }} RealModel
 */

const SKETCHFAB = "https://sketchfab.com/3d-models/";
const LICENSES = {
  "CC BY 4.0": true,
  "CC BY-SA 4.0": true,
  "Sketchfab Standard": true,
  "CC BY-NC-SA 4.0": false,
};

/**
 * @param {Omit<RealModel, "label" | "make" | "file" | "commercial" | "source"> & { source: string }} entry
 * @returns {RealModel}
 */
const car = (entry) => ({
  ...entry,
  label: [entry.brand, entry.name, entry.year].filter(Boolean).join(" "),
  make: normalize(entry.brand),
  file: "/models/real/" + entry.id + "-v2.glb",
  commercial: LICENSES[/** @type {keyof typeof LICENSES} */ (entry.license)],
  source: entry.source.startsWith("https://") ? entry.source : SKETCHFAB + entry.source,
});

/** @param {string[]} nodes @param {import("./service-explorer.mjs").ExplodeSpec} spec */
const pieces = (nodes, spec) => nodes.map((node) => [node, Object.freeze(spec)]);

const DOOR_FRONT = { outX: 1.05, outZ: 0, up: 0.05, delay: 0.04 };
const DOOR_REAR = { outX: 1.05, outZ: 0, up: 0.05, delay: 0.08 };
const TRUNK = { outX: 0, outZ: 0.8, up: 0.55, delay: 0.06 };
const ROOF = { outX: 0, outZ: 0, up: 1.05, delay: 0.1 };
const LIGHTS = { outX: 0, outZ: 0.6, up: 0.1, delay: 0.12 };
const RIMS = { outX: 1.25, outZ: 0, up: 0, delay: 0.2 };
const DASH = { outX: 0, outZ: 0.2, up: 0.4, delay: 0.24 };

// Despiece completo, igual que el auto del inicio. Cada clave es el inicio del
// nombre del nodo en el GLB (ver explodeSpecFor). Lo que no aparece (carrocería,
// interior base, frenos traseros) se queda en su lugar. Unidades del mundo con
// el auto a 4.4 m. Ambos Jetta son del mismo autor y comparten la estructura.
/** @param {[string, import("./service-explorer.mjs").ExplodeSpec][]} extra */
const jettaExplode = (extra) =>
  Object.freeze(
    Object.fromEntries([
      ...pieces(["Ext_Door_FL", "Ext_Door_FR", "Ext_Door_Limiter_FL", "Ext_Door_Limiter_FR"], DOOR_FRONT),
      ...pieces(["Ext_Door_RL", "Ext_Door_RR", "Ext_Door_Limiter_RL", "Ext_Door_Limiter_RR"], DOOR_REAR),
      ...pieces(["Int_Door_FL", "Int_Door_FR"], { outX: 0.6, outZ: 0, up: 0.05, delay: 0.1 }),
      ...pieces(["Int_Door_RL", "Int_Door_RR"], { outX: 0.6, outZ: 0, up: 0.05, delay: 0.12 }),
      ...pieces(["Ext_Trunk_Lid", "Int_Trunk_Lid"], TRUNK),
      ...pieces(["Ext_Sun_Roof", "Ext_Window_Roof"], ROOF),
      ...pieces(["Ext_Window_Windshield", "Int_Window_Windshield"], { outX: 0, outZ: 0.55, up: 0.65, delay: 0.14 }),
      ...pieces(["Ext_Window_Rear_Windshield", "Int_Window_Rear_Windshield"], { outX: 0, outZ: 0.45, up: 0.75, delay: 0.14 }),
      ...pieces(["Ext_Window_Rear_L", "Ext_Window_Rear_R", "Int_Window_Rear_L", "Int_Window_Rear_R"], { outX: 0.45, outZ: 0, up: 0.45, delay: 0.16 }),
      ...pieces(["Ext_Headlight"], LIGHTS),
      ...pieces(["Tire_FL", "Tire_FR", "Tire_RL", "Tire_RR"], { outX: 0.95, outZ: 0, up: 0, delay: 0.18 }),
      // Los frenos delanteros salen poco: quedan a la vista al retirar las ruedas.
      ...pieces(["Ext_Brake_FL", "Ext_Brake_FR"], { outX: 0.3, outZ: 0, up: 0, delay: 0.24 }),
      ...pieces(["Int_SW"], { outX: 0, outZ: 0.3, up: 0.55, delay: 0.26 }),
      ...pieces(["Int_Center"], DASH),
      ...extra,
    ]),
  );

const JETTA_SPORTLINE_EXPLODE = jettaExplode([
  ...pieces(["Ext_Trunk_Lid_Light"], TRUNK),
  ...pieces(["Wind_Deflector_A", "Wind_Deflector_B"], ROOF),
  ...pieces(["Ext_Taillight"], LIGHTS),
  ...pieces(["Rim_Singapore_17_FL", "Rim_Tinker_16_FR", "Rim_Tinker_16_RL", "Rim_Tinker_16_RR"], RIMS),
  ...pieces(["Int_Seats_SCS", "Int_Cupholder_Rest", "Int_Cupholder_Strap"], { outX: 0, outZ: 0, up: 0.6, delay: 0.22 }),
  ...pieces(["Int_Dashboard_Trim"], DASH),
]);

// En el Jetta 2021 los asientos van dentro del interior base: se quedan con él.
const JETTA_EXPLODE = jettaExplode([
  ...pieces(["Ext_Taillight_Trunk"], TRUNK),
  ...pieces(["Int_Wind_Deflector_A", "Int_Wind_Deflector_B"], ROOF),
  ...pieces(["Ext_Taillight_Body", "Ext#Lights_Glass", "Ext#Glow"], LIGHTS),
  ...pieces(["Rim_Tornado_17_FL", "Rim_Tornado_17_FR", "Rim_Tornado_17_RL", "Rim_Tornado_17_RR"], RIMS),
  ...pieces(["Int_Controls"], DASH),
]);

/**
 * Movimiento de despiece para un nodo del GLB. La clave más larga que sea el
 * inicio del nombre gana; después de la clave debe venir «#», «_» o nada, para
 * que «Ext_Door_FL» no tome «Ext_Door_FLX».
 * @param {RealModel} model @param {string} name
 */
export function explodeSpecFor(model, name) {
  let best;
  for (const key of Object.keys(model.explode ?? {}))
    if (
      (name === key || name.startsWith(key + "#") || name.startsWith(key + "_")) &&
      key.length > (best?.length ?? 0)
    )
      best = key;
  return best ? model.explode?.[best] : undefined;
}

/** @type {readonly RealModel[]} */
export const REAL_MODELS = Object.freeze([
  {
    id: "nissan-versa",
    label: "Nissan Versa / Tiida (hatchback)",
    brand: "Nissan",
    name: "Versa",
    year: 2010,
    make: "nissan",
    models: ["versa", "tiida"],
    body: "hatch",
    file: "/models/real/nissan-versa-v2.glb",
    frontAxis: "-z",
    author: "Velrifea",
    license: "CC BY 4.0",
    commercial: true,
    source: "https://sketchfab.com/3d-models/free-nissan-versa-18-sl-2010-3745e5e9b3ef4bacb1a9476b5f15c2c6",
    paint: ["Material.003", "Material.023"],
    parts: {
      llantas: ["Material.022"],
      rines: ["Material.037"],
      cristales: ["Material.028"],
      calaveras: ["Material.026"],
      faros: ["Material.014"],
      limpiaparabrisas: ["Material.031"],
    },
    note: "Modelo de referencia hatchback; la versión sedán comparte mecánica.",
  },
  car({
    id: "audi-q8-etron", brand: "Audi", name: "Q8 e-tron", year: 2023,
    models: ["q8etron", "q8"], body: "suv", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2023-audi-q8-55-e-tron-quattro-ab703bb63618462e9adca41f1bc01540",
    paint: ["M_EXT_CARP"],
    parts: { llantas: ["M_Tire_N"], rines: ["M_Alloy_Metal", "M_Alloy_Silver"], cristales: ["M_Windows"], faros: ["M_Light_Lamp"] },
  }),
  car({
    id: "bmw-m3-e30", brand: "BMW", name: "M3 E30", year: 1987,
    models: ["m3e30", "m3", "serie3e30", "e30"], body: "sedan", frontAxis: "+z",
    author: "Martin Trafas", license: "CC BY 4.0",
    source: "free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422",
    paint: ["BMW_E30_M3_PAINT"],
    parts: { llantas: ["BMW_E30_M3_TIRE"], rines: ["BMW_E30_M3_RIM"], calaveras: ["BMW_E30_M3_TAILLIGHT_REFLECTOR"] },
  }),
  car({
    id: "bmw-x6m", brand: "BMW", name: "X6 M", year: 2020,
    models: ["x6m", "x6"], body: "suv", frontAxis: "+z",
    author: "vecarz", license: "CC BY 4.0",
    source: "bmw-x6m-competition-assetto-wwwvecarzcom-3979a908081948e0971f5a5380b60a0f",
    paint: ["body"],
    parts: { llantas: ["tires"], rines: ["rim1", "rim2"], cristales: ["glass"] },
  }),
  car({
    id: "bugatti-bolide", brand: "Bugatti", name: "Bolide", year: 2024,
    models: ["bolide"], body: "coupe", frontAxis: "+z",
    author: "vecarz", license: "CC BY 4.0",
    source: "bugatti-bolide-2024-wwwvecarzcom-8a0b3352bacd494d82927aad5ddd05b6",
    paint: ["Bugatti_X16Gold_2024Paint_Material.002"],
    parts: { rines: ["Bugatti_X16Gold_2024_Wheel1A_3D_3DWheel1B_Material"], cristales: ["Bugatti_X16Gold_2024Window_Material.002"] },
  }),
  car({
    id: "buick-avenir", brand: "Buick", name: "Avenir Concept", year: 2015,
    models: ["avenir"], body: "sedan", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2015-buick-avenir-concept-14fcbc33983f4d32b731be8e79a45ba6",
    paint: ["CarPaint"],
    parts: { llantas: ["tire"], rines: ["rims"], cristales: ["windows"], calaveras: ["red_glass"] },
  }),
  car({
    id: "buick-avista", brand: "Buick", name: "Avista Concept", year: 2016,
    models: ["avista"], body: "coupe", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2016-buick-avista-concept-b9f998ed5511460692a2bd79634b931a",
    paint: ["BUICKphong12SG1"],
    parts: {},
  }),
  car({
    id: "buick-gnx", brand: "Buick", name: "Grand National GNX", year: 1987,
    models: ["grandnational", "gnx", "regal"], body: "coupe", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "1987-buick-grand-national-regal-gnx-9aaee7cb9065412892f381e7da013acc",
    paint: ["GNXBuick_GNX_1987Paint_Material1"],
    parts: { rines: ["GNXBuick_GNX_1987_Wheel1A_3D_3DWheel1A_Material1"], cristales: ["GNXBuick_GNX_1987Window_Material1"], calaveras: ["Red_glass"] },
  }),
  car({
    id: "datsun-240k", brand: "Datsun", name: "240K GT", year: 1972,
    models: ["240k", "skylinec110"], body: "coupe", frontAxis: "+z",
    author: "Karol Miklas", license: "CC BY-SA 4.0",
    source: "free-1972-datsun-240k-gt-b2303a552b444e5b8637fdf5169b41cb",
    paint: ["paint"],
    parts: { llantas: ["tire"], rines: ["alloy"], cristales: ["glass"], calaveras: ["red_glass"], faros: ["headlights"] },
  }),
  car({
    id: "ferrari-599", brand: "Ferrari", name: "599 GTO", year: 2010,
    models: ["599"], body: "coupe", frontAxis: "+z",
    author: "Black Snow", license: "CC BY 4.0",
    source: "ferrari-599-gto-14b4f6d9f84d4e30be52a2158685d3ff",
    paint: ["Body.002"],
    parts: {
      llantas: ["Tires.002"], cristales: ["Glass.002"], calaveras: ["Rearlight_red.004", "Glass_rearlight.002"],
      faros: ["Headlights_lights.002"], limpiaparabrisas: ["Wipers.002"],
    },
  }),
  car({
    id: "ford-gt40", brand: "Ford", name: "GT40 Mark II", year: 1966,
    models: ["gt40"], body: "coupe", frontAxis: "+z",
    author: "vecarz", license: "CC BY 4.0",
    source: "ford-gt40-mark-ii-wwwvecarzcom-16e6376958604b3d83b541ee67f4b4c9",
    paint: ["Paint1Mtl"],
    parts: { rines: ["Wheel1Mtl"] },
  }),
  car({
    id: "honda-civic-type-r", brand: "Honda", name: "Civic Type R", year: 2023,
    models: ["civictyper", "civic"], body: "hatch", frontAxis: "+z",
    author: "tonielpro520", license: "CC BY 4.0",
    source: "2023-honda-civic-type-r-fe669d5461cd400a83c1393a9e1eef59",
    paint: ["M_2023_Honda_Civic_Type_R_Historic_Champonship_White"],
    parts: {
      calaveras: ["M_2023_Honda_Civic_Type_R_BrakeLightsGlass", "M_2023_Honda_Civic_Type_R_BrakeLightsGlass1"],
      faros: ["M_2023_Honda_Civic_Type_R_HeadLightsGlass"],
    },
  }),
  car({
    id: "hyundai-kona", brand: "Hyundai", name: "Kona", year: 2024,
    models: ["kona"], body: "suv", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2024-hyundai-kona-essential-6f576397343141279f915d9e025ffe75",
    paint: ["ClearCoatPaintStandardGloss"],
    parts: { llantas: ["EssentialTyre"], rines: ["GreyPlasticWheelTrim"], cristales: ["TintedRoofGlass"], faros: ["HeadlightGlassGlowFriendly"] },
  }),
  car({
    id: "lancia-037", brand: "Lancia", name: "037 Stradale", year: 1978,
    models: ["037"], body: "coupe", frontAxis: "+z",
    author: "vecarz", license: "CC BY 4.0",
    source: "lancia-037-stradale-1978-36f1c5964de14e0088d828e88a3749b9",
    paint: ["Meshpart3Mtl"],
    parts: {},
  }),
  car({
    id: "lincoln-mkx", brand: "Lincoln", name: "MKX", year: 2016,
    models: ["mkx"], body: "suv", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2016-lincoln-mkx-3183120a385f4ed09b6c242715aee4c6",
    paint: ["CarPaint"],
    parts: { llantas: ["tire"], cristales: ["d_glass"], calaveras: ["red_glass"] },
  }),
  car({
    id: "mitsubishi-lancer-evo3", brand: "Mitsubishi", name: "Lancer Evolution III", year: 1995,
    models: ["lancerevolutioniii", "lancerevoiii", "lancerevo3", "evo3", "evolutioniii"], body: "sedan", frontAxis: "-z",
    author: "Galaxy Car Showroom", license: "CC BY 4.0",
    source: "1995-mitsubishi-lancer-evolution-iii-gsr-ce9a-ac914add30d64e82a716593ee63409e4",
    paint: ["Color"],
    parts: { cristales: ["Glass_Parts"] },
  }),
  car({
    id: "mitsubishi-lancer-evo6", brand: "Mitsubishi", name: "Lancer Evolution VI", year: 1999,
    models: ["lancerevolutionvi", "lancerevovi", "lancerevo6", "evo6", "evolutionvi", "lancer"], body: "sedan", frontAxis: "+z",
    author: "vecarz", license: "CC BY 4.0",
    source: "mitsubishi-lancer-evolution-6-wwwvecarzcom-c3d5dcd8ff724bc88c46760d92fc5188",
    paint: ["material"],
    parts: { llantas: ["tire"], rines: ["wheel"], cristales: ["windows"] },
  }),
  car({
    id: "nissan-skyline-r32", brand: "Nissan", name: "Skyline GT-R R32", year: 1989,
    models: ["skylinegtrr32", "skyliner32", "gtrr32", "r32"], body: "coupe", frontAxis: "+z",
    author: "007", license: "CC BY 4.0",
    source: "1989-nissan-skyline-gt-r-r32-7a56b3a8a16643e28064ed58ab230b2e",
    paint: ["R32MI_1221010001_004"],
    parts: { llantas: ["R32MI_Tyre_02"], rines: ["R32MI_ChangeA_Rim1"], cristales: ["R32MI_Glass_004"] },
  }),
  car({
    id: "nissan-skyline-r34", brand: "Nissan", name: "Skyline GT-R R34", year: 1999,
    models: ["skylinegtrr34", "skylinegtrvspecii", "skyliner34", "gtrr34", "r34"], body: "coupe", frontAxis: "-z",
    author: "DisneyCars", license: "CC BY 4.0",
    source: "1999-nissan-skyline-gt-r-v-spec-ii-r34-385220e90764403daaa1823296d40b54",
    paint: ["Hood1Mtl"],
    parts: { llantas: ["Tire1Mtl"], rines: ["Meshesrims1Mtl"], cristales: ["Glass1Mtl"] },
  }),
  car({
    id: "porsche-911-carrera", brand: "Porsche", name: "911 Carrera 4S", year: 2020,
    models: ["911carrera", "carrera", "911"], body: "coupe", frontAxis: "+z",
    author: "Karol Miklas", license: "CC BY-SA 4.0",
    source: "free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf",
    paint: ["paint"],
    parts: { llantas: ["rubber"], cristales: ["window"] },
  }),
  car({
    id: "porsche-911-turbo", brand: "Porsche", name: "911 Turbo (930)", year: 1975,
    models: ["911turbo", "930"], body: "coupe", frontAxis: "+z",
    author: "Lionsharp Studios", license: "CC BY 4.0",
    source: "free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e",
    paint: ["paint"],
    parts: { llantas: ["930_tire"], rines: ["930_rim"], cristales: ["glass"] },
  }),
  car({
    id: "tesla-model3", brand: "Tesla", name: "Model 3", year: 2018,
    models: ["model3"], body: "sedan", frontAxis: "-z",
    author: "Ameer Studio", license: "CC BY 4.0",
    source: "tesla-2018-model-3-5ef9b845aaf44203b6d04e2c677e444f",
    paint: ["PaletteMaterial002"],
    parts: { cristales: ["glass.0"], calaveras: ["right_rear_light"] },
  }),
  car({
    id: "tesla-roadster", brand: "Tesla", name: "Roadster", year: 2020,
    models: ["roadster"], body: "coupe", frontAxis: "+z",
    author: "vecarz", license: "CC BY 4.0",
    source: "tesla-roadster-2020-wwwvecarzcom-fac3d813620f4c4a95da1933c2592069",
    paint: ["car_main_paint"],
    parts: { llantas: ["Thread", "Sidewall"], rines: ["Rims"], cristales: ["Glass_Clear"], faros: ["headlights_main"] },
  }),
  car({
    id: "toyota-camry", brand: "Toyota", name: "Camry", year: 2025,
    models: ["camry"], body: "sedan", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2025-toyota-camry-xv80-hybrid-53f8cbf2483940fba956f4e740a3a4ae",
    paint: ["CarPaint"],
    parts: { llantas: ["CarP_Rubber"], rines: ["Wheel_Alloy"], cristales: ["Windows"], calaveras: ["Red_glass"] },
  }),
  car({
    id: "toyota-corolla", brand: "Toyota", name: "Corolla", year: 2020,
    models: ["corolla"], body: "sedan", frontAxis: "+z",
    author: "AzimSharif", license: "CC BY 4.0",
    source: "corolla-2020-free-highpoly-91dc91d485454aad989cbf96bc86bf9a",
    paint: ["Main_paint"],
    parts: { cristales: ["glass_full"], calaveras: ["redlight"] },
  }),
  car({
    id: "toyota-hilux", brand: "Toyota", name: "Hilux chasis cabina",
    models: ["hilux"], body: "pickup", frontAxis: "+z",
    author: "Belmihoub", license: "Sketchfab Standard",
    source: "toyota-hilux-6cb4a4deb4e24f4c9f422228a1ececab",
    paint: ["Material.046"],
    parts: {},
    note: "Versión chasis cabina (sin caja), tal como la publicó el autor.",
  }),
  car({
    id: "vw-golf-gti", brand: "Volkswagen", name: "Golf GTI", year: 2014,
    models: ["golfgti", "golf"], body: "hatch", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2014-volkswagen-golf-gti-mk7-93f2b79c56c14b269fbe914205c4712e",
    paint: ["GTIVolkswagen_GolfGTI_2014Paint_Material1"],
    parts: { rines: ["wheelVolkswagen_GolfGTI_2014_Wheel1A_3D_3DWheel1A_Material1"], cristales: ["GTIVolkswagen_GolfGTI_2014Window_Material1"], calaveras: ["red_glas"] },
  }),
  car({
    id: "vw-jetta", brand: "Volkswagen", name: "Jetta", year: 2021,
    models: ["jetta"], body: "sedan", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2021-volkswagen-jetta-b8c9fd98fb104e5abb55ca5926259d2f",
    paint: ["CarPaint"],
    parts: { llantas: ["Tire"], cristales: ["Windwos"], calaveras: ["red_glass"] },
    explode: JETTA_EXPLODE,
  }),
  car({
    id: "vw-jetta-sportline", brand: "Volkswagen", name: "Jetta Sportline", year: 2025,
    models: ["jettasportline"], body: "sedan", frontAxis: "+z",
    author: "Ddiaz Design", license: "CC BY-NC-SA 4.0",
    source: "2025-volkswagen-jetta-sportline-4f7e37d4dcd44c6a99651bd5a7acb7b1",
    paint: ["CarPaint"],
    parts: { llantas: ["Tire"], cristales: ["D_glass"], calaveras: ["Glass_Red"] },
    explode: JETTA_SPORTLINE_EXPLODE,
  }),
]);

// Marcas que la gente (o la IA) escribe de otra forma.
const MAKE_ALIASES = { vw: "volkswagen", chevy: "chevrolet", mercedes: "mercedesbenz" };

/**
 * Modelo real para un vehículo, si existe. La marca debe coincidir; del modelo
 * gana el alias más largo («Jetta Sportline» no se confunde con «Jetta»).
 */
export function realModelFor(vehicle) {
  if (!vehicle) return undefined;
  const rawMake = normalize(vehicle.make);
  const make = MAKE_ALIASES[/** @type {keyof typeof MAKE_ALIASES} */ (rawMake)] ?? rawMake;
  // La IA a veces repite la marca en el modelo («Volkswagen Jetta»).
  let model = normalize(vehicle.model);
  for (const name of [rawMake, make]) if (name && model.startsWith(name)) model = model.slice(name.length);
  let best;
  let length = 0;
  for (const entry of REAL_MODELS) {
    if (entry.make !== make) continue;
    for (const name of entry.models)
      if (model.startsWith(name) && name.length > length) {
        best = entry;
        length = name.length;
      }
  }
  return best;
}
