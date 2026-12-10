// Club de socios (bloque 6): cuenta de cliente, suscripción mensual (D3) y credencial QR (D4).
import { randomInt } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { hashPassword } from "./passwords";
import { logActivity } from "./activity";

type Err = { error: string };
const err = (error: string): Err => ({ error });
const MES_MS = 30 * 86_400_000;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I

const cuentaSchema = z.object({
  name: z.string().trim().min(2, "Poné tu nombre.").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("El email no es válido.")),
  phone: z.string().trim().regex(/^[\d\s+()-]{6,25}$/, "Poné un teléfono válido."),
  password: z.string().min(8, "La contraseña tiene que tener 8 caracteres o más.").max(200),
});

export async function crearCuentaCliente(input: z.input<typeof cuentaSchema>) {
  const p = cuentaSchema.safeParse(input);
  if (!p.success) return err(p.error.issues[0].message);
  if (await db.user.findUnique({ where: { email: p.data.email } })) return err("Ya hay una cuenta con ese email. Ingresá.");
  const user = await db.user.create({
    data: { name: p.data.name, email: p.data.email, phone: p.data.phone, role: "CUSTOMER", passwordHash: await hashPassword(p.data.password) },
  });
  return { user };
}

async function codigoNuevo() {
  for (;;) {
    const code = Array.from({ length: 6 }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
    if (!(await db.membership.findUnique({ where: { code } }))) return code;
  }
}

export async function suscribirse(userId: string, slug: string) {
  const r = await db.restaurant.findUnique({ where: { slug } });
  if (!r || r.status !== "PUBLISHED" || !r.clubEnabled || !r.clubPrice) return err("Este local no tiene club de socios.");
  const ya = await db.membership.findFirst({ where: { userId, restaurantId: r.id, status: { in: ["ACTIVE", "CANCELLED"] } } });
  if (ya) return err("Ya sos socio de este local.");
  // Si dejó una suscripción sin pagar, se reusa.
  const pendiente = await db.membership.findFirst({ where: { userId, restaurantId: r.id, status: "PENDING_PAYMENT" } });
  if (pendiente) return { membership: pendiente };
  const membership = await db.membership.create({ data: { userId, restaurantId: r.id, price: r.clubPrice, code: await codigoNuevo() } });
  return { membership };
}

// La pasarela avisa que se pagó el primer mes. Idempotente.
export async function acreditarSuscripcion(id: string, method: "MP" | "TRANSFER", ahora = new Date(), providerId?: string) {
  const m = await db.membership.findUnique({ where: { id } });
  if (!m) return err("No existe la suscripción.");
  const cambio = await db.membership.updateMany({
    where: { id, status: "PENDING_PAYMENT" },
    data: { status: "ACTIVE", periodEnd: new Date(ahora.getTime() + MES_MS) },
  });
  if (cambio.count === 0) return { ok: "Ya estaba activa." };
  await db.payment.create({ data: { restaurantId: m.restaurantId, kind: "SUBSCRIPTION", refId: m.id, amount: m.price, method, providerId } });
  await db.restaurantCustomer.upsert({
    where: { restaurantId_userId: { restaurantId: m.restaurantId, userId: m.userId } },
    update: {},
    create: { restaurantId: m.restaurantId, userId: m.userId },
  });
  return { ok: "¡Ya sos socio!" };
}

const vigente = (m: { status: string; periodEnd: Date | null }, ahora: Date) =>
  ["ACTIVE", "CANCELLED"].includes(m.status) && !!m.periodEnd && m.periodEnd.getTime() > ahora.getTime();

// El local escanea el QR o escribe el código. Solo encuentra socios de su local.
export async function validarSocio(restaurantId: string, codigo: string, ahora = new Date()) {
  const code = codigo.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return err("El código tiene 6 letras y números.");
  const m = await db.membership.findFirst({ where: { code, restaurantId }, include: { user: true, uses: { orderBy: { createdAt: "desc" }, take: 5, include: { benefit: true } } } });
  if (!m || m.status === "PENDING_PAYMENT") return err("No hay un socio con ese código en tu local.");
  return { socio: m, vigente: vigente(m, ahora) };
}

export async function registrarUso(actorId: string, restaurantId: string, codigo: string, benefitId: string, ahora = new Date()) {
  const v = await validarSocio(restaurantId, codigo, ahora);
  if ("error" in v) return v;
  if (!v.vigente) return err("La suscripción no está vigente.");
  const b = await db.benefit.findFirst({ where: { id: benefitId, restaurantId } });
  if (!b) return err("Ese beneficio no es de tu local.");
  await db.benefitUse.create({ data: { membershipId: v.socio.id, benefitId: b.id, actorId } });
  await logActivity({ actorId, action: "club_uso", entity: "local", entityId: restaurantId, detail: `${v.socio.code}: ${b.title}` });
  return { ok: `Listo: ${b.title} para ${v.socio.user.name}.` };
}

// El cliente cancela: sigue siendo socio hasta el fin del mes pagado y no se renueva.
export async function cancelarSuscripcion(userId: string, id: string) {
  const r = await db.membership.updateMany({ where: { id, userId, status: "ACTIVE" }, data: { status: "CANCELLED" } });
  if (r.count === 0) return err("No hay una suscripción activa para cancelar.");
  return { ok: "Cancelada. Seguís siendo socio hasta fin de mes." };
}

// Mercado Pago cobró la cuota del mes (débito automático): se extiende un mes desde donde vencía.
export async function renovarConPago(id: string, providerId: string, ahora = new Date()) {
  const m = await db.membership.findUnique({ where: { id } });
  if (!m || !["ACTIVE", "EXPIRED"].includes(m.status)) return err("No hay una suscripción para renovar.");
  const desde = m.periodEnd && m.periodEnd.getTime() > ahora.getTime() ? m.periodEnd : ahora;
  await db.membership.update({ where: { id }, data: { status: "ACTIVE", periodEnd: new Date(desde.getTime() + MES_MS) } });
  await db.payment.create({ data: { restaurantId: m.restaurantId, kind: "SUBSCRIPTION", refId: m.id, amount: m.price, method: "MP", providerId } });
  return { ok: "Renovada." };
}

// Margen para que Mercado Pago cobre la cuota (reintenta hasta 10 días).
const GRACIA_MS = 10 * 86_400_000;

// Corre una vez por día. Da de baja las canceladas vencidas (D3).
// Con Mercado Pago, la renovación la trae el aviso del débito (renovarConPago); si no llegó en 10 días, vence.
// Con pagos simulados (desarrollo) se renueva sola.
export async function renovarSuscripciones(ahora = new Date(), simulado = true) {
  const vencidas = await db.membership.findMany({ where: { status: { in: ["ACTIVE", "CANCELLED"] }, periodEnd: { lte: ahora } } });
  let renovadas = 0;
  for (const m of vencidas) {
    if (m.status === "CANCELLED") {
      await db.membership.update({ where: { id: m.id }, data: { status: "EXPIRED" } });
      continue;
    }
    if (!simulado || m.mpPreapprovalId) {
      if (m.periodEnd!.getTime() + GRACIA_MS < ahora.getTime()) await db.membership.update({ where: { id: m.id }, data: { status: "EXPIRED" } });
      continue;
    }
    await db.membership.update({ where: { id: m.id }, data: { periodEnd: new Date(m.periodEnd!.getTime() + MES_MS) } });
    await db.payment.create({ data: { restaurantId: m.restaurantId, kind: "SUBSCRIPTION", refId: m.id, amount: m.price, method: "MP" } });
    renovadas++;
  }
  return { renovadas, bajas: vencidas.length - renovadas };
}
