// Adónde mandamos al cliente para pagar. En producción, al Checkout Pro de Mercado Pago del local
// (bloque 8). Fuera de producción, o con PAGOS_SIMULADOS=1, a un pago simulado para probar.
import { db } from "./db";
import { crearPreferencia, crearSuscripcionMP } from "./mercadopago";

export function pagosSimulados() {
  return process.env.PAGOS_SIMULADOS === "1" || process.env.NODE_ENV !== "production";
}

// null si no se pudo armar el pago (el local no conectó Mercado Pago o Mercado Pago no responde).
export async function urlDePago(publicToken: string): Promise<string | null> {
  if (pagosSimulados()) return `/pago/simulado/${publicToken}`;
  try {
    const o = await db.order.findUnique({ where: { publicToken }, include: { restaurant: true } });
    if (o) return await crearPreferencia({ restaurantId: o.restaurantId, ref: `order:${o.id}`, titulo: `Pedido #${o.number} · ${o.restaurant.name}`, monto: o.total, volver: `/p/${publicToken}` });
    const r = await db.reservation.findUnique({ where: { publicToken }, include: { restaurant: true } });
    if (r) return await crearPreferencia({ restaurantId: r.restaurantId, ref: `deposit:${r.id}`, titulo: `Seña de reserva · ${r.restaurant.name}`, monto: r.deposit, volver: `/r/${publicToken}` });
  } catch {
    return null;
  }
  return null;
}

export async function urlDeSuscripcion(membershipId: string): Promise<string | null> {
  if (pagosSimulados()) return `/pago/simulado/socio-${membershipId}`;
  try {
    return await crearSuscripcionMP(membershipId);
  } catch {
    return null;
  }
}
