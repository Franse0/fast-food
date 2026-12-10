import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import { agregarBeneficio, borrarBeneficio, guardarClub } from "../actions";

export default async function ClubPage() {
  const { restaurant: r } = await requireLocal();
  const beneficios = await db.benefit.findMany({ where: { restaurantId: r.id } });
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <header>
        <h1 className="titulo">Club de socios</h1>
        <p className="mt-2 text-sm text-gris">Los clientes pagan por mes y se renueva solo. Muestran su credencial QR en la caja.</p>
      </header>
      <ActionForm action={guardarClub} submitLabel="Guardar" buttonFull className="flex flex-col gap-3 rounded-[18px] bg-tinta p-[18px] text-white">
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" name="enabled" defaultChecked={r.clubEnabled} className="size-5 accent-mostaza" />
          Club activo
        </label>
        <label className="etiqueta">Precio por mes ($)<input className="campo font-normal" name="price" inputMode="numeric" defaultValue={r.clubPrice ?? ""} placeholder="5000" /></label>
      </ActionForm>
      <section className="flex flex-col gap-1.5">
        <h2 className="subtitulo">Beneficios</h2>
        <ul className="ticket px-4 pt-1 pb-7">
          {beneficios.map((b) => (
            <li key={b.id} className="flex items-center gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
              <span className="flex min-w-0 flex-1 flex-col">
                <strong className="font-semibold">{b.title}</strong>
                {b.detail && <span className="text-[13px] text-gris">{b.detail}</span>}
              </span>
              <form action={borrarBeneficio}>
                <input type="hidden" name="id" value={b.id} />
                <button className="min-h-11 px-1 text-sm font-semibold text-rojo underline" aria-label={`Borrar ${b.title}`}>Borrar</button>
              </form>
            </li>
          ))}
          {beneficios.length === 0 && <li className="py-3 text-sm text-gris">Todavía no hay beneficios.</li>}
        </ul>
      </section>
      <details className="tarjeta py-1" open={beneficios.length === 0}>
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">+ Agregar beneficio</summary>
        <ActionForm action={agregarBeneficio} submitLabel="Agregar" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
          <label className="etiqueta">Beneficio<input className="campo font-normal" name="title" required maxLength={80} placeholder="10 % en todos los pedidos" /></label>
          <label className="etiqueta">Condiciones<input className="campo font-normal" name="detail" maxLength={200} placeholder="De lunes a jueves, tope $ 5.000" /></label>
        </ActionForm>
      </details>
    </>
  );
}
