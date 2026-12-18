// ¿Está libre una mesa a esa hora? Lo usa el local al confirmar, asignar mesa o cargar una reserva a mano.
import { db } from "./db";
import { hora } from "./formato";

const OCUPAN = ["DEPOSIT_PENDING", "PENDING", "CONFIRMED", "ARRIVED"];

// Devuelve el motivo si la mesa no sirve (chica u ocupada), o null si está libre.
export async function problemaConMesa(restaurantId: string, tableId: string, people: number, fecha: Date, excluirId?: string) {
  const [mesa, local] = await Promise.all([
    db.diningTable.findFirst({ where: { id: tableId, restaurantId } }),
    db.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { reservationMinutes: true } }),
  ]);
  if (!mesa) return "Esa mesa no es de tu local.";
  if (mesa.seats < people) return `${mesa.name} es para ${mesa.seats} y la reserva es de ${people}.`;
  const margen = local.reservationMinutes * 60_000;
  const choca = await db.reservation.findFirst({
    where: {
      restaurantId,
      tableId,
      status: { in: OCUPAN },
      id: excluirId ? { not: excluirId } : undefined,
      date: { gt: new Date(fecha.getTime() - margen), lt: new Date(fecha.getTime() + margen) },
    },
    orderBy: { date: "asc" },
  });
  return choca ? `${mesa.name} está ocupada por ${choca.customerName} a las ${hora(choca.date)}. Elegí otra.` : null;
}
