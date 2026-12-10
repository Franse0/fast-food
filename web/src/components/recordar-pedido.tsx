"use client";

import { useEffect } from "react";
import { guardarPedido } from "./carrito";

// Guarda el pedido en este celular (para volver al seguimiento) y vacía el carrito.
export function RecordarPedido({ token, number, local }: { token: string; number: number; local: string }) {
  useEffect(() => {
    guardarPedido({ token, number, local, at: Date.now() });
    const c = JSON.parse(localStorage.getItem("carrito") ?? "null");
    if (c?.items?.length) {
      localStorage.removeItem("carrito");
      window.dispatchEvent(new StorageEvent("storage"));
    }
  }, [token, number, local]);
  return null;
}
