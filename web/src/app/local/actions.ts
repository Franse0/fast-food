"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, inicioDe, requireLocal } from "@/lib/session";
import type { FormResult } from "@/app/admin/actions";
import * as L from "@/lib/local-service";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");
// "1.500" o "1500" → 1500; vacío → null
const n = (f: FormData, k: string) => {
  const v = s(f, k).trim().replace(/\./g, "").replace(",", ".");
  return v === "" ? null : Number(v);
};
const leerJson = (t: string) => {
  try {
    return t ? JSON.parse(t) : null;
  } catch {
    return "mal";
  }
};
const refrescar = () => revalidatePath("/local", "layout");

async function conLocal<T>(fn: (actorId: string, restaurantId: string) => Promise<T>) {
  const { user, restaurant } = await requireLocal();
  const r = await fn(user.id, restaurant.id);
  refrescar();
  return r;
}

export async function cambiarClave(_: FormResult, f: FormData): Promise<FormResult> {
  const user = await getCurrentUser();
  if (!user) redirect("/ingresar");
  if (s(f, "password") !== s(f, "password2")) return { error: "Las dos contraseñas no coinciden." };
  const r = await L.cambiarClaveInicial(user.id, s(f, "password"));
  if ("error" in r) return r;
  redirect(inicioDe({ ...user, mustChangePassword: false }));
}

export async function guardarDatos(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) =>
    L.guardarDatos(a, r, {
      name: s(f, "name"),
      address: s(f, "address"),
      mapsUrl: s(f, "mapsUrl"),
      phone: s(f, "phone"),
      description: s(f, "description"),
      cuisine: s(f, "cuisine"),
      prepMinutes: n(f, "prepMinutes"),
    }),
  );
}

export async function guardarHorarios(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.guardarHorarios(a, r, L.DIAS.map((_, i) => s(f, `dia${i}`))));
}

export async function cambiarPedidosAbiertos(f: FormData) {
  await conLocal((a, r) => L.cambiarPedidosAbiertos(a, r, s(f, "abiertos") === "true"));
}

export async function sumarOfertas(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal(async (a, rid) => {
    const quitar = await L.quitarCategorias(a, rid, f.getAll("quitar").map(String));
    const sumar = await L.sumarCategorias(a, rid, f.getAll("oferta").map(String));
    if ("error" in quitar) return quitar;
    const msgs = [quitar.ok, sumar.ok].filter((m) => !/^(No había|Ya estaba)/.test(m));
    return { ok: msgs.join(" ") || "No había cambios." };
  });
}

export async function crearCategoria(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.crearCategoria(a, r, s(f, "name")));
}

export async function guardarProducto(_: FormResult, f: FormData): Promise<FormResult> {
  const r = await conLocal((a, rid) =>
    L.guardarProducto(a, rid, {
      id: s(f, "id") || undefined,
      categoryId: s(f, "categoryId"),
      name: s(f, "name"),
      description: s(f, "description"),
      price: n(f, "price"),
      tags: s(f, "tags"),
      hidden: f.get("hidden") === "on",
      variantes: leerJson(s(f, "variantes")),
    }),
  );
  if ("error" in r) return r;
  // El alta rápida desde la carta se queda abierta para seguir cargando: el formulario se vacía y el producto
  // aparece en la lista de arriba.
  if (s(f, "seguir") === "1") return { ok: `Agregaste ${s(f, "name").trim()}.` };
  redirect("/local/carta");
}

export async function borrarProducto(f: FormData) {
  await conLocal((a, r) => L.borrarProducto(a, r, s(f, "id")));
  redirect("/local/carta");
}

export async function cambiarStock(f: FormData) {
  await conLocal((a, r) => L.cambiarStock(a, r, s(f, "id"), s(f, "inStock") === "true"));
}

export async function cambiarSoloLectura(f: FormData) {
  await conLocal((a, r) => L.cambiarSoloLectura(a, r, s(f, "id"), s(f, "soloLectura") === "true"));
}

export async function subirPrecios(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.subirPrecios(a, r, n(f, "pct") ?? NaN));
}

export async function moverEnCarta(f: FormData) {
  const tipo = s(f, "tipo") === "categoria" ? "categoria" : "producto";
  const dir = s(f, "dir") === "arriba" ? "arriba" : "abajo";
  await conLocal((a, r) => L.moverEnCarta(a, r, tipo, s(f, "id"), dir));
}

export async function agregarMesas(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.guardarMesas(a, r, { mesas: leerJson(s(f, "mesas")), sector: s(f, "sector") }));
}

export async function editarMesa(_: FormResult, f: FormData): Promise<FormResult> {
  const r = await conLocal((a, rid) => L.editarMesa(a, rid, s(f, "id"), { name: s(f, "name"), seats: n(f, "seats"), sector: s(f, "sector") }));
  if ("error" in r) return r;
  redirect("/local/mesas");
}

export async function borrarMesa(f: FormData) {
  await conLocal((a, r) => L.borrarMesa(a, r, s(f, "id")));
}

export async function guardarDuracionReserva(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.guardarDuracionReserva(a, r, Number(s(f, "minutos"))));
}

export async function guardarSena(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.guardarSena(a, r, { mode: s(f, "mode"), amount: n(f, "amount") }));
}

export async function guardarClub(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.guardarClub(a, r, { enabled: f.get("enabled") === "on", price: n(f, "price") }));
}

export async function agregarBeneficio(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.agregarBeneficio(a, r, { title: s(f, "title"), detail: s(f, "detail") }));
}

export async function borrarBeneficio(f: FormData) {
  await conLocal((a, r) => L.borrarBeneficio(a, r, s(f, "id")));
}

export async function guardarCobro(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) =>
    L.guardarCobro(a, r, { method: s(f, "method"), alias: s(f, "alias"), holder: s(f, "holder"), taxId: s(f, "taxId") }),
  );
}

export async function sumarEmpleado(_: FormResult, f: FormData): Promise<FormResult> {
  return conLocal((a, r) => L.sumarEmpleado(a, r, { name: s(f, "name"), email: s(f, "email"), role: s(f, "role") }));
}

export async function quitarEmpleado(f: FormData) {
  await conLocal((a, r) => L.quitarEmpleado(a, r, s(f, "id")));
}

export async function publicar(_: FormResult, f: FormData): Promise<FormResult> {
  void f;
  return conLocal((a, r) => L.publicarLocal(a, r));
}

// ---------- Mercado Pago (bloque 8): solo el dueño conecta o desconecta su cuenta ----------

export async function conectarMercadoPago() {
  const { restaurant } = await requireLocal({ roles: ["OWNER"] });
  const { urlConectar } = await import("@/lib/mercadopago");
  redirect(urlConectar(restaurant.id));
}

export async function desconectarMercadoPago() {
  const { restaurant } = await requireLocal({ roles: ["OWNER"] });
  const { desconectarMP } = await import("@/lib/mercadopago");
  await desconectarMP(restaurant.id);
  refrescar();
}
