// Día a día del local (bloque 3): mover pedidos y reservas, cargar reservas a mano y la caja.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { PASOS_PEDIDO, PASOS_RESERVA, ESTADO_PEDIDO, ESTADO_RESERVA, puedePasar } from "./estados";
import { devolverPagos } from "./pagos";
import { problemaConMesa } from "./disponibilidad";
import { comisionEfectiva } from "./admin-service";
import { logActivity } from "./activity";

type Err = { error: string };
const err = (error: string): Err => ({ error });

export async function registrarCambio(entity: string, entityId: string, from: string | null, to: string, actorId: string | null, detail?: string | null) {
  await db.statusChange.create({ data: { entity, entityId, from, to, actorId, detail: detail ?? null } });
}

export async function moverPedido(
  actorId: string,
  restaurantId: string,
  orderId: string,
  to: string,
  opts: { reason?: string | null; minutes?: number | null } = {},
) {
  const o = await db.order.findFirst({ where: { id: orderId, restaurantId } });
  if (!o) return err("Ese pedido no es de tu local.");
  if (!puedePasar(PASOS_PEDIDO, o.status, to) || to === "PAID" || to === "PAYMENT_FAILED") {
    return err(`Un pedido ${ESTADO_PEDIDO[o.status]?.toLowerCase()} no puede pasar a ${ESTADO_PEDIDO[to]?.toLowerCase() ?? to}.`);
  }
  const reason = opts.reason?.trim().slice(0, 200) || null;
  if (to === "REJECTED" && !reason) return err("Contale al cliente por qué lo rechazás.");
  const minutes = opts.minutes ?? null;
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 240)) return err("El tiempo va de 1 a 240 minutos.");

  await db.order.update({
    where: { id: o.id },
    data: { status: to, rejectReason: to === "REJECTED" ? reason : o.rejectReason, prepMinutes: minutes ?? o.prepMinutes },
  });
  await registrarCambio("order", o.id, o.status, to, actorId, reason ?? (minutes ? `${minutes} min` : null));
  if (to === "REJECTED") await devolverPagos(o.id);
  return { ok: `Pedido ${o.number}: ${ESTADO_PEDIDO[to].toLowerCase()}.` };
}

export async function ajustarTiempo(actorId: string, restaurantId: string, orderId: string, minutes: number) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) return err("El tiempo va de 1 a 240 minutos.");
  const r = await db.order.updateMany({ where: { id: orderId, restaurantId }, data: { prepMinutes: minutes } });
  if (!r.count) return err("Ese pedido no es de tu local.");
  await registrarCambio("order", orderId, null, "TIME", actorId, `${minutes} min`);
  return { ok: "Tiempo actualizado." };
}

export async function moverReserva(
  actorId: string,
  restaurantId: string,
  id: string,
  to: string,
  opts: { reason?: string | null; tableId?: string | null } = {},
) {
  const r = await db.reservation.findFirst({ where: { id, restaurantId } });
  if (!r) return err("Esa reserva no es de tu local.");
  if (!puedePasar(PASOS_RESERVA, r.status, to) || to === "PENDING") {
    return err(`Una reserva ${ESTADO_RESERVA[r.status]?.toLowerCase()} no puede pasar a ${ESTADO_RESERVA[to]?.toLowerCase() ?? to}.`);
  }
  let tableId = r.tableId;
  if (opts.tableId) {
    const problema = await problemaConMesa(restaurantId, opts.tableId, r.people, r.date, r.id);
    if (problema) return err(problema);
    tableId = opts.tableId;
  }
  const reason = opts.reason?.trim().slice(0, 200) || null;
  if (to === "REJECTED" && !reason) return err("Contale al cliente por qué la rechazás.");
  await db.reservation.update({ where: { id: r.id }, data: { status: to, tableId, rejectReason: reason ?? r.rejectReason } });
  await registrarCambio("reservation", r.id, r.status, to, actorId, reason);
  // D2: si rechaza o cancela el local, se devuelve la seña. Si no vino, queda para el local.
  if (to === "REJECTED" || to === "CANCELLED") await devolverPagos(r.id);
  return { ok: `Reserva de ${r.customerName}: ${ESTADO_RESERVA[to].toLowerCase()}.` };
}

export async function asignarMesa(actorId: string, restaurantId: string, id: string, tableId: string | null) {
  const r = await db.reservation.findFirst({ where: { id, restaurantId } });
  if (!r) return err("Esa reserva no es de tu local.");
  if (tableId) {
    const problema = await problemaConMesa(restaurantId, tableId, r.people, r.date, r.id);
    if (problema) return err(problema);
  }
  await db.reservation.update({ where: { id }, data: { tableId } });
  await registrarCambio("reservation", id, null, "TABLE", actorId, tableId);
  return { ok: "Mesa asignada." };
}

const manualSchema = z.object({
  customerName: z.string().trim().min(2, "Poné el nombre.").max(80),
  customerPhone: z.string().trim().min(6, "Poné el teléfono.").max(40),
  people: z.number().int("Personas sin decimales.").min(1, "De 1 a 40 personas.").max(40, "De 1 a 40 personas."),
  date: z.coerce.date("Elegí día y hora."),
  notes: z.string().trim().max(300).optional(),
  tableId: z.string().optional(),
});

