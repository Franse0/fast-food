"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSession, getCurrentUser, requireLocal } from "@/lib/session";
import * as S from "@/lib/socio-service";
import { pagosSimulados, urlDeSuscripcion } from "@/lib/pasarela";
import { cancelarSuscripcionMP } from "@/lib/mercadopago";
import { db } from "@/lib/db";
import type { FormResult } from "@/app/admin/actions";

const volverOk = (v: string) => (/^\/(l\/[a-z0-9-]+\/socio|socio)$/.test(v) ? v : "/socio");

export async function crearCuenta(_: FormResult, f: FormData): Promise<FormResult> {
  const r = await S.crearCuentaCliente({
    name: String(f.get("name") ?? ""),
    email: String(f.get("email") ?? ""),
    phone: String(f.get("phone") ?? ""),
    password: String(f.get("password") ?? ""),
  });
  if ("error" in r) return r;
  await createSession(r.user.id);
  redirect(volverOk(String(f.get("volver") ?? "")));
}

export async function suscribir(_: FormResult, f: FormData): Promise<FormResult> {
  const user = await getCurrentUser();
  const slug = String(f.get("slug") ?? "");
  if (!user || user.role !== "CUSTOMER") redirect(`/ingresar?volver=/l/${slug}/socio`);
  const r = await S.suscribirse(user.id, slug);
  if ("error" in r) return r;
  const url = await urlDeSuscripcion(r.membership.id);
  if (!url) return { error: "No pudimos abrir el pago. Probá de nuevo en un rato." };
  redirect(url);
}

export async function pagoSimuladoSocio(f: FormData) {
  const user = await getCurrentUser();
  if (!pagosSimulados() || !user) redirect("/");
  const id = String(f.get("id") ?? "");
  const m = await db.membership.findFirst({ where: { id, userId: user.id } });
  if (m && f.get("resultado") === "ok") await S.acreditarSuscripcion(m.id, "MP");
  redirect("/socio");
}

export async function cancelarSocio(f: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/ingresar");
  const id = String(f.get("id") ?? "");
  const r = await S.cancelarSuscripcion(user.id, id);
  // Que Mercado Pago no le cobre más. Si no responde, el cron igual la da de baja al vencer.
  if ("ok" in r) await cancelarSuscripcionMP(id).catch(() => undefined);
  revalidatePath("/socio");
}

export async function usarBeneficio(_: FormResult, f: FormData): Promise<FormResult> {
  const { user, restaurant } = await requireLocal({ roles: ["OWNER", "MANAGER", "CASHIER"] });
  return S.registrarUso(user.id, restaurant.id, String(f.get("code") ?? ""), String(f.get("benefitId") ?? ""));
}
