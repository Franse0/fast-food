"use server";

import { pedirRecupero, usarRecupero } from "@/lib/clave-service";
import type { FormResult } from "@/app/admin/actions";

// El token nunca vuelve a la pantalla: solo viaja por mail.
export async function olvideClave(_: FormResult, f: FormData): Promise<FormResult> {
  const r = await pedirRecupero(String(f.get("email") ?? ""));
  return { ok: r.ok };
}

export async function nuevaClave(_: FormResult, f: FormData): Promise<FormResult> {
  if (String(f.get("password") ?? "") !== String(f.get("password2") ?? "")) return { error: "Las dos contraseñas no coinciden." };
  return usarRecupero(String(f.get("token") ?? ""), String(f.get("password") ?? ""));
}
