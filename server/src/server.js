import app from './app.js';
import env from './config/env.js';
import prisma from './config/prisma.js';
import logger from './utils/logger.js';

const server = app.listen(env.PORT, () => {
  logger.info('KhelSetu backend server listening', {
    port: env.PORT,
    environment: env.NODE_ENV,
    corsOrigins: env.corsOrigins,
  });
});

async function shutdown(signal) {
  logger.info('Graceful shutdown initiated', { signal });
  server.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
