import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pagosSimulados } from "@/lib/pasarela";
import { pagoSimulado } from "@/app/pedir-actions";

// Pantalla de prueba que reemplaza a Mercado Pago hasta el bloque 8. No existe en producción.
export default async function PagoSimulado({ params }: PageProps<"/pago/simulado/[token]">) {
  if (!pagosSimulados()) notFound();
  const { token } = await params;
  const o = await db.order.findUnique({ where: { publicToken: token }, include: { restaurant: true } });
  const r = o ? null : await db.reservation.findUnique({ where: { publicToken: token }, include: { restaurant: true } });
  const pago = o
    ? { local: o.restaurant.name, que: `pedido #${o.number}`, monto: o.total }
    : r
      ? { local: r.restaurant.name, que: `seña de la reserva de ${r.customerName}`, monto: r.deposit }
      : notFound();
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-5">
      <p className="rounded-[10px] bg-mostaza-claro px-3 py-2.5 text-sm font-semibold">Pago de prueba: acá iría Mercado Pago.</p>
      <div className="ticket flex flex-col gap-2 px-5 pt-5 pb-10">
        <span className="text-gris">{pago.local} · {pago.que}</span>
        <strong className="font-display text-4xl font-extrabold">$ {pago.monto.toLocaleString("es-AR")}</strong>
      </div>
      <form action={pagoSimulado} className="flex flex-col gap-2">
        <input type="hidden" name="token" value={token} />
        <button name="resultado" value="ok" className="btn min-h-13 border-verde bg-verde">Aprobar pago</button>
        <button name="resultado" value="falla" className="btn-claro border-rojo text-rojo">Simular pago rechazado</button>
      </form>
    </main>
  );
}
