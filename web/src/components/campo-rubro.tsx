"use client";

import { useState } from "react";

const RUBROS = [
  "Restaurante", "Parrilla", "Pizzería", "Bar", "Resto Bar", "Cervecería", "Hamburguesería", "Rotisería",
  "Casa de empanadas", "Cafetería", "Confitería", "Heladería", "Sushi bar", "Comida rápida", "Food truck",
];

// Rubro del local (qué tipo de lugar es): se toca uno de la lista o se escribe otro.
// Se guarda en el campo cuisine de siempre.
export function CampoRubro({ inicial }: { inicial: string }) {
  const [valor, setValor] = useState(inicial);
  const es = (o: string) => valor.trim().toLowerCase() === o.toLowerCase();
  return (
    <div className="etiqueta">
      <label htmlFor="cuisine">Rubro</label>
      <input id="cuisine" className="campo font-normal" name="cuisine" value={valor} onChange={(e) => setValor(e.target.value)} maxLength={80} placeholder="Elegí uno o escribilo" />
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Rubros">
        {RUBROS.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={es(o)} onClick={() => setValor(es(o) ? "" : o)}
            className={`cursor-pointer rounded-full border-2 px-2.5 py-1 text-[13px] font-semibold ${es(o) ? "border-tinta bg-tinta text-white" : "border-linea bg-white text-tinta hover:border-tinta"}`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
