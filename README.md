# KhelSetu — Sports Event Management Platform (Phase 1 Complete)

Phase 1 delivers the end-to-end Sports Event Management platform supporting **Admin**, **Organizer**, **Participant**, **Volunteer**, and **Visitor** workflows across **Modules 1–18**. (Sports Store / e-commerce modules are intentionally deferred to Phase 2.)

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Vercel/Render/PostgreSQL production deployment instructions.

---

## 1. Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS 4 (`@tailwindcss/vite`), React Router DOM 7, React Hook Form + Zod, Recharts, Lucide React |
| **Backend** | Node.js, Express 5, Helmet, CORS (`credentials: true`), Cookie Parser, Express Rate Limit, PDFKit, Zod validation, structured JSON logger |
| **Database & ORM** | PostgreSQL, Prisma 6 (`@prisma/client`, `prisma`) |
| **Integrations** | Cloudinary (banners/avatars/documents), Nodemailer / Resend (transactional email), Razorpay (HMAC signature & webhook verification) |
| **Deployment & QA** | `render.yaml`, `client/vercel.json`, automated functional & security test suite (`npm test`), release readiness check (`npm run release:check`) |

---

## 2. Project Structure

```text
Khelsetu/
├── client/                         # React 19 + Vite + Tailwind CSS 4 frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/             # StatusPill, shared UI badges
│   │   │   ├── forms/              # Reusable form widgets (Milestones 2+)
│   │   │   ├── layouts/            # MainLayout shell with header & health indicator
│   │   │   └── ui/                 # Card and primitive containers
│   │   ├── contexts/               # AppContext
│   │   ├── features/               # auth, events, registrations, payments, volunteers, certificates, notifications, reports
│   │   ├── hooks/                  # useApiHealth
│   │   ├── pages/                  # public, admin, organizer, participant, volunteer
│   │   ├── routes/                 # AppRoutes
│   │   ├── services/               # apiClient (credentials: 'include')
│   │   └── utils/                  # cn helper
│   ├── .env.example
│   ├── index.html
│   └── vite.config.js
├── server/                         # Node.js + Express 5 + Prisma 6 API
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma           # Foundation schema (Role, User, UserRole, EventCategory, EventSubcategory, AuditLog)
│   │   └── seed.js                 # Idempotent role & sport category/subcategory seed
│   ├── src/
│   │   ├── config/                 # env, prisma, cloudinary, email, payment, checkSetup
│   │   ├── controllers/
│   │   ├── jobs/
│   │   ├── middleware/             # requestLogger, validate (Zod), errorHandler, notFound
│   │   ├── modules/
│   │   ├── repositories/
│   │   ├── routes/                 # /api/health, /api/health/db, /api/health/validate-test
│   │   ├── services/
│   │   ├── utils/                  # AppError, apiResponse, logger
│   │   ├── validators/             # common.validator.js
│   │   ├── app.js
│   │   └── server.js
│   └── .env.example
├── docs/
│   ├── api/                        # khelsetu.postman_collection.json
│   └── database/                   # SCHEMA_NOTES.md
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 3. GitHub Branching Strategy

- `main`: stable, release-ready Phase 1 code
- `develop`: active integration branch for verified milestones
- `feature/<module-name>`: short-lived branches per module (e.g., `feature/auth-rbac`, `feature/event-management`, `feature/razorpay-checkout`)
- Never commit `.env` files or secrets; copy `.env.example` templates locally and keep credentials outside version control.

---

## 4. Local Setup Instructions

### Prerequisites
- Node.js 20+ and npm 10+
- PostgreSQL 15+ running locally (or managed PostgreSQL instance)

### Step 1: Environment Files
1. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `CORS_ORIGIN`.
2. Optionally copy `client/.env.example` to `client/.env` (defaults to `/api`, which Vite proxies to `http://localhost:5000`).
3. Leave optional provider keys (`CLOUDINARY_*`, `SMTP_*` / `RESEND_API_KEY`, `RAZORPAY_*`) blank until those milestone integrations are enabled.

### Step 2: Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### Step 3: Generate Prisma Client, Migrate & Seed
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### Step 4: Verify Configuration & Run Dev Servers
```bash
# Check environment & integration status
npm run check:server

# Terminal 1: Start Express API (http://localhost:5000)
npm run dev:server

# Terminal 2: Start Vite React Client (http://localhost:5173)
npm run dev:client
```

### Step 5: Smoke-Test Foundation Endpoints
- `GET http://localhost:5000/api/health`
- `GET http://localhost:5000/api/health/db`
- `POST http://localhost:5000/api/health/validate-test` with `{ "message": "hello" }`
- Open `http://localhost:5173` to view the live Section 1 verification dashboard.


---

## 5. Phase 2 — Authentication, RBAC & Seeded Accounts

