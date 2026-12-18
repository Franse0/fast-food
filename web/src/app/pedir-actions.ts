"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { crearPedido, acreditarPago } from "@/lib/pedido-service";
import { pagosSimulados, urlDePago } from "@/lib/pasarela";
import { crearReserva, acreditarSena, cancelarReservaCliente } from "@/lib/reserva-service";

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
    items: Array.isArray(items) ? items.map((i) => ({
          productId: String(i?.productId ?? ""),
          variante: Array.isArray(i?.variante) ? i.variante.map(String) : undefined,
          qty: Number(i?.qty),
          notes: i?.notes ? String(i.notes) : undefined,
        })) : [],
  });
  if ("error" in r) return r;
  const url = await urlDePago(r.order.publicToken);
  if (!url) return { error: "No pudimos abrir el pago. Probá de nuevo en un rato." };
  redirect(url);
}

// Volver a intentar el pago de un pedido que no se pagó, sin crear otro.
export async function reintentarPago(f: FormData) {
  const token = String(f.get("token") ?? "");
  const o = await db.order.findUnique({ where: { publicToken: token } });
  if (o) {
    if (!["PENDING_PAYMENT", "PAYMENT_FAILED"].includes(o.status)) redirect(`/p/${token}`);
    redirect((await urlDePago(token)) ?? `/p/${token}`);
  }
  const r = await db.reservation.findUnique({ where: { publicToken: token } });
  if (!r || r.status !== "DEPOSIT_PENDING") redirect(r ? `/r/${token}` : "/");
  redirect((await urlDePago(token)) ?? `/r/${token}`);
}

// Solo para probar sin Mercado Pago (fuera de producción).
export async function pagoSimulado(f: FormData) {
  if (!pagosSimulados()) redirect("/");
  const token = String(f.get("token") ?? "");
  const aprobado = f.get("resultado") === "ok";
  const o = await db.order.findUnique({ where: { publicToken: token } });
  if (o) {
    await acreditarPago(o.id, { aprobado, method: "MP" });
    redirect(`/p/${token}`);
  }
  const r = await db.reservation.findUnique({ where: { publicToken: token } });
  if (!r) redirect("/");
  if (aprobado) await acreditarSena(r.id, "MP");
  redirect(`/r/${token}`);
}

// ---------- Reservas (bloque 5) ----------

export type ReservarState = { error?: string; sugerencias?: string[] } | undefined;

export async function reservar(_: ReservarState, f: FormData): Promise<ReservarState> {
  const dia = String(f.get("dia") ?? "");
  const hora = String(f.get("hora") ?? "");
  const r = await crearReserva({
    slug: String(f.get("slug") ?? ""),
    name: String(f.get("name") ?? ""),
    phone: String(f.get("phone") ?? ""),
    people: Number(f.get("people")),
    notes: String(f.get("notes") ?? ""),
    sector: String(f.get("sector") ?? "") || undefined,
    date: /^\d{4}-\d{2}-\d{2}$/.test(dia) && /^\d{2}:\d{2}$/.test(hora) ? `${dia}T${hora}:00-03:00` : "",
  });
  if ("error" in r) {
    const sug = "sugerencias" in r && r.sugerencias ? r.sugerencias.map((d: Date) => d.toISOString()) : undefined;
    return { error: r.error, sugerencias: sug };
  }
  if (r.reservation.status === "DEPOSIT_PENDING") {
    const url = await urlDePago(r.reservation.publicToken);
    if (!url) return { error: "No pudimos abrir el pago de la seña. Probá de nuevo en un rato." };
    redirect(url);
  }
  redirect(`/r/${r.reservation.publicToken}`);
}

export async function cancelarReserva(f: FormData) {
  const token = String(f.get("token") ?? "");
  await cancelarReservaCliente(token);
  redirect(`/r/${token}`);
}
