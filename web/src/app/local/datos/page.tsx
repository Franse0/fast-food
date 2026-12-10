import { requireLocal } from "@/lib/session";
import { DIAS, leerHorarios } from "@/lib/local-service";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import { guardarDatos, guardarHorarios } from "../actions";

export default async function DatosPage() {
  const { restaurant: r } = await requireLocal();
  const horas = leerHorarios(r.openingHours);
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <h1 className="titulo">Datos del local</h1>
      <ActionForm action={guardarDatos} submitLabel="Guardar datos" buttonFull className="ticket flex flex-col gap-3 px-4 pt-4 pb-9">
        <label className="etiqueta">Nombre<input className="campo font-normal" name="name" defaultValue={r.name} required maxLength={80} /></label>
        <label className="etiqueta">Dirección<input className="campo font-normal" name="address" defaultValue={r.address ?? ""} maxLength={160} placeholder="Tucumán 1250, General Roca" /></label>
        <label className="etiqueta">Teléfono<input className="campo font-normal" name="phone" type="tel" defaultValue={r.phone ?? ""} maxLength={40} /></label>
        <label className="etiqueta">Tipo de cocina<input className="campo font-normal" name="cuisine" defaultValue={r.cuisine ?? ""} maxLength={80} placeholder="Empanadas, pizzas, veggie…" /></label>
        <label className="etiqueta">Descripción<textarea className="campo font-normal" name="description" rows={3} defaultValue={r.description ?? ""} maxLength={500} /></label>
        <label className="etiqueta">
          Tiempo de preparación (minutos)
          <input className="campo font-normal" name="prepMinutes" inputMode="numeric" defaultValue={r.prepMinutes} required />
          <span className="text-xs font-normal text-gris">Lo que le decimos al cliente que tarda un pedido.</span>
        </label>
      </ActionForm>

      <section id="horarios" className="flex scroll-mt-4 flex-col gap-2">
        <h2 className="subtitulo">Horarios</h2>
        <p className="text-sm text-gris">Con el formato 20:00-00:00. Dejá vacío el día que está cerrado.</p>
        <ActionForm action={guardarHorarios} submitLabel="Guardar horarios" buttonFull className="tarjeta flex flex-col gap-2">
          {DIAS.map((d, i) => (
            <label key={d} className="grid grid-cols-[96px_1fr] items-center gap-2 text-sm font-semibold">
              {d}
              <input className="campo font-normal" name={`dia${i}`} defaultValue={horas[i]} placeholder="Cerrado" inputMode="numeric" pattern="\s*(\d{2}:\d{2}\s*-\s*\d{2}:\d{2})?\s*" />
            </label>
          ))}
        </ActionForm>
      </section>
    </>
  );
}
