// Bloque 8: avisos al cliente, recuperar la clave y comisión diaria. Pruebas tranqui.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { limpiar, armarLocal } from "./helpers";
import { linkAviso, enviarAvisos } from "../src/lib/avisos";
import { moverPedido } from "../src/lib/dia-service";
import { pedirRecupero, usarRecupero } from "../src/lib/clave-service";
import { liquidarDia, marcarCobrada } from "../src/lib/comision-service";
import { verifyPassword } from "../src/lib/passwords";

let L: Awaited<ReturnType<typeof armarLocal>>;
const fetchOriginal = globalThis.fetch;
let enviados: { url: string; body: unknown }[] = [];

beforeEach(async () => {
  await limpiar();
  L = await armarLocal();
  enviados = [];
  delete process.env.RESEND_API_KEY;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    enviados.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : null });
    return Response.json({ ok: true });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

const pedido = () =>
  db.order.create({ data: { restaurantId: L.restaurantId, number: 1, publicToken: "tok1", customerName: "Lu", customerPhone: "298 455-1122", total: 9000, prepMinutes: 20, status: "PREPARING" } });

test("el aviso sale del WhatsApp del local: link wa.me al teléfono del cliente con el mensaje armado", async () => {
  const o = await pedido();
  const link = linkAviso("order", { ...o, restaurant: { name: "Empanadas La Barda" } }, "READY")!;
  const u = new URL(link);
  assert.equal(u.origin + u.pathname, "https://wa.me/5492984551122");
  const texto = u.searchParams.get("text")!;
  assert.match(texto, /Empanadas La Barda/);
  assert.match(texto, /listo para retirar/);
  assert.match(texto, /\/p\/tok1/);
  assert.equal(linkAviso("order", { ...o, restaurant: { name: "X" } }, "PICKED_UP"), null);
});

test("la plataforma no manda WhatsApp: solo los mails, y sin configurar esperan", async () => {
  const o = await pedido();
  await moverPedido(L.ownerId, L.restaurantId, o.id, "READY");
  assert.equal(await db.notification.count(), 0);
  await db.notification.create({ data: { channel: "EMAIL", to: "lu@ejemplo.com", subject: "Hola", text: "x" } });
  assert.deepEqual(await enviarAvisos(), { enviados: 0, fallidos: 0, sinConfigurar: 1 });
  process.env.RESEND_API_KEY = "k";
  process.env.MAIL_FROM = "Comanda <hola@comanda.test>";
  assert.deepEqual(await enviarAvisos(), { enviados: 1, fallidos: 0, sinConfigurar: 0 });
  assert.match(enviados[0].url, /api\.resend\.com/);
  delete process.env.RESEND_API_KEY;
});

test("recuperar la clave: el link sirve una vez y cambia la clave", async () => {
  const u = await db.user.findUniqueOrThrow({ where: { id: L.ownerId } });
  const r = await pedirRecupero(u.email);
  assert.ok("token" in r && r.token);
  const mail = await db.notification.findFirstOrThrow({ where: { channel: "EMAIL" } });
  assert.equal(mail.to, u.email);
  assert.ok(mail.text.includes(r.token));
  assert.ok(!(await db.passwordReset.findFirstOrThrow()).tokenHash.includes(r.token));

  assert.ok("ok" in (await usarRecupero(r.token, "clave-nueva-larga")));
  const despues = await db.user.findUniqueOrThrow({ where: { id: u.id } });
  assert.ok(await verifyPassword("clave-nueva-larga", despues.passwordHash));
  assert.equal(despues.mustChangePassword, false);
  assert.ok("error" in (await usarRecupero(r.token, "otra-clave-larga")));
});

test("recuperar con un mail que no existe no avisa nada ni dice que no existe", async () => {
  const r = await pedirRecupero("nadie@ejemplo.com");
  assert.ok("ok" in r);
  assert.equal(await db.notification.count(), 0);
});

test("el link de recupero vence a la hora", async () => {
  const u = await db.user.findUniqueOrThrow({ where: { id: L.ownerId } });
  const ahora = new Date("2026-12-10T21:00:00Z");
  const r = await pedirRecupero(u.email, ahora);
  assert.ok("token" in r);
  assert.ok("error" in (await usarRecupero(r.token!, "clave-nueva-larga", new Date(ahora.getTime() + 61 * 60_000))));
});

test("la comisión del día se calcula sobre lo cobrado sin devoluciones, con el % del local", async () => {
  await db.restaurant.update({ where: { id: L.restaurantId }, data: { commissionPct: 5 } });
  const hoy = new Date("2026-12-10T15:00:00-03:00");
  const pago = (amount: number, status = "APPROVED", createdAt = hoy) =>
    db.payment.create({ data: { restaurantId: L.restaurantId, kind: "ORDER", refId: "x", amount, method: "MP", status, createdAt } });
  await pago(10000);
  await pago(4000);
  await pago(2000, "REFUNDED");
  await pago(7000, "APPROVED", new Date("2026-12-11T01:00:00-03:00"));
  const r = await liquidarDia("2026-12-10");
  assert.equal(r.length, 1);
  assert.equal(r[0].base, 14000);
  assert.equal(r[0].amount, 700);

  // Volver a liquidar no duplica; una cobrada no se recalcula.
  await liquidarDia("2026-12-10");
  assert.equal(await db.commissionSettlement.count(), 1);
  await marcarCobrada(r[0].id, L.adminId);
  await pago(1000);
  const otra = await liquidarDia("2026-12-10");
  assert.equal(otra[0].amount, 700);
  assert.ok(otra[0].paidAt);
});
