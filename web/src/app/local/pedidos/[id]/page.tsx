import { telefonoWhatsApp, linkAviso } from "@/lib/avisos";
import { BotonWhatsApp } from "@/components/boton-whatsapp";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ESTADO_PEDIDO, PASOS_PEDIDO } from "@/lib/estados";
import { ActionForm } from "@/components/action-form";
import { Sello } from "@/components/sello";
import { Volver } from "@/components/volver";
import { pesos, hora } from "@/lib/formato";
import { ajustarTiempo, moverPedido } from "../../dia-actions";

const VERBO: Record<string, string> = { PAID: "lo marcó pagado", PREPARING: "lo aceptó", READY: "lo marcó listo", PICKED_UP: "lo marcó retirado", REJECTED: "lo rechazó" };
const BOTON: Record<string, string> = { PREPARING: "Aceptar y pasar a cocina", READY: "Está listo", PICKED_UP: "Lo retiraron" };

export default async function PedidoPage({ params, searchParams }: PageProps<"/local/pedidos/[id]">) {
  const { restaurant: r } = await requireLocal({ roles: ["OWNER", "MANAGER", "KITCHEN", "CASHIER"] });
  const { id } = await params;
  // Desde la tarjeta del pedido, "Rechazar pedido…" llega con ?rechazar=1 y abre el formulario.
  const abrirRechazo = (await searchParams).rechazar === "1";
  const o = await db.order.findFirst({ where: { id, restaurantId: r.id }, include: { items: true } });
  if (!o) notFound();
  const historial = await db.statusChange.findMany({ where: { entity: "order", entityId: o.id }, orderBy: { createdAt: "asc" } });
  const actores = await db.user.findMany({ where: { id: { in: historial.map((h) => h.actorId ?? "") } }, select: { id: true, name: true } });
  const quien = (id: string | null) => actores.find((a) => a.id === id)?.name ?? "Sistema";
  const sig = (PASOS_PEDIDO[o.status] ?? []).find((s) => s !== "REJECTED");
  const sePuedeRechazar = PASOS_PEDIDO[o.status]?.includes("REJECTED");
  const activo = ["PAID", "PREPARING"].includes(o.status);
  const aviso = linkAviso("order", { ...o, restaurant: r }, o.status);

  return (
    <>
      <Volver href={`/local/pedidos?estado=${o.status}`}>Pedidos</Volver>
      <section className="ticket flex flex-col gap-3 px-[18px] pt-[18px] pb-9">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-display text-[44px] leading-none font-extrabold">#{o.number}</h1>
          <Sello className={o.status === "REJECTED" ? "text-rojo" : o.status === "READY" ? "text-verde" : "text-tinta"}>{ESTADO_PEDIDO[o.status]}</Sello>
        </div>
        <p className="text-[15px]">
          <strong className="font-semibold">{o.customerName}</strong> · <a href={`tel:${o.customerPhone.replace(/[^\d+]/g, "")}`} className="font-semibold">{o.customerPhone}</a> · <a href={`https://wa.me/${telefonoWhatsApp(o.customerPhone)}`} target="_blank" rel="noopener noreferrer" className="font-semibold">WhatsApp</a>
          <br /><span className="text-gris">Pidió a las {hora(o.createdAt)} · retira en ~{o.prepMinutes} min</span>
        </p>
        <ul className="punteada flex flex-col gap-1.5 pt-3 text-[15px]">
          {o.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span><strong className="font-display font-extrabold">{i.qty}×</strong> {i.name}{i.notes && <span className="text-gris"> ({i.notes})</span>}</span>
              <span>{pesos(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        {o.notes && <p className="rounded-[10px] bg-mostaza-claro px-3 py-2 text-sm">Nota: {o.notes}</p>}
        <p className="punteada flex justify-between pt-3 font-display text-xl font-extrabold"><span>Total pagado</span><span>{pesos(o.total)}</span></p>
        {o.status === "REJECTED" && <p className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">Rechazado: {o.rejectReason}. Se devolvió el pago.</p>}
      </section>

      {aviso && <BotonWhatsApp href={aviso}>{o.status === "READY" ? "Avisarle que está listo" : "Avisarle por WhatsApp"}</BotonWhatsApp>}

      {sig && BOTON[sig] && (
        <ActionForm action={moverPedido} submitLabel={BOTON[sig]} buttonFull buttonClass={sig === "PREPARING" ? "btn border-verde bg-verde min-h-13 text-base" : "btn min-h-13 text-base"} className="flex flex-col gap-2">
          <input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="to" value={sig} />
        </ActionForm>
      )}

      {activo && (
        <ActionForm action={ajustarTiempo} submitLabel="Cambiar tiempo" buttonClass="btn-claro" className="tarjeta flex items-end gap-2">
          <input type="hidden" name="id" value={o.id} />
          <label className="etiqueta flex-1">Tiempo estimado (min)<input className="campo font-normal" name="minutes" inputMode="numeric" defaultValue={o.prepMinutes} /></label>
        </ActionForm>
      )}

      {sePuedeRechazar && (
        <details className="rounded-2xl border-2 border-rojo bg-white px-4" open={abrirRechazo}>
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-rojo">Rechazar pedido…</summary>
          <ActionForm action={moverPedido} submitLabel="Rechazar y devolver la plata" buttonClass="btn-peligro" buttonFull className="flex flex-col gap-3 pb-4">
            <input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="to" value="REJECTED" />
            <label className="etiqueta">Motivo (lo ve el cliente)<input className="campo font-normal" name="reason" required maxLength={200} list="motivos-rechazo" /></label>
            <datalist id="motivos-rechazo"><option value="Nos quedamos sin stock" /><option value="Cerramos la cocina" /><option value="Demasiados pedidos" /></datalist>
          </ActionForm>
        </details>
      )}

      <section className="flex flex-col gap-1.5">
        <h2 className="font-display text-lg font-bold">Historial</h2>
        <ul className="tarjeta text-sm">
          <li className="py-1.5"><span className="text-gris">{hora(o.createdAt)}</span> · Entró el pedido</li>
          {historial.map((h) => (
            <li key={h.id} className="py-1.5">
              <span className="text-gris">{hora(h.createdAt)}</span> · <strong className="font-semibold">{quien(h.actorId)}</strong>{" "}
              {h.to === "TIME" ? `cambió el tiempo a ${h.detail}` : VERBO[h.to] ?? h.to}
              {h.to === "REJECTED" && h.detail && `: ${h.detail}`}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
