/** Reduce una foto a `maxSide` px y la devuelve como data URL JPEG. */
export async function shrinkPhoto(file: File, maxSide = 1280, quality = 0.85) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality);
}

const BODY_KEY = "taller-express:vehicle-body:";
const COLOR_KEY = "taller-express:vehicle-color:";

/** Carrocería y color detectados por AI Scan, guardados en este navegador por vehículo. */
export function saveVehicleLook(key: string, look: { body?: string; color?: string }) {
  try {
    if (look.body) localStorage.setItem(BODY_KEY + key, look.body);
    if (look.color && /^#[0-9a-f]{6}$/i.test(look.color)) localStorage.setItem(COLOR_KEY + key, look.color);
  } catch {
    // Sin almacenamiento: el auto se muestra con su carrocería del catálogo.
  }
}

export function readVehicleBody(key: string) {
  try {
    return localStorage.getItem(BODY_KEY + key) ?? undefined;
  } catch {
    return undefined;
  }
}
