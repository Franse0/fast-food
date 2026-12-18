"use client";

import { useState } from "react";
import { linkMapa } from "@/lib/mapa";

// Dirección del local con su link de Google Maps: se arma solo con lo que se escribe,
// y si Maps no la encuentra bien, el dueño pega el link exacto (ese manda).
export function CampoDireccion({ direccion, mapsUrl }: { direccion: string; mapsUrl: string }) {
  const [dir, setDir] = useState(direccion);
  const [link, setLink] = useState(mapsUrl);
  const ver = linkMapa(dir, link.trim() || null);
  return (
    <>
      <label className="etiqueta">
        <span className="flex items-baseline justify-between gap-2">
          Dirección
          {ver && <a href={ver} target="_blank" rel="noopener" className="text-[13px] font-semibold">Ver en el mapa ↗</a>}
        </span>
        <input className="campo font-normal" name="address" value={dir} onChange={(e) => setDir(e.target.value)} maxLength={160} placeholder="Av. Mendoza 1555, General Roca, Río Negro" />
        <span className="text-xs font-normal text-gris">Con la calle como figura en Google Maps (Av., Gral.…), la ciudad y la provincia, así el mapa marca el punto.</span>
      </label>
      <label className="etiqueta">
        Link de Google Maps (opcional)
        <input className="campo font-normal" name="mapsUrl" type="url" value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} placeholder="https://maps.app.goo.gl/…" />
        <span className="text-xs font-normal text-gris">Si el mapa no encuentra bien la dirección: en Google Maps, Compartir → Copiar link, y pegalo acá.</span>
      </label>
    </>
  );
}
