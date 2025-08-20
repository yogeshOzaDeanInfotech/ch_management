import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.PRISMA_LOG_QUERIES === 'true' ? ['error', 'warn', 'query'] : ['error', 'warn'],
});

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
