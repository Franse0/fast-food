"use client";

import { useState } from "react";
import { OFERTAS, mismaCategoria } from "@/lib/ofertas";

const chip = "rounded-full border-2 px-2.5 py-1 text-[13px] font-semibold";

// "Qué ofrece": lo tocado viaja como campos "oferta" y se suma como categorías de la carta.
// Lo que ya es categoría se ve en verde (singular o plural da igual) y no se saca desde acá: eso se hace en la carta.
export function CampoOfertas({ categorias }: { categorias: string[] }) {
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [quitar, setQuitar] = useState<string[]>([]);
  const [otra, setOtra] = useState("");
  const enCarta = (o: string) => categorias.some((c) => mismaCategoria(c, o));
  const deLaLista = (o: string) => OFERTAS.some((g) => g.opciones.some((x) => mismaCategoria(x, o)));
  // Las categorías propias del local y lo agregado a mano, que no están en la lista.
  const propias = [...categorias.filter((c) => !deLaLista(c)), ...elegidas.filter((e) => !deLaLista(e))];
  const alternar = (o: string) => setElegidas((e) => (e.includes(o) ? e.filter((x) => x !== o) : [...e, o]));
  const sumarOtra = () => {
    const t = otra.trim();
    if (t && !enCarta(t) && !elegidas.some((e) => mismaCategoria(e, t))) setElegidas((e) => [...e, t]);
    setOtra("");
  };

  const alternarQuitar = (o: string) => setQuitar((q) => (q.includes(o) ? q.filter((x) => x !== o) : [...q, o]));
  const opcion = (o: string) =>
    enCarta(o) ? (
      <button key={o} type="button" aria-pressed={quitar.includes(o)} onClick={() => alternarQuitar(o)}
        title={quitar.includes(o) ? "Se va a sacar de la carta" : "Ya está en la carta: tocá para sacarla"}
        className={`${chip} cursor-pointer ${quitar.includes(o) ? "border-rojo bg-white text-rojo line-through" : "border-verde bg-verde text-white hover:border-rojo"}`}>
        {quitar.includes(o) ? "✕" : "✓"} {o}
      </button>
    ) : (
      <button key={o} type="button" aria-pressed={elegidas.includes(o)} onClick={() => alternar(o)}
        className={`${chip} cursor-pointer ${elegidas.includes(o) ? "border-tinta bg-tinta text-white" : "border-linea bg-white text-tinta hover:border-tinta"}`}>
        {o}
      </button>
    );

  return (
    <>
      {OFERTAS.map((g) => (
        <div key={g.grupo} className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold tracking-[.05em] text-gris uppercase">{g.grupo}</h3>
          <div className="flex flex-wrap gap-1.5">{g.opciones.map(opcion)}</div>
        </div>
      ))}
      {propias.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold tracking-[.05em] text-gris uppercase">Propias del local</h3>
          <div className="flex flex-wrap gap-1.5">{propias.map(opcion)}</div>
        </div>
      )}
      <div className="flex gap-2">
        <input className="campo font-normal" value={otra} onChange={(e) => setOtra(e.target.value)} maxLength={60} placeholder="Otra sección de la carta…" aria-label="Otra sección de la carta"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sumarOtra(); } }} />
        <button type="button" className="btn-claro" onClick={sumarOtra} disabled={!otra.trim()}>Agregar</button>
      </div>
      {elegidas.map((e) => <input key={e} type="hidden" name="oferta" value={e} />)}
      {quitar.map((q) => <input key={q} type="hidden" name="quitar" value={q} />)}
      <p className="text-xs text-gris">
        {elegidas.length || quitar.length
          ? [elegidas.length && `Se ${elegidas.length === 1 ? "crea 1 sección" : `crean ${elegidas.length} secciones`}`, quitar.length && `se ${quitar.length === 1 ? "saca 1" : `sacan ${quitar.length}`} (solo si está vacía)`].filter(Boolean).join(" y ").replace(/^s/, "S") + "."
          : "En verde, lo que ya está en la carta: tocalo para sacarlo. Los platos sueltos (papas fritas, milanesas…) se cargan como productos adentro."}
      </p>
    </>
  );
}
