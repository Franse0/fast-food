import { requireLocal } from "@/lib/session";
import { cajaDelDia } from "@/lib/dia-service";
import { isoDia } from "@/lib/formato";

// Movimientos del día en CSV (abre en Excel). Solo del local de quien lo pide.
export async function GET(req: Request) {
  const { restaurant } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  const dia = new URL(req.url).searchParams.get("dia") ?? "";
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? new Date(`${dia}T12:00:00-03:00`) : new Date();
  const caja = await cajaDelDia(restaurant.id, base);
  const filas = [
    ["fecha", "tipo", "metodo", "monto", "estado"],
    ...caja.movimientos.map((m) => [m.createdAt.toISOString(), m.kind, m.method, String(m.amount), m.status]),
  ];
  const csv = "﻿" + filas.map((f) => f.join(";")).join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="caja-${isoDia(base)}.csv"` },
  });
}
