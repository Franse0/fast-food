// Avisos al cliente en cada cambio de estado (bloque 8). Se guardan en Notification y los manda
// enviarAvisos() (cron cada minuto) por WhatsApp Cloud API o por mail (Resend), si están configurados.
// Sin configurar, esperan: el cliente igual ve el estado en su link de seguimiento.
import { db } from "./db";

export const TEXTO_AVISO: Record<string, string> = {
  "order:PAID": "Recibimos tu pago. El local ya tiene tu pedido.",
  "order:PREPARING": "Tu pedido está en cocina.",
  "order:READY": "¡Tu pedido está listo para retirar!",
  "order:REJECTED": "El local rechazó tu pedido. Te devolvemos la plata.",
  "reservation:CONFIRMED": "Tu reserva está confirmada.",
  "reservation:REJECTED": "El local no puede tomar tu reserva. Si pagaste seña, te la devolvemos.",
  "reservation:CANCELLED": "Tu reserva se canceló.",
};

export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

// Teléfono argentino a formato de WhatsApp (549 + característica + número).
export function telefonoWhatsApp(tel: string) {
  let d = tel.replace(/\D/g, "").replace(/^0+/, "");
  if (d.startsWith("549")) return d;
  if (d.startsWith("54")) d = d.slice(2);
  return `549${d}`;
}

export async function avisarCliente(entity: "order" | "reservation", id: string, estado: string) {
  const texto = TEXTO_AVISO[`${entity}:${estado}`];
  if (!texto) return null;
  const x =
    entity === "order"
      ? await db.order.findUnique({ where: { id }, include: { restaurant: true } })
      : await db.reservation.findUnique({ where: { id }, include: { restaurant: true } });
  if (!x) return null;
  const link = `${appUrl()}/${entity === "order" ? "p" : "r"}/${x.publicToken}`;
  const text = `${x.restaurant.name}: ${texto} ${link}`;
  await db.notification.create({ data: { channel: "WHATSAPP", to: telefonoWhatsApp(x.customerPhone), text, entity, entityId: id } });
  return text;
}

export function encolarMail(to: string, subject: string, text: string) {
  return db.notification.create({ data: { channel: "EMAIL", to, subject, text } });
}

const MAX_INTENTOS = 3;
const VIGENCIA_MS = 2 * 3_600_000; // un aviso de hace más de 2 horas ya no sirve

async function mandar(n: { channel: string; to: string; subject: string | null; text: string }): Promise<"ok" | "sin_config" | "error"> {
  if (n.channel === "WHATSAPP") {
    const token = process.env.WHATSAPP_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_ID;
    if (!token || !phoneId) return "sin_config";
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: n.to, type: "text", text: { body: n.text } }),
    });
    return res.ok ? "ok" : "error";
  }
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) return "sin_config";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: n.to, subject: n.subject ?? "Comanda", text: n.text }),
  });
  return res.ok ? "ok" : "error";
}

export async function enviarAvisos(ahora = new Date()) {
  await db.notification.updateMany({
    where: { status: "PENDING", createdAt: { lt: new Date(ahora.getTime() - VIGENCIA_MS) } },
    data: { status: "FAILED", error: "Venció sin mandarse" },
  });
  const pendientes = await db.notification.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 50 });
  const r = { enviados: 0, fallidos: 0, sinConfigurar: 0 };
  for (const n of pendientes) {
    let res: Awaited<ReturnType<typeof mandar>>;
    try {
      res = await mandar(n);
    } catch {
      res = "error";
    }
    if (res === "sin_config") {
      r.sinConfigurar++;
    } else if (res === "ok") {
      await db.notification.update({ where: { id: n.id }, data: { status: "SENT", sentAt: new Date(), attempts: n.attempts + 1 } });
      r.enviados++;
    } else {
      const attempts = n.attempts + 1;
      await db.notification.update({ where: { id: n.id }, data: { attempts, status: attempts >= MAX_INTENTOS ? "FAILED" : "PENDING", error: "No se pudo mandar" } });
      r.fallidos++;
    }
  }
  return r;
}
