// Bloque 7: vencimientos automáticos de pedidos y reservas. Pruebas tranqui.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { limpiar, armarLocal } from "./helpers";
import { correrVencimientos } from "../src/lib/vencimientos";

let L: Awaited<ReturnType<typeof armarLocal>>;
const AHORA = new Date("2026-12-10T21:00:00-03:00");
const MIN = 60_000;
let n = 0;

beforeEach(async () => {
  await limpiar();
  L = await armarLocal();
});

const reserva = async (status: string, minutosHasta: number, deposit = 0) => {
  const r = await db.reservation.create({
    data: { restaurantId: L.restaurantId, publicToken: `r${n++}`, customerName: "Lu", customerPhone: "298 455-1122", people: 2, status, deposit, date: new Date(AHORA.getTime() + minutosHasta * MIN), createdAt: new Date(AHORA.getTime() - 120 * MIN) },
  });
  if (deposit && status !== "DEPOSIT_PENDING") await db.payment.create({ data: { restaurantId: L.restaurantId, kind: "DEPOSIT", refId: r.id, amount: deposit, method: "MP" } });
  return r;
};
const estado = async (id: string) => (await db.reservation.findUniqueOrThrow({ where: { id } })).status;

test("pendiente que el local no contestó hasta la hora: se rechaza sola y se devuelve la seña", async () => {
  const vieja = await reserva("PENDING", -5, 4000);
  const futura = await reserva("PENDING", 60);
  await correrVencimientos(AHORA);
  assert.equal(await estado(vieja.id), "REJECTED");
  assert.equal((await db.payment.findFirstOrThrow({ where: { refId: vieja.id } })).status, "REFUNDED");
  assert.equal(await estado(futura.id), "PENDING");
  const h = await db.statusChange.findFirstOrThrow({ where: { entityId: vieja.id } });
  assert.equal(h.actorId, null);
});

test("seña sin pagar después de 30 minutos: se cancela la reserva", async () => {
  const r = await reserva("DEPOSIT_PENDING", 600, 4000);
  await correrVencimientos(AHORA);
  assert.equal(await estado(r.id), "CANCELLED");
});

test("confirmada y pasada la tolerancia sin marcar llegó: no vino (la seña queda)", async () => {
  const tarde = await reserva("CONFIRMED", -40, 4000);
  const enTolerancia = await reserva("CONFIRMED", -10);
  await correrVencimientos(AHORA);
  assert.equal(await estado(tarde.id), "NO_SHOW");
  assert.equal((await db.payment.findFirstOrThrow({ where: { refId: tarde.id } })).status, "APPROVED");
  assert.equal(await estado(enTolerancia.id), "CONFIRMED");
});

test("pedido sin pagar después de una hora: pago fallido", async () => {
  const o = await db.order.create({
    data: { restaurantId: L.restaurantId, number: 1, publicToken: "p1", customerName: "Juan", customerPhone: "298 455-1122", total: 1000, prepMinutes: 20, createdAt: new Date(AHORA.getTime() - 61 * MIN) },
  });
  await correrVencimientos(AHORA);
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status, "PAYMENT_FAILED");
});
