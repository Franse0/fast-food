import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { cajaDelDia } from "@/lib/dia-service";
import { pesos, hora, diaLargo, isoDia } from "@/lib/formato";
import { formatPct } from "@/lib/labels";

const TIPO: Record<string, string> = { ORDER: "Pedido", DEPOSIT: "Seña", SUBSCRIPTION: "Socio" };

function hoy() {
  return new Date();
}

export default async function CajaPage({ searchParams }: PageProps<"/local/caja">) {
  const { restaurant: r } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  const { dia } = await searchParams;
  const base = typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? new Date(`${dia}T12:00:00-03:00`) : hoy();
  const caja = await cajaDelDia(r.id, base);
  const pedidos = await db.order.findMany({ where: { id: { in: caja.movimientos.filter((m) => m.kind === "ORDER").map((m) => m.refId) } }, select: { id: true, number: true } });
  const numero = (id: string) => pedidos.find((p) => p.id === id)?.number;
  const otroDia = (d: number) => `/local/caja?dia=${isoDia(new Date(caja.desde.getTime() + d * 86_400_000 + 12 * 3_600_000))}`;

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="titulo">Caja</h1>
          {r.clubEnabled && <Link href="/local/socios" className="btn px-3.5 text-sm">Validar socio</Link>}
        </div>
        <nav aria-label="Día" className="flex items-center justify-between gap-2 rounded-2xl bg-white p-1.5">
          <Link href={otroDia(-1)} aria-label="Día anterior" className="grid size-11 place-items-center rounded-xl no-underline">‹</Link>
          <span className="text-center font-display text-lg font-bold first-letter:uppercase">{diaLargo(base)}</span>
          <Link href={otroDia(1)} aria-label="Día siguiente" className="grid size-11 place-items-center rounded-xl no-underline">›</Link>
        </nav>
      </header>
      <section className="flex flex-col gap-3 rounded-[18px] bg-tinta p-[18px] text-white">
        <span className="text-sm text-[#D6D4E0]">Te queda del día</span>
        <strong className="font-display text-[44px] leading-none font-extrabold text-mostaza">{pesos(caja.neto)}</strong>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div><div className="text-[#D6D4E0]">Mercado Pago</div><strong className="font-display text-lg">{pesos(caja.mp)}</strong></div>
          <div><div className="text-[#D6D4E0]">Transferencia</div><strong className="font-display text-lg">{pesos(caja.transferencia)}</strong></div>
          <div><div className="text-[#D6D4E0]">Devoluciones</div><strong className="font-display text-lg text-[#FF8A98]">− {pesos(caja.devuelto)}</strong></div>
          <div><div className="text-[#D6D4E0]">Comisión ({formatPct(caja.pct)})</div><strong className="font-display text-lg">{pesos(caja.comision)}</strong></div>
        </div>
        <p className="border-t-2 border-dashed border-white/20 pt-3 text-[13px] text-[#D6D4E0]">La plata te llega completa. La comisión se paga aparte con el resumen del día.</p>
      </section>
      <section className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <h2 className="subtitulo">Movimientos</h2>
          <a href={`/local/caja/csv?dia=${isoDia(base)}`} className="text-sm font-semibold">Descargar CSV</a>
        </div>
        <ul className="ticket px-4 pt-1 pb-7 text-sm">
          {caja.movimientos.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
              <span className="flex flex-col">
                <strong className="font-semibold">{TIPO[m.kind]}{m.kind === "ORDER" && numero(m.refId) ? ` #${numero(m.refId)}` : ""}</strong>
                <span className="text-gris">{hora(m.createdAt)} · {m.method === "MP" ? "Mercado Pago" : "Transferencia"}{m.status === "REFUNDED" ? " · devuelto" : ""}</span>
              </span>
              <strong className={`font-display text-lg ${m.status === "REFUNDED" ? "text-gris line-through" : ""}`}>{pesos(m.amount)}</strong>
            </li>
          ))}
          {caja.movimientos.length === 0 && <li className="py-3 text-gris">Sin movimientos este día.</li>}
        </ul>
      </section>
    </>
  );
}
