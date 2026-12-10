"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { hashPassword, temporaryPassword } from "@/lib/passwords";
import { logActivity } from "@/lib/activity";
import { slugify } from "@/lib/labels";
import { DEFAULT_COMMISSION_KEY } from "@/lib/settings";

export type FormResult =
  | { error?: string; ok?: string; tempPassword?: string; restaurantId?: string }
  | undefined;

const optional = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable();

const pct = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(",", "."))))
  .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 100), "La comisión va de 0 a 100.");

async function uniqueSlug(name: string, excludeId?: string) {
  const base = slugify(name) || "local";
  let slug = base;
  for (let i = 2; ; i++) {
    const found = await db.restaurant.findUnique({ where: { slug } });
    if (!found || found.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
}

// ---------- Locales ----------

const newRestaurantSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre del local."),
  address: optional,
  phone: optional,
  ownerName: z.string().trim().min(2, "Poné el nombre del dueño."),
  ownerEmail: z.email("El email del dueño no es válido.").trim().toLowerCase(),
  ownerPhone: optional,
  internalNotes: optional,
});

// Alta de un local vendido en persona: crea el local y su usuario dueño.
export async function createRestaurant(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const parsed = newRestaurantSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  // Por ahora un local por dueño. Varios locales por dueño queda para más adelante.
  if (await db.user.findUnique({ where: { email: d.ownerEmail } })) {
    return { error: "Ya hay un usuario con ese email. Por ahora cada dueño tiene un solo local." };
  }
  const tempPassword = temporaryPassword();
  const owner = await db.user.create({
    data: {
      email: d.ownerEmail,
      name: d.ownerName,
      phone: d.ownerPhone,
      role: "OWNER",
      passwordHash: await hashPassword(tempPassword),
    },
  });
  await logActivity({ actorId: admin.id, action: "crear_usuario", entity: "usuario", entityId: owner.id, detail: owner.email });

  const restaurant = await db.restaurant.create({
    data: {
      name: d.name,
      slug: await uniqueSlug(d.name),
      address: d.address,
      phone: d.phone,
      internalNotes: d.internalNotes,
      ownerId: owner.id,
      soldById: admin.id,
    },
  });
  await logActivity({ actorId: admin.id, action: "crear_local", entity: "local", entityId: restaurant.id, detail: restaurant.name });
  revalidatePath("/admin", "layout");
  return {
    ok: `Local "${restaurant.name}" creado.`,
    tempPassword,
    restaurantId: restaurant.id,
  };
}

const editRestaurantSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2, "Poné el nombre del local."),
  address: optional,
  phone: optional,
  description: optional,
  internalNotes: optional,
  commissionPct: pct,
});

export async function updateRestaurant(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const parsed = editRestaurantSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, ...data } = parsed.data;
  const current = await db.restaurant.findUnique({ where: { id } });
  if (!current) return { error: "No existe ese local." };
  await db.restaurant.update({
    where: { id },
    data: { ...data, slug: data.name !== current.name ? await uniqueSlug(data.name, id) : current.slug },
  });
  await logActivity({ actorId: admin.id, action: "editar_local", entity: "local", entityId: id, detail: data.name });
  revalidatePath("/admin", "layout");
  return { ok: "Cambios guardados." };
}

const statusSchema = z.object({
  id: z.string(),
  status: z.enum(["DRAFT", "PUBLISHED", "PAUSED"]),
  pauseReason: optional.optional(),
});

export async function setRestaurantStatus(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = statusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { id, status, pauseReason } = parsed.data;
  await db.restaurant.update({
    where: { id },
    data: { status, pauseReason: status === "PAUSED" ? (pauseReason ?? null) : null },
  });
  await logActivity({
    actorId: admin.id,
    action: `estado_local_${status.toLowerCase()}`,
    entity: "local",
    entityId: id,
    detail: pauseReason ?? undefined,
  });
  revalidatePath("/admin", "layout");
}

// ---------- Usuarios ----------

export async function setUserActive(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const active = formData.get("active") === "true";
  if (id === admin.id) return; // no se puede bloquear a sí mismo
  await db.user.update({ where: { id }, data: { active } });
  if (!active) await db.session.deleteMany({ where: { userId: id } });
  await logActivity({ actorId: admin.id, action: active ? "reactivar_usuario" : "bloquear_usuario", entity: "usuario", entityId: id });
  revalidatePath("/admin", "layout");
}

export async function resetPassword(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const user = await db.user.findUnique({ where: { id } });
  if (!user) return { error: "No existe ese usuario." };
  if (user.role === "ADMIN") return { error: "La contraseña de un administrador la cambia él mismo." };
  const tempPassword = temporaryPassword();
  await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(tempPassword) } });
  await db.session.deleteMany({ where: { userId: id } });
  await logActivity({ actorId: admin.id, action: "resetear_clave", entity: "usuario", entityId: id, detail: user.email });
  return { ok: `Nueva contraseña temporal para ${user.email}.`, tempPassword };
}

const adminSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre."),
  email: z.email("El email no es válido.").trim().toLowerCase(),
  password: z.string().min(8, "La contraseña tiene que tener 8 caracteres o más."),
});

export async function createAdmin(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const parsed = adminSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (await db.user.findUnique({ where: { email: d.email } })) return { error: "Ya hay un usuario con ese email." };
  const created = await db.user.create({
    data: { name: d.name, email: d.email, role: "ADMIN", passwordHash: await hashPassword(d.password) },
  });
  await logActivity({ actorId: admin.id, action: "crear_admin", entity: "usuario", entityId: created.id, detail: created.email });
  revalidatePath("/admin", "layout");
  return { ok: `Administrador ${created.email} creado.` };
}

// ---------- Comisiones ----------

export async function setDefaultCommission(_: FormResult, formData: FormData): Promise<FormResult> {
  const admin = await requireAdmin();
  const parsed = pct.safeParse(String(formData.get("commissionPct") ?? ""));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data === null) {
    await db.platformSetting.deleteMany({ where: { key: DEFAULT_COMMISSION_KEY } });
  } else {
    await db.platformSetting.upsert({
      where: { key: DEFAULT_COMMISSION_KEY },
      update: { value: String(parsed.data) },
      create: { key: DEFAULT_COMMISSION_KEY, value: String(parsed.data) },
    });
  }
  await logActivity({ actorId: admin.id, action: "comision_general", entity: "plataforma", detail: String(parsed.data ?? "sin comisión") });
  revalidatePath("/admin", "layout");
  return { ok: "Comisión guardada." };
}

