import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import Link from "next/link";
import { agregarMesas, borrarMesa, editarMesa, guardarDuracionReserva, guardarSena } from "../actions";
import { DURACIONES_RESERVA } from "@/lib/local-service";
import { CampoMesas, ElegirSector } from "@/components/campo-mesas";
import { colorSector, porNombre, porSector, textoDuracion } from "@/lib/mesas";

export default async function MesasPage({ searchParams }: PageProps<"/local/mesas">) {
  const { editar } = await searchParams;
  const { restaurant: r } = await requireLocal();
  const mesas = (await db.diningTable.findMany({ where: { restaurantId: r.id } })).sort((a, b) => (a.sector ?? "").localeCompare(b.sector ?? "") || porNombre(a, b));
  const lugares = mesas.reduce((a, m) => a + m.seats, 0);
  const sectores = [...new Set(mesas.map((m) => m.sector).filter((x): x is string => !!x))];
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <header>
        <h1 className="titulo">Mesas y seña</h1>
        <p className="mt-2 text-sm text-gris">{mesas.length} mesas, {lugares} lugares. Con esto se calcula si hay lugar para una reserva.</p>
      </header>
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {porSector(mesas).flatMap((g) => g.mesas).map((m) =>
          editar === m.id ? (
            <li key={m.id} className="tarjeta col-span-2 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="subtitulo">Editar {m.name}</h2>
                <Link href="/local/mesas" className="text-sm font-semibold text-gris">Cancelar</Link>
              </div>
              <ActionForm action={editarMesa} submitLabel="Guardar mesa" buttonFull className="grid grid-cols-2 gap-3">
                <input type="hidden" name="id" value={m.id} />
                <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={40} defaultValue={m.name} /></label>
                <label className="etiqueta">Personas<input className="campo font-normal" name="seats" inputMode="numeric" required defaultValue={m.seats} /></label>
                <div className="col-span-2 flex flex-col gap-1.5"><ElegirSector sectores={sectores} inicial={m.sector ?? ""} /></div>
              </ActionForm>
            </li>
          ) : (
            <li key={m.id} className="ticket flex flex-col gap-1 px-3.5 pt-3 pb-7">
              {m.sector
                ? <span className={`self-start rounded-full px-2 py-0.5 text-xs font-semibold ${colorSector(m.sector)}`}>{m.sector}</span>
                : <span className="text-[13px] text-gris">Sin sector</span>}
              <strong className="font-display text-lg font-extrabold">{m.name}</strong>
              <span className="text-sm">{m.seats} {m.seats === 1 ? "persona" : "personas"}</span>
              <div className="flex items-center gap-4">
                <Link href={`/local/mesas?editar=${m.id}`} scroll={false} className="flex min-h-11 items-center text-sm font-semibold text-tinta underline" aria-label={`Editar ${m.name}`}>Editar</Link>
                <form action={borrarMesa}>
                  <input type="hidden" name="id" value={m.id} />
                  <button className="min-h-11 cursor-pointer text-sm font-semibold text-rojo underline" aria-label={`Borrar ${m.name}`}>Borrar</button>
                </form>
              </div>
            </li>
          ),
        )}
      </ul>
      <details className="tarjeta py-1" open={mesas.length === 0}>
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">+ Agregar mesas</summary>
        <ActionForm action={agregarMesas} submitLabel="Agregar mesas" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
          <CampoMesas existentes={mesas.map((m) => m.name)} sectores={[...new Set(mesas.map((m) => m.sector).filter((x): x is string => !!x))]} />
        </ActionForm>
      </details>

      <section className="tarjeta flex flex-col gap-3">
        <h2 className="subtitulo">Tiempo de cada reserva</h2>
        <p className="text-sm text-gris">Cuánto ocupa la mesa cada reserva. Con esto se calcula si hay lugar y qué mesas están libres a cada hora.</p>
        <ActionForm action={guardarDuracionReserva} submitLabel="Guardar tiempo" className="flex flex-col gap-3">
          <fieldset className="flex flex-wrap gap-1.5">
            <legend className="sr-only">Duración</legend>
            {DURACIONES_RESERVA.map((m) => (
              <label key={m} className="cursor-pointer rounded-full border-2 border-linea bg-white px-3 py-1.5 text-sm font-semibold has-checked:border-tinta has-checked:bg-tinta has-checked:text-white hover:border-tinta">
                <input type="radio" name="minutos" value={m} defaultChecked={r.reservationMinutes === m} className="sr-only" />
                {textoDuracion(m)}
              </label>
            ))}
          </fieldset>
        </ActionForm>
      </section>

      <section className="flex flex-col gap-3 rounded-[18px] bg-mostaza p-[18px]">
        <h2 className="subtitulo">Seña para reservar</h2>
        <ActionForm action={guardarSena} submitLabel="Guardar seña" buttonFull className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">¿Pedís seña?</legend>
            {[["NONE", "Sin seña"], ["PER_PERSON", "Por persona"], ["FIXED", "Monto fijo por reserva"]].map(([v, l]) => (
              <label key={v} className="flex min-h-11 items-center gap-3 rounded-[10px] bg-white px-3 font-semibold">
                <input type="radio" name="mode" value={v} defaultChecked={r.depositMode === v} className="size-5 accent-tinta" />{l}
              </label>
            ))}
          </fieldset>
          <label className="etiqueta">Monto ($)<input className="campo border-tinta font-normal" name="amount" inputMode="numeric" defaultValue={r.depositAmount ?? ""} placeholder="2000" /></label>
          <p className="rounded-[10px] bg-white/60 px-3 py-2.5 text-sm">El cliente puede cancelar hasta 24 h antes y se le devuelve la seña. Si no va o cancela dentro de las 24 h, la seña queda para vos. Si vos rechazás o cancelás, se le devuelve. Se lo avisamos antes de pagar.</p>
        </ActionForm>
      </section>
    </>
  );
}
