import { linkAviso } from "@/lib/avisos";
import { BotonWhatsApp } from "@/components/boton-whatsapp";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ESTADO_RESERVA } from "@/lib/estados";
import { rangoDelDia } from "@/lib/dia-service";
import { ActionForm } from "@/components/action-form";
import { Sello } from "@/components/sello";
import { pesos, hora, diaLargo, isoDia } from "@/lib/formato";
import { cargarReserva, moverReserva } from "../dia-actions";

const COLOR: Record<string, string> = { PENDING: "text-[#8A4B00]", DEPOSIT_PENDING: "text-[#8A4B00]", CONFIRMED: "text-verde", ARRIVED: "text-tinta", NO_SHOW: "text-rojo", REJECTED: "text-rojo", CANCELLED: "text-gris" };

function hoy() {
  return new Date();
}

function Boton({ id, to, label, clase, children }: { id: string; to: string; label: string; clase: string; children?: React.ReactNode }) {
  return (
    <ActionForm action={moverReserva} submitLabel={label} buttonClass={clase} buttonFull className="flex flex-1 flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      {children}
    </ActionForm>
  );
}

export default async function ReservasPage({ searchParams }: PageProps<"/local/reservas">) {
  const { restaurant: r } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  const { dia } = await searchParams;
  const base = typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? new Date(`${dia}T12:00:00-03:00`) : hoy();
  const { desde, hasta } = rangoDelDia(base);
  const [reservas, mesas] = await Promise.all([
    db.reservation.findMany({ where: { restaurantId: r.id, date: { gte: desde, lt: hasta } }, include: { table: true }, orderBy: { date: "asc" } }),
    db.diningTable.findMany({ where: { restaurantId: r.id }, orderBy: { name: "asc" } }),
  ]);
  const activas = reservas.filter((x) => ["PENDING", "CONFIRMED", "ARRIVED"].includes(x.status));
  const personas = activas.reduce((a, x) => a + x.people, 0);
  const ocupadas = new Set(activas.map((x) => x.tableId).filter(Boolean));
  const otroDia = (d: number) => `/local/reservas?dia=${isoDia(new Date(desde.getTime() + d * 86_400_000 + 12 * 3_600_000))}`;

  return (
    <>
      <header className="flex flex-col gap-3">
        <h1 className="titulo">Reservas</h1>
        <nav aria-label="Día" className="flex items-center justify-between gap-2 rounded-2xl bg-white p-1.5">
          <Link href={otroDia(-1)} aria-label="Día anterior" className="grid size-11 place-items-center rounded-xl no-underline">‹</Link>
          <span className="text-center font-display text-lg font-bold first-letter:uppercase">{diaLargo(base)}</span>
          <Link href={otroDia(1)} aria-label="Día siguiente" className="grid size-11 place-items-center rounded-xl no-underline">›</Link>
        </nav>
        <p className="text-sm text-gris">{activas.length} reservas, {personas} personas{mesas.length ? `, ${ocupadas.size} de ${mesas.length} mesas asignadas` : ""}.</p>
      </header>

      <ul className="flex flex-col gap-3">
        {reservas.map((x) => (
          <li key={x.id} className="ticket flex flex-col gap-2.5 px-4 pt-3.5 pb-8">
            <div className="flex items-start justify-between gap-3">
              <span className="flex flex-col">
                <span className="font-display text-[28px] leading-none font-extrabold">{hora(x.date)}</span>
                <strong className="mt-1 font-semibold">{x.customerName} · {x.people} {x.people === 1 ? "persona" : "personas"}</strong>
                <span className="text-sm text-gris">
                  <a href={`tel:${x.customerPhone.replace(/[^\d+]/g, "")}`}>{x.customerPhone}</a>
                  {x.table && ` · ${x.table.name}`}{x.deposit ? ` · seña ${pesos(x.deposit)}` : ""}
                </span>
              </span>
              <Sello className={`text-[11px] ${COLOR[x.status] ?? ""}`}>{ESTADO_RESERVA[x.status]}</Sello>
            </div>
            {x.notes && <p className="rounded-[10px] bg-mostaza-claro px-3 py-2 text-sm">{x.notes}</p>}
            {(() => {
              const aviso = linkAviso("reservation", { ...x, restaurant: r }, x.status);
              return aviso && ["CONFIRMED", "REJECTED", "CANCELLED"].includes(x.status) ? <BotonWhatsApp href={aviso}>{x.status === "CONFIRMED" ? "Avisarle que está confirmada" : "Avisarle por WhatsApp"}</BotonWhatsApp> : null;
            })()}
            {x.status === "PENDING" && (
              <div className="punteada flex flex-col gap-2 pt-3">
                <Boton id={x.id} to="CONFIRMED" label="Confirmar" clase="btn border-verde bg-verde">
                  {mesas.length > 0 && (
                    <label className="etiqueta">
                      Mesa
                      <select name="tableId" className="campo font-normal" defaultValue={x.tableId ?? ""}>
                        <option value="">Sin asignar</option>
                        {mesas.map((m) => <option key={m.id} value={m.id} disabled={m.seats < x.people}>{m.name} ({m.seats}){ocupadas.has(m.id) ? " · ocupada" : ""}</option>)}
                      </select>
                    </label>
                  )}
                </Boton>
                <details className="rounded-xl border-2 border-rojo px-3">
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-rojo">Rechazar…</summary>
                  <Boton id={x.id} to="REJECTED" label="Rechazar" clase="btn-peligro">
                    <label className="etiqueta">Motivo<input className="campo font-normal" name="reason" required maxLength={200} placeholder="No tenemos lugar a esa hora" /></label>
                    {x.deposit > 0 && <p className="text-sm text-gris">Se le devuelve la seña.</p>}
                  </Boton>
                </details>
              </div>
            )}
            {x.status === "CONFIRMED" && (
              <div className="punteada flex flex-col gap-2 pt-3">
                <div className="flex gap-2">
                  <Boton id={x.id} to="ARRIVED" label="Llegó" clase="btn" />
                  <Boton id={x.id} to="NO_SHOW" label="No vino" clase="btn-claro" />
                </div>
                <details className="rounded-xl border-2 border-rojo px-3">
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-rojo">Cancelar desde el local…</summary>
                  <Boton id={x.id} to="CANCELLED" label="Cancelar reserva" clase="btn-peligro">
                    <label className="etiqueta">Motivo<input className="campo font-normal" name="reason" required maxLength={200} /></label>
                    {x.deposit > 0 && <p className="text-sm text-gris">Como cancela el local, se le devuelve la seña.</p>}
                  </Boton>
                </details>
              </div>
            )}
          </li>
        ))}
        {reservas.length === 0 && <li className="tarjeta text-sm text-gris">No hay reservas este día.</li>}
      </ul>

      <details className="tarjeta py-1">
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">+ Cargar reserva a mano</summary>
        <ActionForm action={cargarReserva} submitLabel="Cargar reserva" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
          <label className="etiqueta">Nombre<input className="campo font-normal" name="customerName" required maxLength={80} /></label>
          <label className="etiqueta">Teléfono<input className="campo font-normal" name="customerPhone" type="tel" required maxLength={40} /></label>
          <div className="grid grid-cols-3 gap-2">
            <label className="etiqueta col-span-2">Día<input className="campo font-normal" name="dia" type="date" required defaultValue={isoDia(base)} /></label>
            <label className="etiqueta">Hora<input className="campo font-normal" name="hora" type="time" required defaultValue="21:00" /></label>
          </div>
          <label className="etiqueta">Personas<input className="campo font-normal" name="people" inputMode="numeric" required defaultValue={2} /></label>
          {mesas.length > 0 && (
            <label className="etiqueta">Mesa
              <select name="tableId" className="campo font-normal" defaultValue=""><option value="">Sin asignar</option>{mesas.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.seats})</option>)}</select>
            </label>
          )}
          <label className="etiqueta">Notas<input className="campo font-normal" name="notes" maxLength={300} placeholder="Cumpleaños, silla de bebé…" /></label>
        </ActionForm>
      </details>
    </>
  );
}
