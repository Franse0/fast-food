import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ESTADO_PEDIDO } from "@/lib/estados";
import { AutoRefresh } from "@/components/auto-refresh";
import { RecordarPedido } from "@/components/recordar-pedido";
import { pesos, hora } from "@/lib/formato";
import { reintentarPago } from "@/app/pedir-actions";
import { linkComoLlegar } from "@/lib/mapa";

const PASOS = [
  { estado: "PAID", label: "Pagado" },
  { estado: "PREPARING", label: "En cocina" },
  { estado: "READY", label: "Listo para retirar" },
  { estado: "PICKED_UP", label: "Retirado" },
];

const TITULAR: Record<string, [string, string]> = {
  PENDING_PAYMENT: ["Falta el pago", "El pedido entra al local cuando se acredita."],
  PAYMENT_FAILED: ["El pago no salió", "No se cobró nada. Podés intentar de nuevo."],
  PAID: ["Esperando al local", "Ya lo recibieron. En un ratito lo aceptan."],
  PREPARING: ["Lo están preparando", ""],
  READY: ["¡Listo! Pasá a retirarlo", "Mostrá tu número en el mostrador."],
  PICKED_UP: ["Retirado", "¡Que lo disfrutes!"],
  REJECTED: ["El local rechazó el pedido", "Te devolvemos la plata al mismo medio de pago."],
};

export default async function Seguimiento({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  const o = await db.order.findUnique({ where: { publicToken: token }, include: { items: true, restaurant: true } });
  if (!o) notFound();
  const cambios = await db.statusChange.findMany({ where: { entity: "order", entityId: o.id }, orderBy: { createdAt: "asc" } });
  const cuando = (e: string) => cambios.filter((c) => c.to === e).at(-1)?.createdAt;
  const idx = PASOS.findIndex((p) => p.estado === o.status);
  const [titular, bajada] = TITULAR[o.status] ?? [ESTADO_PEDIDO[o.status], ""];
  const vivo = ["PENDING_PAYMENT", "PAID", "PREPARING", "READY"].includes(o.status);
  const listoA = new Date((cuando("PREPARING") ?? o.createdAt).getTime() + o.prepMinutes * 60_000);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-3 pb-10">
      {vivo && <AutoRefresh nuevos={0} cada={10} />}
      <RecordarPedido token={token} number={o.number} local={o.restaurant.name} />
      <Link href={`/l/${o.restaurant.slug}`} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        {o.restaurant.name}
      </Link>
      <section className="ticket flex flex-col gap-4 px-[18px] pt-[18px] pb-10" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <div><p className="font-semibold">{o.restaurant.name}</p><p className="text-sm text-gris">Pedido de {o.customerName}</p></div>
          <span className={`sello ${o.status === "READY" ? "text-verde" : o.status === "REJECTED" || o.status === "PAYMENT_FAILED" ? "text-rojo" : "text-tinta"}`}>{ESTADO_PEDIDO[o.status]}</span>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-2xl bg-mostaza py-5">
          <p className="text-sm font-semibold">Tu número</p>
          <p className="font-display text-[84px] leading-none font-extrabold">{o.number}</p>
          <p className="text-sm">Mostralo en el mostrador para retirar</p>
        </div>
        <div>
          <p className="font-display text-2xl font-extrabold">{titular}</p>
          <p className="text-[15px] text-gris">{o.status === "PREPARING" ? `Estaría listo a las ${hora(listoA)}.` : bajada}</p>
          {o.status === "REJECTED" && o.rejectReason && <p className="mt-2 rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">Motivo: {o.rejectReason}</p>}
        </div>
      </section>

      {["PENDING_PAYMENT", "PAYMENT_FAILED"].includes(o.status) && (
        <form action={reintentarPago}>
          <input type="hidden" name="token" value={token} />
          <button className="btn min-h-13 w-full text-base">Pagar {pesos(o.total)}</button>
        </form>
      )}

      {idx >= 0 && (
        <ol className="tarjeta flex flex-col gap-0">
          {PASOS.map((p, i) => {
            const hecho = i <= idx;
            const t = cuando(p.estado);
            return (
              <li key={p.estado} className="flex gap-3">
                <span className="flex flex-col items-center">
                  <span aria-hidden="true" className={`grid size-7 place-items-center rounded-full text-sm font-bold ${hecho ? "bg-verde text-white" : "border-[3px] border-linea bg-white"}`}>{hecho ? "✓" : ""}</span>
                  {i < PASOS.length - 1 && <span aria-hidden="true" className={`w-[3px] flex-1 ${i < idx ? "bg-verde" : "bg-linea"}`} />}
                </span>
                <span className="flex flex-1 justify-between pb-4">
                  <span className={hecho ? "font-semibold" : "text-gris"}>{p.label}<span className="sr-only">{hecho ? " (hecho)" : ""}</span></span>
                  {t && <span className="text-sm text-gris">{hora(t)}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <details className="tarjeta py-1">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between font-display text-lg font-bold">Qué pediste <span>{pesos(o.total)}</span></summary>
        <ul className="pb-3 text-[15px]">
          {o.items.map((i) => <li key={i.id}>{i.qty}× {i.name}{i.notes && <span className="text-gris"> ({i.notes})</span>}</li>)}
        </ul>
      </details>
      {o.restaurant.address && (
        <a className="btn-claro" target="_blank" rel="noreferrer" href={linkComoLlegar(o.restaurant.address, o.restaurant.mapsUrl) ?? undefined}>Cómo llegar: {o.restaurant.address}</a>
      )}
    </main>
  );
}
