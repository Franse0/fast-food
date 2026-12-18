import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { cajaAbierta, cajaCerrada } from "@/lib/dia-service";
import { ActionForm } from "@/components/action-form";
import { pesos, hora } from "@/lib/formato";
import { formatPct } from "@/lib/labels";
import { cerrarCaja } from "../dia-actions";

const TIPO: Record<string, string> = { ORDER: "Pedido", DEPOSIT: "Seña", SUBSCRIPTION: "Socio" };
const METODO: Record<string, string> = { MP: "Mercado Pago", TRANSFER: "Transferencia" };
const TZ = "America/Argentina/Buenos_Aires";
// "vie 18/12, 20:15"
const momento = (d: Date) => `${d.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "numeric", timeZone: TZ })}, ${hora(d)}`;

type Mov = { id: string; kind: string; refId: string; amount: number; method: string; status: string; createdAt: Date; refundedAt: Date | null };

export default async function CajaPage({ searchParams }: PageProps<"/local/caja">) {
  const { restaurant: r } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  const { cierre: cierreId } = await searchParams;
  const detalle = typeof cierreId === "string" ? await cajaCerrada(r.id, cierreId) : null;
  const abierta = detalle ? null : await cajaAbierta(r.id);
  const cierres = await db.cashClose.findMany({ where: { restaurantId: r.id }, orderBy: { cerradaEn: "desc" }, take: 15 });

  // Lo que se muestra: la caja abierta o un cierre anterior.
  const t = detalle ? detalle.cierre : abierta!;
  const movimientos: Mov[] = detalle ? detalle.movimientos : abierta!.movimientos;
  const devoluciones: Mov[] = detalle ? detalle.devoluciones : abierta!.devoluciones;
  const desde = detalle ? detalle.cierre.abiertaDesde : abierta!.desde;
  const primerCierre = !cierres.length || (detalle && cierres[cierres.length - 1].id === detalle.cierre.id);
  const pedidos = await db.order.findMany({ where: { id: { in: [...movimientos, ...devoluciones].filter((m) => m.kind === "ORDER").map((m) => m.refId) } }, select: { id: true, number: true } });
  const numero = (id: string) => pedidos.find((p) => p.id === id)?.number;
  const titulo = (m: Mov) => `${TIPO[m.kind]}${m.kind === "ORDER" && numero(m.refId) ? ` #${numero(m.refId)}` : ""}`;
  const lineas = [
    ...movimientos.map((m) => ({ id: m.id, cuando: m.createdAt, titulo: titulo(m), sub: METODO[m.method], monto: m.amount, devolucion: false })),
    ...devoluciones.map((m) => ({ id: `${m.id}-dev`, cuando: m.refundedAt!, titulo: `Devolución · ${titulo(m)}`, sub: METODO[m.method], monto: -m.amount, devolucion: true })),
  ].sort((a, b) => b.cuando.getTime() - a.cuando.getTime());

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo lg:text-2xl lg:leading-[1.05] lg:tracking-[-0.02em]">Caja</h1>
        {r.clubEnabled && <Link href="/local/socios" className="btn px-3.5 text-sm">Validar socio</Link>}
      </header>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-3 rounded-[18px] bg-tinta p-[18px] text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold tracking-wide uppercase ${detalle ? "bg-white/15 text-white" : "bg-verde text-white"}`}>
                {detalle ? "Caja cerrada" : "Caja abierta"}
              </span>
              <span className="text-sm text-[#D6D4E0]">
                {primerCierre ? "Desde el alta del local" : `Desde ${momento(desde)}`}
                {detalle ? ` hasta ${momento(detalle.cierre.cerradaEn)}` : " hasta ahora"}
              </span>
            </div>
            <span className="text-sm text-[#D6D4E0]">{detalle ? "Quedó en caja" : "En caja"}</span>
            <strong className="font-display text-[44px] leading-none font-extrabold text-mostaza">{pesos(t.neto)}</strong>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div><div className="text-[#D6D4E0]">Mercado Pago</div><strong className="font-display text-lg">{pesos(t.mp)}</strong></div>
              <div><div className="text-[#D6D4E0]">Transferencia</div><strong className="font-display text-lg">{pesos(t.transferencia)}</strong></div>
              <div><div className="text-[#D6D4E0]">Devoluciones</div><strong className="font-display text-lg text-[#FF8A98]">− {pesos(t.devuelto)}</strong></div>
              <div><div className="text-[#D6D4E0]">Comisión ({formatPct(t.pct)})</div><strong className="font-display text-lg">{pesos(t.comision)}</strong></div>
            </div>
            {abierta && (
              <details className="border-t-2 border-dashed border-white/20 pt-3">
                <summary className="btn cursor-pointer border-mostaza bg-mostaza text-tinta hover:border-white hover:bg-white">Cerrar caja</summary>
                <div className="mt-3 flex flex-col gap-2 text-sm">
                  <p className="text-[#D6D4E0]">Se guarda el cierre con {pesos(abierta.neto)} y la caja vuelve a empezar desde cero. Hacelo cuando termina el turno, aunque sea pasada la medianoche.</p>
                  <ActionForm action={cerrarCaja} submitLabel="Sí, cerrar la caja" buttonClass="btn border-white bg-white text-tinta hover:border-mostaza hover:bg-mostaza" buttonFull className="flex flex-col gap-2">
                    <span />
                  </ActionForm>
                </div>
              </details>
            )}
            {detalle && <Link href="/local/caja" className="btn border-white bg-white text-tinta">Volver a la caja abierta</Link>}
          </section>

          <section className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <h2 className="subtitulo">Movimientos</h2>
              <a href={detalle ? `/local/caja/csv?cierre=${detalle.cierre.id}` : "/local/caja/csv"} className="text-sm font-semibold">Descargar CSV</a>
            </div>
            <ul className="ticket px-4 pt-1 pb-7 text-sm">
              {lineas.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
                  <span className="flex flex-col">
                    <strong className="font-semibold">{m.titulo}</strong>
                    <span className="text-gris">{momento(m.cuando)} · {m.sub}</span>
                  </span>
                  <strong className={`font-display text-lg ${m.devolucion ? "text-rojo" : ""}`}>{m.devolucion ? `− ${pesos(-m.monto)}` : pesos(m.monto)}</strong>
                </li>
              ))}
              {lineas.length === 0 && <li className="py-3 text-gris">{detalle ? "Este cierre no tiene movimientos." : "Todavía no hay movimientos desde el último cierre."}</li>}
            </ul>
          </section>
        </div>

        <aside className="tarjeta flex flex-col gap-2">
          <h2 className="subtitulo">Cierres anteriores</h2>
          {cierres.length === 0 && <p className="text-sm text-gris">Todavía no cerraste la caja. Cuando termine el turno, tocá Cerrar caja.</p>}
          <ul className="flex flex-col">
            {cierres.map((c) => (
              <li key={c.id}>
                <Link href={`/local/caja?cierre=${c.id}`} aria-current={detalle?.cierre.id === c.id ? "page" : undefined}
                  className={`flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 no-underline hover:bg-fondo ${detalle?.cierre.id === c.id ? "bg-mostaza-claro" : ""}`}>
                  <span className="flex flex-col">
                    <strong className="font-semibold first-letter:uppercase">{momento(c.cerradaEn)}</strong>
                    <span className="text-xs text-gris">{c.movimientos} {c.movimientos === 1 ? "movimiento" : "movimientos"}</span>
                  </span>
                  <strong className="font-display">{pesos(c.neto)}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  );
}
