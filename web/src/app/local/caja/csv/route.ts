import { requireLocal } from "@/lib/session";
import { cajaAbierta, cajaCerrada } from "@/lib/dia-service";
import { isoDia } from "@/lib/formato";

// Movimientos de la caja abierta o de un cierre, en CSV (abre en Excel). Solo del local de quien lo pide.
export async function GET(req: Request) {
  const { restaurant } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  const id = new URL(req.url).searchParams.get("cierre");
  const detalle = id ? await cajaCerrada(restaurant.id, id) : null;
  if (id && !detalle) return new Response("No existe ese cierre.", { status: 404 });
  const caja = detalle ?? (await cajaAbierta(restaurant.id));
  const filas = [
    ["fecha", "tipo", "metodo", "monto", "estado"],
    ...caja.movimientos.map((m) => [m.createdAt.toISOString(), m.kind, m.method, String(m.amount), "COBRO"]),
    ...caja.devoluciones.map((m) => [m.refundedAt!.toISOString(), m.kind, m.method, String(-m.amount), "DEVOLUCION"]),
  ];
  const csv = "﻿" + filas.map((f) => f.join(";")).join("\n");
  const nombre = detalle ? `caja-cierre-${isoDia(detalle.cierre.cerradaEn)}` : "caja-abierta";
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nombre}.csv"` },
  });
}
