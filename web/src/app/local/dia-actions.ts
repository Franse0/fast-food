"use server";

import { revalidatePath } from "next/cache";
import { requireLocal, type RolLocal } from "@/lib/session";
import type { FormResult } from "@/app/admin/actions";
import * as D from "@/lib/dia-service";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");
const n = (f: FormData, k: string) => (s(f, k).trim() === "" ? null : Number(s(f, k)));

const TODOS: RolLocal[] = ["OWNER", "MANAGER", "KITCHEN", "CASHIER"];
const SALON: RolLocal[] = ["OWNER", "MANAGER", "CASHIER"];

async function con<T>(roles: RolLocal[], fn: (actorId: string, restaurantId: string) => Promise<T>) {
  const { user, restaurant } = await requireLocal({ roles });
  const r = await fn(user.id, restaurant.id);
  revalidatePath("/local", "layout");
  return r;
}

export async function moverPedido(_: FormResult, f: FormData): Promise<FormResult> {
  return con(TODOS, (a, r) => D.moverPedido(a, r, s(f, "id"), s(f, "to"), { reason: s(f, "reason"), minutes: n(f, "minutes") }));
}

export async function ajustarTiempo(_: FormResult, f: FormData): Promise<FormResult> {
  return con(TODOS, (a, r) => D.ajustarTiempo(a, r, s(f, "id"), n(f, "minutes") ?? NaN));
}

export async function moverReserva(_: FormResult, f: FormData): Promise<FormResult> {
  return con(SALON, (a, r) => D.moverReserva(a, r, s(f, "id"), s(f, "to"), { reason: s(f, "reason"), tableId: s(f, "tableId") || null }));
}

export async function asignarMesa(_: FormResult, f: FormData): Promise<FormResult> {
  return con(SALON, (a, r) => D.asignarMesa(a, r, s(f, "id"), s(f, "tableId") || null));
}

export async function cargarReserva(_: FormResult, f: FormData): Promise<FormResult> {
  // El formulario manda día y hora locales de Argentina (UTC-3).
  const date = s(f, "dia") && s(f, "hora") ? `${s(f, "dia")}T${s(f, "hora")}:00-03:00` : "";
  return con(SALON, (a, r) =>
    D.cargarReservaManual(a, r, {
      customerName: s(f, "customerName"),
      customerPhone: s(f, "customerPhone"),
      people: n(f, "people"),
      date,
      notes: s(f, "notes"),
      tableId: s(f, "tableId") || undefined,
    }),
  );
}

export async function cerrarCaja(_: FormResult, f: FormData): Promise<FormResult> {
  void f;
  return con(SALON, (a, r) => D.cerrarCaja(a, r));
}
