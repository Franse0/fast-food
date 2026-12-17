// Bloque 2: alta del local (lo que arma el dueño). Pruebas tranqui.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { crearLocal } from "../src/lib/admin-service";
import {
  cambiarClaveInicial,
  crearCategoria,
  guardarProducto,
  cambiarStock,
  subirPrecios,
  moverEnCarta,
  guardarHorarios,
  guardarMesa,
  guardarSena,
  guardarCobro,
  guardarClub,
  sumarEmpleado,
  pasosParaPublicar,
  publicarLocal,
} from "../src/lib/local-service";

let actor: string;
let local: string;
let otroLocal: string;

beforeEach(async () => {
  for (const t of ["activityLog", "session", "benefit", "diningTable", "product", "category", "restaurantStaff", "restaurant", "platformSetting", "user"] as const) {
    // @ts-expect-error deleteMany existe en todos los modelos
    await db[t].deleteMany();
  }
  const admin = await db.user.create({ data: { email: "fran@ejemplo.com", name: "Fran", role: "ADMIN", passwordHash: "x" } });
  const a = (await crearLocal(admin.id, { name: "Empanadas La Barda", address: "Mitre 10", phone: "298 1", ownerName: "Ana", ownerEmail: "ana@ejemplo.com" })) as { restaurant: { id: string; ownerId: string } };
  const b = (await crearLocal(admin.id, { name: "Otro", address: "x", phone: "1", ownerName: "Beto", ownerEmail: "beto@ejemplo.com" })) as { restaurant: { id: string } };
  actor = a.restaurant.ownerId;
  local = a.restaurant.id;
  otroLocal = b.restaurant.id;
});

test("el dueño entra con clave temporal y tiene que cambiarla", async () => {
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: actor } })).mustChangePassword, true);
  assert.ok("error" in (await cambiarClaveInicial(actor, "corta")));
  assert.ok("ok" in (await cambiarClaveInicial(actor, "una-clave-larga")));
  assert.equal((await db.user.findUniqueOrThrow({ where: { id: actor } })).mustChangePassword, false);
});

test("carta: categoría y producto con precio entero; no se toca la carta de otro local", async () => {
  const cat = (await crearCategoria(actor, local, "Empanadas")) as { id: string };
  assert.ok("error" in (await guardarProducto(actor, local, { categoryId: cat.id, name: "Carne", price: -5 })));
  const prod = (await guardarProducto(actor, local, { categoryId: cat.id, name: "Carne", price: 1200, tags: "picante" })) as { id: string };
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: prod.id } })).price, 1200);
  // Desde otro local no se puede cambiar ni usar su categoría.
  assert.ok("error" in (await cambiarStock(actor, otroLocal, prod.id, false)));
  assert.ok("error" in (await guardarProducto(actor, otroLocal, { categoryId: cat.id, name: "X", price: 10 })));
  await cambiarStock(actor, local, prod.id, false);
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: prod.id } })).inStock, false);
});

test("subir precios en lote redondea a $10", async () => {
  const cat = (await crearCategoria(actor, local, "Empanadas")) as { id: string };
  const p = (await guardarProducto(actor, local, { categoryId: cat.id, name: "Carne", price: 1234 })) as { id: string };
  await subirPrecios(actor, local, 10);
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: p.id } })).price, 1360);
  assert.ok("error" in (await subirPrecios(actor, local, 0)));
});

test("ordenar la carta: sube y baja productos y categorías, solo del propio local", async () => {
  const empanadas = (await crearCategoria(actor, local, "Empanadas")) as { id: string };
  const bebidas = (await crearCategoria(actor, local, "Bebidas")) as { id: string };
  const carne = (await guardarProducto(actor, local, { categoryId: empanadas.id, name: "Carne", price: 1000 })) as { id: string };
  const pollo = (await guardarProducto(actor, local, { categoryId: empanadas.id, name: "Pollo", price: 1000 })) as { id: string };
  const orden = async () => (await db.product.findMany({ where: { categoryId: empanadas.id }, orderBy: { position: "asc" } })).map((p) => p.name);

  await moverEnCarta(actor, local, "producto", pollo.id, "arriba");
  assert.deepEqual(await orden(), ["Pollo", "Carne"]);
  // En la punta no se mueve.
  assert.ok("ok" in (await moverEnCarta(actor, local, "producto", pollo.id, "arriba")));
  assert.deepEqual(await orden(), ["Pollo", "Carne"]);

  await moverEnCarta(actor, local, "categoria", bebidas.id, "arriba");
  const cats = await db.category.findMany({ where: { restaurantId: local }, orderBy: { position: "asc" } });
  assert.deepEqual(cats.map((c) => c.name), ["Bebidas", "Empanadas"]);

  assert.ok("error" in (await moverEnCarta(actor, otroLocal, "producto", carne.id, "abajo")));
  assert.ok("error" in (await moverEnCarta(actor, otroLocal, "categoria", empanadas.id, "abajo")));
});

