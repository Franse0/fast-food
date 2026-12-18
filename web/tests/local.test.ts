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

test("ubicación: el link de Maps se arma con la dirección, y el que pega el dueño manda", async () => {
  const { linkMapa, linkComoLlegar } = await import("../src/lib/mapa");
  assert.equal(linkMapa("Mitre 10, General Roca", null), "https://www.google.com/maps?q=Mitre%2010%2C%20General%20Roca");
  assert.equal(linkComoLlegar("Mitre 10, General Roca", null), "https://www.google.com/maps/dir/?api=1&destination=Mitre%2010%2C%20General%20Roca");
  assert.equal(linkComoLlegar("Mitre 10", "https://maps.app.goo.gl/abc123"), "https://maps.app.goo.gl/abc123");
  assert.equal(linkMapa("Mitre 10", "https://maps.app.goo.gl/abc123"), "https://maps.app.goo.gl/abc123");
  assert.equal(linkMapa("", null), null);
});

test("ubicación: solo acepta links de Google Maps", async () => {
  const { guardarDatos } = await import("../src/lib/local-service");
  const base = { name: "Empanadas La Barda", address: "Mitre 10", phone: "298 1", description: "", cuisine: "", prepMinutes: 20 };
  const mal = await guardarDatos(actor, local, { ...base, mapsUrl: "https://estafa.com/maps" });
  assert.ok("error" in mal);
  for (const url of ["https://maps.app.goo.gl/abc123", "https://www.google.com/maps/place/Mitre+10", "https://maps.google.com/?q=x", "https://www.google.com.ar/maps/@-39,-67,15z"]) {
    const r = await guardarDatos(actor, local, { ...base, mapsUrl: url });
    assert.ok("ok" in r, url);
    assert.equal((await db.restaurant.findUniqueOrThrow({ where: { id: local } })).mapsUrl, url);
  }
  await guardarDatos(actor, local, { ...base, mapsUrl: "" });
  assert.equal((await db.restaurant.findUniqueOrThrow({ where: { id: local } })).mapsUrl, null);
});

test("qué ofrece: lo que se toca se suma como categorías, sin repetir las que ya están", async () => {
  const { sumarCategorias } = await import("../src/lib/local-service");
  await crearCategoria(actor, local, "Pizzas");
  const r = await sumarCategorias(actor, local, ["pizzas", "Cervezas", "Tragos", "Cervezas", "  "]);
  assert.ok("ok" in r);
  const cats = await db.category.findMany({ where: { restaurantId: local }, orderBy: { position: "asc" } });
  assert.deepEqual(cats.map((c) => c.name), ["Pizzas", "Cervezas", "Tragos"]);
  assert.deepEqual(cats.map((c) => c.position), [0, 1, 2]);
  const nada = await sumarCategorias(actor, local, ["Tragos"]);
  assert.ok("ok" in nada);
  assert.equal(await db.category.count({ where: { restaurantId: local } }), 3);
  assert.equal(await db.category.count({ where: { restaurantId: otroLocal } }), 0);
});

test("qué ofrece: singular, plural, mayúsculas y acentos cuentan como la misma categoría", async () => {
  const { sumarCategorias } = await import("../src/lib/local-service");
  const { mismaCategoria } = await import("../src/lib/ofertas");
  assert.ok(mismaCategoria("Cerveza", "Cervezas"));
  assert.ok(mismaCategoria("postre", "Postres"));
  assert.ok(mismaCategoria("Sandwich", "sándwiches"));
  assert.ok(mismaCategoria("Lomitos y sándwiches", "lomito y sandwich"));
  assert.ok(!mismaCategoria("Café", "Cafetería"));
  await crearCategoria(actor, local, "Cerveza");
  await sumarCategorias(actor, local, ["Cervezas", "Vinos"]);
  const cats = await db.category.findMany({ where: { restaurantId: local }, orderBy: { position: "asc" } });
  assert.deepEqual(cats.map((c) => c.name), ["Cerveza", "Vinos"]);
});

test("qué ofrece: se puede sacar una categoría vacía; si tiene productos no se toca y avisa", async () => {
  const { quitarCategorias } = await import("../src/lib/local-service");
  await crearCategoria(actor, local, "Tragos");
  const llena = (await crearCategoria(actor, local, "Pizzas")) as { id: string };
  await guardarProducto(actor, local, { categoryId: llena.id, name: "Muzza", price: 9000 });
  const ajena = (await crearCategoria(actor, otroLocal, "Tragos")) as { id: string };
  const r = await quitarCategorias(actor, local, ["Trago", "pizzas"]);
  assert.ok("error" in r && r.error.includes("Pizzas"));
  const quedan = await db.category.findMany({ where: { restaurantId: local } });
  assert.deepEqual(quedan.map((c) => c.id), [llena.id]);
  assert.ok(await db.category.findUnique({ where: { id: ajena.id } }));
  assert.ok("ok" in (await quitarCategorias(actor, local, [])));
});

