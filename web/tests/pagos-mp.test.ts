// Bloque 8: Mercado Pago de verdad (con fetch simulado: nunca se llama a la API real). Pruebas tranqui.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { db } from "../src/lib/db";
import { limpiar, armarLocal } from "./helpers";
import { cifrar, descifrar } from "../src/lib/cifrado";
import * as MP from "../src/lib/mercadopago";
import { devolverPagos } from "../src/lib/pagos";

process.env.CLAVE_CIFRADO = Buffer.alloc(32, 7).toString("base64");
process.env.MP_CLIENT_ID = "123";
process.env.MP_CLIENT_SECRET = "secreto-app";
process.env.APP_URL = "https://comanda.test";

type Llamada = { url: string; method: string; headers: Record<string, string>; body: unknown };
let llamadas: Llamada[] = [];
let respuestas: Record<string, unknown> = {};
const fetchOriginal = globalThis.fetch;

let L: Awaited<ReturnType<typeof armarLocal>>;

beforeEach(async () => {
  await limpiar();
  L = await armarLocal();
  llamadas = [];
  respuestas = {};
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    llamadas.push({ url, method, headers: (init?.headers ?? {}) as Record<string, string>, body: init?.body ? JSON.parse(String(init.body)) : null });
    const clave = Object.keys(respuestas).find((k) => `${method} ${url}`.includes(k));
    if (!clave) return new Response("{}", { status: 404 });
    return Response.json(respuestas[clave]);
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = fetchOriginal;
});

const conectar = async () => {
  respuestas["POST https://api.mercadopago.com/oauth/token"] = { access_token: "APP_USR-local", refresh_token: "TG-r", user_id: 777, expires_in: 15_552_000 };
  return MP.conectarMP(L.restaurantId, "codigo-de-mp");
};

const pedido = (total = 9000) =>
  db.order.create({ data: { restaurantId: L.restaurantId, number: 1, publicToken: "tok1", customerName: "Lu", customerPhone: "298 455-1122", total, prepMinutes: 20 } });

test("el cifrado vuelve al texto original y no se descifra con los datos de otro local", () => {
  const c = cifrar("APP_USR-secreto", "local:a");
  assert.ok(!c.includes("APP_USR"));
  assert.equal(descifrar(c, "local:a"), "APP_USR-secreto");
  assert.throws(() => descifrar(c, "local:b"));
});

test("conectar Mercado Pago guarda los tokens cifrados y la cuenta del local", async () => {
  const r = await conectar();
  assert.ok(!("error" in r));
  const local = await db.restaurant.findUniqueOrThrow({ where: { id: L.restaurantId } });
  assert.equal(local.mpUserId, "777");
  assert.ok(local.mpAccessToken && !local.mpAccessToken.includes("APP_USR"));
  assert.equal(local.payoutMethod, "MP");
  const pedidoToken = llamadas[0].body as Record<string, string>;
  assert.equal(pedidoToken.grant_type, "authorization_code");
  assert.equal(pedidoToken.code, "codigo-de-mp");
});

test("el link para conectar lleva un estado firmado que no se puede falsificar", () => {
  const url = new URL(MP.urlConectar(L.restaurantId));
  const state = url.searchParams.get("state")!;
  assert.equal(MP.leerEstado(state), L.restaurantId);
  assert.equal(MP.leerEstado(state.replace(/.$/, (c) => (c === "a" ? "b" : "a"))), null);
  assert.equal(MP.leerEstado("otro-local.123.firma"), null);
});

test("la preferencia se crea con el token del local, sin comisión de plataforma, y apunta al aviso", async () => {
  await conectar();
  const o = await pedido();
  respuestas["POST https://api.mercadopago.com/checkout/preferences"] = { id: "pref1", init_point: "https://mp.test/pagar" };
  const url = await MP.crearPreferencia({ restaurantId: L.restaurantId, ref: `order:${o.id}`, titulo: "Pedido #1", monto: 9000, volver: "/p/tok1" });
  assert.equal(url, "https://mp.test/pagar");
  const ll = llamadas.find((l) => l.url.endsWith("/checkout/preferences"))!;
  assert.equal(ll.headers.Authorization, "Bearer APP_USR-local");
  const b = ll.body as Record<string, unknown>;
  assert.equal(b.external_reference, `order:${o.id}`);
  assert.equal(b.marketplace_fee, undefined);
  assert.match(String(b.notification_url), new RegExp(`/api/mp/aviso\\?local=${L.restaurantId}`));
});

test("el aviso de un pago aprobado acredita el pedido una sola vez", async () => {
  await conectar();
  const o = await pedido();
  respuestas["GET https://api.mercadopago.com/v1/payments/555"] = { id: 555, status: "approved", external_reference: `order:${o.id}`, transaction_amount: 9000 };
  await MP.procesarAviso(L.restaurantId, { tipo: "payment", id: "555" });
  await MP.procesarAviso(L.restaurantId, { tipo: "payment", id: "555" });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status, "PAID");
  const pagos = await db.payment.findMany({ where: { refId: o.id } });
  assert.equal(pagos.length, 1);
  assert.equal(pagos[0].providerId, "555");
});

