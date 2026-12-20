// Coordenadas de la dirección de un local con Nominatim (OpenStreetMap), del lado del servidor.
// Se usa solo al dar de alta un local o al cambiarle la dirección, nunca al mostrar páginas.
// Reglas de uso de Nominatim: User-Agent propio y como mucho 1 pedido por segundo
// (https://operations.osmfoundation.org/policies/nominatim/).
// Si no la encuentra o Nominatim no responde, devuelve null y el alta sigue igual.

const URL_NOMINATIM = "https://nominatim.openstreetmap.org/search";
const ESPERA_MS = 1000;
const TIEMPO_MAXIMO_MS = 5000;

export type Coordenadas = { latitude: number; longitude: number };

function userAgent() {
  const app = process.env.APP_URL?.trim();
  return `fast-food-web/0.1${app ? ` (+${app})` : ""}`;
}

// Cola de este proceso: cada pedido sale al menos 1 segundo después del anterior.
let cola: Promise<unknown> = Promise.resolve();
let ultimoPedido = 0;

function enTurno<T>(tarea: () => Promise<T>): Promise<T> {
  const turno = cola.then(async () => {
    const falta = ultimoPedido + ESPERA_MS - Date.now();
    if (falta > 0) await new Promise((r) => setTimeout(r, falta));
    ultimoPedido = Date.now();
    return tarea();
  });
  cola = turno.catch(() => {});
  return turno;
}

// Para las pruebas: GEOCODIFICAR=0 no sale a internet (scripts/test.mjs lo pone).
const activo = () => process.env.GEOCODIFICAR !== "0";

export async function geocodificar(direccion: string | null | undefined): Promise<Coordenadas | null> {
  const q = (direccion ?? "").trim();
  if (!q || !activo()) return null;
  const url = `${URL_NOMINATIM}?${new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: "ar", q })}`;
  try {
    return await enTurno(async () => {
      const res = await fetch(url, {
        headers: { "User-Agent": userAgent(), Accept: "application/json", "Accept-Language": "es" },
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
        cache: "no-store",
      });
      if (!res.ok) return null;
      const datos: unknown = await res.json();
      const primero = Array.isArray(datos) ? (datos[0] as { lat?: unknown; lon?: unknown } | undefined) : undefined;
      const latitude = Number(primero?.lat);
      const longitude = Number(primero?.lon);
      if (!primero || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
      if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
      return { latitude, longitude };
    });
  } catch {
    return null;
  }
}

// Lo que se guarda en el local: las coordenadas, o null en las dos si no se encontró.
export async function coordenadasDe(direccion: string | null | undefined) {
  const c = await geocodificar(direccion);
  return { latitude: c?.latitude ?? null, longitude: c?.longitude ?? null };
}
