// Corre las pruebas contra una base SQLite aparte (prisma/test.db), nunca la de desarrollo.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

// GEOCODIFICAR=0: las pruebas nunca le piden coordenadas a Nominatim de verdad.
const env = { ...process.env, DATABASE_URL: "file:./test.db", GEOCODIFICAR: "0" };
const run = (cmd) => execSync(cmd, { stdio: "inherit", env });

rmSync(new URL("../prisma/test.db", import.meta.url), { force: true });
run("npx prisma migrate deploy");
run("npx tsx --test --test-concurrency=1 tests/*.test.ts");