test("un pago rechazado deja el pedido en pago fallido", async () => {
  await conectar();
  const o = await pedido();
  respuestas["GET https://api.mercadopago.com/v1/payments/556"] = { id: 556, status: "rejected", external_reference: `order:${o.id}`, transaction_amount: 9000 };
  await MP.procesarAviso(L.restaurantId, { tipo: "payment", id: "556" });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status, "PAYMENT_FAILED");
});

test("un aviso con un pedido de otro local o con otro monto no acredita nada", async () => {
  await conectar();
  const otro = await armarLocal("Pizzería Otra", "otra@ejemplo.com");
  const o = await db.order.create({ data: { restaurantId: otro.restaurantId, number: 1, publicToken: "tok2", customerName: "Lu", customerPhone: "298 455-1122", total: 9000, prepMinutes: 20 } });
  respuestas["GET https://api.mercadopago.com/v1/payments/557"] = { id: 557, status: "approved", external_reference: `order:${o.id}`, transaction_amount: 9000 };
  await MP.procesarAviso(L.restaurantId, { tipo: "payment", id: "557" });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: o.id } })).status, "PENDING_PAYMENT");

  const mio = await pedido(9000);
  respuestas["GET https://api.mercadopago.com/v1/payments/558"] = { id: 558, status: "approved", external_reference: `order:${mio.id}`, transaction_amount: 10 };
  await MP.procesarAviso(L.restaurantId, { tipo: "payment", id: "558" });
  assert.equal((await db.order.findUniqueOrThrow({ where: { id: mio.id } })).status, "PENDING_PAYMENT");
});

test("la firma del aviso: vale la de Mercado Pago, no una cambiada ni una vieja", () => {
  const ahora = Date.parse("2026-12-10T21:00:00Z");
  const ts = String(Math.floor(ahora / 1000));
  const v1 = createHmac("sha256", "clave-aviso").update(`id:555;request-id:req-1;ts:${ts};`).digest("hex");
  const base = { secreto: "clave-aviso", requestId: "req-1", dataId: "555", ahora };
  assert.equal(MP.verificarFirma({ ...base, firma: `ts=${ts},v1=${v1}` }), "ok");
  assert.equal(MP.verificarFirma({ ...base, firma: `ts=${ts},v1=${v1}`, dataId: "556" }), "firma_mal");
  assert.equal(MP.verificarFirma({ ...base, firma: "" }), "sin_firma");
  assert.equal(MP.verificarFirma({ ...base, firma: `ts=${ts},v1=${v1}`, ahora: ahora + 2 * 3_600_000 }), "vieja");
});

test("devolver un pago de Mercado Pago llama a la devolución y lo marca devuelto", async () => {
  await conectar();
  const o = await pedido();
  await db.payment.create({ data: { restaurantId: L.restaurantId, kind: "ORDER", refId: o.id, amount: 9000, method: "MP", providerId: "555" } });
  respuestas["POST https://api.mercadopago.com/v1/payments/555/refunds"] = { id: 1, status: "approved" };
  await devolverPagos(o.id);
  const ll = llamadas.find((l) => l.url.endsWith("/v1/payments/555/refunds"))!;
  assert.ok(ll.headers["X-Idempotency-Key"]);
  assert.equal((await db.payment.findFirstOrThrow({ where: { refId: o.id } })).status, "REFUNDED");
});

test("la cuota mensual cobrada por débito automático extiende la suscripción", async () => {
  await conectar();
  const cliente = await db.user.create({ data: { email: "lu@ejemplo.com", name: "Lu", role: "CUSTOMER", passwordHash: "x" } });
  const fin = new Date("2026-12-12T12:00:00Z");
  const m = await db.membership.create({ data: { restaurantId: L.restaurantId, userId: cliente.id, code: "ABC123", price: 5000, status: "ACTIVE", periodEnd: fin, mpPreapprovalId: "pre1" } });
  respuestas["GET https://api.mercadopago.com/authorized_payments/900"] = { id: 900, preapproval_id: "pre1", payment: { id: 901, status: "approved" }, transaction_amount: 5000 };
  await MP.procesarAviso(L.restaurantId, { tipo: "subscription_authorized_payment", id: "900" });
  await MP.procesarAviso(L.restaurantId, { tipo: "subscription_authorized_payment", id: "900" });
  const despues = await db.membership.findUniqueOrThrow({ where: { id: m.id } });
  assert.ok(despues.periodEnd!.getTime() > fin.getTime() + 25 * 86_400_000);
  assert.equal(await db.payment.count({ where: { refId: m.id } }), 1);
});
