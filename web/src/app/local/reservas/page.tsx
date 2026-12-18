import { linkAviso } from "@/lib/avisos";
import { BotonWhatsApp } from "@/components/boton-whatsapp";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ESTADO_RESERVA } from "@/lib/estados";
import { rangoDelDia } from "@/lib/dia-service";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { Sello } from "@/components/sello";
import { pesos, hora, diaLargo, isoDia } from "@/lib/formato";
import { cargarReserva, moverReserva } from "../dia-actions";
import { colorSector, porNombre, porSector, textoDuracion } from "@/lib/mesas";

const COLOR: Record<string, string> = { PENDING: "text-[#8A4B00]", DEPOSIT_PENDING: "text-[#8A4B00]", CONFIRMED: "text-verde", ARRIVED: "text-tinta", NO_SHOW: "text-rojo", REJECTED: "text-rojo", CANCELLED: "text-gris" };
// Reservas que ocupan una mesa (las pendientes, sólo si ya tienen una asignada).
const OCUPAN = ["PENDING", "CONFIRMED", "ARRIVED"];

type Mesa = { id: string; name: string; seats: number };

function hoy() {
  return new Date();
}

function Boton({ id, to, label, clase, className = "flex flex-1 flex-col gap-2", children }: { id: string; to: string; label: string; clase: string; className?: string; children?: React.ReactNode }) {
  return (
    <ActionForm action={moverReserva} submitLabel={label} buttonClass={clase} buttonFull className={className}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      {children}
    </ActionForm>
  );
}

function FormReserva({ dia, mesas }: { dia: string; mesas: Mesa[] }) {
  return (
    <ActionForm action={cargarReserva} submitLabel="Cargar reserva" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
      <label className="etiqueta">Nombre<input className="campo font-normal" name="customerName" required maxLength={80} /></label>
      <label className="etiqueta">Teléfono<input className="campo font-normal" name="customerPhone" type="tel" required maxLength={40} /></label>
      <div className="grid grid-cols-3 gap-2">
        <label className="etiqueta col-span-2">Día<input className="campo font-normal" name="dia" type="date" required defaultValue={dia} /></label>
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
  );
}

