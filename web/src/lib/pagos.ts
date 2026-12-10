// Plata del local. Por ahora registra los movimientos; la pasarela real (Mercado Pago,
// devoluciones de verdad) llega con el bloque 8 y se engancha acá.
import { db } from "./db";

export async function devolverPagos(refId: string) {
  await db.payment.updateMany({ where: { refId, status: "APPROVED" }, data: { status: "REFUNDED", refundedAt: new Date() } });
}
