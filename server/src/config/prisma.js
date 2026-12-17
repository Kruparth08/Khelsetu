import { PrismaClient } from '@prisma/client';
import env from './env.js';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__khelsetuPrisma ||
  new PrismaClient({
    log: env.isDev ? ['warn', 'error'] : ['error'],
  });

if (!env.isProd) {
  globalForPrisma.__khelsetuPrisma = prisma;
}

export async function checkDatabaseConnection() {
  if (!env.DATABASE_URL) {
    return {
      connected: false,
      reason: 'DATABASE_URL is not configured in server/.env',
    };
  }
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { connected: true };
  } catch (err) {
    return {
      connected: false,
      reason: err.message,
    };
  }
}

export default prisma;