test("variantes: se guardan con sus criterios y precios, el producto queda con el más bajo, y se validan", async () => {
  const { leerVariantes, textoVariantes } = await import("../src/lib/variantes");
  const cat = (await crearCategoria(actor, local, "Pizzas")) as { id: string };
  const variantes = { ejes: ["Tamaño", "Masa"], items: [{ valores: ["Chica", "Fina"], precio: 9000 }, { valores: ["Grande", "Fina"], precio: 13000 }] };
  const r = (await guardarProducto(actor, local, { categoryId: cat.id, name: "Muzza", price: null, variantes })) as { id: string };
  const p = await db.product.findUniqueOrThrow({ where: { id: r.id } });
  assert.equal(p.price, 9000);
  assert.deepEqual(leerVariantes(p.variants), variantes);
  assert.equal(textoVariantes(leerVariantes(p.variants)), "Chica Fina $ 9.000 · Grande Fina $ 13.000");

  const mal = (v: unknown) => guardarProducto(actor, local, { categoryId: cat.id, name: "Mal", price: null, variantes: v });
  assert.ok("error" in (await mal({ ejes: ["Tamaño"], items: [{ valores: ["Chica"], precio: -1 }] })));
  assert.ok("error" in (await mal({ ejes: ["Tamaño"], items: [{ valores: ["Chica", "Fina"], precio: 100 }] })));
  assert.ok("error" in (await mal({ ejes: ["A", "B", "C"], items: [{ valores: ["1", "2", "3"], precio: 100 }] })));

  // Sin variantes vuelve a ser un precio único.
  await guardarProducto(actor, local, { id: r.id, categoryId: cat.id, name: "Muzza", price: 10000, variantes: null });
  const sin = await db.product.findUniqueOrThrow({ where: { id: r.id } });
  assert.equal(sin.price, 10000);
  assert.equal(sin.variants, null);
});

test("variantes: subir todos los precios también sube cada variante", async () => {
  const { leerVariantes } = await import("../src/lib/variantes");
  const cat = (await crearCategoria(actor, local, "Pizzas")) as { id: string };
  const r = (await guardarProducto(actor, local, { categoryId: cat.id, name: "Muzza", price: null, variantes: { ejes: ["Tamaño"], items: [{ valores: ["Chica"], precio: 10000 }, { valores: ["Grande"], precio: 20000 }] } })) as { id: string };
  await subirPrecios(actor, local, 10);
  const p = await db.product.findUniqueOrThrow({ where: { id: r.id } });
  assert.deepEqual(leerVariantes(p.variants)?.items.map((v) => v.precio), [11000, 22000]);
  assert.equal(p.price, 11000);
});

test("variantes: los criterios que ya usó el local se ofrecen al cargar otro producto", async () => {
  const { criteriosDelLocal } = await import("../src/lib/variantes");
  const a = JSON.stringify({ ejes: ["Oferta"], items: [{ valores: ["2x1"], precio: 100 }, { valores: ["Promo"], precio: 200 }] });
  const b = JSON.stringify({ ejes: ["Tamaño", "oferta"], items: [{ valores: ["Chica", "3x2"], precio: 100 }, { valores: ["Grande", "2x1"], precio: 200 }] });
  assert.deepEqual(criteriosDelLocal([a, null, b]), { Oferta: ["2x1", "Promo", "3x2"], Tamaño: ["Chica", "Grande"] });
});

test("solo lectura: se prende y se apaga por producto, solo en mi local", async () => {
  const { cambiarSoloLectura } = await import("../src/lib/local-service");
  const cat = (await crearCategoria(actor, local, "Cervezas")) as { id: string };
  const prod = (await guardarProducto(actor, local, { categoryId: cat.id, name: "IPA", price: 5000 })) as { id: string };
  assert.ok("ok" in (await cambiarSoloLectura(actor, local, prod.id, true)));
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: prod.id } })).soloLectura, true);
  assert.ok("error" in (await cambiarSoloLectura(actor, otroLocal, prod.id, false)));
  await cambiarSoloLectura(actor, local, prod.id, false);
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: prod.id } })).soloLectura, false);
});

test("solo lectura en una variante: se guarda y el precio de venta es el de la más barata que se vende", async () => {
  const { leerVariantes, textoVariantes } = await import("../src/lib/variantes");
  const cat = (await crearCategoria(actor, local, "Cervezas")) as { id: string };
  const variantes = { ejes: ["Oferta"], items: [{ valores: ["Pinta"], precio: 5000, soloLectura: true }, { valores: ["Botella"], precio: 8500 }] };
  const r = (await guardarProducto(actor, local, { categoryId: cat.id, name: "IPA", price: null, variantes })) as { id: string };
  const p = await db.product.findUniqueOrThrow({ where: { id: r.id } });
  assert.equal(p.price, 8500);
  assert.equal(leerVariantes(p.variants)?.items[0].soloLectura, true);
  assert.equal(textoVariantes(leerVariantes(p.variants)), "Pinta $ 5.000 (solo lectura) · Botella $ 8.500");
});

