// Bloque 6: hacerse socio. Pruebas tranqui.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { limpiar, armarLocal } from "./helpers";
import { crearCuentaCliente, suscribirse, acreditarSuscripcion, validarSocio, registrarUso, cancelarSuscripcion, renovarSuscripciones } from "../src/lib/socio-service";

let L: Awaited<ReturnType<typeof armarLocal>>;
let slug: string;
let cliente: string;
const AHORA = new Date("2026-12-10T12:00:00-03:00");
const DIA = 86_400_000;

beforeEach(async () => {
  await limpiar();
  L = await armarLocal();
  const r = await db.restaurant.update({ where: { id: L.restaurantId }, data: { status: "PUBLISHED", clubEnabled: true, clubPrice: 5000 } });
  slug = r.slug;
  const c = (await crearCuentaCliente({ name: "Julieta", email: "Juli@Ejemplo.com", phone: "298 455-1122", password: "una-clave-larga" })) as { user: { id: string } };
  cliente = c.user.id;
});

async function socioActivo() {
  const s = (await suscribirse(cliente, slug)) as { membership: { id: string; code: string } };
  await acreditarSuscripcion(s.membership.id, "MP", AHORA);
  return s.membership;
}

test("cuenta de cliente: email único y clave de 8 o más", async () => {
  assert.ok("error" in (await crearCuentaCliente({ name: "Otra", email: "juli@ejemplo.com", phone: "298 1111111", password: "una-clave-larga" })));
  assert.ok("error" in (await crearCuentaCliente({ name: "Otra", email: "otra@ejemplo.com", phone: "298 1111111", password: "corta" })));
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: cliente } })).role, "CUSTOMER");
});

test("suscribirse: al pagar queda activo un mes, con código y cobro; no se duplica", async () => {
  const m = await socioActivo();
  const s = await db.membership.findUniqueOrThrow({ where: { id: m.id } });
  assert.equal(s.status, "ACTIVE");
  assert.equal(s.periodEnd!.getTime(), AHORA.getTime() + 30 * DIA);
  assert.match(s.code, /^[A-Z2-9]{6}$/);
  assert.equal(await db.payment.count({ where: { refId: m.id, kind: "SUBSCRIPTION", amount: 5000 } }), 1);
  await acreditarSuscripcion(m.id, "MP", AHORA);
  assert.equal(await db.payment.count({ where: { refId: m.id } }), 1);
  assert.ok("error" in (await suscribirse(cliente, slug)));
});

test("sin club activo no se puede suscribir", async () => {
  await db.restaurant.update({ where: { id: L.restaurantId }, data: { clubEnabled: false } });
  assert.ok("error" in (await suscribirse(cliente, slug)));
});

test("validar socio: solo en su local y si está vigente", async () => {
  const m = await socioActivo();
  const ok = await validarSocio(L.restaurantId, m.code.toLowerCase(), AHORA);
  assert.ok("socio" in ok && ok.vigente);
  const otro = await armarLocal("Otro", "otro@ejemplo.com");
  assert.ok("error" in (await validarSocio(otro.restaurantId, m.code, AHORA)));
  const vencido = await validarSocio(L.restaurantId, m.code, new Date(AHORA.getTime() + 31 * DIA));
  assert.ok("socio" in vencido && !vencido.vigente);
});

test("registrar uso de beneficio guarda quién; no con beneficio de otro local", async () => {
  const m = await socioActivo();
  const b = await db.benefit.create({ data: { restaurantId: L.restaurantId, title: "10 %" } });
  const otro = await armarLocal("Otro", "otro@ejemplo.com");
  const ajeno = await db.benefit.create({ data: { restaurantId: otro.restaurantId, title: "Gratis" } });
  assert.ok("ok" in (await registrarUso(L.ownerId, L.restaurantId, m.code, b.id, AHORA)));
  assert.ok("error" in (await registrarUso(L.ownerId, L.restaurantId, m.code, ajeno.id, AHORA)));
  const usos = await db.benefitUse.findMany();
  assert.equal(usos.length, 1);
  assert.equal(usos[0].actorId, L.ownerId);
});

test("renovación: se cobra y extiende; si canceló, vence al terminar el mes", async () => {
  const m = await socioActivo();
  const mesDespues = new Date(AHORA.getTime() + 30 * DIA + 1000);
  await renovarSuscripciones(mesDespues);
  let s = await db.membership.findUniqueOrThrow({ where: { id: m.id } });
  assert.equal(s.status, "ACTIVE");
  assert.equal(s.periodEnd!.getTime(), AHORA.getTime() + 60 * DIA);
  assert.equal(await db.payment.count({ where: { refId: m.id } }), 2);
  assert.ok("ok" in (await cancelarSuscripcion(cliente, m.id)));
  assert.equal((await validarSocio(L.restaurantId, m.code, mesDespues) as { vigente: boolean }).vigente, true);
  await renovarSuscripciones(new Date(AHORA.getTime() + 60 * DIA + 1000));
  s = await db.membership.findUniqueOrThrow({ where: { id: m.id } });
  assert.equal(s.status, "EXPIRED");
  assert.equal(await db.payment.count({ where: { refId: m.id } }), 2);
});
