"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { crearPedido, acreditarPago } from "@/lib/pedido-service";
import { pagosSimulados, urlDePago } from "@/lib/pasarela";

export type PedirState = { error?: string } | undefined;

export async function pedir(_: PedirState, f: FormData): Promise<PedirState> {
  let items: unknown;
  try {
    items = JSON.parse(String(f.get("items") ?? "[]"));
  } catch {
    return { error: "El pedido está vacío." };
  }
  const r = await crearPedido({
    slug: String(f.get("slug") ?? ""),
    name: String(f.get("name") ?? ""),
    phone: String(f.get("phone") ?? ""),
    notes: String(f.get("notes") ?? ""),
    items: Array.isArray(items) ? items.map((i) => ({ productId: String(i?.productId ?? ""), qty: Number(i?.qty), notes: i?.notes ? String(i.notes) : undefined })) : [],
  });
  if ("error" in r) return r;
  const url = urlDePago(r.order.publicToken);
  if (!url) return { error: "Los pagos online todavía no están habilitados." };
  redirect(url);
}

// Volver a intentar el pago de un pedido que no se pagó, sin crear otro.
export async function reintentarPago(f: FormData) {
  const token = String(f.get("token") ?? "");
  const o = await db.order.findUnique({ where: { publicToken: token } });
  if (!o || !["PENDING_PAYMENT", "PAYMENT_FAILED"].includes(o.status)) redirect(`/p/${token}`);
  redirect(urlDePago(token) ?? `/p/${token}`);
}

// Solo para probar sin Mercado Pago (fuera de producción).
export async function pagoSimulado(f: FormData) {
  if (!pagosSimulados()) redirect("/");
  const token = String(f.get("token") ?? "");
  const o = await db.order.findUnique({ where: { publicToken: token } });
  if (!o) redirect("/");
  await acreditarPago(o.id, { aprobado: f.get("resultado") === "ok", method: "MP" });
  redirect(`/p/${token}`);
}
