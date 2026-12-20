import type { Metadata } from "next";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { Volver } from "@/components/volver";
import { MapaLocales } from "@/components/mapa-locales";

export const metadata: Metadata = { title: "Mapa de locales · Fast food" };

// Locales publicados que tienen coordenadas (se buscan al darlos de alta o al cambiar la dirección).
export default async function Mapa() {
  // Se arma en cada visita: sin esto Next la deja fija con los locales que había al hacer el build.
  await connection();
  const locales = await db.restaurant.findMany({
    where: { status: "PUBLISHED", latitude: { not: null }, longitude: { not: null } },
    select: { id: true, name: true, slug: true, latitude: true, longitude: true },
    orderBy: { name: "asc" },
  });
  const enMapa = locales.map((l) => ({ id: l.id, name: l.name, latitude: l.latitude!, longitude: l.longitude!, href: `/l/${l.slug}` }));

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-mostaza px-4 pt-6 pb-4">
        <div className="mx-auto flex max-w-xl flex-col gap-1">
          <Volver href="/">Locales</Volver>
          <h1 className="font-display text-[32px] leading-none font-extrabold tracking-[-0.03em]">Mapa de locales</h1>
          <p className="text-sm">{enMapa.length === 1 ? "1 local en el mapa." : `${enMapa.length} locales en el mapa.`}</p>
        </div>
      </header>
      <main className="relative min-h-[420px] flex-1">
        <div className="absolute inset-0">
          <MapaLocales locales={enMapa} />
        </div>
      </main>
    </div>
  );
}
