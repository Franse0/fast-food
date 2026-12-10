// Plata del local. Devolver: si el pago entró por Mercado Pago se devuelve de verdad en la cuenta del local.
import { db } from "./db";
import { devolverEnMP } from "./mercadopago";

export async function devolverPagos(refId: string) {
  const pagos = await db.payment.findMany({ where: { refId, status: "APPROVED" } });
  for (const p of pagos) {
    if (p.providerId) {
      try {
        await devolverEnMP(p.restaurantId, p.providerId);
      } catch {
        // Si Mercado Pago no responde, el pago queda aprobado y el local lo ve para devolverlo a mano.
        continue;
      }
    }
    await db.payment.update({ where: { id: p.id }, data: { status: "REFUNDED", refundedAt: new Date() } });
  }
}
