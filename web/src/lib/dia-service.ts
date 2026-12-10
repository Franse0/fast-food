// Día a día del local (bloque 3): mover pedidos y reservas, cargar reservas a mano y la caja.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { PASOS_PEDIDO, PASOS_RESERVA, ESTADO_PEDIDO, ESTADO_RESERVA, puedePasar } from "./estados";
import { devolverPagos } from "./pagos";
import { avisarCliente } from "./avisos";
import { comisionEfectiva } from "./admin-service";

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
  await avisarCliente("order", o.id, to);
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
    const mesa = await db.diningTable.findFirst({ where: { id: opts.tableId, restaurantId } });
    if (!mesa) return err("Esa mesa no es de tu local.");
    tableId = mesa.id;
  }
  const reason = opts.reason?.trim().slice(0, 200) || null;
  if (to === "REJECTED" && !reason) return err("Contale al cliente por qué la rechazás.");
  await db.reservation.update({ where: { id: r.id }, data: { status: to, tableId, rejectReason: reason ?? r.rejectReason } });
  await registrarCambio("reservation", r.id, r.status, to, actorId, reason);
  // D2: si rechaza o cancela el local, se devuelve la seña. Si no vino, queda para el local.
  if (to === "REJECTED" || to === "CANCELLED") await devolverPagos(r.id);
  await avisarCliente("reservation", r.id, to);
  return { ok: `Reserva de ${r.customerName}: ${ESTADO_RESERVA[to].toLowerCase()}.` };
}

export async function asignarMesa(actorId: string, restaurantId: string, id: string, tableId: string | null) {
  const r = await db.reservation.findFirst({ where: { id, restaurantId } });
  if (!r) return err("Esa reserva no es de tu local.");
  if (tableId && !(await db.diningTable.findFirst({ where: { id: tableId, restaurantId } }))) return err("Esa mesa no es de tu local.");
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
  if (tableId && !(await db.diningTable.findFirst({ where: { id: tableId, restaurantId } }))) return err("Esa mesa no es de tu local.");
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

export async function cajaDelDia(restaurantId: string, fecha: Date) {
  const { desde, hasta } = rangoDelDia(fecha);
  const movimientos = await db.payment.findMany({
    where: { restaurantId, createdAt: { gte: desde, lt: hasta } },
    orderBy: { createdAt: "desc" },
  });
  const cobrado = movimientos.reduce((a, m) => a + m.amount, 0);
  const devuelto = movimientos.filter((m) => m.status === "REFUNDED").reduce((a, m) => a + m.amount, 0);
  const neto = cobrado - devuelto;
  const pct = (await comisionEfectiva(restaurantId)) ?? 0;
  const porMetodo = (m: string) => movimientos.filter((x) => x.method === m && x.status === "APPROVED").reduce((a, x) => a + x.amount, 0);
  return {
    desde,
    movimientos,
    cobrado,
    devuelto,
    neto,
    pct,
    comision: Math.round((neto * pct) / 100),
    mp: porMetodo("MP"),
    transferencia: porMetodo("TRANSFER"),
  };
}
