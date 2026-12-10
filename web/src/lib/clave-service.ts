// Recuperar la clave por mail (bloque 8). Se guarda solo el hash del token; vence en 1 hora y sirve una vez.
// Si el mail no existe se responde igual, para no contar quién tiene cuenta.
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { hashPassword } from "./passwords";
import { encolarMail, appUrl } from "./avisos";

const VIDA_MS = 3_600_000;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const OK = "Si el mail tiene cuenta, te mandamos un link para elegir una clave nueva.";

export async function pedirRecupero(email: string, ahora = new Date()) {
  const e = email.trim().toLowerCase();
  const u = await db.user.findUnique({ where: { email: e } });
  if (!u || !u.active) return { ok: OK };
  const recientes = await db.passwordReset.count({ where: { userId: u.id, createdAt: { gt: new Date(ahora.getTime() - VIDA_MS) } } });
  if (recientes >= 3) return { ok: OK };
  const token = randomBytes(32).toString("base64url");
  await db.passwordReset.create({ data: { userId: u.id, tokenHash: hash(token), expiresAt: new Date(ahora.getTime() + VIDA_MS), createdAt: ahora } });
  await encolarMail(
    u.email,
    "Elegí una clave nueva",
    `Hola ${u.name}. Para elegir una clave nueva entrá a ${appUrl()}/clave/nueva/${token}\nEl link vence en 1 hora. Si no lo pediste, ignorá este mail.`,
  );
  return { ok: OK, token };
}

export async function usarRecupero(token: string, clave: string, ahora = new Date()) {
  if (clave.length < 8) return { error: "La clave tiene que tener al menos 8 caracteres." };
  const r = await db.passwordReset.findUnique({ where: { tokenHash: hash(token) } });
  if (!r || r.usedAt || r.expiresAt.getTime() < ahora.getTime()) return { error: "El link venció o ya se usó. Pedí uno nuevo." };
  const usado = await db.passwordReset.updateMany({ where: { id: r.id, usedAt: null }, data: { usedAt: ahora } });
  if (usado.count === 0) return { error: "El link venció o ya se usó. Pedí uno nuevo." };
  await db.user.update({ where: { id: r.userId }, data: { passwordHash: await hashPassword(clave), mustChangePassword: false } });
  // Cierra las sesiones abiertas: si alguien tenía la clave vieja, queda afuera.
  await db.session.deleteMany({ where: { userId: r.userId } });
  return { ok: "Listo, ya podés entrar con tu clave nueva." };
}
