// Mercado Pago de cada local (bloque 8). El cliente paga con Checkout Pro en la cuenta del local:
// la plata le llega completa y la comisión de la plataforma se calcula aparte, por día (sin marketplace_fee).
// La suscripción de socio es un débito automático mensual (preapproval, D3).
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { cifrar, descifrar } from "./cifrado";
import { acreditarPago } from "./pedido-service";
import { acreditarSena } from "./reserva-service";
import { acreditarSuscripcion, renovarConPago } from "./socio-service";

const API = "https://api.mercadopago.com";
const AUTH = "https://auth.mercadopago.com.ar/authorization";
const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const deLocal = (id: string) => `local:${id}`;

export class ErrorMP extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

async function pedir(metodo: string, ruta: string, token: string | null, body?: unknown, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API}${ruta}`, { method: metodo, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ErrorMP(0, "Mercado Pago no responde.");
  }
  if (!res.ok) throw new ErrorMP(res.status, `Mercado Pago respondió ${res.status} en ${ruta}`);
  return (await res.json()) as Record<string, unknown>;
}

// ---------- Conexión (OAuth) ----------

const firmar = (texto: string) => createHmac("sha256", process.env.CLAVE_CIFRADO ?? "").update(texto).digest("base64url");
const VIDA_ESTADO_MS = 15 * 60_000;

export function urlConectar(restaurantId: string, ahora = Date.now()) {
  const base = `${restaurantId}.${ahora}.${randomBytes(6).toString("base64url")}`;
  const u = new URL(AUTH);
  u.searchParams.set("client_id", process.env.MP_CLIENT_ID ?? "");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("platform_id", "mp");
  u.searchParams.set("state", `${base}.${firmar(base)}`);
  u.searchParams.set("redirect_uri", `${appUrl()}/api/mp/conectar`);
  return u.toString();
}

// El local que pidió conectar, si el estado es nuestro y no venció.
export function leerEstado(state: string, ahora = Date.now()): string | null {
  const partes = state.split(".");
  if (partes.length !== 4) return null;
  const [id, ts, azar, firma] = partes;
  const esperada = Buffer.from(firmar(`${id}.${ts}.${azar}`));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  if (!(ahora - Number(ts) < VIDA_ESTADO_MS)) return null;
  return id;
}

async function guardarTokens(restaurantId: string, t: Record<string, unknown>) {
  await db.restaurant.update({
    where: { id: restaurantId },
    data: {
      mpUserId: String(t.user_id),
      mpAccessToken: cifrar(String(t.access_token), deLocal(restaurantId)),
      mpRefreshToken: t.refresh_token ? cifrar(String(t.refresh_token), deLocal(restaurantId)) : null,
      mpTokenExpiresAt: new Date(Date.now() + Number(t.expires_in ?? 0) * 1000),
      payoutMethod: "MP",
    },
  });
}

export async function conectarMP(restaurantId: string, code: string) {
  try {
    const t = await pedir("POST", "/oauth/token", null, {
      client_id: process.env.MP_CLIENT_ID,
      client_secret: process.env.MP_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: `${appUrl()}/api/mp/conectar`,
    });
    await guardarTokens(restaurantId, t);
    return { ok: "Mercado Pago conectado." };
  } catch {
    return { error: "No pudimos conectar Mercado Pago. Probá de nuevo." };
  }
}

export async function desconectarMP(restaurantId: string) {
  await db.restaurant.update({ where: { id: restaurantId }, data: { mpUserId: null, mpAccessToken: null, mpRefreshToken: null, mpTokenExpiresAt: null } });
  return { ok: "Mercado Pago desconectado." };
}

// Token del local; si vence en menos de 7 días se renueva con el refresh token.
async function tokenDe(restaurantId: string) {
  const r = await db.restaurant.findUnique({ where: { id: restaurantId } });
  if (!r?.mpAccessToken) throw new ErrorMP(0, "El local no conectó Mercado Pago.");
  const vence = r.mpTokenExpiresAt?.getTime() ?? Infinity;
  if (r.mpRefreshToken && vence - Date.now() < 7 * 86_400_000) {
    try {
      const t = await pedir("POST", "/oauth/token", null, {
        client_id: process.env.MP_CLIENT_ID,
        client_secret: process.env.MP_CLIENT_SECRET,
        grant_type: "refresh_token",
        refresh_token: descifrar(r.mpRefreshToken, deLocal(r.id)),
      });
      await guardarTokens(r.id, t);
      return String(t.access_token);
    } catch {
      // Si no se pudo renovar, se usa el que hay mientras siga vigente.
    }
  }
  return descifrar(r.mpAccessToken, deLocal(r.id));
}

export async function tieneMP(restaurantId: string) {
  const r = await db.restaurant.findUnique({ where: { id: restaurantId }, select: { mpAccessToken: true } });
  return !!r?.mpAccessToken;
}

// ---------- Cobrar ----------

// ref: "order:<id>" | "deposit:<id>". Devuelve el link de pago (init_point).
export async function crearPreferencia(p: { restaurantId: string; ref: string; titulo: string; monto: number; volver: string }) {
  const token = await tokenDe(p.restaurantId);
  const volver = `${appUrl()}${p.volver}`;
  const pref = await pedir("POST", "/checkout/preferences", token, {
    items: [{ title: p.titulo, quantity: 1, unit_price: p.monto, currency_id: "ARS" }],
    external_reference: p.ref,
    notification_url: `${appUrl()}/api/mp/aviso?local=${p.restaurantId}`,
    back_urls: { success: volver, failure: volver, pending: volver },
    auto_return: "approved",
    statement_descriptor: "COMANDA",
  });
  return String(pref.init_point);
}

// Socio: débito automático mensual. Devuelve el link para que el cliente lo autorice.
export async function crearSuscripcionMP(membershipId: string) {
  const m = await db.membership.findUniqueOrThrow({ where: { id: membershipId }, include: { user: true, restaurant: true } });
  const token = await tokenDe(m.restaurantId);
  const pre = await pedir("POST", "/preapproval", token, {
    reason: `Club ${m.restaurant.name}`,
    external_reference: `sub:${m.id}`,
    payer_email: m.user.email,
    auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: m.price, currency_id: "ARS" },
    back_url: `${appUrl()}/socio`,
    notification_url: `${appUrl()}/api/mp/aviso?local=${m.restaurantId}`,
    status: "pending",
  });
  await db.membership.update({ where: { id: m.id }, data: { mpPreapprovalId: String(pre.id) } });
  return String(pre.init_point);
}

export async function cancelarSuscripcionMP(membershipId: string) {
  const m = await db.membership.findUnique({ where: { id: membershipId } });
  if (!m?.mpPreapprovalId) return;
  await pedir("PUT", `/preapproval/${m.mpPreapprovalId}`, await tokenDe(m.restaurantId), { status: "cancelled" });
}

// ---------- Avisos de Mercado Pago ----------

const ATRAS_MS = 3_600_000;
const ADELANTE_MS = 5 * 60_000;

export function verificarFirma(p: { secreto: string; firma: string; requestId: string; dataId: string; ahora?: number }) {
  const partes: Record<string, string> = {};
  for (const x of (p.firma ?? "").split(",")) {
    const i = x.indexOf("=");
    if (i > 0) partes[x.slice(0, i).trim()] = x.slice(i + 1).trim();
  }
  const { ts, v1 } = partes;
  if (!ts || !v1) return "sin_firma" as const;
  if (!/^\d{1,16}$/.test(ts) || !/^[0-9a-f]{64}$/i.test(v1)) return "firma_mal" as const;
  const recibida = Buffer.from(v1, "hex");
  const coincide = [...new Set([p.dataId.toLowerCase(), p.dataId])]
    .map((id) => timingSafeEqual(createHmac("sha256", p.secreto).update(`id:${id};request-id:${p.requestId};ts:${ts};`).digest(), recibida))
    .includes(true);
  if (!coincide) return "firma_mal" as const;
  const n = Number(ts);
  const enMs = n < 1e11 ? n * 1000 : n;
  const ahora = p.ahora ?? Date.now();
  return enMs >= ahora - ATRAS_MS && enMs <= ahora + ADELANTE_MS ? ("ok" as const) : ("vieja" as const);
}

// Mira el pago en Mercado Pago (con el token del local) y lo acredita. Idempotente.
export async function procesarAviso(restaurantId: string, aviso: { tipo: string; id: string }) {
  if (!/^\d{1,20}$/.test(aviso.id)) return { ignorado: "id raro" };
  const token = await tokenDe(restaurantId);
  if (aviso.tipo === "payment") {
    const p = await pedir("GET", `/v1/payments/${aviso.id}`, token);
    return acreditarDesdeMP(restaurantId, String(p.id), String(p.status), String(p.external_reference ?? ""), Number(p.transaction_amount));
  }
  if (aviso.tipo === "subscription_authorized_payment") {
    const a = await pedir("GET", `/authorized_payments/${aviso.id}`, token);
    const pago = (a.payment ?? {}) as Record<string, unknown>;
    if (pago.status !== "approved") return { ignorado: "cuota no aprobada" };
    const m = await db.membership.findFirst({ where: { mpPreapprovalId: String(a.preapproval_id), restaurantId } });
    if (!m) return { ignorado: "suscripción desconocida" };
    const providerId = String(pago.id);
    if (await db.payment.findUnique({ where: { providerId } })) return { ignorado: "ya acreditado" };
    if (Number(a.transaction_amount) < m.price) return { ignorado: "monto distinto" };
    if (m.status === "PENDING_PAYMENT") await acreditarSuscripcion(m.id, "MP", new Date(), providerId);
    else await renovarConPago(m.id, providerId);
    return { ok: true };
  }
  return { ignorado: "tipo" };
}

async function acreditarDesdeMP(restaurantId: string, providerId: string, status: string, ref: string, monto: number) {
  if (await db.payment.findUnique({ where: { providerId } })) return { ignorado: "ya acreditado" };
  const [tipo, id] = ref.split(":");
  if (tipo === "order") {
    const o = await db.order.findFirst({ where: { id, restaurantId } });
    if (!o) return { ignorado: "pedido de otro local" };
    if (status === "approved" && monto < o.total) return { ignorado: "monto distinto" };
    if (status !== "approved" && status !== "rejected" && status !== "cancelled") return { ignorado: "pendiente" };
    await acreditarPago(o.id, { aprobado: status === "approved", method: "MP", providerId });
    return { ok: true };
  }
  if (tipo === "deposit") {
    const r = await db.reservation.findFirst({ where: { id, restaurantId } });
    if (!r) return { ignorado: "reserva de otro local" };
    if (status !== "approved" || monto < r.deposit) return { ignorado: "no aprobado" };
    await acreditarSena(r.id, "MP", providerId);
    return { ok: true };
  }
  return { ignorado: "referencia desconocida" };
}

// Devuelve el total de un pago. La clave de idempotencia evita devolver dos veces si se reintenta.
export async function devolverEnMP(restaurantId: string, providerId: string) {
  await pedir("POST", `/v1/payments/${providerId}/refunds`, await tokenDe(restaurantId), {}, { "X-Idempotency-Key": `devolucion-${providerId}` });
}
