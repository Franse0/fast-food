import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import { agregarMesa, borrarMesa, guardarSena } from "../actions";

export default async function MesasPage() {
  const { restaurant: r } = await requireLocal();
  const mesas = await db.diningTable.findMany({ where: { restaurantId: r.id }, orderBy: [{ sector: "asc" }, { name: "asc" }] });
  const lugares = mesas.reduce((a, m) => a + m.seats, 0);
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <header>
        <h1 className="titulo">Mesas y seña</h1>
        <p className="mt-2 text-sm text-gris">{mesas.length} mesas, {lugares} lugares. Con esto se calcula si hay lugar para una reserva.</p>
      </header>
      <ul className="grid grid-cols-2 gap-2.5">
        {mesas.map((m) => (
          <li key={m.id} className="ticket flex flex-col gap-1 px-3.5 pt-3 pb-7">
            <span className="text-[13px] text-gris">{m.sector ?? "Sin sector"}</span>
            <strong className="font-display text-lg font-extrabold">{m.name}</strong>
            <span className="text-sm">{m.seats} {m.seats === 1 ? "persona" : "personas"}</span>
            <form action={borrarMesa}>
              <input type="hidden" name="id" value={m.id} />
              <button className="min-h-11 text-sm font-semibold text-rojo underline" aria-label={`Borrar ${m.name}`}>Borrar</button>
            </form>
          </li>
        ))}
      </ul>
      <details className="tarjeta py-1" open={mesas.length === 0}>
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">+ Agregar mesa</summary>
        <ActionForm action={agregarMesa} submitLabel="Agregar mesa" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
          <label className="etiqueta">Nombre o número<input className="campo font-normal" name="name" required maxLength={40} placeholder="Mesa 4" /></label>
          <label className="etiqueta">Personas<input className="campo font-normal" name="seats" inputMode="numeric" required placeholder="4" /></label>
          <label className="etiqueta">Sector<input className="campo font-normal" name="sector" maxLength={40} list="sectores" placeholder="Salón" /></label>
          <datalist id="sectores"><option value="Salón" /><option value="Vereda" /><option value="Terraza" /></datalist>
        </ActionForm>
      </details>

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
          <p className="rounded-[10px] bg-white/60 px-3 py-2.5 text-sm">Si el cliente cancela o no va, la seña queda para vos. Solo se devuelve si vos rechazás o cancelás. Se lo avisamos antes de pagar.</p>
        </ActionForm>
      </section>
    </>
  );
}
