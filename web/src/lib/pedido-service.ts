// Pedido para retirar (bloque 4): el cliente pide como invitado (D1) y paga online.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { leerVariantes } from "./variantes";
import { leerHorarios } from "./local-service";
import { registrarCambio } from "./dia-service";

type Err = { error: string };
const err = (error: string): Err => ({ error });

// Día (0 = lunes) y minutos del día en Argentina (UTC-3, sin horario de verano).
function enArgentina(fecha: Date) {
  const ar = new Date(fecha.getTime() - 3 * 3_600_000);
  return { dia: (ar.getUTCDay() + 6) % 7, min: ar.getUTCHours() * 60 + ar.getUTCMinutes() };
}

const aMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// ¿Está abierto? Un turno que cierra después de medianoche (20:00-01:00) sigue al día siguiente.
export function estaAbierto(horariosJson: string | null, fecha: Date) {
  const horas = leerHorarios(horariosJson);
  const { dia, min } = enArgentina(fecha);
  const turno = (d: number) => {
    const h = horas[(d + 7) % 7];
    if (!h) return null;
    const [a, c] = h.split("-").map(aMin);
    return { abre: a, cierra: c <= a ? c + 1440 : c };
  };
  const hoy = turno(dia);
  if (hoy && min >= hoy.abre && min < hoy.cierra) return true;
  const ayer = turno(dia - 1);
  return !!ayer && ayer.cierra > 1440 && min < ayer.cierra - 1440;
}

const pedidoSchema = z.object({
  slug: z.string().min(1),
  name: z.string().trim().min(2, "Poné tu nombre para el retiro.").max(80),
  phone: z.string().trim().regex(/^[\d\s+()-]{6,25}$/, "Poné un teléfono válido."),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        // Opción elegida en cada criterio de variante (["Grande"], ["Grande", "x6"]); vacío si el producto no tiene.
        variante: z.array(z.string().max(20)).max(2).optional(),
        qty: z.number().int().min(1).max(50, "Máximo 50 de cada uno."),
        notes: z.string().trim().max(120).optional(),
      }),
    )
    .min(1, "El pedido está vacío.")
    .max(40, "Demasiados productos distintos."),
});

export async function crearPedido(input: z.input<typeof pedidoSchema>, ahora = new Date()) {
  const p = pedidoSchema.safeParse(input);
  if (!p.success) return err(p.error.issues[0].message);
  const d = p.data;
  const r = await db.restaurant.findUnique({ where: { slug: d.slug } });
  if (!r || r.status !== "PUBLISHED") return err("Este local no está tomando pedidos.");
  if (!r.ordersOpen) return err("El local pausó los pedidos por un rato. Probá en unos minutos.");
  if (!estaAbierto(r.openingHours, ahora)) return err("El local está cerrado ahora.");

  const ids = [...new Set(d.items.map((i) => i.productId))];
  const productos = await db.product.findMany({ where: { id: { in: ids }, restaurantId: r.id, hidden: false } });
  if (productos.length !== ids.length) return err("Algún producto ya no está en la carta. Revisá tu pedido.");
  const soloVer = productos.find((x) => x.soloLectura);
  if (soloVer) return err(`${soloVer.name} se muestra en la carta pero no se puede pedir. Sacalo del pedido.`);
  const sinStock = productos.find((x) => !x.inStock);
  if (sinStock) return err(`No hay más ${sinStock.name}. Sacalo del pedido.`);

  // El precio sale de la carta, nunca de lo que manda el navegador. Con variantes, el de la elegida.
  const items: { productId: string; name: string; price: number; qty: number; notes: string | null }[] = [];
  for (const i of d.items) {
    const prod = productos.find((x) => x.id === i.productId)!;
    const vs = leerVariantes(prod.variants);
    const elegida = i.variante?.length ? i.variante : null;
    if (!vs) {
      if (elegida) return err(`${prod.name} ya no tiene esa opción. Revisá tu pedido.`);
      items.push({ productId: prod.id, name: prod.name, price: prod.price, qty: i.qty, notes: i.notes || null });
      continue;
    }
    if (!elegida) return err(`Elegí la opción de ${prod.name}.`);
    const v = vs.items.find((x) => x.valores.length === elegida.length && x.valores.every((val, k) => val === elegida[k]));
    if (!v) return err(`${prod.name} ya no tiene la opción ${elegida.join(" ")}. Revisá tu pedido.`);
    if (v.soloLectura) return err(`${prod.name} ${elegida.join(" ")} se muestra en la carta pero no se puede pedir. Sacalo del pedido.`);
    items.push({ productId: prod.id, name: `${prod.name} · ${elegida.join(" ")}`, price: v.precio, qty: i.qty, notes: i.notes || null });
  }
  const total = items.reduce((a, i) => a + i.price * i.qty, 0);

  for (let intento = 0; intento < 3; intento++) {
    try {
      const order = await db.$transaction(async (tx) => {
        const ultimo = await tx.order.findFirst({ where: { restaurantId: r.id }, orderBy: { number: "desc" }, select: { number: true } });
        return tx.order.create({
          data: {
            restaurantId: r.id,
            number: (ultimo?.number ?? 0) + 1,
            publicToken: randomBytes(18).toString("base64url"),
            customerName: d.name,
            customerPhone: d.phone,
            notes: d.notes || null,
            total,
            prepMinutes: r.prepMinutes,
            items: { create: items },
          },
        });
      });
      return { order };
    } catch (e) {
      if (intento === 2) throw e; // número repetido por dos pedidos a la vez: reintenta
    }
  }
  return err("No pudimos crear el pedido. Probá de nuevo.");
}

// La pasarela avisa si el pago salió. Es idempotente: acreditar dos veces no duplica.
export async function acreditarPago(orderId: string, pago: { aprobado: boolean; method: "MP" | "TRANSFER"; providerId?: string }) {
  const o = await db.order.findUnique({ where: { id: orderId } });
  if (!o) return err("No existe el pedido.");
  if (!["PENDING_PAYMENT", "PAYMENT_FAILED"].includes(o.status)) return { ok: "Ya estaba acreditado." };
  if (!pago.aprobado) {
    if (o.status !== "PAYMENT_FAILED") {
      await db.order.update({ where: { id: o.id }, data: { status: "PAYMENT_FAILED" } });
      await registrarCambio("order", o.id, o.status, "PAYMENT_FAILED", null);
    }
    return { ok: "Pago rechazado." };
  }
  const cambio = await db.order.updateMany({ where: { id: o.id, status: o.status }, data: { status: "PAID" } });
  if (cambio.count === 0) return { ok: "Ya estaba acreditado." };
  await db.payment.create({ data: { restaurantId: o.restaurantId, kind: "ORDER", refId: o.id, amount: o.total, method: pago.method, providerId: pago.providerId } });
  await registrarCambio("order", o.id, o.status, "PAID", null);
  return { ok: "Pago acreditado." };
}
