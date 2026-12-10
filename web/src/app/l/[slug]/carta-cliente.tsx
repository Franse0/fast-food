"use client";

import Link from "next/link";
import { useCarrito } from "@/components/carrito";

type P = { id: string; name: string; description: string | null; price: number; inStock: boolean; tags: string | null };
const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;

export function CartaCliente({ slug, cats, puedePedir, motivo }: { slug: string; cats: { id: string; name: string; products: P[] }[]; puedePedir: boolean; motivo: string }) {
  const c = useCarrito(slug);
  const qty = (id: string) => c.items.find((i) => i.productId === id)?.qty ?? 0;
  return (
    <>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pt-5 pb-4">
        {!puedePedir && <p className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">{motivo}</p>}
        {c.otroLocal && <p className="rounded-[10px] bg-mostaza-claro px-3 py-2.5 text-sm">Tenés un pedido armado en otro local. Si agregás algo acá, se reemplaza.</p>}
        {cats.map((cat) => (
          <section key={cat.id} id={`c-${cat.id}`} className="flex scroll-mt-16 flex-col gap-1.5">
            <h2 className="subtitulo">{cat.name}</h2>
            <ul className="ticket px-4 pt-1 pb-7">
              {cat.products.map((p) => (
                <li key={p.id} className="flex items-center gap-3 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
                  <span className={`flex min-w-0 flex-1 flex-col gap-0.5 ${p.inStock ? "" : "opacity-60"}`}>
                    <strong className="font-semibold">{p.name}</strong>
                    {p.description && <span className="text-[13px] text-gris">{p.description}</span>}
                    {p.tags && <span className="text-[12px] font-semibold text-verde">{p.tags}</span>}
                    <span className="font-display font-extrabold">{pesos(p.price)}</span>
                    {!p.inStock && <span className="text-[13px] font-semibold text-rojo">Sin stock</span>}
                  </span>
                  {p.inStock && puedePedir && (
                    qty(p.id) === 0 ? (
                      <button type="button" onClick={() => c.cambiar(p.id, 1, { productId: p.id, name: p.name, price: p.price })} aria-label={`Agregar ${p.name}`}
                        className="grid size-11 flex-none cursor-pointer place-items-center rounded-full bg-tinta font-display text-2xl text-mostaza">+</button>
                    ) : (
                      <span className="flex flex-none items-center gap-1 rounded-full bg-tinta p-0.5 text-white">
                        <button type="button" onClick={() => c.cambiar(p.id, -1)} aria-label={`Quitar un ${p.name}`} className="grid size-10 cursor-pointer place-items-center rounded-full text-xl">−</button>
                        <span className="min-w-5 text-center font-display font-extrabold" aria-live="polite">{qty(p.id)}</span>
                        <button type="button" onClick={() => c.cambiar(p.id, 1)} aria-label={`Agregar otro ${p.name}`} className="grid size-10 cursor-pointer place-items-center rounded-full text-xl text-mostaza">+</button>
                      </span>
                    )
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {cats.length === 0 && <p className="tarjeta text-sm text-gris">La carta todavía está vacía.</p>}
      </main>
      {c.cantidad > 0 && puedePedir && (
        <div className="fixed inset-x-0 bottom-0 z-20 bg-white px-4 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(30,27,46,.12)]">
          <Link href={`/l/${slug}/pedido`} className="btn mx-auto min-h-13 w-full max-w-xl justify-between text-base">
            <span>Ver pedido · {c.cantidad}</span><span className="font-display text-lg">{pesos(c.total)}</span>
          </Link>
        </div>
      )}
    </>
  );
}
