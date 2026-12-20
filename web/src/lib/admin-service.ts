// Reglas del panel de administrador (bloque 1), sin nada de Next: se prueban solas
// y las usan las acciones de src/app/admin/actions.ts.
import { z } from "zod";
import { db } from "./db";
import { hashPassword, temporaryPassword } from "./passwords";
import { logActivity } from "./activity";
import { slugify } from "./labels";
import { coordenadasDe } from "./geocodificar";
import { DEFAULT_COMMISSION_KEY, getDefaultCommission } from "./settings";

type Err = { error: string };
type Ok = { ok: string };

const optional = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const pctSchema = z
  .number()
  .nullable()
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

const nuevoLocalSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre del local."),
  address: optional,
  phone: optional,
  ownerName: z.string().trim().min(2, "Poné el nombre del dueño."),
  ownerEmail: z.string().trim().toLowerCase().pipe(z.email("El email del dueño no es válido.")),
  ownerPhone: optional,
  internalNotes: optional,
});

// Alta de un local vendido en persona: crea el local (en borrador) y su usuario dueño.
export async function crearLocal(actorId: string, input: Record<string, unknown>) {
  const parsed = nuevoLocalSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as Err;
  const d = parsed.data;

  // Por ahora un local por dueño (D7). Varios locales por dueño queda para más adelante.
  if (await db.user.findUnique({ where: { email: d.ownerEmail } })) {
    return { error: "Ya hay un usuario con ese email. Por ahora cada dueño tiene un solo local." } as Err;
  }
  const tempPassword = temporaryPassword();
  const owner = await db.user.create({
    data: {
      email: d.ownerEmail,
      name: d.ownerName,
      phone: d.ownerPhone,
      role: "OWNER",
      mustChangePassword: true,
      passwordHash: await hashPassword(tempPassword),
    },
  });
  await logActivity({ actorId, action: "crear_usuario", entity: "usuario", entityId: owner.id, detail: owner.email });

  const restaurant = await db.restaurant.create({
    data: {
      name: d.name,
      slug: await uniqueSlug(d.name),
      address: d.address,
      // Si Nominatim no encuentra la dirección, el local queda sin coordenadas y el alta sigue igual.
      ...(await coordenadasDe(d.address)),
      phone: d.phone,
      internalNotes: d.internalNotes,
      ownerId: owner.id,
      soldById: actorId,
    },
  });
  await logActivity({ actorId, action: "crear_local", entity: "local", entityId: restaurant.id, detail: restaurant.name });
  return { ok: `Local "${restaurant.name}" creado.`, restaurant, tempPassword };
}

const editarLocalSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre del local."),
  address: optional,
  phone: optional,
  description: optional,
  internalNotes: optional,
  commissionPct: pctSchema,
});

export async function editarLocal(actorId: string, id: string, input: Record<string, unknown>) {
  const parsed = editarLocalSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as Err;
  const data = parsed.data;
  const current = await db.restaurant.findUnique({ where: { id } });
  if (!current) return { error: "No existe ese local." } as Err;
  await db.restaurant.update({
    where: { id },
    data: {
      ...data,
      slug: data.name !== current.name ? await uniqueSlug(data.name, id) : current.slug,
      // Solo se vuelve a buscar en el mapa si cambió la dirección.
      ...(data.address !== current.address ? await coordenadasDe(data.address) : {}),
    },
  });
  await logActivity({ actorId, action: "editar_local", entity: "local", entityId: id, detail: data.name });
  return { ok: "Cambios guardados." } as Ok;
}

