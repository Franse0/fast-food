// Coordenadas de los locales con Nominatim (con fetch simulado: nunca se llama al servicio real).
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { limpiar } from "./helpers";
import { crearLocal, editarLocal } from "../src/lib/admin-service";
import { guardarDatos } from "../src/lib/local-service";
import { geocodificar } from "../src/lib/geocodificar";

type Llamada = { url: URL; headers: Record<string, string>; en: number };
let llamadas: Llamada[] = [];
// Lo que contesta Nominatim según el texto buscado; si no está, lista vacía (no la encontró).
let respuestas: Record<string, unknown> = {};
let caido = false;
const fetchOriginal = globalThis.fetch;
const geoOriginal = process.env.GEOCODIFICAR;
let adminId = "";

beforeEach(async () => {
  await limpiar();
  adminId = (await db.user.create({ data: { email: "fran@ejemplo.com", name: "Fran", role: "ADMIN", passwordHash: "x" } })).id;
  process.env.GEOCODIFICAR = "1";
  llamadas = [];
  respuestas = {};
  caido = false;
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    llamadas.push({ url, headers: (init?.headers ?? {}) as Record<string, string>, en: Date.now() });
    if (caido) return new Response("", { status: 503 });
    return Response.json(respuestas[url.searchParams.get("q") ?? ""] ?? []);
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = fetchOriginal;
  process.env.GEOCODIFICAR = geoOriginal;
});

const ROCA = { lat: "-39.0281", lon: "-67.5755", display_name: "General Roca" };
const nuevo = (address: string) => ({ name: "Empanadas La Barda", address, phone: "298 1", ownerName: "Ana", ownerEmail: "ana@ejemplo.com" });
const coords = async (id: string) => db.restaurant.findUniqueOrThrow({ where: { id }, select: { latitude: true, longitude: true } });

test("al dar de alta el local guarda las coordenadas, con el pedido que piden las reglas de Nominatim", async () => {
  respuestas["Mitre 10, General Roca"] = [ROCA];
  const r = (await crearLocal(adminId, nuevo("Mitre 10, General Roca"))) as { restaurant: { id: string } };
  assert.deepEqual(await coords(r.restaurant.id), { latitude: -39.0281, longitude: -67.5755 });
  assert.equal(llamadas.length, 1);
  const { url, headers } = llamadas[0];
  assert.equal(url.origin + url.pathname, "https://nominatim.openstreetmap.org/search");
  assert.equal(url.searchParams.get("format"), "jsonv2");
  assert.equal(url.searchParams.get("limit"), "1");
  assert.equal(url.searchParams.get("countrycodes"), "ar");
  assert.match(headers["User-Agent"], /^fast-food-web\//);
});

test("si no encuentra la dirección o Nominatim no responde, el alta sigue y el local queda sin coordenadas", async () => {
  const a = await crearLocal(adminId, nuevo("Calle que no existe 999"));
  assert.ok("ok" in a);
  assert.deepEqual(await coords((a as { restaurant: { id: string } }).restaurant.id), { latitude: null, longitude: null });

  caido = true;
  const b = await crearLocal(adminId, { ...nuevo("Mitre 10"), ownerEmail: "beto@ejemplo.com" });
  assert.ok("ok" in b);
  assert.deepEqual(await coords((b as { restaurant: { id: string } }).restaurant.id), { latitude: null, longitude: null });

  globalThis.fetch = (async () => {
    throw new Error("sin red");
  }) as typeof fetch;
  assert.equal(await geocodificar("Mitre 10"), null);
});

test("sin dirección no le pregunta nada a Nominatim", async () => {
  const r = (await crearLocal(adminId, nuevo(""))) as { restaurant: { id: string } };
  assert.deepEqual(await coords(r.restaurant.id), { latitude: null, longitude: null });
  assert.equal(llamadas.length, 0);
});

test("solo vuelve a buscar cuando cambia la dirección (admin y dueño)", async () => {
  respuestas["Mitre 10"] = [ROCA];
  respuestas["Tucumán 1234"] = [{ lat: "-34.6", lon: "-58.38" }];
  const r = (await crearLocal(adminId, nuevo("Mitre 10"))) as { restaurant: { id: string; ownerId: string } };
  const id = r.restaurant.id;
  llamadas = [];

  // Admin edita otra cosa: no pregunta y las coordenadas quedan.
  await editarLocal(adminId, id, { name: "Empanadas La Barda", address: "Mitre 10", phone: "298 2", commissionPct: null });
  assert.equal(llamadas.length, 0);
  assert.deepEqual(await coords(id), { latitude: -39.0281, longitude: -67.5755 });

  // El dueño cambia la dirección: pregunta y guarda las nuevas.
  const datos = { name: "Empanadas La Barda", phone: "298 1", description: "", cuisine: "", prepMinutes: 20, mapsUrl: "" };
  await guardarDatos(r.restaurant.ownerId, id, { ...datos, address: "Tucumán 1234" });
  assert.equal(llamadas.length, 1);
  assert.deepEqual(await coords(id), { latitude: -34.6, longitude: -58.38 });

  // Guarda de nuevo sin tocar la dirección: no pregunta.
  await guardarDatos(r.restaurant.ownerId, id, { ...datos, address: "Tucumán 1234", cuisine: "Empanadas" });
  assert.equal(llamadas.length, 1);

  // Cambia a una que no se encuentra: se borran las coordenadas viejas, para no marcar un punto equivocado.
  await guardarDatos(r.restaurant.ownerId, id, { ...datos, address: "Calle que no existe 999" });
  assert.deepEqual(await coords(id), { latitude: null, longitude: null });
});

test("como mucho un pedido por segundo a Nominatim", async () => {
  await Promise.all([geocodificar("A 1"), geocodificar("B 2"), geocodificar("C 3")]);
  assert.equal(llamadas.length, 3);
  for (let i = 1; i < llamadas.length; i++) assert.ok(llamadas[i].en - llamadas[i - 1].en >= 990, `pedido ${i}: ${llamadas[i].en - llamadas[i - 1].en} ms`);
});