export default async function ReservasPage({ searchParams }: PageProps<"/local/reservas">) {
  const { restaurant: r, rol } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  const gestion = rol === "OWNER" || rol === "MANAGER";
  const sp = await searchParams;
  const dia = typeof sp.dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : null;
  const base = dia ? new Date(`${dia}T12:00:00-03:00`) : hoy();
  const { desde, hasta } = rangoDelDia(base);
  // Reservas para confirmar de cualquier día (las que no pasaron, con 3 h de margen), para enterarse aunque sean de otra fecha.
  const pendientes = await db.reservation.findMany({
    where: { restaurantId: r.id, status: "PENDING", date: { gte: new Date(hoy().getTime() - 3 * 3_600_000) } },
    orderBy: { date: "asc" },
    select: { id: true, date: true, customerName: true, people: true },
  });
  const [reservas, mesas] = await Promise.all([
    db.reservation.findMany({ where: { restaurantId: r.id, date: { gte: desde, lt: hasta } }, include: { table: true }, orderBy: { date: "asc" } }),
    db.diningTable.findMany({ where: { restaurantId: r.id } }).then((m) => m.sort(porNombre)),
  ]);
  const senas = reservas.length
    ? await db.payment.aggregate({ _sum: { amount: true }, where: { restaurantId: r.id, kind: "DEPOSIT", status: "APPROVED", refId: { in: reservas.map((x) => x.id) } } })
    : null;
  const activas = reservas.filter((x) => OCUPAN.includes(x.status));
  const personas = activas.reduce((a, x) => a + x.people, 0);
  const paraConfirmar = reservas.filter((x) => x.status === "PENDING").length;
  const ocupadas = new Set(activas.map((x) => x.tableId).filter(Boolean));
  const diaIso = isoDia(base);

  // Estado de la página en la dirección: día, hora del mapa de mesas y paneles abiertos.
  const estado = { dia: dia ?? undefined, hora: typeof sp.hora === "string" && /^\d{2}:\d{2}$/.test(sp.hora) ? sp.hora : undefined, cargar: sp.cargar === "1" ? "1" : undefined };
  const url = (cambios: Partial<typeof estado>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...estado, ...cambios })) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/local/reservas?${s}` : "/local/reservas";
  };
  const otroDia = (d: number) => url({ dia: isoDia(new Date(desde.getTime() + d * 86_400_000 + 12 * 3_600_000)), hora: undefined });

  // Mapa de mesas a una hora: la elegida, si no la próxima reserva del día (o la primera), si no las 21.
  const horas = [...new Set(activas.map((x) => hora(x.date)))];
  const ahora = hoy().getTime();
  const duracion = r.reservationMinutes * 60_000;
  const proxima = activas.find((x) => x.date.getTime() + duracion > ahora);
  const horaMapa = estado.hora ?? (proxima ? hora(proxima.date) : horas[0] ?? "21:00");
  if (!horas.includes(horaMapa)) horas.push(horaMapa);
  horas.sort();
  const momento = new Date(`${diaIso}T${horaMapa}:00-03:00`).getTime();
  const enMesa = new Map(
    activas
      .filter((x) => x.tableId && x.date.getTime() <= momento && momento < x.date.getTime() + duracion)
      .map((x) => [x.tableId as string, x]),
  );

  // Mesas ocupadas a la hora de una reserva (por otra reserva que se superpone).
  const ocupadasPara = (x: (typeof reservas)[number]) =>
    new Set(activas.filter((o) => o.id !== x.id && o.tableId && Math.abs(o.date.getTime() - x.date.getTime()) < duracion).map((o) => o.tableId as string));
  // Al confirmar, primero las mesas del sector que eligió el cliente.
  const mesasPara = (sector: string | null) =>
    sector ? [...mesas].sort((a, b) => Number((b.sector ?? "").toLowerCase() === sector.toLowerCase()) - Number((a.sector ?? "").toLowerCase() === sector.toLowerCase())) : mesas;
  const pildora = (sector: string | null) =>
    sector ? <span className={`rounded-full px-2 py-px text-[11px] font-semibold ${colorSector(sector)}`}>{sector}</span> : null;

  const aviso = (x: (typeof reservas)[number]) => {
    const link = linkAviso("reservation", { ...x, restaurant: r }, x.status);
    return link && ["CONFIRMED", "REJECTED", "CANCELLED"].includes(x.status) ? link : null;
  };

  return (
    <>
      <header className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_auto] lg:items-center lg:gap-x-4 lg:gap-y-3">
        <h1 className="titulo lg:col-start-1 lg:row-start-1 lg:text-2xl lg:leading-[1.05] lg:tracking-[-0.02em]">Reservas</h1>
        <nav aria-label="Día" className="flex items-center justify-between gap-2 rounded-2xl bg-white p-1.5 lg:col-start-1 lg:row-start-2 lg:min-w-64 lg:justify-self-start lg:gap-1 lg:rounded-xl lg:p-1">
          <Link href={otroDia(-1)} aria-label="Día anterior" className="grid size-11 place-items-center rounded-xl no-underline hover:bg-fondo lg:size-8 lg:rounded-lg">‹</Link>
          <span className="text-center font-display text-lg font-bold first-letter:uppercase lg:text-[15px]">{diaLargo(base)}</span>
          <Link href={otroDia(1)} aria-label="Día siguiente" className="grid size-11 place-items-center rounded-xl no-underline hover:bg-fondo lg:size-8 lg:rounded-lg">›</Link>
        </nav>
        <Link href={url({ cargar: estado.cargar ? undefined : "1" })} scroll={false} className={`hidden lg:col-start-2 lg:row-start-1 lg:inline-flex ${estado.cargar ? "btn-claro" : "btn"}`}>
          {estado.cargar ? "Cerrar" : "+ Cargar reserva"}
        </Link>
        <p className="text-sm text-gris lg:hidden">{activas.length} reservas, {personas} personas{mesas.length ? `, ${ocupadas.size} de ${mesas.length} mesas asignadas` : ""}.</p>
      </header>

      <AutoRefresh nuevos={pendientes.length} />
      {(() => {
        const otrosDias = pendientes.filter((x) => isoDia(x.date) !== diaIso);
        if (!otrosDias.length) return null;
        return (
          <section aria-label="Para confirmar en otros días" className="flex flex-col gap-2.5 rounded-2xl bg-verde px-5 py-4 text-white">
            <strong className="font-display text-lg font-bold">
              {otrosDias.length === 1 ? "Tenés 1 reserva para confirmar en otro día" : `Tenés ${otrosDias.length} reservas para confirmar en otros días`}
            </strong>
            <ul className="flex flex-wrap gap-2">
              {otrosDias.slice(0, 6).map((x) => (
                <li key={x.id}>
                  <Link href={url({ dia: isoDia(x.date), hora: undefined })} className="flex min-h-10 items-center gap-2 rounded-full bg-white px-3.5 text-sm text-tinta no-underline hover:bg-mostaza">
                    <span className="font-semibold first-letter:uppercase">{x.date.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "numeric", timeZone: "America/Argentina/Buenos_Aires" })} · {hora(x.date)}</span>
                    <span>{x.customerName} · {x.people} {x.people === 1 ? "persona" : "personas"}</span>
                  </Link>
                </li>
              ))}
              {otrosDias.length > 6 && <li className="flex min-h-10 items-center text-sm text-white/85">y {otrosDias.length - 6} más</li>}
            </ul>
          </section>
        );
      })()}

      <dl className="hidden gap-4 lg:grid lg:grid-cols-4">
        {[
          ["Reservas", String(activas.length), false],
          ["Personas", String(personas), false],
          ["Para confirmar", String(paraConfirmar), paraConfirmar > 0],
          ["Señas cobradas", pesos(senas?._sum.amount ?? 0), false],
        ].map(([t, v, resaltar]) => (
          <div key={t as string} className={`flex flex-col gap-1 rounded-[18px] px-5 py-4 ${resaltar ? "bg-mostaza-claro" : "bg-white"}`}>
            <dt className="text-sm text-gris">{t}</dt>
            <dd className="font-display text-3xl leading-none font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6">
        {/* Celular: una tarjeta por reserva. */}
        <ul className="flex flex-col gap-3 lg:hidden">
          {reservas.map((x) => (
            <li key={x.id} className="ticket flex flex-col gap-2.5 px-4 pt-3.5 pb-8">
              <div className="flex items-start justify-between gap-3">
                <span className="flex flex-col">
                  <span className="font-display text-[28px] leading-none font-extrabold">{hora(x.date)}</span>
                  <strong className="mt-1 flex flex-wrap items-center gap-1.5 font-semibold">{x.customerName} · {x.people} {x.people === 1 ? "persona" : "personas"} {pildora(x.sector)}</strong>
                  <span className="text-sm text-gris">
                    <a href={`tel:${x.customerPhone.replace(/[^\d+]/g, "")}`}>{x.customerPhone}</a>
                    {x.table && ` · ${x.table.name}`}{x.deposit ? ` · seña ${pesos(x.deposit)}` : ""}
                  </span>
                </span>
                <Sello className={`text-[11px] ${COLOR[x.status] ?? ""}`}>{ESTADO_RESERVA[x.status]}</Sello>
              </div>
              {x.notes && <p className="rounded-[10px] bg-mostaza-claro px-3 py-2 text-sm">{x.notes}</p>}
              {aviso(x) && <BotonWhatsApp href={aviso(x)!}>{x.status === "CONFIRMED" ? "Avisarle que está confirmada" : "Avisarle por WhatsApp"}</BotonWhatsApp>}
              {x.status === "PENDING" && (
                <div className="punteada flex flex-col gap-2 pt-3">
                  <Boton id={x.id} to="CONFIRMED" label="Confirmar" clase="btn border-verde bg-verde">
                    {mesas.length > 0 && (
                      <label className="etiqueta">
                        Mesa
                        <select name="tableId" className="campo font-normal" defaultValue={x.tableId ?? ""}>
                          <option value="">Sin asignar</option>
                          {(() => { const oc = ocupadasPara(x); return mesasPara(x.sector).map((m) => <option key={m.id} value={m.id} disabled={m.seats < x.people || oc.has(m.id)}>{m.name} ({m.seats}){m.sector ? ` · ${m.sector}` : ""}{oc.has(m.id) ? " · ocupada" : m.seats < x.people ? " · chica" : ""}</option>); })()}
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

        {/* Compu: una fila por reserva, sin scroll de costado. */}
        <section aria-label="Reservas del día" className="hidden overflow-hidden rounded-[18px] bg-white lg:block">
          <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_8.5rem_15rem] gap-4 border-b border-linea px-5 py-3 text-xs font-semibold tracking-wider text-gris uppercase">
            <span>Hora</span><span>Cliente</span><span>Estado</span><span>Acciones</span>
          </div>
          <ul>
            {reservas.map((x) => (
              <li key={x.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)_8.5rem_15rem] items-start gap-4 border-b border-linea px-5 py-4 last:border-b-0">
                <span className="font-display text-2xl leading-tight font-extrabold">{hora(x.date)}</span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <strong className="flex flex-wrap items-center gap-1.5 font-semibold">{x.customerName} <span className="font-normal text-gris">· {x.people} {x.people === 1 ? "persona" : "personas"}</span> {pildora(x.sector)}</strong>
                  <span className="text-sm text-gris">
                    <a href={`tel:${x.customerPhone.replace(/[^\d+]/g, "")}`}>{x.customerPhone}</a>
                    {" · "}{x.table ? x.table.name : "Sin mesa"}
                    {x.deposit ? ` · seña ${pesos(x.deposit)}` : ""}
                  </span>
                  {x.notes && <span className="mt-1 self-start rounded-md bg-mostaza-claro px-2 py-0.5 text-sm">{x.notes}</span>}
                  {aviso(x) && <a href={aviso(x)!} target="_blank" rel="noreferrer" className="mt-1 self-start text-sm font-semibold text-verde">{x.status === "CONFIRMED" ? "Avisarle que está confirmada ↗" : "Avisarle por WhatsApp ↗"}</a>}
                </span>
                <span><Sello className={`text-[11px] ${COLOR[x.status] ?? ""}`}>{ESTADO_RESERVA[x.status]}</Sello></span>
                <div className="flex flex-col gap-2">
                  {x.status === "PENDING" && (
                    <>
                      <Boton id={x.id} to="CONFIRMED" label="Confirmar" clase="btn min-h-10 border-verde bg-verde" className="flex flex-col gap-2">
                        {mesas.length > 0 && (
                          <select name="tableId" aria-label={`Mesa para ${x.customerName}`} className="campo min-h-10 py-1.5 text-sm" defaultValue={x.tableId ?? ""}>
                            <option value="">Sin mesa</option>
                            {(() => { const oc = ocupadasPara(x); return mesasPara(x.sector).map((m) => <option key={m.id} value={m.id} disabled={m.seats < x.people || oc.has(m.id)}>{m.name} ({m.seats}){m.sector ? ` · ${m.sector}` : ""}{oc.has(m.id) ? " · ocupada" : m.seats < x.people ? " · chica" : ""}</option>); })()}
                          </select>
                        )}
                      </Boton>
                      <details>
                        <summary className="cursor-pointer text-sm font-semibold text-rojo">Rechazar…</summary>
                        <Boton id={x.id} to="REJECTED" label="Rechazar" clase="btn-peligro min-h-10" className="mt-2 flex flex-col gap-2">
                          <input className="campo min-h-10 py-1.5 text-sm" name="reason" required maxLength={200} aria-label="Motivo" placeholder="Motivo: no tenemos lugar…" />
                          {x.deposit > 0 && <p className="text-xs text-gris">Se le devuelve la seña.</p>}
                        </Boton>
                      </details>
                    </>
                  )}
                  {x.status === "CONFIRMED" && (
                    <>
                      <div className="flex gap-2">
                        <Boton id={x.id} to="ARRIVED" label="Llegó" clase="btn min-h-10 px-3" />
                        <Boton id={x.id} to="NO_SHOW" label="No vino" clase="btn-claro min-h-10 px-3" />
                      </div>
                      <details>
                        <summary className="cursor-pointer text-sm font-semibold text-rojo">Cancelar desde el local…</summary>
                        <Boton id={x.id} to="CANCELLED" label="Cancelar reserva" clase="btn-peligro min-h-10" className="mt-2 flex flex-col gap-2">
                          <input className="campo min-h-10 py-1.5 text-sm" name="reason" required maxLength={200} aria-label="Motivo" placeholder="Motivo" />
                          {x.deposit > 0 && <p className="text-xs text-gris">Como cancela el local, se le devuelve la seña.</p>}
                        </Boton>
                      </details>
                    </>
                  )}
                  {!["PENDING", "CONFIRMED"].includes(x.status) && <span className="text-sm text-gris">—</span>}
                </div>
              </li>
            ))}
            {reservas.length === 0 && <li className="px-5 py-6 text-sm text-gris">No hay reservas este día.</li>}
          </ul>
        </section>

        <aside className="flex flex-col gap-4">
          {estado.cargar && (
            <section className="tarjeta hidden flex-col gap-3 lg:flex">
              <h2 className="subtitulo">Cargar reserva</h2>
              <FormReserva dia={diaIso} mesas={mesas} />
            </section>
          )}

          <section className="tarjeta flex flex-col gap-3">
            <h2 className="subtitulo">{mesas.length && activas.length ? `Mesas a las ${horaMapa}` : "Mesas"}</h2>

            {mesas.length === 0 && (
              <p className="text-sm text-gris">
                Todavía no hay mesas cargadas. Con ellas elegís dónde sentar a cada reserva y la app calcula si hay lugar.
                {gestion && <> Se cargan una vez en <Link href="/local/mesas" className="font-semibold text-tinta">Mi local → Mesas y seña</Link>.</>}
              </p>
            )}

            {mesas.length > 0 && (
              <>
                {horas.length > 1 && (
                  <nav aria-label="Hora" className="flex flex-wrap gap-1.5">
                    {horas.map((h) => (
                      <Link key={h} href={url({ hora: h })} scroll={false} aria-current={h === horaMapa ? "true" : undefined}
                        className={`rounded-full border-2 px-2.5 py-0.5 text-sm font-semibold no-underline ${h === horaMapa ? "border-tinta bg-tinta text-white" : "border-linea text-tinta hover:border-tinta"}`}>
                        {h}
                      </Link>
                    ))}
                  </nav>
                )}
                <ul className="grid grid-cols-3 gap-2 lg:grid-cols-4">
                  {porSector(mesas).flatMap((g) => g.mesas).map((m) => {
                    const res = enMesa.get(m.id);
                    return (
                      <li key={m.id} title={res ? `${res.customerName} · ${hora(res.date)}` : "Libre"}
                        className={`flex flex-col items-center rounded-xl px-1 py-2 text-center ${res ? "bg-tinta text-white" : "bg-fondo"}`}>
                        <strong className={`font-display text-lg leading-tight ${res ? "text-mostaza" : ""}`}>{m.name.replace(/^mesa\s*/i, "")}</strong>
                        <span className={`text-xs ${res ? "text-white/80" : "text-gris"}`}>{m.seats} lug.</span>
                        {res && <span className="w-full truncate text-xs">{res.customerName}</span>}
                        {m.sector && <span className={`mt-1 max-w-full truncate rounded-full px-2 py-px text-[11px] font-semibold ${colorSector(m.sector)}`}>{m.sector}</span>}
                      </li>
                    );
                  })}
                </ul>
                {activas.length === 0 ? (
                  <p className="text-xs text-gris">{mesas.length} {mesas.length === 1 ? "mesa" : "mesas"}, {mesas.reduce((a, m) => a + m.seats, 0)} lugares. No hay reservas este día: todas libres.</p>
                ) : (
                <p className="flex items-center gap-3 text-xs text-gris">
                  <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-tinta" />Ocupada</span>
                  <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm border border-linea bg-fondo" />Libre</span>
                  <span className="ml-auto">{enMesa.size} de {mesas.length} ocupadas</span>
                </p>
                )}
                <p className="punteada pt-3 text-xs text-gris">
                  Cada reserva ocupa la mesa {textoDuracion(r.reservationMinutes)}. Al confirmar elegís la mesa; las de menos lugares que personas no se pueden elegir.
                  {gestion && <> <Link href="/local/mesas" className="font-semibold text-tinta">Editar mesas y seña</Link></>}
                </p>
              </>
            )}
          </section>
        </aside>
      </div>

      <details className="tarjeta py-1 lg:hidden">
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">+ Cargar reserva a mano</summary>
        <FormReserva dia={diaIso} mesas={mesas} />
      </details>
    </>
  );
}
