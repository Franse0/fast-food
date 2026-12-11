import { PrismaClient } from "@prisma/client";

// En la compu, si falta el .env, se usa la base de desarrollo igual (prisma/dev.db).
if (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production") process.env.DATABASE_URL = "file:./dev.db";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