// Reserva por teléfono o en el local: entra confirmada y sin seña.
export async function cargarReservaManual(actorId: string, restaurantId: string, input: Record<string, unknown>) {
  const p = manualSchema.safeParse(input);
  if (!p.success) return err(p.error.issues[0].message);
  const { tableId, notes, ...d } = p.data;
  // Sujeta a disponibilidad: en la mesa elegida, o en cualquiera si no eligió (si el local cargó mesas).
  if (tableId) {
    const problema = await problemaConMesa(restaurantId, tableId, d.people, d.date);
    if (problema) return err(problema);
  } else if (await db.diningTable.count({ where: { restaurantId } })) {
    const { hayLugar } = await import("./reserva-service");
    if (!(await hayLugar(restaurantId, d.people, d.date, d.date)).hay) return err("No hay mesa libre para esa cantidad de gente a esa hora.");
  }
  const r = await db.reservation.create({
    data: { ...d, notes: notes || null, restaurantId, status: "CONFIRMED", deposit: 0, tableId: tableId || null, publicToken: randomBytes(18).toString("base64url") },
  });
  await registrarCambio("reservation", r.id, null, "CONFIRMED", actorId, "Cargada a mano");
  return { ok: "Reserva cargada.", id: r.id };
}

// Día en Argentina (UTC-3) que contiene la fecha.
export function rangoDelDia(fecha: Date) {
  const ar = new Date(fecha.getTime() - 3 * 3_600_000);
  const desde = new Date(Date.UTC(ar.getUTCFullYear(), ar.getUTCMonth(), ar.getUTCDate(), 3));
  return { desde, hasta: new Date(desde.getTime() + 86_400_000) };
}

// Caja por turnos: va desde el último cierre (o el alta del local) hasta ahora, aunque pase la medianoche.
// Las devoluciones cuentan en la caja en la que se hicieron, no en la del cobro original.
async function resumenCaja(restaurantId: string, desde: Date, hasta: Date | null) {
  const rango = { gt: desde, ...(hasta ? { lte: hasta } : {}) };
  const [cobros, devoluciones, pctLocal] = await Promise.all([
    db.payment.findMany({ where: { restaurantId, createdAt: rango }, orderBy: { createdAt: "desc" } }),
    db.payment.findMany({ where: { restaurantId, status: "REFUNDED", refundedAt: rango }, orderBy: { refundedAt: "desc" } }),
    comisionEfectiva(restaurantId),
  ]);
  const suma = (l: { amount: number }[]) => l.reduce((a, m) => a + m.amount, 0);
  const cobrado = suma(cobros);
  const devuelto = suma(devoluciones);
  const neto = cobrado - devuelto;
  const pct = pctLocal ?? 0;
  const metodo = (m: string) => suma(cobros.filter((x) => x.method === m)) - suma(devoluciones.filter((x) => x.method === m));
  return { desde, movimientos: cobros, devoluciones, cobrado, devuelto, neto, pct, comision: Math.max(0, Math.round((neto * pct) / 100)), mp: metodo("MP"), transferencia: metodo("TRANSFER") };
}

async function inicioCajaAbierta(restaurantId: string) {
  const ultimo = await db.cashClose.findFirst({ where: { restaurantId }, orderBy: { cerradaEn: "desc" } });
  if (ultimo) return ultimo.cerradaEn;
  return (await db.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { createdAt: true } })).createdAt;
}

export async function cajaAbierta(restaurantId: string) {
  return resumenCaja(restaurantId, await inicioCajaAbierta(restaurantId), null);
}

export async function cerrarCaja(actorId: string, restaurantId: string) {
  const ahora = new Date();
  const c = await resumenCaja(restaurantId, await inicioCajaAbierta(restaurantId), ahora);
  const cantidad = c.movimientos.length + c.devoluciones.length;
  if (!cantidad) return err("No hay movimientos para cerrar.");
  const cierre = await db.cashClose.create({
    data: {
      restaurantId, abiertaDesde: c.desde, cerradaEn: ahora, cobrado: c.cobrado, devuelto: c.devuelto, neto: c.neto,
      mp: c.mp, transferencia: c.transferencia, pct: c.pct, comision: c.comision, movimientos: cantidad, cerradaPorId: actorId,
    },
  });
  await logActivity({ actorId, action: "caja_cerrar", entity: "local", entityId: restaurantId, detail: `$ ${c.neto.toLocaleString("es-AR")}` });
  return { ok: "Caja cerrada.", id: cierre.id };
}

// Un cierre anterior: los totales guardados y sus movimientos. Sólo del local que lo pide.
export async function cajaCerrada(restaurantId: string, id: string) {
  const cierre = await db.cashClose.findFirst({ where: { id, restaurantId } });
  if (!cierre) return null;
  const { movimientos, devoluciones } = await resumenCaja(restaurantId, cierre.abiertaDesde, cierre.cerradaEn);
  return { cierre, movimientos, devoluciones };
}
