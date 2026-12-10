// Bloque 1: panel de administrador. Pruebas tranqui de las reglas de negocio.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import {
  crearLocal,
  cambiarEstadoLocal,
  cambiarUsuarioActivo,
  resetearClave,
  comisionEfectiva,
  guardarComisionGeneral,
} from "../src/lib/admin-service";

let adminId: string;

beforeEach(async () => {
  await db.activityLog.deleteMany();
  await db.session.deleteMany();
  await db.restaurant.deleteMany();
  await db.platformSetting.deleteMany();
  await db.user.deleteMany();
  const admin = await db.user.create({
    data: { email: "fran@ejemplo.com", name: "Fran", role: "ADMIN", passwordHash: "x" },
  });
  adminId = admin.id;
});

const datosLocal = {
  name: "Lomitos Don Tito",
  address: "Tucumán 1234",
  phone: "2984 555 111",
  ownerName: "Tito Pérez",
  ownerEmail: "Tito@Ejemplo.com",
};

test("crear un local crea su dueño con clave temporal y deja registro", async () => {
  const r = await crearLocal(adminId, datosLocal);
  assert.ok("restaurant" in r, "debería crear el local");
  assert.equal(r.restaurant.status, "DRAFT");
  assert.equal(r.restaurant.slug, "lomitos-don-tito");
  assert.ok(r.tempPassword.length >= 8);
  const owner = await db.user.findUniqueOrThrow({ where: { id: r.restaurant.ownerId } });
  assert.equal(owner.role, "OWNER");
  assert.equal(owner.email, "tito@ejemplo.com");
  const acciones = (await db.activityLog.findMany()).map((a) => a.action).sort();
  assert.deepEqual(acciones, ["crear_local", "crear_usuario"]);
});

test("no se crea un local si el email del dueño ya existe", async () => {
  await crearLocal(adminId, datosLocal);
  const r = await crearLocal(adminId, { ...datosLocal, name: "Otro local" });
  assert.ok("error" in r);
  assert.equal(await db.restaurant.count(), 1);
});

test("pausar un local pide motivo y lo guarda; al reanudar se borra", async () => {
  const { restaurant } = (await crearLocal(adminId, datosLocal)) as { restaurant: { id: string } };
  const sinMotivo = await cambiarEstadoLocal(adminId, restaurant.id, "PAUSED", "  ");
  assert.ok("error" in sinMotivo);
  await cambiarEstadoLocal(adminId, restaurant.id, "PAUSED", "Debe la comisión");
  let r = await db.restaurant.findUniqueOrThrow({ where: { id: restaurant.id } });
  assert.equal(r.status, "PAUSED");
  assert.equal(r.pauseReason, "Debe la comisión");
  await cambiarEstadoLocal(adminId, restaurant.id, "PUBLISHED");
  r = await db.restaurant.findUniqueOrThrow({ where: { id: restaurant.id } });
  assert.equal(r.status, "PUBLISHED");
  assert.equal(r.pauseReason, null);
});

test("publicar pide dirección, teléfono y dueño activo", async () => {
  const { restaurant } = (await crearLocal(adminId, { ...datosLocal, address: "" })) as {
    restaurant: { id: string; ownerId: string };
  };
  assert.ok("error" in (await cambiarEstadoLocal(adminId, restaurant.id, "PUBLISHED")));
  await db.restaurant.update({ where: { id: restaurant.id }, data: { address: "Tucumán 1234" } });
  await db.user.update({ where: { id: restaurant.ownerId }, data: { active: false } });
  assert.ok("error" in (await cambiarEstadoLocal(adminId, restaurant.id, "PUBLISHED")));
  await db.user.update({ where: { id: restaurant.ownerId }, data: { active: true } });
  assert.ok("ok" in (await cambiarEstadoLocal(adminId, restaurant.id, "PUBLISHED")));
});

test("bloquear un usuario le cierra las sesiones; un admin no se bloquea a sí mismo", async () => {
  const { restaurant } = (await crearLocal(adminId, datosLocal)) as { restaurant: { ownerId: string } };
  await db.session.create({
    data: { id: "tok", userId: restaurant.ownerId, expiresAt: new Date(Date.now() + 60_000) },
  });
  await cambiarUsuarioActivo(adminId, restaurant.ownerId, false);
  assert.equal(await db.session.count(), 0);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: restaurant.ownerId } })).active, false);
  assert.ok("error" in (await cambiarUsuarioActivo(adminId, adminId, false)));
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: adminId } })).active, true);
});

test("resetear clave sirve para dueños y no para administradores", async () => {
  const { restaurant } = (await crearLocal(adminId, datosLocal)) as { restaurant: { ownerId: string } };
  const r = await resetearClave(adminId, restaurant.ownerId);
  assert.ok("tempPassword" in r);
  assert.ok("error" in (await resetearClave(adminId, adminId)));
});

test("la comisión del local es la propia o, si no tiene, la general", async () => {
  const { restaurant } = (await crearLocal(adminId, datosLocal)) as { restaurant: { id: string } };
  assert.equal(await comisionEfectiva(restaurant.id), null);
  await guardarComisionGeneral(adminId, 6);
  assert.equal(await comisionEfectiva(restaurant.id), 6);
  await db.restaurant.update({ where: { id: restaurant.id }, data: { commissionPct: 4.5 } });
  assert.equal(await comisionEfectiva(restaurant.id), 4.5);
  assert.ok("error" in (await guardarComisionGeneral(adminId, 120)));
});
