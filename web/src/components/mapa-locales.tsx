"use client";

import dynamic from "next/dynamic";
import type { LocalEnMapa } from "./mapa-leaflet";

// Leaflet lee `window` al importarse: el mapa se arma solo en el navegador.
const MapaLeaflet = dynamic(() => import("./mapa-leaflet"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-gris">Cargando el mapa…</div>,
});

export function MapaLocales({ locales }: { locales: LocalEnMapa[] }) {
  return <MapaLeaflet locales={locales} />;
}
