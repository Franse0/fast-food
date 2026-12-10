"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import {
  crearLocal,
  editarLocal,
  cambiarEstadoLocal,
  cambiarUsuarioActivo,
  resetearClave,
  crearAdmin,
  guardarComisionGeneral,
  type Estado,
} from "@/lib/admin-service";

export type FormResult =
  | { error?: string; ok?: string; tempPassword?: string; restaurantId?: string }
  | undefined;

// "4,5" → 4.5; vacío → null (sin comisión propia).
function leerPct(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  return s === "" ? null : Number(s.replace(",", "."));
}

const refrescar = () => revalidatePath("/admin", "layout");

export async function createRestaurant(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const r = await crearLocal(admin.id, Object.fromEntries(formData));
  if ("error" in r) return r;
  refrescar();
  return { ok: r.ok, tempPassword: r.tempPassword, restaurantId: r.restaurant.id };
}

export async function updateRestaurant(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const input = { ...Object.fromEntries(formData), commissionPct: leerPct(formData.get("commissionPct")) };
  const r = await editarLocal(admin.id, String(formData.get("id")), input);
  refrescar();
  return r;
}

export async function setRestaurantStatus(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const status = String(formData.get("status"));
  if (!["DRAFT", "PUBLISHED", "PAUSED"].includes(status)) return { error: "Estado inválido." };
  const r = await cambiarEstadoLocal(
    admin.id,
    String(formData.get("id")),
    status as Estado,
    formData.get("pauseReason") as string | null,
  );
  refrescar();
  return r;
}

export async function setUserActive(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const r = await cambiarUsuarioActivo(admin.id, String(formData.get("id")), formData.get("active") === "true");
  refrescar();
  return r;
}

export async function resetPassword(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  return resetearClave(admin.id, String(formData.get("id")));
}

export async function createAdmin(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const r = await crearAdmin(admin.id, Object.fromEntries(formData));
  refrescar();
  return r;
}

export async function setDefaultCommission(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const r = await guardarComisionGeneral(admin.id, leerPct(formData.get("commissionPct")));
  refrescar();
  return r;
}

// ---------- Comisión por día (bloque 8) ----------

export async function marcarComisionCobrada(f: FormData) {
  const admin = await requireAdmin();
  const { marcarCobrada } = await import("@/lib/comision-service");
  await marcarCobrada(String(f.get("id") ?? ""), admin.id);
  refrescar();
}
