"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";

export type LocalEnMapa = { id: string; name: string; latitude: number; longitude: number; href: string | null };

// Pin propio (SVG) en vez del ícono por defecto de Leaflet, que pide imágenes que el bundler no copia.
const pin = L.divIcon({
  className: "",
  html: `<svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 1C7.3 1 1 7.2 1 14.9 1 25.4 15 39 15 39s14-13.6 14-24.1C29 7.2 22.7 1 15 1z" fill="#F5B700" stroke="#1E1B2E" stroke-width="2"/><circle cx="15" cy="15" r="5" fill="#1E1B2E"/></svg>`,
  iconSize: [30, 40],
  iconAnchor: [15, 39],
  popupAnchor: [0, -36],
});

// Centro de Argentina, por si no hay ningún local con coordenadas.
const ARGENTINA: L.LatLngTuple = [-38.4, -63.6];

export default function MapaLeaflet({ locales }: { locales: LocalEnMapa[] }) {
  const puntos = locales.map((l) => [l.latitude, l.longitude] as L.LatLngTuple);
  const vista =
    puntos.length > 1
      ? { bounds: L.latLngBounds(puntos), boundsOptions: { padding: [40, 40] as L.PointTuple, maxZoom: 16 } }
      : { center: puntos[0] ?? ARGENTINA, zoom: puntos.length ? 16 : 4 };
  return (
    <MapContainer {...vista} scrollWheelZoom className="h-full w-full">
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      {locales.map((l) => (
        <Marker key={l.id} position={[l.latitude, l.longitude]} icon={pin} title={l.name} alt={l.name}>
          <Popup>
            <strong className="block font-display text-base">{l.name}</strong>
            {l.href && <Link href={l.href}>Ver el local →</Link>}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
