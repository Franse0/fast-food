// Crea el primer administrador de la plataforma.
// Uso: npm run crear-admin -- <email> <nombre> <contraseña>
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

async function main() {
  const [email, name, password] = process.argv.slice(2);
  if (!email || !name || !password || password.length < 8) {
    console.error("Uso: npm run crear-admin -- <email> <nombre> <contraseña de 8 o más caracteres>");
    process.exit(1);
  }
  const db = new PrismaClient();
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await db.user.upsert({
    where: { email: email.toLowerCase() },
    update: { role: "ADMIN", active: true, passwordHash, name },
    create: { email: email.toLowerCase(), name, passwordHash, role: "ADMIN" },
  });
  await db.activityLog.create({
    data: { actorId: null, action: "crear_admin", entity: "usuario", entityId: user.id, detail: user.email },
  });
  console.log(`Administrador listo: ${user.email}`);
  await db.$disconnect();
}

main();
