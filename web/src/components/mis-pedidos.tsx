"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { PedidoGuardado } from "./carrito";

let cache: { raw: string | null; v: PedidoGuardado[] } = { raw: null, v: [] };
// Lee los pedidos guardados y se queda con los de las últimas 12 horas.
const leer = () => {
  const raw = localStorage.getItem("mis-pedidos");
  if (raw !== cache.raw) {
    const todos: PedidoGuardado[] = raw ? JSON.parse(raw) : [];
    cache = { raw, v: todos.filter((p) => p.at > Date.now() - 12 * 3_600_000) };
  }
  return cache.v;
};
const VACIO: PedidoGuardado[] = [];

// Los pedidos de las últimas 12 horas hechos desde este celular.
export function MisPedidos() {
  const pedidos = useSyncExternalStore(() => () => {}, leer, () => VACIO);
  const recientes = pedidos;
  if (!recientes.length) return null;
  return (
    <section className="flex flex-col gap-2 rounded-[18px] bg-tinta p-4 text-white">
      <h2 className="font-display text-lg font-bold">Tus pedidos de hoy</h2>
      {recientes.map((p) => (
        <Link key={p.token} href={`/p/${p.token}`} className="flex min-h-11 items-center justify-between rounded-xl bg-white/10 px-3 text-white no-underline">
          <span>{p.local}</span>
          <strong className="font-display text-xl text-mostaza">#{p.number}</strong>
        </Link>
      ))}
    </section>
  );
}