### Seeded Demo Accounts (Password: `KhelSetu@123`)
- **Admin:** `admin@khelsetu.in` → `/admin` (`/admin/users`, `/admin/audit-logs`)
- **Organizer:** `organizer@khelsetu.in` → `/organizer`
- **Participant:** `participant@khelsetu.in` → `/participant`
- **Volunteer:** `volunteer@khelsetu.in` → `/volunteer`

### Core Auth & User API Endpoints
- `POST /api/auth/register`, `/login`, `/refresh`, `/logout`
- `POST /api/auth/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`
- `GET /api/auth/me`, `POST /api/auth/change-password`, `POST /api/auth/deactivate`
- `GET/PATCH /api/users/profile`, `POST /api/users/profile-photo`
- `GET /api/admin/users`, `GET /api/admin/users/:id`, `PATCH /api/admin/users/:id/status`, `PATCH /api/admin/users/:id/roles`, `GET /api/admin/audit-logs`


---

## 6. Section 3 — Public Website & Visitor Discovery

### Public Pages (`client/`)
- `/` Homepage (hero search CTA, DB-backed stats, sport categories, featured/upcoming events, how it works, past highlights & gallery, sponsors, latest blogs, verified feedback, organizer CTA, footer)
- `/events` & `/events/:slug` (search, sport/subcategory, city, date range, free/paid, participation/event type, eligibility filters, sorting, remaining slots, share URL, full venue/schedule/rules/policy/sponsor/gallery/FAQ details)
- `/blogs`, `/blogs/:slug`, `/gallery`, `/sponsors`, `/faq`, `/about`, `/contact`, `/terms`, `/privacy-policy`, `/cancellation-policy`, `/system-status`

### Public APIs (`server/`)
- `GET /api/public/home`, `/categories`, `/events`, `/events/:slugOrId`, `/blogs`, `/blogs/:slug`, `/gallery`, `/sponsors`, `/faqs`
- `POST /api/public/contact`


---

## 7. Section 4 — Admin Dashboard & Administration

### Admin UI Modules (`/admin/*`)
- `/admin` — Overview KPIs, Recharts monthly & sport charts, recent audit activity
- `/admin/events` — Approval queue (`Approve`, `Reject`, `Request Changes`), publish/feature, controlled cancellation, budgets & payments
- `/admin/users` — Search/filter/paginate, RBAC roles, status changes, User Activity Inspector & Edit, CSV export
- `/admin/categories` — Category & subcategory CRUD, image upload, display ordering, safe deletion guard
- `/admin/content` — Sponsors + event linkage, gallery albums/media, blogs (`Draft`, `Published`, `Archived`)
- `/admin/settings` — Feedback moderation & replies, contact inquiries, platform settings, certificate & notification templates


---

## 8. Section 5 — Organizer Dashboard & Event Wizard

### Organizer UI Modules (`/organizer/*`)
- `/organizer` — Organizer KPI overview, payment & volunteer metrics, event performance summaries
- `/organizer/events` — Draft, submitted, changes-requested, and approved events with latest reviewer remarks
- `/organizer/events/new` & `/organizer/events/:id/edit` — 9-Step Event Creation Wizard with completion meter, preview, draft saving, and submission for Admin approval
- `/organizer/events/:id/manage` — Post-approval workspace (details + critical change re-approval, approval history, participant roster + CSV export, volunteer assignment, announcements, refunds & budget balance)
- `/organizer/profile` — Organization profile, logo & verification document uploads, and masked payout settings


---

## 9. Section 6 — Participant Dashboard & Experience

### Participant UI Modules (`/participant/*`)
- `/participant` — Upcoming events, QR passes, BIB badges, pending/failed payments, results/certificates, announcements & personalized recommendations
- `/participant/registrations/:id` — Registration pass, backend payment verification, receipt download, cancellation, refund requests, and post-event feedback
- `/participant/teams` — Create captain teams, invite teammates by email, accept/decline invitations
- `/participant/profile` — Personal/eligibility details, emergency contact, sports interests, ID document upload & participation history
- `/events/:slug` — Integrated Registration & Payment Verification modal for logged-in Participants


---

## 10. Section 7 — Registration Engine, Payments & Refunds (+ Admin 4.7)

- **Registration Engine:** Dynamic custom `registrationFields`, Waitlist (`waitlistEnabled` + Organizer promotion), `RegistrationStatusHistory`, duplicate-registration prevention
- **Payments & Idempotent Webhooks:** Razorpay REST order creation (with dev sandbox fallback), HMAC signature verification (`verifyRazorpaySignature`), raw-body signed webhook (`POST /api/payments/webhook`), immutable payment attempts + payment failure/retry (`POST /api/participant/registrations/:id/retry-payment`), and verified-only receipt (`GET /api/participant/registrations/:id/receipt`)
- **Admin Financial Administration (`/admin/finance`):** Payment transactions ledger, CSV export, and Refund approval/gateway processing with remarks
