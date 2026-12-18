// Nombres para mesas nuevas: "Mesa N" con los números libres, de menor a mayor.
// Si ya están Mesa 1 y Mesa 3, las próximas tres son Mesa 2, Mesa 4 y Mesa 5.
export function proximasMesas(existentes: string[], cantidad: number) {
  const usados = new Set(existentes.map((n) => /^mesa\s*(\d+)$/i.exec(n.trim())?.[1]).filter(Boolean).map(Number));
  const nombres: string[] = [];
  for (let i = 1; nombres.length < cantidad; i++) if (!usados.has(i)) nombres.push(`Mesa ${i}`);
  return nombres;
}

// Orden natural: Mesa 2 antes que Mesa 10.
export const porNombre = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "es", { numeric: true, sensitivity: "base" });

// Color de la píldora de cada sector, con los colores de la marca, para ubicar las mesas de un vistazo.
// Adentro y Patio tienen el suyo fijo; los demás toman uno de la lista según el nombre, siempre el mismo.
const FIJOS: Record<string, string> = {
  adentro: "bg-mostaza-claro text-tinta",
  patio: "bg-verde text-white",
};
const PALETA = [
  "bg-rojo-claro text-rojo",
  "bg-mostaza text-tinta",
  "bg-rojo text-white",
  "bg-gris text-white",
  "bg-white text-tinta ring-1 ring-inset ring-tinta",
];
export function colorSector(sector: string) {
  const k = sector.trim().toLowerCase();
  if (FIJOS[k]) return FIJOS[k];
  let h = 0;
  for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

// Mesas agrupadas por sector: Adentro, Patio, los demás por nombre y al final las que no tienen.
export function porSector<T extends { sector: string | null }>(mesas: T[]) {
  const grupos = new Map<string, T[]>();
  for (const m of mesas) {
    const k = m.sector?.trim() || "";
    grupos.set(k, [...(grupos.get(k) ?? []), m]);
  }
  const peso = (k: string) => (k.toLowerCase() === "adentro" ? 0 : k.toLowerCase() === "patio" ? 1 : k ? 2 : 3);
  return [...grupos.entries()]
    .sort(([a], [b]) => peso(a) - peso(b) || a.localeCompare(b, "es"))
    .map(([sector, lista]) => ({ sector: sector || null, mesas: lista }));
}

// 90 → "1 h 30", 120 → "2 horas", 60 → "1 hora".
export function textoDuracion(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!m) return h === 1 ? "1 hora" : `${h} horas`;
  return h ? `${h} h ${m}` : `${m} minutos`;
}

// Sectores distintos que tiene el local, en el mismo orden que porSector (Adentro, Patio, el resto).
export const ordenarSectores = (mesas: { sector: string | null }[]) =>
  porSector(mesas).map((g) => g.sector).filter((x): x is string => !!x);
