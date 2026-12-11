// Deja la app lista para correr en la compu, en Windows, Mac o Linux:
// crea el .env desde .env.example (si no existe) y crea o actualiza la base.
import { copyFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const env = new URL("../.env", import.meta.url);
if (!existsSync(env)) {
  copyFileSync(new URL("../.env.example", import.meta.url), env);
  console.log("Creé el archivo .env a partir de .env.example.");
}
execSync("npx prisma migrate deploy", { stdio: "inherit", cwd: new URL("..", import.meta.url) });
console.log("\nListo. Ahora: npm run crear-admin -- tu@mail.com \"Tu nombre\" \"una-clave-de-8\"  y después  npm run dev");
