// Reserva del cliente (bloque 5): disponibilidad por mesas, seña y cancelación.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { estaAbierto } from "./pedido-service";
import { registrarCambio } from "./dia-service";
import { PASOS_RESERVA, puedePasar } from "./estados";
import { avisarCliente } from "./avisos";

type Err = { error: string };
const err = (error: string): Err => ({ error });

export const DURACION_MIN = 120; // cuánto ocupa una mesa una reserva
const ANTICIPACION_MIN = 30;
const MAX_DIAS = 30;
const OCUPAN = ["DEPOSIT_PENDING", "PENDING", "CONFIRMED", "ARRIVED"];

// ¿Hay una mesa libre para esa cantidad de gente a esa hora? Reparte las reservas que se
// superponen en la mesa más chica que les sirve (o la que ya tienen asignada).
async function mesaLibre(restaurantId: string, people: number, fecha: Date) {
  const mesas = await db.diningTable.findMany({ where: { restaurantId }, orderBy: { seats: "asc" } });
  const margen = DURACION_MIN * 60_000;
  const otras = await db.reservation.findMany({
    where: { restaurantId, status: { in: OCUPAN }, date: { gt: new Date(fecha.getTime() - margen), lt: new Date(fecha.getTime() + margen) } },
    orderBy: { people: "desc" },
  });
  const ocupadas = new Set(otras.map((o) => o.tableId).filter(Boolean) as string[]);
  for (const o of otras.filter((x) => !x.tableId)) {
    const m = mesas.find((t) => !ocupadas.has(t.id) && t.seats >= o.people);
    if (m) ocupadas.add(m.id);
  }
  return mesas.some((t) => !ocupadas.has(t.id) && t.seats >= people);
}

export async function hayLugar(restaurantId: string, people: number, fecha: Date, ahora = new Date()) {
  const r = await db.restaurant.findUniqueOrThrow({ where: { id: restaurantId } });
  if (await mesaLibre(restaurantId, people, fecha)) return { hay: true, sugerencias: [] as Date[] };
  const sugerencias: Date[] = [];
  for (let paso = 1; paso <= 6 && sugerencias.length < 3; paso++) {
    for (const signo of [-1, 1]) {
      const t = new Date(fecha.getTime() + signo * paso * 30 * 60_000);
      if (t.getTime() < ahora.getTime() + ANTICIPACION_MIN * 60_000 || !estaAbierto(r.openingHours, t)) continue;
      if (await mesaLibre(restaurantId, people, t)) sugerencias.push(t);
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
});

export async function crearReserva(input: z.input<typeof reservaSchema>, ahora = new Date()) {
  const p = reservaSchema.safeParse(input);
  if (!p.success) return err(p.error.issues[0].message);
  const d = p.data;
  const r = await db.restaurant.findUnique({ where: { slug: d.slug } });
  if (!r || r.status !== "PUBLISHED") return err("Este local no está tomando reservas.");
  const mayor = await db.diningTable.findFirst({ where: { restaurantId: r.id }, orderBy: { seats: "desc" } });
  if (!mayor) return err("Este local no toma reservas.");
  if (d.people > mayor.seats) return err(`La mesa más grande es de ${mayor.seats}. Para más gente, llamá al local.`);
  if (d.date.getTime() < ahora.getTime() + ANTICIPACION_MIN * 60_000) return err("Reservá con al menos media hora de anticipación.");
  if (d.date.getTime() > ahora.getTime() + MAX_DIAS * 86_400_000) return err(`Se puede reservar hasta ${MAX_DIAS} días antes.`);
  if (!estaAbierto(r.openingHours, d.date)) return err("El local está cerrado a esa hora.");
  const lugar = await hayLugar(r.id, d.people, d.date, ahora);
  if (!lugar.hay) return { error: "No hay mesa libre a esa hora.", sugerencias: lugar.sugerencias };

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
  await db.reservation.update({ where: { id: r.id }, data: { status: "CANCELLED" } });
  await registrarCambio("reservation", r.id, r.status, "CANCELLED", null, "Canceló el cliente");
  await avisarCliente("reservation", r.id, "CANCELLED");
  return { ok: "Reserva cancelada." };
}
