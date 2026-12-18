// Reserva del cliente (bloque 5): disponibilidad por mesas, seña y cancelación.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { estaAbierto } from "./pedido-service";
import { registrarCambio } from "./dia-service";
import { devolverPagos } from "./pagos";
import { PASOS_RESERVA, puedePasar } from "./estados";

type Err = { error: string };
const err = (error: string): Err => ({ error });

export const DURACION_MIN = 120; // cuánto ocupa una mesa una reserva, si el local no eligió otro tiempo
const ANTICIPACION_MIN = 30;
const MAX_DIAS = 30;
export const CANCELA_SIN_CARGO_H = 24; // cancelando antes de esto, se devuelve la seña
const OCUPAN = ["DEPOSIT_PENDING", "PENDING", "CONFIRMED", "ARRIVED"];

// ¿Hay una mesa libre para esa cantidad de gente a esa hora (y en ese sector, si eligió uno)?
// Reparte las reservas que se superponen en la mesa más chica que les sirve (o la que ya tienen
// asignada), respetando el sector que eligió cada una.
const mismoSector = (a: string | null, b: string | null | undefined) => !b || (a ?? "").trim().toLowerCase() === b.trim().toLowerCase();

async function mesaLibre(restaurantId: string, people: number, fecha: Date, minutos = DURACION_MIN, sector?: string | null) {
  const mesas = await db.diningTable.findMany({ where: { restaurantId }, orderBy: { seats: "asc" } });
  const margen = minutos * 60_000;
  const otras = await db.reservation.findMany({
    where: { restaurantId, status: { in: OCUPAN }, date: { gt: new Date(fecha.getTime() - margen), lt: new Date(fecha.getTime() + margen) } },
    orderBy: { people: "desc" },
  });
  const ocupadas = new Set(otras.map((o) => o.tableId).filter(Boolean) as string[]);
  // Primero las que pidieron sector (tienen menos opciones), después las demás.
  const sinMesa = otras.filter((x) => !x.tableId).sort((a, b) => Number(!a.sector) - Number(!b.sector));
  for (const o of sinMesa) {
    const m = mesas.find((t) => !ocupadas.has(t.id) && t.seats >= o.people && mismoSector(t.sector, o.sector));
    if (m) ocupadas.add(m.id);
  }
  return mesas.some((t) => !ocupadas.has(t.id) && t.seats >= people && mismoSector(t.sector, sector));
}

export async function hayLugar(restaurantId: string, people: number, fecha: Date, ahora = new Date(), sector?: string | null) {
  const r = await db.restaurant.findUniqueOrThrow({ where: { id: restaurantId } });
  if (await mesaLibre(restaurantId, people, fecha, r.reservationMinutes, sector)) return { hay: true, sugerencias: [] as Date[] };
  const sugerencias: Date[] = [];
  for (let paso = 1; paso <= 6 && sugerencias.length < 3; paso++) {
    for (const signo of [-1, 1]) {
      const t = new Date(fecha.getTime() + signo * paso * 30 * 60_000);
      if (t.getTime() < ahora.getTime() + ANTICIPACION_MIN * 60_000 || !estaAbierto(r.openingHours, t)) continue;
      if (await mesaLibre(restaurantId, people, t, r.reservationMinutes, sector)) sugerencias.push(t);
    }
  }
  return { hay: false, sugerencias: sugerencias.slice(0, 3).sort((a, b) => a.getTime() - b.getTime()) };
}

const reservaSchema = z.object({
  slug: z.string().min(1),
  name: z.string().trim().min(2, "Poné tu nombre.").max(80),
  phone: z.string().trim().regex(/^[\d\s+()-]{6,25}$/, "Poné un teléfono válido."),
  people: z.number().int("Personas sin decimales.").min(1, "Al menos 1 persona.").max(40, "Para más de 40 personas, llamá al local."),
  date: z.coerce.date("Elegí día y hora."),
  notes: z.string().trim().max(300).optional(),
  sector: z.string().trim().max(40).optional(),
});

