# KhelSetu — Production Deployment & Release Guide (Module 18)

This guide covers deploying the complete **KhelSetu Phase 1** platform (Modules 1–18) with a **React/Vite frontend on Vercel**, **Express/Prisma backend on Render**, and **Managed PostgreSQL**.

---

## 1. Architecture & Target Providers

| Component | Recommended Host | Config File |
| --- | --- | --- |
| Frontend (`client/`) | Vercel | `client/vercel.json` |
| Backend API (`server/`) | Render Web Service | `render.yaml` |
| Database | Managed PostgreSQL (Render / Neon / RDS) | `server/prisma/schema.prisma` |
| Media Storage | Cloudinary | `CLOUDINARY_*` env vars |
| Email | Resend (HTTPS API) or SMTP (Nodemailer) | `RESEND_API_KEY` / `SMTP_*` |
| Payments & Refunds | Razorpay Orders + Signed Webhooks | `RAZORPAY_*` env vars |

---

## 2. Production Environment Variables

### Backend (`server/`)
Set all variables in Render Dashboard (never commit `.env` files):

- `NODE_ENV=production`
- `PORT=5000`
- `TRUST_PROXY=true` (required behind Render/reverse proxies so rate limiting & `req.ip` work properly)
- `DATABASE_URL=postgresql://...?sslmode=require`
- `JWT_SECRET` & `JWT_REFRESH_SECRET`: 32+ character cryptographically random secrets (never dev defaults; `env.js` blocks startup if dev defaults remain in `production`)
- `CORS_ORIGIN=https://your-frontend.vercel.app`
- `CLIENT_URL=https://your-frontend.vercel.app`
- `COOKIE_SECURE=true`
- `COOKIE_SAME_SITE=none` (required when frontend Vercel domain and backend Render domain differ over HTTPS)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `EMAIL_PROVIDER=resend`, `EMAIL_FROM=noreply@yourdomain.com`, `RESEND_API_KEY`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

### Frontend (`client/`)
Set in Vercel Project Environment Variables:
- `VITE_API_BASE_URL=https://your-backend.onrender.com`
- `VITE_APP_NAME=KhelSetu`

---

## 3. Database Migration & Initial Seed

Run on initial provisioning and every release:

```bash
npm --prefix server run prisma:generate
npm --prefix server run prisma:deploy
```

To populate initial roles, sport categories, venues, demo accounts, and reference records safely:

```bash
npm --prefix server run prisma:seed
```

> **Security Note:** Change demo account passwords immediately or override `SEED_DEMO_PASSWORD` before seeding any shared staging environment.

---

## 4. Payment Webhook Setup (Razorpay)

1. Open Razorpay Dashboard → **Settings → Webhooks**.
2. Set Webhook URL to: `https://your-backend.onrender.com/api/payments/webhook`
3. Select events: `payment.captured`, `payment.failed`, `refund.processed`.
4. Copy the Webhook Secret into `RAZORPAY_WEBHOOK_SECRET` on the backend.
5. Backend validates `x-razorpay-signature` via `crypto.timingSafeEqual` against raw request bytes (`req.rawBody`) and deduplicates deliveries in `payment_webhook_logs`.

---

## 5. Pre-Release QA & Verification Commands

Run locally or in CI before tagging a release:

```bash
# 1. Build frontend production bundle
npm run build:client

# 2. Run automated Phase 16 (AI) + Phase 17 (Functional & Security) test suites
npm test

# 3. Verify release readiness & ensure zero secrets leaked in client/dist
npm run release:check
```

---

## 6. Post-Deploy Smoke & Monitoring Checklist

- Verify `GET https://your-api.onrender.com/api/health` returns `200 OK`
- Verify `GET https://your-api.onrender.com/api/health/db` confirms PostgreSQL connectivity
- Verify login cookie sets `HttpOnly; Secure; SameSite=None` in HTTPS browser DevTools
- Verify Admin, Organizer, Participant, and Volunteer role isolation (`403 Forbidden` across roles)
- Configure daily automated PostgreSQL snapshots/backups on your Managed PostgreSQL provider
- Forward structured JSON stdout logs from `server/src/utils/logger.js` to Render Log Streams / Datadog / BetterStack
