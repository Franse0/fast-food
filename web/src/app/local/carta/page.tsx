import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Volver } from "@/components/volver";
import { cambiarStock, crearCategoria, subirPrecios } from "../actions";

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;

export default async function CartaPage() {
  const { restaurant: r } = await requireLocal();
  const cats = await db.category.findMany({
    where: { restaurantId: r.id },
    include: { products: { orderBy: { position: "asc" } } },
    orderBy: { position: "asc" },
  });
  return (
    <>
      <Volver href="/local">Mi local</Volver>
      <header className="flex items-center justify-between gap-3">
        <h1 className="titulo">Carta</h1>
        {cats.length > 0 && <Link href="/local/carta/producto" className="btn px-3.5 text-sm">+ Producto</Link>}
      </header>

      {cats.map((c) => (
        <section key={c.id} className="flex flex-col gap-1.5">
          <h2 className="subtitulo">{c.name}</h2>
          <ul className="ticket px-4 pt-1 pb-7">
            {c.products.map((p) => (
              <li key={p.id} className="flex items-center gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
                <Link href={`/local/carta/producto?id=${p.id}`} className="flex min-w-0 flex-1 flex-col text-tinta no-underline">
                  <strong className={`font-semibold ${p.hidden ? "text-gris line-through" : ""}`}>{p.name}</strong>
                  <span className="font-display font-bold">{pesos(p.price)}</span>
                </Link>
                <form action={cambiarStock} className="flex items-center gap-2 text-[13px] text-gris">
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="inStock" value={String(!p.inStock)} />
                  <span aria-hidden="true">{p.inStock ? "Hay" : "Sin stock"}</span>
                  <button role="switch" aria-checked={p.inStock} aria-label={`Hay stock de ${p.name}`}
                    className={`relative h-8 w-[52px] cursor-pointer rounded-full transition-colors ${p.inStock ? "bg-verde" : "bg-linea"}`}>
                    <span className={`absolute top-1 size-6 rounded-full bg-white transition-all ${p.inStock ? "left-[24px]" : "left-1"}`} />
                  </button>
                </form>
              </li>
            ))}
            {c.products.length === 0 && (
              <li className="py-3 text-sm text-gris">
                Vacía. <Link href={`/local/carta/producto?cat=${c.id}`} className="font-semibold">Agregá un producto</Link>
              </li>
            )}
          </ul>
        </section>
      ))}

      <details className="tarjeta py-1" open={cats.length === 0}>
        <summary className="subtitulo flex min-h-12 cursor-pointer items-center">{cats.length ? "+ Nueva categoría" : "Empezá con una categoría"}</summary>
        <ActionForm action={crearCategoria} submitLabel="Crear categoría" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
          <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={60} placeholder="Empanadas, Pizzas, Bebidas…" /></label>
        </ActionForm>
      </details>

      {cats.some((c) => c.products.length) && (
        <details className="tarjeta py-1">
          <summary className="subtitulo flex min-h-12 cursor-pointer items-center">Subir todos los precios</summary>
          <ActionForm action={subirPrecios} submitLabel="Aplicar aumento" buttonFull className="flex flex-col gap-3 pb-3">
            <label className="etiqueta">
              Aumento (%)
              <input className="campo font-normal" name="pct" inputMode="decimal" required placeholder="10" />
              <span className="text-xs font-normal text-gris">Se redondea a $ 10. No se puede deshacer.</span>
            </label>
          </ActionForm>
        </details>
      )}
    </>
  );
}
