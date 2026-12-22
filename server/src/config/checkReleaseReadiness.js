import fs from 'node:fs/promises';
import path from 'node:path';
import { isCloudinaryConfigured } from './cloudinary.js';
import { isEmailConfigured } from './email.js';
import env from './env.js';
import { isPaymentGatewayConfigured } from './payment.js';
import prisma, { checkDatabaseConnection } from './prisma.js';

async function checkReleaseReadiness() {
  const nodeMajor = Number(process.versions.node.split('.')[0] || 0);
  const db = await checkDatabaseConnection();

  let roleCount = 0;
  let categoryCount = 0;
  let userCount = 0;
  let publishedEventCount = 0;

  if (db.connected) {
    [roleCount, categoryCount, userCount, publishedEventCount] = await Promise.all([
      prisma.role.count(),
      prisma.eventCategory.count(),
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.event.count({ where: { deletedAt: null, publicationStatus: 'Published' } }),
    ]);
  }

  const distIndexPath = path.resolve(process.cwd(), '..', 'client', 'dist', 'index.html');
  const distAssetsDir = path.resolve(process.cwd(), '..', 'client', 'dist', 'assets');
  const clientBuilt = await fs
    .access(distIndexPath)
    .then(() => true)
    .catch(() => false);

  let bundleClean = true;
  if (clientBuilt) {
    const assetFiles = (await fs.readdir(distAssetsDir).catch(() => [])).filter((f) =>
      f.endsWith('.js')
    );
    const forbidden = [
      env.JWT_SECRET,
      env.JWT_REFRESH_SECRET,
      env.DATABASE_URL,
      env.RAZORPAY_KEY_SECRET,
      env.RAZORPAY_WEBHOOK_SECRET,
      env.CLOUDINARY_API_SECRET,
    ].filter((s) => typeof s === 'string' && s.length >= 12);

    for (const file of assetFiles) {
      const content = await fs.readFile(path.join(distAssetsDir, file), 'utf8');
      if (forbidden.some((s) => content.includes(s))) {
        bundleClean = false;
        break;
      }
    }
  }

  const usingDevJwt =
    env.JWT_SECRET.startsWith('khelsetu_dev_') ||
    env.JWT_REFRESH_SECRET.startsWith('khelsetu_dev_');

  const report = {
    nodeVersion: process.versions.node,
    nodeSupported: nodeMajor >= 20,
    environment: env.NODE_ENV,
    databaseConnected: db.connected,
    seedCheck: {
      roles: roleCount,
      categories: categoryCount,
      activeUsers: userCount,
      publishedEvents: publishedEventCount,
      healthy: roleCount >= 4 && categoryCount >= 1 && userCount >= 1,
    },
    security: {
      cookieSecure: Boolean(env.COOKIE_SECURE),
      cookieSameSite: env.COOKIE_SAME_SITE || (env.COOKIE_SECURE ? 'none' : 'lax'),
      trustProxy: Boolean(env.isProd || env.TRUST_PROXY),
      usingDevJwtSecrets: usingDevJwt,
      corsOrigins: env.corsOrigins,
      clientBundleBuilt: clientBuilt,
      clientBundleFreeOfSecrets: clientBuilt ? bundleClean : null,
    },
    integrations: {
      cloudinary: isCloudinaryConfigured(),
      email: isEmailConfigured(),
      razorpay: isPaymentGatewayConfigured(),
      razorpayWebhook: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
    },
  };

  console.log('KHELSETU_RELEASE_READINESS_REPORT');
  console.log(JSON.stringify(report, null, 2));

  await prisma.$disconnect();

  if (!report.nodeSupported || !report.databaseConnected || !report.seedCheck.healthy || !bundleClean) {
    process.exit(1);
  }
}

checkReleaseReadiness().catch(async (err) => {
  console.error('Release readiness check failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});
