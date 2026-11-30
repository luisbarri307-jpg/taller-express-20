import { useCallback, useEffect, useState } from "react";
import {
  SELECTION_STORAGE_KEY,
  normalizeSelection,
  parseStoredSelection,
  serializeSelection,
  toggleSystem,
} from "./service-explorer.mjs";

// La selección de servicios no es un dato personal: solo ids del catálogo público.
// Se guarda en este navegador para que sobreviva al inicio de sesión y llegue al
// formulario de solicitud. No se envía al servidor hasta que el cliente la usa.
const CHANGE = "taller-express:service-selection-change";
let memory: string[] = [];

function read(): string[] {
  try {
    return parseStoredSelection(localStorage.getItem(SELECTION_STORAGE_KEY));
  } catch {
    return memory;
  }
}

function write(next: string[]) {
  memory = next;
  try {
    if (next.length)
      localStorage.setItem(SELECTION_STORAGE_KEY, serializeSelection(next));
    else localStorage.removeItem(SELECTION_STORAGE_KEY);
  } catch {
    // Almacenamiento bloqueado: la selección sigue funcionando en memoria.
  }
  window.dispatchEvent(new CustomEvent(CHANGE, { detail: next }));
}

export function useServiceSelection() {
  const [selection, setSelection] = useState<string[]>(read);
  useEffect(() => {
    const sync = (event: Event) => {
      if (event instanceof CustomEvent)
        setSelection(normalizeSelection(event.detail));
      else if (
        event instanceof StorageEvent &&
        (event.key === SELECTION_STORAGE_KEY || event.key === null)
      )
        setSelection(read());
    };
    window.addEventListener(CHANGE, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const toggle = useCallback(
    (id: string) => write(toggleSystem(read(), id)),
    [],
  );
  const clear = useCallback(() => write([]), []);
  return { selection, toggle, clear };
}
