"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { useCarrito } from "@/components/carrito";
import { pedir } from "@/app/pedir-actions";

const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;

// enLinea: se abre como desplegable sobre la carta, sin cambiar de página.
export function PedidoForm({ slug, local, minutos, direccion, enLinea = false }: { slug: string; local: string; minutos: number; direccion: string | null; enLinea?: boolean }) {
  const c = useCarrito(slug);
  const [state, action, pending] = useActionState(pedir, undefined);
  return (
    <main className={enLinea ? "flex flex-col gap-5" : "mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-3 pb-36"}>
      {!enLinea && (
        <>
          <Link href={`/l/${slug}`} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-semibold no-underline">
            <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5" /></svg>
            {local}
          </Link>
          <h1 className="titulo">Tu pedido</h1>
        </>
      )}
      {c.items.length === 0 ? (
        <p className="tarjeta text-sm text-gris">Está vacío. <Link href={`/l/${slug}`} className="font-semibold">Volvé a la carta</Link>.</p>
      ) : (
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            startTransition(() => action(data));
          }}
        >
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="items" value={JSON.stringify(c.items.map((i) => ({ productId: i.productId, variante: i.variante, qty: i.qty, notes: i.notes })))} />
          <section className="ticket flex flex-col px-4 pt-1 pb-8">
            {c.items.map((i) => (
              <div key={c.clave(i)} className="flex flex-col gap-2 border-b-2 border-dashed border-[#E4E6EA] py-3">
                <div className="flex items-center gap-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="font-semibold">{i.name}</strong>
                    <span className="text-sm text-gris">{pesos(i.price)} c/u</span>
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-fondo p-0.5">
                    <button type="button" onClick={() => c.cambiar(c.clave(i), -1)} aria-label={`Quitar un ${i.name}`} className="grid size-10 cursor-pointer place-items-center rounded-full text-xl">−</button>
                    <span className="min-w-5 text-center font-display font-extrabold">{i.qty}</span>
                    <button type="button" onClick={() => c.cambiar(c.clave(i), 1)} aria-label={`Agregar otro ${i.name}`} className="grid size-10 cursor-pointer place-items-center rounded-full text-xl">+</button>
                  </span>
                </div>
                <label className="sr-only" htmlFor={`n-${c.clave(i)}`}>Aclaración para {i.name}</label>
                <input id={`n-${c.clave(i)}`} className="campo min-h-10 py-1.5 text-sm" maxLength={120} placeholder="Aclaración (sin cebolla, bien cocido…)" value={i.notes ?? ""} onChange={(e) => c.nota(c.clave(i), e.target.value)} />
              </div>
            ))}
            <p className="flex justify-between pt-3 font-display text-xl font-extrabold"><span>Total</span><span>{pesos(c.total)}</span></p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="subtitulo">¿A nombre de quién?</h2>
            <p className="-mt-1 text-sm text-gris">No hace falta cuenta. Retirás en {direccion ?? "el local"} en unos {minutos} minutos.</p>
            <label className="etiqueta">Nombre<input className="campo font-normal" name="name" required maxLength={80} autoComplete="given-name" /></label>
            <label className="etiqueta">Teléfono<input className="campo font-normal" name="phone" type="tel" required maxLength={25} autoComplete="tel" /></label>
            <label className="etiqueta">Nota para el local<input className="campo font-normal" name="notes" maxLength={300} /></label>
          </section>
          {state?.error && <p role="alert" className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">{state.error}</p>}
          <div className={enLinea ? "sticky bottom-0 -mx-4 bg-fondo px-4 pt-2 pb-[max(14px,env(safe-area-inset-bottom))]" : "fixed inset-x-0 bottom-0 z-20 bg-white px-4 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(30,27,46,.12)]"}>
            <button className="btn mx-auto flex min-h-13 w-full max-w-xl justify-between text-base" disabled={pending}>
              <span>{pending ? "Un momento…" : "Pagar con Mercado Pago"}</span><span className="font-display text-lg">{pesos(c.total)}</span>
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
