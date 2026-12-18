// Bloque 3: día a día del local (pedidos, reservas y caja). Pruebas tranqui.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { limpiar, armarLocal } from "./helpers";
import { moverPedido, moverReserva, cargarReservaManual, cajaAbierta, cerrarCaja, cajaCerrada } from "../src/lib/dia-service";

let L: Awaited<ReturnType<typeof armarLocal>>;
let otro: Awaited<ReturnType<typeof armarLocal>>;

async function pedidoPagado(restaurantId: string, total = 5000, number = 1) {
  const o = await db.order.create({
    data: { restaurantId, number, publicToken: `t-${restaurantId}-${number}`, customerName: "Juan", customerPhone: "298", status: "PAID", total, prepMinutes: 20, items: { create: [{ name: "Carne", price: total, qty: 1 }] } },
  });
  await db.payment.create({ data: { restaurantId, kind: "ORDER", refId: o.id, amount: total, method: "MP" } });
  return o;
}

async function reserva(restaurantId: string, status = "PENDING", deposit = 0) {
  const r = await db.reservation.create({
    data: { restaurantId, publicToken: `r-${Math.random()}`, customerName: "Lu", customerPhone: "298", people: 4, date: new Date(Date.now() + 86_400_000), status, deposit },
  });
  if (deposit) await db.payment.create({ data: { restaurantId, kind: "DEPOSIT", refId: r.id, amount: deposit, method: "MP" } });
  return r;
}

beforeEach(async () => {
  await limpiar();
  L = await armarLocal();
  otro = await armarLocal("Otro", "otro@ejemplo.com");
});

test("pedido: avanza en orden y no se saltea ni vuelve atrás", async () => {
  const o = await pedidoPagado(L.restaurantId);
  assert.ok("error" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "READY")));
  assert.ok("ok" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "PREPARING", { minutes: 30 })));
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: o.id } })).prepMinutes, 30);
  assert.ok("ok" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "READY")));
  assert.ok("error" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "PREPARING")));
  assert.ok("ok" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "PICKED_UP")));
  const historial = await db.statusChange.findMany({ where: { entityId: o.id }, orderBy: { createdAt: "asc" } });
  assert.deepEqual(historial.map((h) => h.to), ["PREPARING", "READY", "PICKED_UP"]);
  assert.ok(historial.every((h) => h.actorId === L.ownerId));
});

test("rechazar un pedido pide motivo y devuelve el pago", async () => {
  const o = await pedidoPagado(L.restaurantId);
  assert.ok("error" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "REJECTED")));
  assert.ok("ok" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "REJECTED", { reason: "Sin gas" })));
  const pago = await db.payment.findFirstOrThrow({ where: { refId: o.id } });
  assert.equal(pago.status, "REFUNDED");
});

test("un local no mueve pedidos ni reservas de otro", async () => {
  const o = await pedidoPagado(otro.restaurantId);
  assert.ok("error" in (await moverPedido(L.ownerId, L.restaurantId, o.id, "PREPARING")));
  const r = await reserva(otro.restaurantId);
  assert.ok("error" in (await moverReserva(L.ownerId, L.restaurantId, r.id, "CONFIRMED")));
});

test("confirmar reserva con mesa del local; no con mesa de otro", async () => {
  const r = await reserva(L.restaurantId);
  const ajena = await db.diningTable.create({ data: { restaurantId: otro.restaurantId, name: "M1", seats: 4 } });
  assert.ok("error" in (await moverReserva(L.ownerId, L.restaurantId, r.id, "CONFIRMED", { tableId: ajena.id })));
  const mesa = await db.diningTable.create({ data: { restaurantId: L.restaurantId, name: "M1", seats: 4 } });
  assert.ok("ok" in (await moverReserva(L.ownerId, L.restaurantId, r.id, "CONFIRMED", { tableId: mesa.id })));
  assert.equal((await db.reservation.findUniqueOrThrow({ where: { id: r.id } })).tableId, mesa.id);
});

test("seña: si el local cancela se devuelve; si no vino, queda para el local (D2)", async () => {
  const a = await reserva(L.restaurantId, "CONFIRMED", 8000);
  await moverReserva(L.ownerId, L.restaurantId, a.id, "CANCELLED", { reason: "Se cortó la luz" });
  assert.equal((await db.payment.findFirstOrThrow({ where: { refId: a.id } })).status, "REFUNDED");
  const b = await reserva(L.restaurantId, "CONFIRMED", 8000);
  await moverReserva(L.ownerId, L.restaurantId, b.id, "NO_SHOW");
  assert.equal((await db.payment.findFirstOrThrow({ where: { refId: b.id } })).status, "APPROVED");
});