export async function crearReserva(input: z.input<typeof reservaSchema>, ahora = new Date()) {
  const p = reservaSchema.safeParse(input);
  if (!p.success) return err(p.error.issues[0].message);
  const d = p.data;
  const r = await db.restaurant.findUnique({ where: { slug: d.slug } });
  if (!r || r.status !== "PUBLISHED") return err("Este local no está tomando reservas.");
  const mesas = await db.diningTable.findMany({ where: { restaurantId: r.id }, select: { seats: true, sector: true } });
  if (!mesas.length) return err("Este local no toma reservas.");
  // El sector se guarda escrito como lo cargó el local (Patio, no patio).
  const sector = d.sector ? mesas.find((m) => m.sector && mismoSector(m.sector, d.sector))?.sector : null;
  if (d.sector && !sector) return err("Ese sector no existe en este local. Elegí otro.");
  const mayor = mesas.filter((m) => mismoSector(m.sector, sector)).reduce((a, m) => (m.seats > a.seats ? m : a));
  if (d.people > mayor.seats) return err(`La mesa más grande${sector ? ` en ${sector}` : ""} es de ${mayor.seats}. Para más gente, llamá al local.`);
  if (d.date.getTime() < ahora.getTime() + ANTICIPACION_MIN * 60_000) return err("Reservá con al menos media hora de anticipación.");
  if (d.date.getTime() > ahora.getTime() + MAX_DIAS * 86_400_000) return err(`Se puede reservar hasta ${MAX_DIAS} días antes.`);
  if (!estaAbierto(r.openingHours, d.date)) return err("El local está cerrado a esa hora.");
  const lugar = await hayLugar(r.id, d.people, d.date, ahora, sector);
  if (!lugar.hay) return { error: sector ? `No hay mesa libre en ${sector} a esa hora.` : "No hay mesa libre a esa hora.", sugerencias: lugar.sugerencias };

  const deposit = r.depositMode === "PER_PERSON" ? (r.depositAmount ?? 0) * d.people : r.depositMode === "FIXED" ? (r.depositAmount ?? 0) : 0;
  const status = deposit > 0 ? "DEPOSIT_PENDING" : "PENDING";
  const reservation = await db.reservation.create({
    data: {
      restaurantId: r.id,
      publicToken: randomBytes(18).toString("base64url"),
      customerName: d.name,
      customerPhone: d.phone,
      people: d.people,
      date: d.date,
      notes: d.notes || null,
      sector,
      status,
      deposit,
    },
  });
  await registrarCambio("reservation", reservation.id, null, status, null);
  return { reservation };
}

// La pasarela avisa que se pagó la seña. Idempotente.
export async function acreditarSena(id: string, method: "MP" | "TRANSFER", providerId?: string) {
  const r = await db.reservation.findUnique({ where: { id } });
  if (!r) return err("No existe la reserva.");
  const cambio = await db.reservation.updateMany({ where: { id, status: "DEPOSIT_PENDING" }, data: { status: "PENDING" } });
  if (cambio.count === 0) return { ok: "Ya estaba acreditada." };
  await db.payment.create({ data: { restaurantId: r.restaurantId, kind: "DEPOSIT", refId: r.id, amount: r.deposit, method, providerId } });
  await registrarCambio("reservation", r.id, "DEPOSIT_PENDING", "PENDING", null, "Seña pagada");
  return { ok: "Seña acreditada." };
}

// D2: si cancela el cliente, la seña queda para el local.
export async function cancelarReservaCliente(token: string, ahora = new Date()) {
  const r = await db.reservation.findUnique({ where: { publicToken: token } });
  if (!r) return err("No existe la reserva.");
  if (!puedePasar(PASOS_RESERVA, r.status, "CANCELLED")) return err("Esta reserva ya no se puede cancelar.");
  if (r.date.getTime() < ahora.getTime()) return err("La reserva ya pasó.");
  // Con 24 h o más de anticipación se le devuelve la seña; después (o si no va) queda para el local.
  const aTiempo = r.date.getTime() - ahora.getTime() >= CANCELA_SIN_CARGO_H * 3_600_000;
  await db.reservation.update({ where: { id: r.id }, data: { status: "CANCELLED" } });
  if (aTiempo && r.deposit > 0) await devolverPagos(r.id);
  await registrarCambio("reservation", r.id, r.status, "CANCELLED", null, aTiempo ? "Canceló el cliente a tiempo" : "Canceló el cliente");
  if (r.deposit > 0 && r.status !== "DEPOSIT_PENDING")
    return { ok: aTiempo ? "Reserva cancelada. Te devolvemos la seña." : `Reserva cancelada. Como faltaban menos de ${CANCELA_SIN_CARGO_H} h, la seña queda para el local.` };
  return { ok: "Reserva cancelada." };
}
