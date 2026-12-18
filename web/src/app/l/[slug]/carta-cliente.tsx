"use client";

import { useState } from "react";
import { claveDe, useCarrito } from "@/components/carrito";
import type { Variantes } from "@/lib/variantes";
import { PedidoForm } from "./pedido/pedido-form";

type P = { id: string; name: string; description: string | null; price: number; inStock: boolean; tags: string | null; soloLectura: boolean; variantes: Variantes | null };
const pesos = (n: number) => `$ ${n.toLocaleString("es-AR")}`;

export function CartaCliente({ slug, cats, puedePedir, motivo, local }: { slug: string; cats: { id: string; name: string; products: P[] }[]; puedePedir: boolean; motivo: string; local: { name: string; minutos: number; direccion: string | null } }) {
  const c = useCarrito(slug);
  const qty = (k: string) => c.items.find((i) => c.clave(i) === k)?.qty ?? 0;
  // Producto con variantes abierto (uno a la vez) y cuántas lleva de ese producto en total.
  const [abierto, setAbierto] = useState<string | null>(null);
  // Filtro por categorías: se pueden marcar varias; sin ninguna marcada se ven todas.
  const [filtro, setFiltro] = useState<string[]>([]);
  // "Ver pedido" abre el pedido como desplegable desde abajo, sin cambiar de página.
  const [verPedido, setVerPedido] = useState(false);
  // Al cerrar, primero corre la animación de bajada y después se saca de la pantalla.
  const [cerrando, setCerrando] = useState(false);
  const cerrarPedido = () => {
    setCerrando(true);
    setTimeout(() => {
      setVerPedido(false);
      setCerrando(false);
    }, 220);
  };
  const alternarCat = (id: string) => setFiltro((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const visibles = filtro.length ? cats.filter((x) => filtro.includes(x.id)) : cats;
  const llevaDe = (productId: string) => c.items.filter((i) => i.productId === productId).reduce((a, i) => a + i.qty, 0);
  // Botón de agregar, o el − n + cuando ya hay en el pedido. k = producto (+ variante).
  const botones = (k: string, base: { productId: string; variante?: string[]; name: string; price: number }, nombre: string, chico = false) =>
    qty(k) === 0 ? (
      <button type="button" onClick={() => c.cambiar(k, 1, base)} aria-label={`Agregar ${nombre}`}
        className={`grid flex-none cursor-pointer place-items-center rounded-full bg-tinta font-display text-mostaza ${chico ? "size-9 text-xl" : "size-11 text-2xl"}`}>+</button>
    ) : (
      <span className="flex flex-none items-center gap-1 rounded-full bg-tinta p-0.5 text-white">
        <button type="button" onClick={() => c.cambiar(k, -1)} aria-label={`Quitar un ${nombre}`} className={`grid cursor-pointer place-items-center rounded-full text-xl ${chico ? "size-8" : "size-10"}`}>−</button>
        <span className="min-w-5 text-center font-display font-extrabold" aria-live="polite">{qty(k)}</span>
        <button type="button" onClick={() => c.cambiar(k, 1)} aria-label={`Agregar otro ${nombre}`} className={`grid cursor-pointer place-items-center rounded-full text-xl text-mostaza ${chico ? "size-8" : "size-10"}`}>+</button>
      </span>
    );
  return (
    <>
      {cats.length > 1 && (
        <nav aria-label="Categorías" className="sticky top-0 z-10 -mb-2 bg-fondo/95 px-4 py-2 backdrop-blur">
          <div className="mx-auto flex max-w-xl gap-1.5 overflow-x-auto [scrollbar-width:none]">
            {cats.map((x) => (
              <button key={x.id} type="button" aria-pressed={filtro.includes(x.id)} onClick={() => alternarCat(x.id)}
                className={`chip flex-none cursor-pointer ${filtro.includes(x.id) ? "bg-tinta text-white" : ""}`}>
                {x.name}
              </button>
            ))}
          </div>
        </nav>
      )}
      <main className="mx-auto flex w-full max-w-[38rem] flex-col gap-5 px-4 pt-5 pb-4">
        {!puedePedir && <p className="rounded-[10px] bg-rojo-claro px-3 py-2.5 text-sm text-[#8E1526]">{motivo}</p>}
        {c.otroLocal && <p className="rounded-[10px] bg-mostaza-claro px-3 py-2.5 text-sm">Tenés un pedido armado en otro local. Si agregás algo acá, se reemplaza.</p>}
        {visibles.map((cat) => (
          <section key={cat.id} id={`c-${cat.id}`} className="flex scroll-mt-16 flex-col gap-1.5">
            <h2 className="subtitulo">{cat.name}</h2>
            <ul className="ticket px-4 pt-1 pb-7">
              {cat.products.map((p) => (
                <li key={p.id} className="flex flex-col gap-2 border-b-2 border-dashed border-[#E4E6EA] py-3 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className={`flex min-w-0 flex-1 flex-col gap-0.5 ${p.inStock ? "" : "opacity-60"}`}>
                      <strong className="font-semibold">{p.name}</strong>
                      {p.description && <span className="text-[13px] text-gris">{p.description}</span>}
                      {p.tags && <span className="text-[12px] font-semibold text-verde">{p.tags}</span>}
                      {p.variantes ? (
                        <span className="text-[13px] text-gris">{p.variantes.items.map((v) => v.valores.join(" ")).join(" · ")}</span>
                      ) : (
                        <span className="font-display font-extrabold">{pesos(p.price)}</span>
                      )}
                      {!p.inStock && <span className="text-[13px] font-semibold text-rojo">Sin stock</span>}
                      {p.inStock && p.soloLectura && <span className="text-[13px] font-semibold text-gris">Solo en el local</span>}
                    </span>
                    {!p.variantes && p.inStock && !p.soloLectura && puedePedir && botones(p.id, { productId: p.id, name: p.name, price: p.price }, p.name)}
                    {/* Con variantes: el mismo botón redondo, con flecha; abre las opciones ahí mismo. */}
                    {p.variantes && (
                      <button type="button" onClick={() => setAbierto(abierto === p.id ? null : p.id)} aria-expanded={abierto === p.id} aria-controls={`v-${p.id}`}
                        aria-label={`${abierto === p.id ? "Cerrar" : "Ver"} opciones de ${p.name}`}
                        className={`relative grid size-11 flex-none cursor-pointer place-items-center rounded-full ${abierto === p.id ? "bg-mostaza text-tinta" : "bg-tinta text-mostaza"}`}>
                        <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${abierto === p.id ? "rotate-180" : ""}`}><path d="m4 6 4 4 4-4" /></svg>
                        {llevaDe(p.id) > 0 && (
                          <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full border-2 border-white bg-verde px-1 text-[11px] font-bold text-white">{llevaDe(p.id)}</span>
                        )}
                      </button>
                    )}
                  </div>
                  {p.variantes && abierto === p.id && (
                    <ul id={`v-${p.id}`} className={`flex flex-col divide-y divide-white rounded-xl bg-fondo ${p.inStock ? "" : "opacity-60"}`}>
                      {p.variantes.items.map((v) => {
                        const nombre = v.valores.join(" ");
                        const k = claveDe(p.id, v.valores);
                        const sePuede = p.inStock && !p.soloLectura && !v.soloLectura && puedePedir;
                        return (
                          <li key={k} className="flex min-h-12 items-center gap-3 py-1 pr-1 pl-3">
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="text-[15px] font-semibold">{nombre}</span>
                              {v.soloLectura && <span className="text-[12px] text-gris">Solo en el local</span>}
                            </span>
                            <span className="font-display font-extrabold">{pesos(v.precio)}</span>
                            <span className="grid w-[92px] flex-none justify-items-end">
                              {sePuede && botones(k, { productId: p.id, variante: v.valores, name: `${p.name} · ${nombre}`, price: v.precio }, `${p.name} ${nombre}`, true)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {cats.length === 0 && <p className="tarjeta text-sm text-gris">La carta todavía está vacía.</p>}
      </main>
      {c.cantidad > 0 && puedePedir && !verPedido && (
        <div className="fixed inset-x-0 bottom-0 z-20 bg-white px-4 pt-3 pb-[max(18px,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(30,27,46,.12)]">
          <button type="button" onClick={() => setVerPedido(true)} aria-expanded={false} className="btn mx-auto flex min-h-13 w-full max-w-[36rem] cursor-pointer justify-between text-base">
            <span>Ver pedido · {c.cantidad}</span><span className="font-display text-lg">{pesos(c.total)}</span>
          </button>
        </div>
      )}
      {verPedido && c.cantidad > 0 && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end" onKeyDown={(e) => e.key === "Escape" && cerrarPedido()}>
          <button type="button" aria-label="Cerrar el pedido" onClick={cerrarPedido} className={`absolute inset-0 cursor-default bg-tinta/40 ${cerrando ? "velo-cierra" : "velo-abre"}`} />
          <section role="dialog" aria-modal="true" aria-labelledby="titulo-pedido"
            className={`relative mx-auto flex max-h-[88vh] w-full max-w-[38rem] flex-col overflow-y-auto rounded-t-3xl bg-fondo px-4 shadow-[0_-8px_30px_rgba(30,27,46,.25)] ${cerrando ? "hoja-cierra" : "hoja-abre"}`}>
            <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-2 bg-fondo px-4 pt-2.5 pb-3">
              <button type="button" onClick={cerrarPedido} aria-label="Plegar el pedido" className="mx-auto h-1.5 w-12 cursor-pointer rounded-full bg-linea" />
              <div className="flex items-center justify-between gap-3">
                <h2 id="titulo-pedido" className="font-display text-2xl font-extrabold tracking-[-0.02em]">Tu pedido</h2>
                <button type="button" onClick={cerrarPedido} autoFocus className="btn min-h-10 cursor-pointer gap-1.5 border-mostaza bg-mostaza px-3.5 text-sm text-tinta hover:border-tinta hover:bg-tinta hover:text-white">
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m4 6 4 4 4-4" /></svg>
                  Seguir eligiendo
                </button>
              </div>
            </div>
            <PedidoForm enLinea slug={slug} local={local.name} minutos={local.minutos} direccion={local.direccion} />
          </section>
        </div>
      )}
    </>
  );
}