// ["a", "b", "c"] → "a, b y c"
const juntar = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}`);

export type Estado = "DRAFT" | "PUBLISHED" | "PAUSED";

// Qué le falta a un local para poder publicarse (vacío = listo).
export async function faltantesParaPublicar(id: string) {
  const r = await db.restaurant.findUnique({ where: { id }, include: { owner: true } });
  if (!r) return ["el local"];
  const faltan: string[] = [];
  if (!r.address) faltan.push("la dirección");
  if (!r.phone) faltan.push("el teléfono");
  if (!r.owner.active) faltan.push("un dueño activo");
  return faltan;
}

export async function cambiarEstadoLocal(actorId: string, id: string, status: Estado, motivo?: string | null) {
  const reason = motivo?.trim() || null;
  if (status === "PAUSED" && !reason) return { error: "Contá por qué se pausa el local." } as Err;
  if (status === "PUBLISHED") {
    const faltan = await faltantesParaPublicar(id);
    if (faltan.length) return { error: `Para publicar falta ${juntar(faltan)}.` } as Err;
  }
  await db.restaurant.update({ where: { id }, data: { status, pauseReason: status === "PAUSED" ? reason : null } });
  await logActivity({
    actorId,
    action: `estado_local_${status.toLowerCase()}`,
    entity: "local",
    entityId: id,
    detail: reason ?? undefined,
  });
  return { ok: "Estado actualizado." } as Ok;
}

// ---------- Usuarios ----------

export async function cambiarUsuarioActivo(actorId: string, id: string, active: boolean) {
  if (id === actorId) return { error: "No te podés bloquear a vos mismo." } as Err;
  await db.user.update({ where: { id }, data: { active } });
  if (!active) await db.session.deleteMany({ where: { userId: id } });
  await logActivity({ actorId, action: active ? "reactivar_usuario" : "bloquear_usuario", entity: "usuario", entityId: id });
  return { ok: active ? "Usuario reactivado." : "Usuario bloqueado." } as Ok;
}

export async function resetearClave(actorId: string, id: string) {
  const user = await db.user.findUnique({ where: { id } });
  if (!user) return { error: "No existe ese usuario." } as Err;
  if (user.role === "ADMIN") return { error: "La contraseña de un administrador la cambia él mismo." } as Err;
  const tempPassword = temporaryPassword();
  await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(tempPassword), mustChangePassword: true } });
  await db.session.deleteMany({ where: { userId: id } });
  await logActivity({ actorId, action: "resetear_clave", entity: "usuario", entityId: id, detail: user.email });
  return { ok: `Nueva contraseña temporal para ${user.email}.`, tempPassword };
}

const adminSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre."),
  email: z.string().trim().toLowerCase().pipe(z.email("El email no es válido.")),
  password: z.string().min(8, "La contraseña tiene que tener 8 caracteres o más."),
});

export async function crearAdmin(actorId: string, input: Record<string, unknown>) {
  const parsed = adminSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as Err;
  const d = parsed.data;
  if (await db.user.findUnique({ where: { email: d.email } })) return { error: "Ya hay un usuario con ese email." } as Err;
  const created = await db.user.create({
    data: { name: d.name, email: d.email, role: "ADMIN", passwordHash: await hashPassword(d.password) },
  });
  await logActivity({ actorId, action: "crear_admin", entity: "usuario", entityId: created.id, detail: created.email });
  return { ok: `Administrador ${created.email} creado.` } as Ok;
}

// ---------- Comisiones ----------

export async function guardarComisionGeneral(actorId: string, valor: number | null) {
  const parsed = pctSchema.safeParse(valor);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as Err;
  if (parsed.data === null) {
    await db.platformSetting.deleteMany({ where: { key: DEFAULT_COMMISSION_KEY } });
  } else {
    await db.platformSetting.upsert({
      where: { key: DEFAULT_COMMISSION_KEY },
      update: { value: String(parsed.data) },
      create: { key: DEFAULT_COMMISSION_KEY, value: String(parsed.data) },
    });
  }
  await logActivity({ actorId, action: "comision_general", entity: "plataforma", detail: String(parsed.data ?? "sin comisión") });
  return { ok: "Comisión guardada." } as Ok;
}

// La comisión que se le cobra al local: la propia o, si no tiene, la general.
export async function comisionEfectiva(restaurantId: string): Promise<number | null> {
  const r = await db.restaurant.findUnique({ where: { id: restaurantId } });
  if (r?.commissionPct != null) return r.commissionPct;
  return getDefaultCommission();
}
