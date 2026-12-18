"use client";

import { useState } from "react";

const GRUPOS = [
  { titulo: "Apto para", opciones: ["Vegetariano", "Vegano", "Sin TACC", "Sin lactosa", "Sin azúcar"] },
  { titulo: "Ojo", opciones: ["Picante", "Contiene frutos secos", "Con alcohol"] },
  { titulo: "Destacar", opciones: ["Nuevo", "Recomendado", "De la casa", "Casero", "Artesanal"] },
  { titulo: "Porción", opciones: ["Individual", "Para compartir", "Familiar"] },
];
const MAX = 120;

// Aclaraciones del producto (se ven en verde en la carta del cliente). Texto libre, separado por comas;
// el botón del final despliega opciones para tocar.
export function CampoAclaraciones({ inicial }: { inicial?: string | null }) {
  const [valor, setValor] = useState(inicial ?? "");
  const [abierto, setAbierto] = useState(false);
  const lista = valor.split(",").map((x) => x.trim()).filter(Boolean);
  const tiene = (o: string) => lista.some((x) => x.toLowerCase() === o.toLowerCase());
  const alternar = (o: string) => {
    const texto = (tiene(o) ? lista.filter((x) => x.toLowerCase() !== o.toLowerCase()) : [...lista, o]).join(", ");
    if (texto.length <= MAX) setValor(texto);
  };
  return (
    <div className="etiqueta">
      <label htmlFor="tags">Aclaraciones</label>
      <div className="relative">
        <input id="tags" className="campo pr-12 font-normal" name="tags" value={valor} onChange={(e) => setValor(e.target.value)} maxLength={MAX} placeholder="Vegetariano, Sin TACC, Picante" />
        <button type="button" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)} title={abierto ? "Cerrar opciones" : "Ver opciones"}
          className={`absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md ${abierto ? "bg-tinta text-white" : "text-tinta hover:bg-fondo"}`}>
          <span className="sr-only">{abierto ? "Cerrar opciones de aclaraciones" : "Ver opciones de aclaraciones"}</span>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={abierto ? "rotate-180" : ""}><path d="m4 6 4 4 4-4" /></svg>
        </button>
      </div>
      {abierto && (
        <div className="flex flex-col gap-2 rounded-xl bg-fondo p-3 font-normal">
          {GRUPOS.map((g) => (
            <div key={g.titulo} className="flex flex-wrap items-center gap-1.5">
              <span className="w-full text-xs font-semibold tracking-[.05em] text-gris uppercase">{g.titulo}</span>
              {g.opciones.map((o) => (
                <button key={o} type="button" aria-pressed={tiene(o)} onClick={() => alternar(o)}
                  className={`cursor-pointer rounded-full border-2 px-2.5 py-1 text-[13px] font-semibold ${tiene(o) ? "border-verde bg-verde text-white" : "border-linea bg-white text-tinta hover:border-tinta"}`}>
                  {o}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      <span className="text-xs font-normal text-gris">Se ven en verde debajo del producto, en la carta del cliente.</span>
    </div>
  );
}
