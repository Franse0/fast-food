import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { SubirPrecios } from "@/components/subir-precios";
import { Volver } from "@/components/volver";
import { cambiarStock, crearCategoria, moverEnCarta } from "../actions";

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;

// Flechitas para subir o bajar un lugar; cada una es un formulario, así funcionan también sin JavaScript.
function Ordenar({ tipo, id, nombre, primero, ultimo }: { tipo: "producto" | "categoria"; id: string; nombre: string; primero: boolean; ultimo: boolean }) {
  const boton = (dir: "arriba" | "abajo", off: boolean) => (
    <form action={moverEnCarta}>
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="dir" value={dir} />
      <button disabled={off} aria-label={`${dir === "arriba" ? "Subir" : "Bajar"} ${nombre}`}
        className="grid h-[22px] w-8 cursor-pointer place-items-center rounded-md text-gris hover:bg-fondo hover:text-tinta disabled:cursor-default disabled:opacity-25">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d={dir === "arriba" ? "m3 9 4-4 4 4" : "m3 5 4 4 4-4"} />
        </svg>
      </button>
    </form>
  );
  return <div className="flex flex-none flex-col">{boton("arriba", primero)}{boton("abajo", ultimo)}</div>;
}

export default async function CartaPage() {
  const { restaurant: r } = await requireLocal();
  const cats = await db.category.findMany({
    where: { restaurantId: r.id },
    include: { products: { orderBy: [{ position: "asc" }, { id: "asc" }] } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  const productos = cats.flatMap((c) => c.products);
  const sinStock = productos.filter((p) => !p.inStock).length;
  const ocultos = productos.filter((p) => p.hidden).length;

  return (
    <>
      <div className="lg:hidden"><Volver href="/local">Mi local</Volver></div>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {productos.length > 0 && <p className="mb-1 hidden text-sm text-gris lg:block">{productos.length} productos · {sinStock} sin stock hoy · {ocultos} {ocultos === 1 ? "oculto" : "ocultos"}</p>}
          <h1 className="titulo">Carta</h1>
        </div>
        {cats.length > 0 && <Link href="/local/carta/producto" className="btn px-3.5 text-sm">+ Producto</Link>}
      </header>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:items-start lg:gap-6">
        {/* Compu: índice de categorías, con su orden. */}
        {cats.length > 0 && (
          <nav aria-label="Categorías" className="hidden flex-col gap-1 rounded-[18px] bg-white p-3 lg:sticky lg:top-8 lg:flex">
            <h2 className="px-2 pb-1 text-xs font-semibold tracking-[.05em] text-gris uppercase">Categorías</h2>
            {cats.map((c, i) => (
              <div key={c.id} className="flex items-center gap-1 rounded-[10px] hover:bg-fondo">
                <Ordenar tipo="categoria" id={c.id} nombre={c.name} primero={i === 0} ultimo={i === cats.length - 1} />
                <a href={`#cat-${c.id}`} className="flex min-h-11 flex-1 items-center justify-between gap-2 pr-2 text-[15px] font-semibold text-tinta no-underline">
                  {c.name}<span className="text-[13px] font-normal text-gris">{c.products.length}</span>
                </a>
              </div>
            ))}
          </nav>
        )}

        <div className="flex flex-col gap-5">
          {cats.map((c, ci) => (
            <section key={c.id} id={`cat-${c.id}`} className="flex scroll-mt-8 flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <div className="lg:hidden"><Ordenar tipo="categoria" id={c.id} nombre={c.name} primero={ci === 0} ultimo={ci === cats.length - 1} /></div>
                <h2 className="subtitulo">{c.name}</h2>
              </div>
              <ul className="ticket px-4 pt-1 pb-7">
                {c.products.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
                    <Ordenar tipo="producto" id={p.id} nombre={p.name} primero={i === 0} ultimo={i === c.products.length - 1} />
                    <Link href={`/local/carta/producto?id=${p.id}`} className="flex min-w-0 flex-1 flex-col text-tinta no-underline lg:flex-row lg:items-baseline lg:gap-4">
                      <span className="flex min-w-0 flex-col lg:flex-1">
                        <strong className={`font-semibold ${p.hidden ? "text-gris line-through" : ""}`}>{p.name}{p.hidden && <span className="sr-only"> (oculto)</span>}</strong>
                        {p.description && <span className="hidden truncate text-[13px] text-gris lg:block">{p.description}</span>}
                      </span>
                      <span className="font-display font-bold lg:text-[17px]">{pesos(p.price)}</span>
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

          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
            <details className="tarjeta py-1" open={cats.length === 0}>
              <summary className="subtitulo flex min-h-12 cursor-pointer items-center">{cats.length ? "+ Nueva categoría" : "Empezá con una categoría"}</summary>
              <ActionForm action={crearCategoria} submitLabel="Crear categoría" resetOnSuccess buttonFull className="flex flex-col gap-3 pb-3">
                <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={60} placeholder="Empanadas, Pizzas, Bebidas…" /></label>
              </ActionForm>
            </details>

            {productos.length > 0 && (
              <details className="tarjeta py-1">
                <summary className="subtitulo flex min-h-12 cursor-pointer items-center">Subir todos los precios</summary>
                <SubirPrecios muestra={productos.slice(0, 3).map((p) => ({ name: p.name, price: p.price }))} total={productos.length} />
              </details>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
