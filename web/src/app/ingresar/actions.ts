"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/passwords";
import { createSession, deleteSession, inicioDe } from "@/lib/session";
import { logActivity } from "@/lib/activity";

export type LoginState = { error?: string } | undefined;

const schema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1),
});

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Completá email y contraseña." };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const ok = user && (await verifyPassword(parsed.data.password, user.passwordHash));
  if (!user || !ok) return { error: "Email o contraseña incorrectos." };
  if (!user.active) return { error: "Tu usuario está bloqueado. Hablá con el administrador." };

  await createSession(user.id);
  await logActivity({ actorId: user.id, action: "ingresar", entity: "usuario", entityId: user.id });
  // Un cliente que venía de un local vuelve ahí. Solo rutas internas.
  const volver = String(formData.get("volver") ?? "");
  if (user.role === "CUSTOMER" && /^\/(l\/[a-z0-9-]+\/socio|socio)$/.test(volver)) redirect(volver);
  redirect(inicioDe(user));
}

export async function logout() {
  await deleteSession();
  redirect("/ingresar");
}
