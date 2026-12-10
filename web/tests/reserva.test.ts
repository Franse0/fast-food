// Bloque 5: el cliente reserva una mesa. Pruebas tranqui.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { limpiar, armarLocal } from "./helpers";
import { hayLugar, crearReserva, acreditarSena, cancelarReservaCliente } from "../src/lib/reserva-service";

let L: Awaited<ReturnType<typeof armarLocal>>;
let slug: string;
const AHORA = new Date("2026-12-10T12:00:00-03:00");
const A_LAS = (h: string) => new Date(`2026-12-10T${h}:00-03:00`);
const datos = { name: "Sofía", phone: "298 400-1234" };

beforeEach(async () => {
  await limpiar();
  L = await armarLocal();
  await db.diningTable.create({ data: { restaurantId: L.restaurantId, name: "Mesa 1", seats: 4 } });
  const r = await db.restaurant.update({
    where: { id: L.restaurantId },
    data: { status: "PUBLISHED", openingHours: JSON.stringify(Array(7).fill("20:00-01:00")) },
  });
  slug = r.slug;
});

test("una mesa ocupada no se vuelve a dar en las 2 horas siguientes, y sugiere otro horario", async () => {
  const a = await crearReserva({ slug, people: 4, date: A_LAS("21:00").toISOString(), ...datos }, AHORA);
  assert.ok("reservation" in a);
  const lugar = await hayLugar(L.restaurantId, 2, A_LAS("22:00"));
  assert.equal(lugar.hay, false);
  assert.ok(lugar.sugerencias.some((s) => s.getTime() === A_LAS("23:00").getTime()));
  assert.equal((await hayLugar(L.restaurantId, 2, A_LAS("23:00"))).hay, true);
  assert.ok("error" in (await crearReserva({ slug, people: 2, date: A_LAS("22:00").toISOString(), ...datos }, AHORA)));
});

test("no se reserva en el pasado, fuera de horario, a más de 30 días ni para más gente que la mesa más grande", async () => {
  assert.ok("error" in (await crearReserva({ slug, people: 2, date: A_LAS("10:00").toISOString(), ...datos }, AHORA)));
  assert.ok("error" in (await crearReserva({ slug, people: 2, date: A_LAS("17:00").toISOString(), ...datos }, AHORA)));
  assert.ok("error" in (await crearReserva({ slug, people: 2, date: new Date("2027-02-10T21:00:00-03:00").toISOString(), ...datos }, AHORA)));
  assert.ok("error" in (await crearReserva({ slug, people: 6, date: A_LAS("21:00").toISOString(), ...datos }, AHORA)));
});

test("sin seña queda pendiente de que la confirme el local", async () => {
  const r = (await crearReserva({ slug, people: 2, date: A_LAS("21:00").toISOString(), ...datos }, AHORA)) as { reservation: { status: string; deposit: number } };
  assert.equal(r.reservation.status, "PENDING");
  assert.equal(r.reservation.deposit, 0);
});

test("con seña por persona: queda esperando la seña; al pagar pasa a pendiente sin duplicar el cobro", async () => {
  await db.restaurant.update({ where: { id: L.restaurantId }, data: { depositMode: "PER_PERSON", depositAmount: 2000 } });
  const r = (await crearReserva({ slug, people: 3, date: A_LAS("21:00").toISOString(), ...datos }, AHORA)) as { reservation: { id: string; status: string; deposit: number } };
  assert.equal(r.reservation.status, "DEPOSIT_PENDING");
  assert.equal(r.reservation.deposit, 6000);
  await acreditarSena(r.reservation.id, "MP");
  await acreditarSena(r.reservation.id, "MP");
  assert.equal((await db.reservation.findUniqueOrThrow({ where: { id: r.reservation.id } })).status, "PENDING");
  assert.equal(await db.payment.count({ where: { refId: r.reservation.id } }), 1);
});

test("si cancela el cliente, la seña queda para el local (D2)", async () => {
  await db.restaurant.update({ where: { id: L.restaurantId }, data: { depositMode: "FIXED", depositAmount: 5000 } });
  const r = (await crearReserva({ slug, people: 2, date: A_LAS("21:00").toISOString(), ...datos }, AHORA)) as { reservation: { id: string; publicToken: string } };
  await acreditarSena(r.reservation.id, "MP");
  assert.ok("ok" in (await cancelarReservaCliente(r.reservation.publicToken)));
  assert.equal((await db.reservation.findUniqueOrThrow({ where: { id: r.reservation.id } })).status, "CANCELLED");
  assert.equal((await db.payment.findFirstOrThrow({ where: { refId: r.reservation.id } })).status, "APPROVED");
});
