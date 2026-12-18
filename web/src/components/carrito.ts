"use client";

import { useSyncExternalStore } from "react";

// Carrito de un solo local, guardado en el navegador.
// Cada variante de un producto es una línea aparte: la clave es el producto más la opción elegida.
export type Item = { productId: string; variante?: string[]; name: string; price: number; qty: number; notes?: string };
export const claveDe = (productId: string, variante?: string[]) => (variante?.length ? `${productId}|${variante.join("|")}` : productId);
const clave = (i: Item) => claveDe(i.productId, i.variante);
type Carrito = { slug: string; items: Item[] };

const KEY = "carrito";
const VACIO: Carrito = { slug: "", items: [] };
let cache: { raw: string | null; value: Carrito } = { raw: null, value: VACIO };
const oyentes = new Set<() => void>();

function leer(): Carrito {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    try {
      cache = { raw, value: raw ? (JSON.parse(raw) as Carrito) : VACIO };
    } catch {
      cache = { raw, value: VACIO };
    }
  }
  return cache.value;
}

function guardar(c: Carrito) {
  localStorage.setItem(KEY, JSON.stringify(c));
  oyentes.forEach((f) => f());
}

function suscribir(f: () => void) {
  oyentes.add(f);
  window.addEventListener("storage", f);
  return () => {
    oyentes.delete(f);
    window.removeEventListener("storage", f);
  };
}

export function useCarrito(slug: string) {
  const c = useSyncExternalStore(suscribir, leer, () => VACIO);
  const items = c.slug === slug ? c.items : [];
  const otroLocal = c.slug !== "" && c.slug !== slug && c.items.length > 0;
  // k: clave de la línea (claveDe(productId, variante)).
  const cambiar = (k: string, delta: number, base?: Omit<Item, "qty">) => {
    const actual = c.slug === slug ? c.items : [];
    const existe = actual.find((i) => clave(i) === k);
    let nuevos: Item[];
    if (existe) nuevos = actual.map((i) => (clave(i) === k ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0);
    else if (base && delta > 0) nuevos = [...actual, { ...base, qty: delta }];
    else nuevos = actual;
    guardar({ slug, items: nuevos });
  };
  const nota = (k: string, notes: string) => guardar({ slug, items: items.map((i) => (clave(i) === k ? { ...i, notes } : i)) });
  const vaciar = () => guardar(VACIO);
  const total = items.reduce((a, i) => a + i.price * i.qty, 0);
  const cantidad = items.reduce((a, i) => a + i.qty, 0);
  return { items, total, cantidad, otroLocal, cambiar, nota, vaciar, clave };
}

// Pedidos hechos desde este navegador, para volver al seguimiento sin cuenta.
export type PedidoGuardado = { token: string; number: number; local: string; at: number };
export function guardarPedido(p: PedidoGuardado) {
  const prev = JSON.parse(localStorage.getItem("mis-pedidos") ?? "[]") as PedidoGuardado[];
  localStorage.setItem("mis-pedidos", JSON.stringify([p, ...prev.filter((x) => x.token !== p.token)].slice(0, 20)));
}