test("horarios: 7 días con formato HH:MM-HH:MM o vacío", async () => {
  assert.ok("error" in (await guardarHorarios(actor, local, ["20:00-24:00"])));
  assert.ok("error" in (await guardarHorarios(actor, local, ["8 a 12", "", "", "", "", "", ""])));
  assert.ok("ok" in (await guardarHorarios(actor, local, ["", "20:00-00:00", "20:00-00:00", "", "", "", "12:00-15:00"])));
});

test("mesas y seña: capacidad razonable y monto si pide seña", async () => {
  assert.ok("error" in (await guardarMesa(actor, local, { name: "Mesa 1", seats: 0 })));
  assert.ok("ok" in (await guardarMesa(actor, local, { name: "Mesa 1", seats: 4, sector: "Salón" })));
  assert.ok("error" in (await guardarSena(actor, local, { mode: "PER_PERSON", amount: 0 })));
  assert.ok("ok" in (await guardarSena(actor, local, { mode: "PER_PERSON", amount: 2000 })));
  assert.ok("ok" in (await guardarSena(actor, local, { mode: "NONE" })));
  assert.equal((await db.restaurant.findUniqueOrThrow({ where: { id: local } })).depositAmount, null);
});

test("cobro por transferencia pide alias o CBU, titular y CUIT de 11 dígitos", async () => {
  assert.ok("error" in (await guardarCobro(actor, local, { method: "TRANSFER", alias: "", holder: "Ana", taxId: "20-12345678-9" })));
  assert.ok("error" in (await guardarCobro(actor, local, { method: "TRANSFER", alias: "la.barda.mp", holder: "Ana", taxId: "123" })));
  assert.ok("ok" in (await guardarCobro(actor, local, { method: "TRANSFER", alias: "la.barda.mp", holder: "Ana", taxId: "20-12345678-9" })));
  assert.equal((await db.restaurant.findUniqueOrThrow({ where: { id: local } })).taxId, "20123456789");
});

test("club: si está activo pide precio mensual", async () => {
  assert.ok("error" in (await guardarClub(actor, local, { enabled: true, price: null })));
  assert.ok("ok" in (await guardarClub(actor, local, { enabled: true, price: 5000 })));
});

test("equipo: sumar empleado con rol válido le da clave temporal", async () => {
  assert.ok("error" in (await sumarEmpleado(actor, local, { name: "Juli", email: "juli@ejemplo.com", role: "JEFE" })));
  const r = await sumarEmpleado(actor, local, { name: "Juli", email: "juli@ejemplo.com", role: "KITCHEN" });
  assert.ok("tempPassword" in r);
  const u = await db.user.findUniqueOrThrow({ where: { email: "juli@ejemplo.com" }, include: { staffOf: true } });
  assert.equal(u.role, "STAFF");
  assert.equal(u.staffOf[0].role, "KITCHEN");
});

test("publicar: pide datos, carta, horarios y cobro; después se publica directo", async () => {
  const faltan = (await pasosParaPublicar(local)).filter((p) => !p.ok).map((p) => p.key);
  assert.deepEqual(faltan.sort(), ["carta", "cobro", "horarios"]);
  assert.ok("error" in (await publicarLocal(actor, local)));
  const cat = (await crearCategoria(actor, local, "Empanadas")) as { id: string };
  await guardarProducto(actor, local, { categoryId: cat.id, name: "Carne", price: 1200 });
  await guardarHorarios(actor, local, ["", "20:00-00:00", "", "", "", "", ""]);
  await guardarCobro(actor, local, { method: "MP" });
  assert.ok("ok" in (await publicarLocal(actor, local)));
  assert.equal((await db.restaurant.findUniqueOrThrow({ where: { id: local } })).status, "PUBLISHED");
});
