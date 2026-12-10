import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PedidoForm } from "./pedido-form";

export default async function PedidoPage({ params }: PageProps<"/l/[slug]/pedido">) {
  const { slug } = await params;
  const r = await db.restaurant.findUnique({ where: { slug } });
  if (!r || r.status !== "PUBLISHED") notFound();
  return <PedidoForm slug={r.slug} local={r.name} minutos={r.prepMinutes} direccion={r.address} />;
}
