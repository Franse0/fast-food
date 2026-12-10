import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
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
    <>
      <Volver href="/local/carta">Carta</Volver>
      <h1 className="titulo">{p ? p.name : "Nuevo producto"}</h1>
      <ActionForm action={guardarProducto} submitLabel="Guardar producto" buttonFull className="ticket flex flex-col gap-3 px-4 pt-4 pb-9">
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
        <form action={borrarProducto}>
          <input type="hidden" name="id" value={p.id} />
          <button className="btn-claro w-full border-rojo text-rojo">Borrar producto</button>
        </form>
      )}
    </>
  );
}
