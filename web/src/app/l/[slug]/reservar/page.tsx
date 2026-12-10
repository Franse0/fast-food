import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isoDia } from "@/lib/formato";
import { ReservarForm } from "./reservar-form";

function hoy() {
  return new Date();
}

export default async function ReservarPage({ params }: PageProps<"/l/[slug]/reservar">) {
  const { slug } = await params;
  const r = await db.restaurant.findUnique({ where: { slug } });
  if (!r || r.status !== "PUBLISHED") notFound();
  const mayor = await db.diningTable.findFirst({ where: { restaurantId: r.id }, orderBy: { seats: "desc" } });
  if (!mayor) notFound();
  const h = hoy();
  return (
    <ReservarForm
      slug={r.slug}
      local={r.name}
      maxPersonas={mayor.seats}
      sena={{ modo: r.depositMode, monto: r.depositAmount ?? 0 }}
      hoy={isoDia(h)}
      max={isoDia(new Date(h.getTime() + 30 * 86_400_000))}
    />
  );
}
