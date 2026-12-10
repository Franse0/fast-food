import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";

const COOKIE = "sesion";
const DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DURATION_MS);
  await db.session.create({ data: { id: hashToken(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  store.delete(COOKIE);
}

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date() || !session.user.active) return null;
  return session.user;
});

// Corta si quien llama no es administrador activo. Usar en cada página y acción del panel.
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/ingresar");
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

// Adónde va cada usuario al entrar.
export function inicioDe(user: { role: string; mustChangePassword: boolean }) {
  if (user.mustChangePassword) return "/clave";
  if (user.role === "ADMIN") return "/admin";
  if (user.role === "OWNER" || user.role === "STAFF") return "/local";
  return "/";
}

export type RolLocal = "OWNER" | "MANAGER" | "KITCHEN" | "CASHIER";

// Corta si quien llama no es dueño o empleado de un local. Devuelve el local y su rol.
// gestion = true: solo dueño o encargado (configurar el local).
export async function requireLocal({ gestion = true, roles }: { gestion?: boolean; roles?: RolLocal[] } = {}) {
  const user = await getCurrentUser();
  if (!user) redirect("/ingresar");
  if (user.mustChangePassword) redirect("/clave");
  let restaurant;
  let rol: RolLocal;
  if (user.role === "OWNER") {
    restaurant = await db.restaurant.findFirst({ where: { ownerId: user.id } });
    rol = "OWNER";
  } else if (user.role === "STAFF") {
    const s = await db.restaurantStaff.findFirst({ where: { userId: user.id }, include: { restaurant: true } });
    restaurant = s?.restaurant;
    rol = (s?.role ?? "CASHIER") as RolLocal;
  } else {
    redirect(inicioDe(user));
  }
  if (!restaurant) redirect("/");
  if (roles) {
    if (!roles.includes(rol)) redirect(rol === "KITCHEN" || rol === "CASHIER" ? "/local/pedidos" : "/local");
  } else if (gestion && rol !== "OWNER" && rol !== "MANAGER") {
    redirect("/local/pedidos");
  }
  return { user, restaurant, rol };
}