test("reserva cargada a mano queda confirmada y sin seña", async () => {
  const r = await cargarReservaManual(L.ownerId, L.restaurantId, { customerName: "Pepe", customerPhone: "298 442-1187", people: 2, date: new Date(Date.now() + 3_600_000).toISOString() });
  assert.ok("id" in r);
  const res = await db.reservation.findUniqueOrThrow({ where: { id: r.id } });
  assert.equal(res.status, "CONFIRMED");
  assert.equal(res.deposit, 0);
});

test("caja abierta: cobrado menos devuelto, y la comisión sobre lo neto", async () => {
  await db.restaurant.update({ where: { id: L.restaurantId }, data: { commissionPct: 5 } });
  await pedidoPagado(L.restaurantId, 10000, 1);
  const r = await pedidoPagado(L.restaurantId, 4000, 2);
  await moverPedido(L.ownerId, L.restaurantId, r.id, "REJECTED", { reason: "x" });
  await pedidoPagado(otro.restaurantId, 99999, 1);
  const caja = await cajaAbierta(L.restaurantId);
  assert.equal(caja.cobrado, 14000);
  assert.equal(caja.devuelto, 4000);
  assert.equal(caja.neto, 10000);
  assert.equal(caja.comision, 500);
});

test("cerrar caja: guarda el cierre y la caja vuelve a empezar, aunque cambie el día", async () => {
  assert.ok("error" in (await cerrarCaja(L.ownerId, L.restaurantId)));
  const a = await pedidoPagado(L.restaurantId, 10000, 1);
  await pedidoPagado(L.restaurantId, 5000, 2);
  const c = await cerrarCaja(L.ownerId, L.restaurantId);
  assert.ok("ok" in c);
  const cierre = await db.cashClose.findFirstOrThrow({ where: { restaurantId: L.restaurantId } });
  assert.equal(cierre.neto, 15000);
  assert.equal(cierre.movimientos, 2);
  assert.equal((await cajaAbierta(L.restaurantId)).cobrado, 0);
  // Una devolución después del cierre descuenta en la caja abierta, no en la cerrada.
  await moverPedido(L.ownerId, L.restaurantId, a.id, "REJECTED", { reason: "x" });
  const abierta = await cajaAbierta(L.restaurantId);
  assert.equal(abierta.devuelto, 10000);
  assert.equal(abierta.neto, -10000);
  assert.equal((await db.cashClose.findUniqueOrThrow({ where: { id: cierre.id } })).neto, 15000);
  // El detalle del cierre muestra sus movimientos.
  const detalle = await cajaCerrada(L.restaurantId, cierre.id);
  assert.ok(detalle && detalle.movimientos.length === 2);
  assert.equal(await cajaCerrada(otro.restaurantId, cierre.id), null);
});

test("reservas sujetas a disponibilidad: no se confirma ni se carga en una mesa ocupada, chica o sin lugar", async () => {
  const mesa = await db.diningTable.create({ data: { restaurantId: L.restaurantId, name: "Mesa 1", seats: 4 } });
  const chica = await db.diningTable.create({ data: { restaurantId: L.restaurantId, name: "Mesa 2", seats: 2 } });
  const a = await reserva(L.restaurantId);
  const b = await db.reservation.create({
    data: { restaurantId: L.restaurantId, publicToken: "r-b", customerName: "Ana", customerPhone: "298", people: 4, date: new Date(a.date.getTime() + 3_600_000), status: "PENDING" },
  });
  assert.ok("ok" in (await moverReserva(L.ownerId, L.restaurantId, a.id, "CONFIRMED", { tableId: mesa.id })));
  // Una hora después la mesa 1 sigue ocupada (cada reserva dura 2 h); la 2 es chica para 4.
  assert.ok("error" in (await moverReserva(L.ownerId, L.restaurantId, b.id, "CONFIRMED", { tableId: mesa.id })));
  assert.ok("error" in (await moverReserva(L.ownerId, L.restaurantId, b.id, "CONFIRMED", { tableId: chica.id })));
  // A mano: en la mesa ocupada no; sin elegir mesa, sólo si hay alguna libre que le sirva.
  const datos = { customerName: "Pepe", customerPhone: "298 442-1187", people: 4, date: new Date(a.date.getTime() + 30 * 60_000).toISOString() };
  assert.ok("error" in (await cargarReservaManual(L.ownerId, L.restaurantId, { ...datos, tableId: mesa.id })));
  assert.ok("error" in (await cargarReservaManual(L.ownerId, L.restaurantId, datos)));
  assert.ok("ok" in (await cargarReservaManual(L.ownerId, L.restaurantId, { ...datos, people: 2 })));
  // Tres horas después ya está libre.
  assert.ok("ok" in (await cargarReservaManual(L.ownerId, L.restaurantId, { ...datos, date: new Date(a.date.getTime() + 3 * 3_600_000).toISOString(), tableId: mesa.id })));
});
