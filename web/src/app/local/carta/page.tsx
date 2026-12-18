import Link from "next/link";
import { db } from "@/lib/db";
import { requireLocal } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { criteriosDelLocal, leerVariantes, textoVariantes } from "@/lib/variantes";
import { CampoAclaraciones } from "@/components/campo-aclaraciones";
import { CampoPrecio } from "@/components/campo-precio";
import { SubirPrecios } from "@/components/subir-precios";
import { Volver } from "@/components/volver";
import { cambiarSoloLectura, cambiarStock, crearCategoria, guardarProducto, moverEnCarta } from "../actions";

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

export default async function CartaPage({ searchParams }: PageProps<"/local/carta">) {
  const { restaurant: r } = await requireLocal();
  // En compu el índice se ve limpio; ?ordenar=1 muestra las flechas y ?nueva=1 el formulario de categoría.
  // ?agregar=<categoría> abre el alta rápida de producto en esa categoría.
  // ?ver=<categoría> muestra solo esa categoría (se marca en el índice; tocándola de nuevo vuelven todas).
  const { ordenar: o, nueva: n, agregar: ag, ver: v } = await searchParams;
  const ordenar = o === "1";
  const nueva = n === "1";
  const agregar = typeof ag === "string" ? ag : null;
  const verCat = typeof v === "string" ? v : null;
  // Arma el link de la carta conservando el estado (orden, categoría a la vista…) y cambiando lo que se pida.
  const url = (cambios: { ordenar?: boolean; nueva?: boolean; agregar?: string | null; ver?: string | null }, ancla?: string) => {
    const e = { ordenar, nueva, agregar, ver: verCat, ...cambios };
    const q = new URLSearchParams();
    if (e.ordenar) q.set("ordenar", "1");
    if (e.nueva) q.set("nueva", "1");
    if (e.agregar) q.set("agregar", e.agregar);
    if (e.ver) q.set("ver", e.ver);
    const qs = q.toString();
    return `/local/carta${qs ? `?${qs}` : ""}${ancla ? `#${ancla}` : ""}`;
  };
  const cats = await db.category.findMany({
    where: { restaurantId: r.id },
    include: { products: { orderBy: [{ position: "asc" }, { id: "asc" }] } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  const productos = cats.flatMap((c) => c.products);
  const criterios = criteriosDelLocal(productos.map((p) => p.variants));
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
        {cats.length > 0 && (
          <div className="flex items-center gap-2">
            <Link href={url({ ordenar: !ordenar })} scroll={false} aria-pressed={ordenar}
              className={`${ordenar ? "btn" : "btn-claro"} px-3.5 text-sm lg:hidden`}>{ordenar ? "Listo" : "Reordenar"}</Link>
            <Link href="/local/carta/producto" className="btn px-3.5 text-sm">+ Producto</Link>
          </div>
        )}
      </header>

      {/* La columna del índice va solo si hay categorías: si no, el contenido quedaría metido en sus 230px. */}
      <div className={`flex flex-col gap-5 ${cats.length > 0 ? "lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:items-start lg:gap-6" : ""}`}>
        {/* Compu: índice de categorías, con su orden. */}
        {cats.length > 0 && (
          <nav aria-label="Categorías" className="hidden flex-col gap-1 rounded-[18px] bg-white p-3 lg:sticky lg:top-8 lg:flex">
            <div className="flex items-center gap-0.5 pb-1 pl-2">
              <h2 className="flex-1 text-xs font-semibold tracking-[.05em] text-gris uppercase">Categorías</h2>
              <Link href={url({ ordenar: !ordenar })} scroll={false} title={ordenar ? "Listo" : "Reordenar"} aria-pressed={ordenar}
                className={`grid size-8 place-items-center rounded-lg no-underline ${ordenar ? "bg-tinta text-white" : "text-tinta hover:bg-fondo"}`}>
                <span className="sr-only">{ordenar ? "Terminar de reordenar" : "Reordenar categorías"}</span>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13V3M2.5 5.5 5 3l2.5 2.5M11 3v10M8.5 10.5 11 13l2.5-2.5" /></svg>
              </Link>
              <Link href={url({ nueva: !nueva })} scroll={false} title={nueva ? "Cerrar" : "Nueva categoría"}
                className="grid size-8 place-items-center rounded-lg text-tinta no-underline hover:bg-fondo">
                <span className="sr-only">{nueva ? "Cerrar" : "Nueva categoría"}</span>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={nueva ? "rotate-45" : ""}><path d="M8 3v10M3 8h10" /></svg>
              </Link>
            </div>
            {nueva && (
              <ActionForm action={crearCategoria} submitLabel="Crear" resetOnSuccess buttonFull className="flex flex-col gap-2 px-2 pb-3">
                <input className="campo font-normal" name="name" required maxLength={60} aria-label="Nombre de la categoría" placeholder="Nueva categoría" autoFocus />
              </ActionForm>
            )}
            {cats.map((c, i) => (
              <div key={c.id} className={`flex items-center gap-1 rounded-[10px] ${verCat === c.id ? "bg-tinta text-white" : "hover:bg-fondo"}`}>
                {ordenar && <Ordenar tipo="categoria" id={c.id} nombre={c.name} primero={i === 0} ultimo={i === cats.length - 1} />}
                <Link href={url({ ver: verCat === c.id ? null : c.id, agregar: null })} scroll={false} aria-current={verCat === c.id ? "true" : undefined}
                  className={`flex min-h-11 flex-1 items-center justify-between gap-2 pr-2 ${ordenar ? "" : "pl-2"} text-[15px] font-semibold no-underline ${verCat === c.id ? "text-white" : "text-tinta"}`}>
                  {c.name}<span className={`text-[13px] font-normal ${verCat === c.id ? "text-white/70" : "text-gris"}`}>{c.products.length}</span>
                </Link>
              </div>
            ))}
          </nav>
        )}

        <div className="flex flex-col gap-5">
          {cats.map((c, ci) => (verCat && verCat !== c.id ? null : (
            <section key={c.id} id={`cat-${c.id}`} className="flex scroll-mt-8 flex-col gap-1.5">
              <div className="flex items-center gap-2">
                {ordenar && <div className="lg:hidden"><Ordenar tipo="categoria" id={c.id} nombre={c.name} primero={ci === 0} ultimo={ci === cats.length - 1} /></div>}
                <h2 className="subtitulo">{c.name}</h2>
                <Link href={url({ agregar: agregar === c.id ? null : c.id }, `cat-${c.id}`)} scroll={false}
                  title={agregar === c.id ? "Cerrar" : `Agregar producto a ${c.name}`}
                  className="grid size-6 flex-none place-items-center rounded-md bg-tinta text-white no-underline hover:bg-rojo">
                  <span className="sr-only">{agregar === c.id ? "Cerrar" : `Agregar producto a ${c.name}`}</span>
                  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={agregar === c.id ? "rotate-45" : ""}><path d="M8 3v10M3 8h10" /></svg>
                </Link>
              </div>
              <ul className="ticket px-4 pt-1 pb-7">
                {c.products.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
                    {ordenar && <Ordenar tipo="producto" id={p.id} nombre={p.name} primero={i === 0} ultimo={i === c.products.length - 1} />}
                    <Link href={`/local/carta/producto?id=${p.id}`} className="flex min-w-0 flex-1 flex-col text-tinta no-underline lg:flex-row lg:items-baseline lg:gap-4">
                      <span className="flex min-w-0 flex-col lg:flex-1">
                        <strong className={`font-semibold ${p.hidden ? "text-gris line-through" : ""}`}>{p.name}{p.hidden && <span className="sr-only"> (oculto)</span>}</strong>
                        {p.description && <span className="hidden truncate text-[13px] text-gris lg:block">{p.description}</span>}
                        {p.variants && <span className="text-[13px] text-gris">{textoVariantes(leerVariantes(p.variants))}</span>}
                        {p.tags && (
                          <span className="mt-0.5 flex flex-wrap gap-1">
                            {p.tags.split(",").map((t) => t.trim()).filter(Boolean).map((t) => (
                              <span key={t} className="rounded-full bg-verde/10 px-2 py-0.5 text-[12px] font-semibold text-verde">{t}</span>
                            ))}
                          </span>
                        )}
                      </span>
                      {!p.variants && <span className="font-display font-bold lg:text-[17px]">{pesos(p.price)}</span>}
                    </Link>
                    <form action={cambiarSoloLectura}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="soloLectura" value={String(!p.soloLectura)} />
                      <button role="checkbox" aria-checked={p.soloLectura} title="Se ve en la carta pero no se puede pedir"
                        className={`flex min-h-8 cursor-pointer items-center gap-1.5 text-[13px] ${p.soloLectura ? "font-semibold text-tinta" : "text-gris"}`}>
                        <span aria-hidden="true" className={`grid size-4 place-items-center rounded border-2 text-[10px] leading-none ${p.soloLectura ? "border-tinta bg-tinta text-white" : "border-linea bg-white"}`}>{p.soloLectura ? "✓" : ""}</span>
                        Solo lectura
                      </button>
                    </form>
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
                    Vacía. <Link href={url({ agregar: c.id }, `cat-${c.id}`)} scroll={false} className="font-semibold">Agregá un producto</Link>
                  </li>
                )}
              </ul>
              {agregar === c.id && (
                <ActionForm action={guardarProducto} submitLabel={`Agregar a ${c.name}`} resetOnSuccess buttonFull className="tarjeta grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)]">
                  <input type="hidden" name="categoryId" value={c.id} />
                  <input type="hidden" name="seguir" value="1" />
                  <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={80} autoFocus /></label>
                  <CampoPrecio criteriosLocal={criterios} />
                  <label className="etiqueta lg:col-span-2">Descripción<textarea className="campo font-normal" name="description" rows={2} maxLength={300} /></label>
                  {/* Aclaraciones en la columna de Nombre y Ocultar en la de Precio: mismo ancho que arriba. */}
                  <CampoAclaraciones />
                  <label className="flex min-h-11 items-center gap-3 self-start text-sm font-semibold lg:mt-[26px]">
                    <input type="checkbox" name="hidden" className="size-5 accent-tinta" />
                    Ocultar de la carta
                  </label>
                </ActionForm>
              )}
            </section>
          )))}

          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
            {/* En compu, con categorías, se suman desde el + del índice: esta tarjeta queda para el celular. */}
            <details className={`tarjeta py-1 ${cats.length === 0 ? "lg:max-w-sm" : "lg:hidden"}`} open={cats.length === 0}>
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
