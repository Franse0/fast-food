// Comisión de la plataforma (bloque 8). No se descuenta de cada pago: al local le llega todo y la
// comisión se calcula por día, sobre lo cobrado sin devoluciones, con el % del local o el general.
import { db } from "./db";
import { comisionEfectiva } from "./admin-service";
import { logActivity } from "./activity";

export function rangoDia(dia: string) {
  const desde = new Date(`${dia}T00:00:00-03:00`);
  return { desde, hasta: new Date(desde.getTime() + 86_400_000) };
}

export async function liquidarDia(dia: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return [];
  const { desde, hasta } = rangoDia(dia);
  const sumas = await db.payment.groupBy({
    by: ["restaurantId"],
    where: { status: "APPROVED", createdAt: { gte: desde, lt: hasta } },
    _sum: { amount: true },
  });
  for (const s of sumas) {
    const ya = await db.commissionSettlement.findUnique({ where: { restaurantId_day: { restaurantId: s.restaurantId, day: dia } } });
    if (ya?.paidAt) continue;
    const base = s._sum.amount ?? 0;
    const pct = (await comisionEfectiva(s.restaurantId)) ?? 0;
    const amount = Math.round((base * pct) / 100);
    await db.commissionSettlement.upsert({
      where: { restaurantId_day: { restaurantId: s.restaurantId, day: dia } },
      update: { base, pct, amount },
      create: { restaurantId: s.restaurantId, day: dia, base, pct, amount },
    });
  }
  return db.commissionSettlement.findMany({ where: { day: dia }, include: { restaurant: true }, orderBy: { amount: "desc" } });
}

export async function marcarCobrada(id: string, actorId: string) {
  const s = await db.commissionSettlement.findUnique({ where: { id } });
  if (!s) return { error: "No existe esa liquidación." };
  if (s.paidAt) return { ok: "Ya estaba cobrada." };
  await db.commissionSettlement.update({ where: { id }, data: { paidAt: new Date() } });
  await logActivity({ actorId, action: "comision_cobrada", entity: "local", entityId: s.restaurantId, detail: `${s.day}: $${s.amount}` });
  return { ok: "Marcada como cobrada." };
}

// Lo que cada local debe de comisión: liquidaciones sin cobrar.
export async function deudaPorLocal() {
  const g = await db.commissionSettlement.groupBy({ by: ["restaurantId"], where: { paidAt: null, amount: { gt: 0 } }, _sum: { amount: true }, _count: true });
  return g.map((x) => ({ restaurantId: x.restaurantId, monto: x._sum.amount ?? 0, dias: x._count }));
}
