import { isCloudinaryConfigured } from './cloudinary.js';
import { isEmailConfigured } from './email.js';
import env from './env.js';
import { isPaymentGatewayConfigured } from './payment.js';
import prisma, { checkDatabaseConnection } from './prisma.js';

async function runCheck() {
  const db = await checkDatabaseConnection();
  console.log('--- KhelSetu Phase 1 Foundation Check ---');
  console.log('Environment:', env.NODE_ENV);
  console.log('Port:', env.PORT);
  console.log('CORS Origins:', env.corsOrigins.join(', '));
  console.log('Database (PostgreSQL + Prisma):', db.connected ? 'CONNECTED' : `NOT CONNECTED (${db.reason})`);
  console.log('Cloudinary configured:', isCloudinaryConfigured());
  console.log('Email configured:', isEmailConfigured());
  console.log('Razorpay configured:', isPaymentGatewayConfigured());
  await prisma.$disconnect();
}

runCheck().catch((err) => {
  console.error('Setup check failed:', err);
  process.exit(1);
});
