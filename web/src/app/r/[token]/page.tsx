import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ESTADO_RESERVA } from "@/lib/estados";
import { AutoRefresh } from "@/components/auto-refresh";
import { pesos, hora, diaLargo } from "@/lib/formato";
import { cancelarReserva, reintentarPago } from "@/app/pedir-actions";
import { CANCELA_SIN_CARGO_H } from "@/lib/reserva-service";
import { linkComoLlegar } from "@/lib/mapa";

const TEXTO: Record<string, [string, string]> = {
  DEPOSIT_PENDING: ["Falta la seña", "La reserva le llega al local cuando se paga la seña."],
  PENDING: ["Esperando al local", "Te avisamos cuando la confirme."],
  CONFIRMED: ["¡Reserva confirmada!", "Te esperamos."],
  ARRIVED: ["¡Llegaste!", "Que lo disfrutes."],
  NO_SHOW: ["No viniste", "La seña quedó para el local."],
  REJECTED: ["El local no puede", "Si pagaste seña, te la devolvemos."],
  CANCELLED: ["Reserva cancelada", ""],
};

function ahora() {
  return new Date();
}

export default async function ReservaCliente({ params }: PageProps<"/r/[token]">) {
  const { token } = await params;
  const r = await db.reservation.findUnique({ where: { publicToken: token }, include: { restaurant: true } });
  if (!r) notFound();
  const pagada = await db.payment.findFirst({ where: { refId: r.id } });
  const [titulo, bajada] = TEXTO[r.status] ?? [ESTADO_RESERVA[r.status], ""];
  const cancelable = ["DEPOSIT_PENDING", "PENDING", "CONFIRMED"].includes(r.status);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-3 pb-10">
      {["PENDING", "DEPOSIT_PENDING"].includes(r.status) && <AutoRefresh nuevos={0} cada={15} />}
      <Link href={`/l/${r.restaurant.slug}`} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
        <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
        {r.restaurant.name}
      </Link>
      <section className="ticket flex flex-col gap-4 px-[18px] pt-[18px] pb-10" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold">Reserva a nombre de {r.customerName}</p>
          <span className={`sello ${r.status === "CONFIRMED" ? "text-verde" : ["REJECTED", "CANCELLED", "NO_SHOW"].includes(r.status) ? "text-rojo" : "text-[#8A4B00]"}`}>{ESTADO_RESERVA[r.status]}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl bg-mostaza p-5">
          <p className="font-semibold first-letter:uppercase">{diaLargo(r.date)}</p>
          <p className="font-display text-[64px] leading-none font-extrabold">{hora(r.date)}</p>
          <p>{r.people} {r.people === 1 ? "persona" : "personas"}{r.deposit ? ` · seña ${pesos(r.deposit)}${pagada ? (pagada.status === "REFUNDED" ? " devuelta" : " pagada") : ""}` : ""}</p>
        </div>
        <div>
          <p className="font-display text-2xl font-extrabold">{titulo}</p>
          {bajada && <p className="text-[15px] text-gris">{bajada}</p>}
          {r.rejectReason && ["REJECTED", "CANCELLED"].includes(r.status) && <p className="mt-2 rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">Motivo: {r.rejectReason}</p>}
        </div>
      </section>
      {r.status === "DEPOSIT_PENDING" && (
        <form action={reintentarPago}>
          <input type="hidden" name="token" value={token} />
          <button className="btn min-h-13 w-full text-base">Pagar seña de {pesos(r.deposit)}</button>
        </form>
      )}
      {r.restaurant.address && (
        <a className="btn-claro" target="_blank" rel="noreferrer" href={linkComoLlegar(r.restaurant.address, r.restaurant.mapsUrl) ?? undefined}>Cómo llegar: {r.restaurant.address}</a>
      )}
      {cancelable && (
        <details className="rounded-2xl border-2 border-rojo bg-white px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-rojo">Cancelar la reserva…</summary>
          <form action={cancelarReserva} className="flex flex-col gap-3 pb-4">
            <input type="hidden" name="token" value={token} />
            {pagada && pagada.status === "APPROVED" && (
              <p className="text-sm">
                {r.date.getTime() - ahora().getTime() >= CANCELA_SIN_CARGO_H * 3_600_000
                  ? `Faltan más de ${CANCELA_SIN_CARGO_H} h: si cancelás ahora, te devolvemos la seña de ${pesos(r.deposit)}.`
                  : `Faltan menos de ${CANCELA_SIN_CARGO_H} h: si cancelás, la seña de ${pesos(r.deposit)} queda para el local.`}
              </p>
            )}
            <button className="btn-peligro">Sí, cancelar</button>
          </form>
        </details>
      )}
    </main>
  );
}
