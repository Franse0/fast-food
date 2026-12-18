import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isoDia } from "@/lib/formato";
import { ReservarForm } from "./reservar-form";
import { ordenarSectores } from "@/lib/mesas";

function hoy() {
  return new Date();
}

export default async function ReservarPage({ params }: PageProps<"/l/[slug]/reservar">) {
  const { slug } = await params;
  const r = await db.restaurant.findUnique({ where: { slug } });
  if (!r || r.status !== "PUBLISHED") notFound();
  const mesas = await db.diningTable.findMany({ where: { restaurantId: r.id }, select: { seats: true, sector: true } });
  if (!mesas.length) notFound();
  const mayor = mesas.reduce((a, m) => (m.seats > a.seats ? m : a));
  const h = hoy();
  return (
    <ReservarForm
      slug={r.slug}
      local={r.name}
      maxPersonas={mayor.seats}
      sectores={ordenarSectores(mesas)}
      sena={{ modo: r.depositMode, monto: r.depositAmount ?? 0 }}
      hoy={isoDia(h)}
      max={isoDia(new Date(h.getTime() + 30 * 86_400_000))}
    />
  );
}
