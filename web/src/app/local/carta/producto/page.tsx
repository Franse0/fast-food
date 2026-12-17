import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import { GuardiaCambios } from "@/components/guardia-cambios";
import { borrarProducto, guardarProducto } from "../../actions";

export default async function ProductoPage({ searchParams }: PageProps<"/local/carta/producto">) {
  const { restaurant: r } = await requireLocal();
  const { id, cat } = await searchParams;
  const [cats, p] = await Promise.all([
    db.category.findMany({ where: { restaurantId: r.id }, orderBy: { position: "asc" } }),
    typeof id === "string" ? db.product.findFirst({ where: { id, restaurantId: r.id } }) : null,
  ]);
  if (typeof id === "string" && !p) notFound();
  return (
    <div className="flex flex-col gap-5 lg:max-w-xl">
      <Volver href="/local/carta">Carta</Volver>
      <h1 className="titulo">{p ? p.name : "Nuevo producto"}</h1>
      <ActionForm action={guardarProducto} submitLabel="Guardar producto" buttonFull className="ticket flex flex-col gap-3 px-4 pt-4 pb-9">
        <GuardiaCambios />
        {p && <input type="hidden" name="id" value={p.id} />}
        <label className="etiqueta">
          Categoría
          <select className="campo font-normal" name="categoryId" defaultValue={p?.categoryId ?? (typeof cat === "string" ? cat : cats[0]?.id)}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="etiqueta">Nombre<input className="campo font-normal" name="name" defaultValue={p?.name} required maxLength={80} /></label>
        <label className="etiqueta">Descripción<textarea className="campo font-normal" name="description" rows={2} defaultValue={p?.description ?? ""} maxLength={300} /></label>
        <label className="etiqueta">
          Precio ($)
          <input className="campo font-display text-2xl font-extrabold" name="price" inputMode="numeric" defaultValue={p?.price} required />
        </label>
        <label className="etiqueta">
          Etiquetas
          <input className="campo font-normal" name="tags" defaultValue={p?.tags ?? ""} maxLength={120} placeholder="veggie, sin TACC, picante" />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input type="checkbox" name="hidden" defaultChecked={p?.hidden} className="size-5 accent-tinta" />
          Ocultar de la carta
        </label>
      </ActionForm>
      {p && (
        <details className="rounded-2xl border-2 border-rojo bg-white px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-rojo">Borrar producto…</summary>
          <form action={borrarProducto} className="flex flex-col gap-2 pb-4">
            <input type="hidden" name="id" value={p.id} />
            <p className="text-sm">Se saca de la carta y no se puede deshacer. Si es por un rato, mejor ocultalo o marcalo sin stock.</p>
            <button className="btn-peligro w-full">Sí, borrar {p.name}</button>
          </form>
        </details>
      )}
    </div>
  );
}
