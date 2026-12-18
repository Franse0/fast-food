// Bloque 4: el cliente pide para retirar. Pruebas tranqui.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { limpiar, armarLocal } from "./helpers";
import { estaAbierto, crearPedido, acreditarPago } from "../src/lib/pedido-service";

let L: Awaited<ReturnType<typeof armarLocal>>;
let slug: string;
let carne: string;
let agua: string;

// Jueves 10/12/2026 a las 21:00 en Argentina.
const JUEVES_21 = new Date("2026-12-10T21:00:00-03:00");
const TODOS_LOS_DIAS = Array(7).fill("11:00-00:30");

beforeEach(async () => {
  await limpiar();
  L = await armarLocal();
  const cat = await db.category.create({ data: { restaurantId: L.restaurantId, name: "Empanadas" } });
  carne = (await db.product.create({ data: { restaurantId: L.restaurantId, categoryId: cat.id, name: "Carne", price: 1400 } })).id;
  agua = (await db.product.create({ data: { restaurantId: L.restaurantId, categoryId: cat.id, name: "Agua", price: 900, inStock: false } })).id;
  const r = await db.restaurant.update({ where: { id: L.restaurantId }, data: { status: "PUBLISHED", openingHours: JSON.stringify(TODOS_LOS_DIAS) } });
  slug = r.slug;
});

const datos = { name: "Juli", phone: "298 455-1122" };

test("abierto ahora: respeta el día y los horarios que pasan la medianoche", () => {
  const h = JSON.stringify(["", "", "", "20:00-01:00", "", "", ""]); // solo jueves
  assert.equal(estaAbierto(h, JUEVES_21), true);
  assert.equal(estaAbierto(h, new Date("2026-12-11T00:30:00-03:00")), true); // viernes 00:30, sigue el turno del jueves
  assert.equal(estaAbierto(h, new Date("2026-12-10T19:00:00-03:00")), false);
  assert.equal(estaAbierto(h, new Date("2026-12-11T21:00:00-03:00")), false); // viernes
});

test("el precio lo pone el servidor y el número es correlativo", async () => {
  const a = await crearPedido({ slug, items: [{ productId: carne, qty: 3 }], ...datos }, JUEVES_21);
  const b = await crearPedido({ slug, items: [{ productId: carne, qty: 1, notes: "sin comino" }], ...datos }, JUEVES_21);
  assert.ok("order" in a && "order" in b);
  assert.equal(a.order.total, 4200);
  assert.equal(a.order.status, "PENDING_PAYMENT");
  assert.equal(b.order.number, a.order.number + 1);
  assert.ok(a.order.publicToken.length >= 20);
});

test("no se puede pedir sin stock, de otro local, fuera de horario o con pedidos en pausa", async () => {
  assert.ok("error" in (await crearPedido({ slug, items: [{ productId: agua, qty: 1 }], ...datos }, JUEVES_21)));
  const otro = await armarLocal("Otro", "otro@ejemplo.com");
  const cat = await db.category.create({ data: { restaurantId: otro.restaurantId, name: "X" } });
  const ajeno = await db.product.create({ data: { restaurantId: otro.restaurantId, categoryId: cat.id, name: "Ajeno", price: 1 } });
  assert.ok("error" in (await crearPedido({ slug, items: [{ productId: ajeno.id, qty: 1 }], ...datos }, JUEVES_21)));
  assert.ok("error" in (await crearPedido({ slug, items: [{ productId: carne, qty: 1 }], ...datos }, new Date("2026-12-10T05:00:00-03:00"))));
  await db.restaurant.update({ where: { id: L.restaurantId }, data: { ordersOpen: false } });
  assert.ok("error" in (await crearPedido({ slug, items: [{ productId: carne, qty: 1 }], ...datos }, JUEVES_21)));
});

test("pide nombre y teléfono, y al menos un producto", async () => {
  assert.ok("error" in (await crearPedido({ slug, items: [{ productId: carne, qty: 1 }], name: "", phone: "298 455-1122" }, JUEVES_21)));
  assert.ok("error" in (await crearPedido({ slug, items: [], ...datos }, JUEVES_21)));
});

test("pago: si falla se puede reintentar, y acreditar dos veces no duplica", async () => {
  const r = (await crearPedido({ slug, items: [{ productId: carne, qty: 2 }], ...datos }, JUEVES_21)) as { order: { id: string } };
  await acreditarPago(r.order.id, { aprobado: false, method: "MP" });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: r.order.id } })).status, "PAYMENT_FAILED");
  await acreditarPago(r.order.id, { aprobado: true, method: "MP" });
  await acreditarPago(r.order.id, { aprobado: true, method: "MP" });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: r.order.id } })).status, "PAID");
  const pagos = await db.payment.findMany({ where: { refId: r.order.id } });
  assert.equal(pagos.length, 1);
  assert.equal(pagos[0].amount, 2800);
});

test("un producto en solo lectura se ve en la carta pero no se puede pedir", async () => {
  await db.product.update({ where: { id: carne }, data: { soloLectura: true } });
  const r = await crearPedido({ slug, items: [{ productId: carne, qty: 1 }], ...datos }, JUEVES_21);
  assert.ok("error" in r && r.error.includes("Carne"));
});

test("variantes: el pedido toma el precio de la variante elegida y la nombra", async () => {
  const cat = await db.category.findFirstOrThrow({ where: { restaurantId: L.restaurantId } });
  const variants = JSON.stringify({ ejes: ["Tamaño"], items: [{ valores: ["Mediana"], precio: 18000 }, { valores: ["Grande"], precio: 23000 }, { valores: ["Chica"], precio: 9000, soloLectura: true }] });
  const pizza = (await db.product.create({ data: { restaurantId: L.restaurantId, categoryId: cat.id, name: "Muzza", price: 18000, variants } })).id;

  const ok = await crearPedido({ slug, items: [{ productId: pizza, variante: ["Grande"], qty: 2 }, { productId: pizza, variante: ["Mediana"], qty: 1 }], ...datos }, JUEVES_21);
  assert.ok("order" in ok);
  const items = await db.orderItem.findMany({ where: { orderId: ok.order.id }, orderBy: { price: "desc" } });
  assert.deepEqual(items.map((i) => [i.name, i.price, i.qty]), [["Muzza · Grande", 23000, 2], ["Muzza · Mediana", 18000, 1]]);
  assert.equal(ok.order.total, 23000 * 2 + 18000);

  const sinElegir = await crearPedido({ slug, items: [{ productId: pizza, qty: 1 }], ...datos }, JUEVES_21);
  assert.ok("error" in sinElegir && sinElegir.error.includes("Muzza"));
  const soloVer = await crearPedido({ slug, items: [{ productId: pizza, variante: ["Chica"], qty: 1 }], ...datos }, JUEVES_21);
  assert.ok("error" in soloVer);
  const noExiste = await crearPedido({ slug, items: [{ productId: pizza, variante: ["Gigante"], qty: 1 }], ...datos }, JUEVES_21);
  assert.ok("error" in noExiste);
  // A un producto sin variantes no se le puede mandar una.
  const deMas = await crearPedido({ slug, items: [{ productId: carne, variante: ["Grande"], qty: 1 }], ...datos }, JUEVES_21);
  assert.ok("error" in deMas);
});
