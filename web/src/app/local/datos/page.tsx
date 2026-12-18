import { requireLocal } from "@/lib/session";
import { DIAS, leerHorarios } from "@/lib/local-service";
import { ActionForm } from "@/components/action-form";
import { CampoOfertas } from "@/components/campo-ofertas";
import { CampoRubro } from "@/components/campo-rubro";
import { CampoDireccion } from "@/components/campo-direccion";
import { HorariosDias } from "@/components/horarios-dias";
import { Volver } from "@/components/volver";
import { db } from "@/lib/db";
import { guardarDatos, guardarHorarios, sumarOfertas } from "../actions";

export default async function DatosPage() {
  const { restaurant: r } = await requireLocal();
  const horas = leerHorarios(r.openingHours);
  const categorias = await db.category.findMany({ where: { restaurantId: r.id }, orderBy: { position: "asc" }, select: { name: true } });
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <h1 className="titulo">Datos del local</h1>
      {/* En compu, los campos van de a dos por fila. */}
      <ActionForm action={guardarDatos} submitLabel="Guardar datos" buttonFull className="ticket grid gap-3 px-4 pt-4 pb-9 lg:grid-cols-2 lg:gap-x-6 lg:px-6">
        <label className="etiqueta">Nombre<input className="campo font-normal" name="name" defaultValue={r.name} required maxLength={80} /></label>
        <label className="etiqueta">Teléfono<input className="campo font-normal" name="phone" type="tel" defaultValue={r.phone ?? ""} maxLength={40} /></label>
        <CampoDireccion direccion={r.address ?? ""} mapsUrl={r.mapsUrl ?? ""} />
        <CampoRubro inicial={r.cuisine ?? ""} />
        <label className="etiqueta">Descripción<textarea className="campo font-normal" name="description" rows={3} defaultValue={r.description ?? ""} maxLength={500} /></label>
        <label className="etiqueta">
          Tiempo de preparación (minutos)
          <input className="campo font-normal" name="prepMinutes" inputMode="numeric" defaultValue={r.prepMinutes} required />
          <span className="text-xs font-normal text-gris">Lo que le decimos al cliente que tarda un pedido.</span>
        </label>
      </ActionForm>

      <section id="ofrece" className="flex scroll-mt-4 flex-col gap-2">
        <h2 className="subtitulo">Qué ofrece</h2>
        <p className="text-sm text-gris">Tocá lo que vende el local: se crea como categoría de la carta, lista para cargarle productos. Lo que ya está, en verde, se saca tocándolo.</p>
        <ActionForm action={sumarOfertas} submitLabel="Guardar cambios" resetOnSuccess buttonFull className="tarjeta flex flex-col gap-3">
          <CampoOfertas categorias={categorias.map((c) => c.name)} />
        </ActionForm>
      </section>

      <section id="horarios" className="flex scroll-mt-4 flex-col gap-2">
        <h2 className="subtitulo">Horarios</h2>
        <p className="text-sm text-gris">Elegí los días, poné el horario y tocá «Poner». También podés escribirlo en cada día, con el formato 20:00-00:00. Vacío es cerrado.</p>
        <ActionForm action={guardarHorarios} submitLabel="Guardar horarios" buttonFull className="tarjeta flex flex-col gap-3">
          <HorariosDias dias={DIAS} iniciales={horas} />
        </ActionForm>
      </section>
    </>
  );
}
