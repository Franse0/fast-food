"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { precioConAumento } from "@/lib/precios";
import { pesos } from "@/lib/formato";
import { subirPrecios } from "@/app/local/actions";

// Antes de aplicar el aumento muestra cómo quedan algunos precios y cuántos productos cambian.
export function SubirPrecios({ muestra, total }: { muestra: { name: string; price: number }[]; total: number }) {
  const [texto, setTexto] = useState("");
  // Igual que el servidor: los puntos son de miles y la coma es la de los decimales.
  const pct = Number(texto.trim().replace(/\./g, "").replace(",", "."));
  const valido = texto.trim() !== "" && Number.isFinite(pct) && pct > 0 && pct <= 200;
  return (
    <ActionForm action={subirPrecios} submitLabel={valido ? `Aplicar a los ${total} productos` : "Aplicar aumento"} buttonClass="btn-peligro" buttonFull className="flex flex-col gap-3 pb-3">
      <label className="etiqueta">
        Aumento (%)
        <input className="campo font-normal" name="pct" inputMode="decimal" required placeholder="10" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      {valido && (
        <div role="status" className="flex flex-col gap-1 rounded-[10px] bg-fondo px-3 py-2.5 text-sm">
          <strong>Así quedarían:</strong>
          <ul>
            {muestra.map((p) => (
              <li key={p.name}>{p.name}: {pesos(p.price)} → <strong>{pesos(precioConAumento(p.price, pct))}</strong></li>
            ))}
          </ul>
          <span className="font-semibold text-[#8E1526]">Cambia los {total} productos y no se puede deshacer. Se redondea a $ 10.</span>
        </div>
      )}
    </ActionForm>
  );
}
