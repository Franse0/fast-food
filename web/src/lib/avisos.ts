// Avisos al cliente en cada cambio de estado. Los manda el local desde su propio WhatsApp: la app le arma
// el mensaje y un botón que lo abre (comunicación directa con su cliente, sin plantillas pagas de Meta).
// La plataforma solo manda mails (recuperar clave) por Resend, con enviarAvisos() (cron cada minuto).
import { db } from "./db";

export const TEXTO_AVISO: Record<string, string> = {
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

type ConLocal = { publicToken: string; customerPhone: string; restaurant: { name: string } };

// El texto que el local le manda al cliente para este estado (null si no hace falta avisar).
export function mensajeAviso(entity: "order" | "reservation", x: ConLocal, estado: string) {
  const texto = TEXTO_AVISO[`${entity}:${estado}`];
  if (!texto) return null;
  return `${x.restaurant.name}: ${texto} ${appUrl()}/${entity === "order" ? "p" : "r"}/${x.publicToken}`;
}

// Link que abre el WhatsApp del local con el mensaje ya escrito para el cliente.
export function linkAviso(entity: "order" | "reservation", x: ConLocal, estado: string) {
  const m = mensajeAviso(entity, x, estado);
  return m ? `https://wa.me/${telefonoWhatsApp(x.customerPhone)}?text=${encodeURIComponent(m)}` : null;
}

export function encolarMail(to: string, subject: string, text: string) {
  return db.notification.create({ data: { channel: "EMAIL", to, subject, text } });
}

const MAX_INTENTOS = 3;
const VIGENCIA_MS = 2 * 3_600_000; // un aviso de hace más de 2 horas ya no sirve

async function mandar(n: { to: string; subject: string | null; text: string }): Promise<"ok" | "sin_config" | "error"> {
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
  const pendientes = await db.notification.findMany({ where: { status: "PENDING", channel: "EMAIL" }, orderBy: { createdAt: "asc" }, take: 50 });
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
