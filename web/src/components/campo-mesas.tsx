"use client";

import { useState } from "react";
import { colorSector, proximasMesas } from "@/lib/mesas";

const SECTORES = ["Adentro", "Patio"];
const chip = (activo: boolean) =>
  `cursor-pointer rounded-full border-2 px-2.5 py-1 text-[13px] font-semibold ${activo ? "border-tinta bg-tinta text-white" : "border-linea bg-white text-tinta hover:border-tinta"}`;

// Alta de varias mesas a la vez: se elige cuántas, salen numeradas con los números libres
// y a cada una sólo se le pone para cuántas personas es. El sector es el mismo para todas.
export function CampoMesas({ existentes, sectores }: { existentes: string[]; sectores: string[] }) {
  const [cantidad, setCantidad] = useState(1);
  const [lugares, setLugares] = useState<string[]>(["4"]);

  const nombres = proximasMesas(existentes, cantidad);
  const cambiarCantidad = (n: number) => {
    const c = Math.min(40, Math.max(1, n));
    setCantidad(c);
    // Las mesas que se suman copian los lugares de la última.
    setLugares((l) => Array.from({ length: c }, (_, i) => l[i] ?? l[l.length - 1] ?? "4"));
  };
  const mesas = nombres.map((name, i) => ({ name, seats: Number(lugares[i]) || 0 }));

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="mesas" value={JSON.stringify(mesas)} />

      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">Cuántas mesas</span>
        <span className="flex items-center rounded-full border-2 border-linea bg-white">
          <button type="button" aria-label="Una menos" onClick={() => cambiarCantidad(cantidad - 1)} disabled={cantidad <= 1}
            className="grid size-8 cursor-pointer place-items-center rounded-full text-lg font-bold disabled:cursor-not-allowed disabled:opacity-30">−</button>
          <span aria-live="polite" className="w-7 text-center font-display text-lg font-extrabold">{cantidad}</span>
          <button type="button" aria-label="Una más" onClick={() => cambiarCantidad(cantidad + 1)} disabled={cantidad >= 40}
            className="grid size-8 cursor-pointer place-items-center rounded-full text-lg font-bold disabled:cursor-not-allowed disabled:opacity-30">+</button>
        </span>
      </div>

      <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
        {nombres.map((n, i) => (
          <li key={n} className="flex items-center justify-between gap-2 rounded-[10px] bg-fondo py-1 pr-1 pl-3">
            <span className="font-semibold">{n}</span>
            <label className="flex items-center gap-1.5 text-sm text-gris">
              <input inputMode="numeric" required aria-label={`Personas en ${n}`} value={lugares[i] ?? ""}
                onChange={(e) => setLugares((l) => l.map((x, j) => (j === i ? e.target.value.replace(/\D/g, "").slice(0, 2) : x)))}
                className="h-9 w-12 rounded-lg border-2 border-linea bg-white text-center text-[15px] font-semibold text-tinta" />
              personas
            </label>
          </li>
        ))}
      </ul>

      <ElegirSector sectores={sectores} />
    </div>
  );
}

// Sector de una mesa: Adentro, Patio, los que ya usa el local o uno nuevo. Manda el campo "sector".
export function ElegirSector({ sectores, inicial = "" }: { sectores: string[]; inicial?: string }) {
  const propios = [...sectores, inicial].filter((x) => x && !SECTORES.some((o) => o.toLowerCase() === x.toLowerCase()));
  const [opciones, setOpciones] = useState([...SECTORES, ...new Set(propios)]);
  const [sector, setSector] = useState(inicial);
  const [nuevo, setNuevo] = useState<string | null>(null);
  const sumarSector = () => {
    const t = (nuevo ?? "").trim();
    if (t && !opciones.some((o) => o.toLowerCase() === t.toLowerCase())) setOpciones([...opciones, t]);
    if (t) setSector(opciones.find((o) => o.toLowerCase() === t.toLowerCase()) ?? t);
    setNuevo(null);
  };
  return (
    <>
      <input type="hidden" name="sector" value={sector} />
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Sector <span className="font-normal text-gris">(opcional)</span></span>
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Sector">
          {opciones.map((o) => (
            <button key={o} type="button" role="radio" aria-checked={sector === o} onClick={() => setSector(sector === o ? "" : o)} className={sector === o ? chip(true) : `cursor-pointer rounded-full border-2 border-transparent px-2.5 py-1 text-[13px] font-semibold hover:border-tinta ${colorSector(o)}`}>{o}</button>
          ))}
          {nuevo === null ? (
            <button type="button" onClick={() => setNuevo("")} className="cursor-pointer rounded-full border-2 border-dashed border-linea px-2.5 py-1 text-[13px] font-semibold text-gris hover:border-tinta hover:text-tinta">+ Otro</button>
          ) : (
            <input autoFocus value={nuevo} maxLength={40} placeholder="Terraza, Patio…" aria-label="Sector nuevo"
              onChange={(e) => setNuevo(e.target.value)} onBlur={sumarSector}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); sumarSector(); }
                if (e.key === "Escape") setNuevo(null);
              }}
              className="h-8 w-36 rounded-full border-2 border-tinta bg-white px-3 text-[13px]" />
          )}
        </div>
      </div>
    </>
  );
}
