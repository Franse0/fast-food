// Vencimientos automáticos (bloque 7). Los mueve el sistema (actor null) y quedan en el historial.
// Se corre seguido (cada 5 minutos) desde /api/cron/vencimientos.
import { db } from "./db";
import { registrarCambio } from "./dia-service";
import { devolverPagos } from "./pagos";
import { avisarCliente } from "./avisos";

export const TOLERANCIA_NO_VINO_MIN = 30; // después de la hora, si no se marcó Llegó
export const SENA_SIN_PAGAR_MIN = 30; // tiempo para pagar la seña
export const PEDIDO_SIN_PAGAR_MIN = 60; // tiempo para pagar un pedido

const MIN = 60_000;

async function mover(id: string, de: string, a: string, motivo: string, devolver: boolean) {
  const c = await db.reservation.updateMany({ where: { id, status: de }, data: { status: a, ...(a === "REJECTED" ? { rejectReason: motivo } : {}) } });
  if (!c.count) return false;
  await registrarCambio("reservation", id, de, a, null, motivo);
  if (devolver) await devolverPagos(id);
  await avisarCliente("reservation", id, a);
  return true;
}

export async function correrVencimientos(ahora = new Date()) {
  const t = ahora.getTime();
  let total = 0;

  // Pendiente que el local no contestó antes de la hora: se rechaza y se devuelve la seña (lo rechaza el local, D2).
  for (const r of await db.reservation.findMany({ where: { status: "PENDING", date: { lte: ahora } } })) {
    if (await mover(r.id, "PENDING", "REJECTED", "El local no respondió a tiempo", true)) total++;
  }
  // Seña sin pagar: se libera el lugar.
  for (const r of await db.reservation.findMany({ where: { status: "DEPOSIT_PENDING", createdAt: { lte: new Date(t - SENA_SIN_PAGAR_MIN * MIN) } } })) {
    if (await mover(r.id, "DEPOSIT_PENDING", "CANCELLED", "No se pagó la seña", false)) total++;
  }
  // Confirmada, pasó la tolerancia y nadie marcó Llegó: No vino. La seña queda para el local (D2).
  for (const r of await db.reservation.findMany({ where: { status: "CONFIRMED", date: { lte: new Date(t - TOLERANCIA_NO_VINO_MIN * MIN) } } })) {
    if (await mover(r.id, "CONFIRMED", "NO_SHOW", "Pasó la tolerancia", false)) total++;
  }
  // Pedido sin pagar.
  for (const o of await db.order.findMany({ where: { status: "PENDING_PAYMENT", createdAt: { lte: new Date(t - PEDIDO_SIN_PAGAR_MIN * MIN) } } })) {
    const c = await db.order.updateMany({ where: { id: o.id, status: "PENDING_PAYMENT" }, data: { status: "PAYMENT_FAILED" } });
    if (c.count) {
      await registrarCambio("order", o.id, "PENDING_PAYMENT", "PAYMENT_FAILED", null, "No se pagó a tiempo");
      total++;
    }
  }
  return { movidos: total };
}