test("producto sin precio: avisa en castellano", async () => {
  const cat = (await crearCategoria(actor, local, "Hamburguesas")) as { id: string };
  const r = await guardarProducto(actor, local, { categoryId: cat.id, name: "Doble", price: null });
  assert.ok("error" in r);
  assert.match(r.error, /precio/i);
});

test("mesas en lote: numeración siguiente y alta de varias con sector", async () => {
  const { proximasMesas } = await import("../src/lib/mesas");
  assert.deepEqual(proximasMesas([], 3), ["Mesa 1", "Mesa 2", "Mesa 3"]);
  assert.deepEqual(proximasMesas(["Mesa 1", "mesa 3", "Barra"], 3), ["Mesa 2", "Mesa 4", "Mesa 5"]);

  const { guardarMesas } = await import("../src/lib/local-service");
  assert.ok("ok" in (await guardarMesa(actor, local, { name: "Mesa 1", seats: 4 })));
  const antes = await db.diningTable.count({ where: { restaurantId: local } });
  assert.ok("error" in (await guardarMesas(actor, local, { mesas: [], sector: "" })));
  assert.ok("error" in (await guardarMesas(actor, local, { mesas: [{ name: "Mesa 20", seats: 0 }], sector: "" })));
  assert.ok("error" in (await guardarMesas(actor, local, { mesas: "nada", sector: "" })));
  // Repetida contra una que ya existe o dentro del mismo lote.
  assert.ok("error" in (await guardarMesas(actor, local, { mesas: [{ name: "mesa 1", seats: 2 }], sector: "" })));
  assert.ok("error" in (await guardarMesas(actor, local, { mesas: [{ name: "Mesa 21", seats: 2 }, { name: "Mesa 21", seats: 4 }], sector: "" })));
  assert.equal(await db.diningTable.count({ where: { restaurantId: local } }), antes);

  const r = await guardarMesas(actor, local, { mesas: [{ name: "Mesa 21", seats: 2 }, { name: "Mesa 22", seats: 6 }], sector: "Afuera" });
  assert.ok("ok" in r);
  const nuevas = await db.diningTable.findMany({ where: { restaurantId: local, name: { in: ["Mesa 21", "Mesa 22"] } }, orderBy: { name: "asc" } });
  assert.deepEqual(nuevas.map((m) => [m.name, m.seats, m.sector]), [["Mesa 21", 2, "Afuera"], ["Mesa 22", 6, "Afuera"]]);
});

test("mesas: editar nombre, lugares y sector, sin repetir nombre ni tocar otro local", async () => {
  const { editarMesa } = await import("../src/lib/local-service");
  await guardarMesa(actor, local, { name: "Mesa 30", seats: 4 });
  await guardarMesa(actor, local, { name: "Mesa 31", seats: 2 });
  const m = await db.diningTable.findFirstOrThrow({ where: { restaurantId: local, name: "Mesa 30" } });
  assert.ok("error" in (await editarMesa(actor, local, m.id, { name: "mesa 31", seats: 4, sector: "" })));
  assert.ok("error" in (await editarMesa(actor, local, m.id, { name: "Mesa 30", seats: 0, sector: "" })));
  assert.ok("error" in (await editarMesa(actor, otroLocal, m.id, { name: "Mesa 30", seats: 6, sector: "" })));
  assert.ok("ok" in (await editarMesa(actor, local, m.id, { name: "Barra 1", seats: 6, sector: "Patio" })));
  const e = await db.diningTable.findUniqueOrThrow({ where: { id: m.id } });
  assert.deepEqual([e.name, e.seats, e.sector], ["Barra 1", 6, "Patio"]);
  // Guardar sin cambiar el nombre no cuenta como repetido.
  assert.ok("ok" in (await editarMesa(actor, local, m.id, { name: "Barra 1", seats: 8, sector: "" })));
  assert.equal((await db.diningTable.findUniqueOrThrow({ where: { id: m.id } })).sector, null);
});

test("tiempo de reserva: sólo valores de la lista", async () => {
  const { guardarDuracionReserva } = await import("../src/lib/local-service");
  assert.ok("error" in (await guardarDuracionReserva(actor, local, 45)));
  assert.ok("error" in (await guardarDuracionReserva(actor, local, NaN)));
  assert.ok("ok" in (await guardarDuracionReserva(actor, local, 150)));
  assert.equal((await db.restaurant.findUniqueOrThrow({ where: { id: local } })).reservationMinutes, 150);
});
