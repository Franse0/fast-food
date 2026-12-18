// Ubicación del local en Google Maps. Sin clave ni API: si el dueño pegó un link de Maps se usa ese;
// si no, se arma una búsqueda con la dirección.

const GOOGLE = /^(www\.)?google\.com(\.[a-z]{2})?$/;

// Solo links https de Google Maps, para no mostrarle al cliente un link cualquiera.
export function esLinkMaps(texto: string) {
  let u: URL;
  try {
    u = new URL(texto);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  const h = u.hostname.toLowerCase();
  if (h === "maps.app.goo.gl") return true;
  if (h === "goo.gl") return u.pathname.startsWith("/maps");
  if (/^maps\.google\.com(\.[a-z]{2})?$/.test(h)) return true;
  return GOOGLE.test(h) && u.pathname.startsWith("/maps");
}

// Para ver el lugar: ?q= deja la dirección en el buscador y le pone el pin
// (/maps/search listaba negocios de la zona y /maps/place perdía el texto).
export function linkMapa(direccion: string | null | undefined, mapsUrl: string | null | undefined) {
  if (mapsUrl) return mapsUrl;
  const d = (direccion ?? "").trim();
  return d ? `https://www.google.com/maps?q=${encodeURIComponent(d)}` : null;
}

// Para el cliente: el recorrido hasta el local. Si el dueño pegó su link, se usa ese (ahí está el botón de cómo llegar).
export function linkComoLlegar(direccion: string | null | undefined, mapsUrl: string | null | undefined) {
  if (mapsUrl) return mapsUrl;
  const d = (direccion ?? "").trim();
  return d ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d)}` : null;
}
