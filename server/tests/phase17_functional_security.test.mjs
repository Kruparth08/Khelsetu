import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { CookieClient } from './helpers.mjs';

// Ensure webhook HMAC verification has an active test secret during test suite execution
process.env.RAZORPAY_WEBHOOK_SECRET ||= 'khelsetu_test_webhook_secret_123456';

const { default: env } = await import('../src/config/env.js');
const { default: app } = await import('../src/app.js');
const { default: prisma } = await import('../src/config/prisma.js');

export async function runPhase17Tests() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const ts = Date.now();
  const cleanup = { userEmails: [], webhookKeys: [], origWebhookSecret: env.RAZORPAY_WEBHOOK_SECRET };
  const checks = [];
  const ok = (name, detail = '') => checks.push({ name, detail });

  try {
    const anon = new CookieClient(baseUrl);
    const admin = new CookieClient(baseUrl);
    const participant = new CookieClient(baseUrl);
    const organizer = new CookieClient(baseUrl);

    // 1. Health & Security Headers (Helmet)
    const health = await anon.req('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(health.headers.get('x-frame-options'));
    assert.ok(health.headers.get('x-request-id'));
    ok('helmet_security_headers_and_health');

    // 2. CORS Origin Blocking Check
    const evilOrigin = await anon.req('/api/public/events', {
      headers: { Origin: 'https://malicious-attacker.example.com' },
    });
    assert.equal(evilOrigin.status, 403);
    assert.equal(evilOrigin.json?.code, 'CORS_FORBIDDEN');
    ok('cors_origin_protection');

    // 3. Auth Lifecycle: Register, Verify, Login, Cookie HttpOnly, Logout, Forgot & Single-Use Reset
    const testEmail = `sec.athlete.${ts}@khelsetu.in`;
    cleanup.userEmails.push(testEmail);

    const regRes = await anon.req('/api/auth/register', {
      method: 'POST',
      body: {
        firstName: 'Security',
        lastName: 'Tester',
        email: testEmail,
        phoneNo: '9876543210',
        password: 'Password@123',
        confirmPassword: 'Password@123',
        role: 'Participant',
        acceptTerms: true,
      },
    });
    assert.equal(regRes.status, 201, `Register failed: ${regRes.text}`);

    // Duplicate registration blocked
    const dupReg = await anon.req('/api/auth/register', {
      method: 'POST',
      body: {
        firstName: 'Security',
        lastName: 'Tester',
        email: testEmail,
        phoneNo: '9876543210',
        password: 'Password@123',
        confirmPassword: 'Password@123',
        role: 'Participant',
        acceptTerms: true,
      },
    });
    assert.equal(dupReg.status, 409);

    // Unauthenticated protected route blocked
    assert.equal((await anon.req('/api/auth/me')).status, 401);
    assert.equal((await anon.req('/api/admin/overview')).status, 401);

    // Verify account & sign in
    await prisma.user.update({
      where: { email: testEmail },
      data: { isVerified: true, emailVerifiedAt: new Date() },
    });
    const loginRes = await anon.req('/api/auth/login', {
      method: 'POST',
      body: { email: testEmail, password: 'Password@123' },
    });
    assert.equal(loginRes.status, 200);
    const setCookieHeader = loginRes.headers.getSetCookie?.()?.join(';') || '';
    assert.ok(/HttpOnly/i.test(setCookieHeader), 'Auth cookie must set HttpOnly');

    assert.equal((await anon.req('/api/auth/me')).status, 200);
    assert.equal((await anon.req('/api/auth/logout', { method: 'POST' })).status, 200);
    anon.cookies.clear();
    assert.equal((await anon.req('/api/auth/me')).status, 401);

    // Password reset request + deterministic single-use token validation & invalidation
    const forgotRes = await anon.req('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: testEmail },
    });
    assert.equal(forgotRes.status, 200);

    const secUser = await prisma.user.findUnique({ where: { email: testEmail }, select: { id: true } });
    const rawResetToken = crypto.randomBytes(32).toString('hex');
    await prisma.authToken.create({
      data: {
        userId: secUser.id,
        type: 'PASSWORD_RESET',
        tokenHash: crypto.createHash('sha256').update(rawResetToken).digest('hex'),
        expiresAt: new Date(Date.now() + 15 * 60_000),
      },
    });

    const reset1 = await anon.req('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: rawResetToken,
        password: 'NewPassword@456',
        confirmPassword: 'NewPassword@456',
      },
    });
    assert.equal(reset1.status, 200);
    // Reuse of same token must fail
    const reset2 = await anon.req('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: rawResetToken,
        password: 'ThirdPassword@789',
        confirmPassword: 'ThirdPassword@789',
      },
    });
    assert.equal(reset2.status, 400);
    ok('auth_lifecycle_cookies_and_reset_token_invalidation');

    // 4. Role Escalation & Cross-Role Boundary Tests
    for (const [client, email] of [
      [admin, 'admin@khelsetu.in'],
      [organizer, 'organizer@khelsetu.in'],
      [participant, 'participant@khelsetu.in'],
    ]) {
      assert.equal(
        (await client.req('/api/auth/login', {
          method: 'POST',
          body: { email, password: 'KhelSetu@123' },
        })).status,
        200
      );
    }

    assert.equal((await participant.req('/api/admin/users')).status, 403);
    assert.equal((await participant.req('/api/organizer/overview')).status, 403);
    assert.equal((await organizer.req('/api/admin/audit-logs')).status, 403);
    assert.equal((await organizer.req('/api/volunteer/overview')).status, 403);
    ok('rbac_privilege_escalation_blocked');

    // 5. SQL Injection & Malformed Input Resilience
    const sqliPayload = "'; DROP TABLE events; --";
    const sqliSearch = await anon.req(
      `/api/public/events?search=${encodeURIComponent(sqliPayload)}`
    );
    assert.equal(sqliSearch.status, 200);
    const sqliLogin = await anon.req('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@khelsetu.in', password: "' OR '1'='1" },
    });
    assert.equal(sqliLogin.status, 401);
    const eventsCount = await prisma.event.count();
    assert.ok(eventsCount >= 0);
    ok('sql_injection_resilience');

    // 6. Payment Webhook HMAC Signature Verification & Idempotency
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      env.RAZORPAY_WEBHOOK_SECRET = 'khelsetu_test_webhook_secret_123456';
    }
    const webhookBodyObj = {
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: `pay_sec_${ts}`,
            order_id: `order_nonexistent_${ts}`,
          },
        },
      },
    };
    const rawWebhookBody = JSON.stringify(webhookBodyObj);
    const webhookKey = `payment.failed:evt_sec_${ts}`;
    cleanup.webhookKeys.push(webhookKey);

    const badSig = await anon.req('/api/payments/webhook', {
      method: 'POST',
      body: rawWebhookBody,
      headers: {
        'x-razorpay-signature': '0000invalidhexsignature',
        'x-razorpay-event-id': `evt_sec_${ts}`,
      },
    });
    assert.equal(badSig.status, 401);

    const validSig = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawWebhookBody)
      .digest('hex');

    const okHook1 = await anon.req('/api/payments/webhook', {
      method: 'POST',
      body: rawWebhookBody,
      headers: {
        'x-razorpay-signature': validSig,
        'x-razorpay-event-id': `evt_sec_${ts}`,
      },
    });
    assert.equal(okHook1.status, 200);
    assert.equal(okHook1.json.data.alreadyProcessed, false);

    // Duplicate replay must be handled idempotently
    const okHook2 = await anon.req('/api/payments/webhook', {
      method: 'POST',
      body: rawWebhookBody,
      headers: {
        'x-razorpay-signature': validSig,
        'x-razorpay-event-id': `evt_sec_${ts}`,
      },
    });
    assert.equal(okHook2.status, 200);
    assert.equal(okHook2.json.data.alreadyProcessed, true);
    ok('payment_webhook_hmac_and_idempotency');

    // 7. File Upload Type Validation & Traversal Safety
    const form = new FormData();
    form.append('photo', new Blob(['#!/bin/sh\necho bad'], { type: 'application/x-sh' }), 'evil.sh');
    const badUpload = await participant.req('/api/users/profile-photo', {
      method: 'POST',
      body: form,
    });
    assert.equal(badUpload.status, 400);
    assert.equal(badUpload.json?.code, 'INVALID_FILE_TYPE');

    const traversal = await anon.req('/uploads/../../server/.env');
    assert.equal(traversal.status, 404);
    ok('upload_validation_and_path_traversal_guard');

    // 8. Audit Log Verification
    const auditLogs = await admin.req('/api/admin/audit-logs?limit=10');
    assert.equal(auditLogs.status, 200);
    assert.ok(Array.isArray(auditLogs.json.data.logs));
    ok('audit_logs_accessible_to_admin');

    // 9. Frontend Production Bundle Secret Scan (when client/dist exists)
    const distAssetsDir = path.resolve(process.cwd(), '..', 'client', 'dist', 'assets');
    const distExists = await fs
      .access(distAssetsDir)
      .then(() => true)
      .catch(() => false);
    if (distExists) {
      const files = await fs.readdir(distAssetsDir);
      const jsFiles = files.filter((f) => f.endsWith('.js'));
      const sensitiveNeedles = [
        env.JWT_SECRET,
        env.JWT_REFRESH_SECRET,
        env.DATABASE_URL,
        env.RAZORPAY_WEBHOOK_SECRET,
        'khelsetu_dev_jwt_secret',
      ].filter((v) => typeof v === 'string' && v.length >= 12);

      for (const jf of jsFiles) {
        const content = await fs.readFile(path.join(distAssetsDir, jf), 'utf8');
        for (const secret of sensitiveNeedles) {
          assert.ok(
            !content.includes(secret),
            `Frontend bundle ${jf} leaked sensitive server string`
          );
        }
      }
      ok('client_bundle_secret_scan', `Scanned ${jsFiles.length} asset bundle(s)`);
    }

    console.log('PHASE_17_SECURITY_QA_ALL_CHECKS_PASSED');
    console.log(JSON.stringify({ count: checks.length, checks }, null, 2));
  } finally {
    env.RAZORPAY_WEBHOOK_SECRET = cleanup.origWebhookSecret;
    if (cleanup.webhookKeys.length) {
      await prisma.paymentWebhookLog
        .deleteMany({ where: { eventKey: { in: cleanup.webhookKeys } } })
        .catch(() => {});
    }
    if (cleanup.userEmails.length) {
      const users = await prisma.user.findMany({
        where: { email: { in: cleanup.userEmails } },
        select: { id: true },
      });
      const uids = users.map((u) => u.id);
      if (uids.length) {
        await prisma.auditLog.deleteMany({ where: { actorId: { in: uids } } }).catch(() => {});
        await prisma.authToken.deleteMany({ where: { userId: { in: uids } } }).catch(() => {});
        await prisma.authSession.deleteMany({ where: { userId: { in: uids } } }).catch(() => {});
        await prisma.participantProfile.deleteMany({ where: { userId: { in: uids } } }).catch(() => {});
        await prisma.userRole.deleteMany({ where: { userId: { in: uids } } }).catch(() => {});
        await prisma.user.deleteMany({ where: { id: { in: uids } } }).catch(() => {});
      }
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  try {
    await runPhase17Tests();
  } finally {
    await prisma.$disconnect();
  }
}
