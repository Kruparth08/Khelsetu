# KhelSetu Phase 1 — Database Schema Notes

These notes document the PostgreSQL + Prisma 6 models implemented across **Section 1 (Foundation)** and **Section 2 (Authentication & User Management)**.

## 1. Conventions & Standards

- **ORM:** Prisma 6 (`@prisma/client`, `prisma`) against PostgreSQL.
- **Snake-Case Mapping:** Prisma models map to snake_case PostgreSQL tables and columns (`users`, `roles`, `user_roles`, `auth_sessions`, `auth_tokens`, `organizer_profiles`, `participant_profiles`, `volunteer_profiles`, `event_categories`, `event_subcategories`, `audit_logs`).
- **Timestamps:** Audit columns (`created_at`, `updated_at`, `email_verified_at`, `terms_accepted_at`, `deactivated_at`) use `TIMESTAMPTZ` (`@db.Timestamptz()`).
- **Passwords:** Stored strictly in `users.password_hash` (`VARCHAR(255)`) hashed with `bcryptjs` (12 rounds).
- **Soft Deletion & Retention:** Deactivated users transition to `status = 'Inactive'` with `deactivated_at` recorded; `deleted_at` preserves historical records.

## 2. Implemented Models (`server/prisma/schema.prisma`)

| Model | Table | Purpose |
| --- | --- | --- |
| `Role` | `roles` | Canonical Phase 1 RBAC roles (`Admin`, `Organizer`, `Participant`, `Volunteer`) |
| `User` | `users` | Account identity, phone, demographics, address, verification & status flags |
| `UserRole` | `user_roles` | Many-to-many role assignments with `assigned_at` timestamp |
| `AuthSession` | `auth_sessions` | Refresh-token sessions storing SHA-256 token hashes, expiry, user-agent, IP, and revocation state |
| `AuthToken` | `auth_tokens` | Single-use expiring tokens for `EMAIL_VERIFICATION` and `PASSWORD_RESET` |
| `OrganizerProfile` | `organizer_profiles` | Organization name, type, public contact, website, and admin approval flag |
| `ParticipantProfile` | `participant_profiles` | Emergency contact, blood group, and medical notes |
| `VolunteerProfile` | `volunteer_profiles` | Skills, availability, preferred role, T-shirt size, and emergency phone |
| `EventCategory` | `event_categories` | Top-level sport categories with ordering & activation flags |
| `EventSubcategory` | `event_subcategories` | Sport disciplines scoped under an `EventCategory` |
| `AuditLog` | `audit_logs` | Immutable action trail recording actor, action, entity, details JSON, IP, and timestamp |

## 3. Baseline Seed Data (`server/prisma/seed.js`)

Running `npm run prisma:seed` performs idempotent `upsert` operations for:
- **Roles:** `Admin`, `Organizer`, `Participant`, `Volunteer`
- **Verified Demo Users** (default password `KhelSetu@123`, configurable via `SEED_DEMO_PASSWORD`):
  - `admin@khelsetu.in` (`Admin`)
  - `organizer@khelsetu.in` (`Organizer` + `OrganizerProfile`)
  - `participant@khelsetu.in` (`Participant` + `ParticipantProfile`)
  - `volunteer@khelsetu.in` (`Volunteer` + `VolunteerProfile`)
- **Sport Categories & Subcategories:** Athletics, Cricket, Football, Badminton.


## 4. Section 3 Public Discovery & Content Models

| Model | Table | Purpose |
| --- | --- | --- |
| `Venue` | `venues` | Reusable sports venues with address, map link, facilities, and accessibility notes |
| `Event` | `events` | Sports events with separate `approvalStatus`, `publicationStatus`, `executionStatus`, decimal fees, capacity, rules, policies |
| `EventSchedule` | `event_schedules` | Ordered timeline sessions per event |
| `Sponsor` / `EventSponsor` | `sponsors`, `event_sponsors` | Partner logos, tiers, websites, and event sponsorship associations |
| `GalleryAlbum` / `GalleryMedia` | `gallery_albums`, `gallery_media` | Public event photography albums and captioned media |
| `BlogPost` | `blog_posts` | Community articles (`Draft`, `Published`, `Archived`) |
| `Faq` | `faqs` | Platform-wide and event-specific FAQs |
| `Feedback` | `feedbacks` | Approved public testimonials linked to events |
| `ContactInquiry` | `contact_inquiries` | Public contact & event-specific inquiries |


## 5. Section 4 Admin & Lifecycle Administration Models

| Model | Table | Purpose |
| --- | --- | --- |
| `EventApproval` | `event_approvals` | Immutable reviewer decisions, remarks, previous status & timestamps |
| `Registration` | `registrations` | Event entries with independent `status`, `attendance_status`, unique `(event_id, bib_number)` |
| `Payment` / `RefundRequest` | `payments`, `refund_requests` | Auditable gateway payment and refund records (`DECIMAL(10, 2)`) |
| `EventBudget` | `event_budgets` | Target budget, estimated revenue & actual expenses per event |
| `PlatformSetting` | `platform_settings` | Platform branding, support contact, sender identity, fee %, gateway mode |
| `CertificateTemplate` / `NotificationTemplate` | `certificate_templates`, `notification_templates` | Admin-configurable templates |


## 6. Section 5 Organizer & Operations Extensions

| Model | Table | Purpose |
| --- | --- | --- |
| `VolunteerAssignment` | `volunteer_assignments` | Volunteer role, department, shift time, and assignment status per event |
| `EventAnnouncement` | `event_announcements` | Organizer announcements targeting `All`, `Participants`, or `Volunteers` |
| `OrganizerProfile` (Extended) | `organizer_profiles` | `contact_person`, `address`, `logo_url`, `verification_doc_url`, `verification_remarks`, masked payout metadata |
| `EventBudget` (Extended) | `event_budgets` | `expected_registrations`, `estimated_sponsorship`, itemized `expense_items_json` |


## 7. Section 6 Participant, Teams & Results Models

| Model | Table | Purpose |
| --- | --- | --- |
| `EventTeam`, `TeamMember`, `TeamInvitation` | `event_teams`, `team_members`, `team_invitations` | Team roster management with unique `(event_id, user_id)` preventing conflicting memberships |
| `EventResult`, `Certificate` | `event_results`, `certificates` | Published rankings/scores and unique verifiable certificates |
| `Registration` (Extended) | `registrations` | `participation_mode`, `team_id`, opaque `qr_token_hash` & `qr_token_preview`, `rules_accepted_at`, cancellation metadata |


## 8. Section 7 Registration Engine, Webhooks & Financial Admin Models

| Model | Table | Purpose |
| --- | --- | --- |
| `RegistrationField`, `RegistrationAnswer` | `registration_fields`, `registration_answers` | Event-specific custom form questions and validated participant answers |
| `RegistrationStatusHistory` | `registration_status_history` | Immutable status transitions (`Pending`, `Waitlisted`, `Confirmed`, `Cancelled`) |
| `PaymentWebhookLog` | `payment_webhook_logs` | Unique `event_key` log enforcing idempotent webhook processing |
| `RefundRequest` (Extended) | `refund_requests` | `reviewed_by_id`, `decision_remarks`, and `gateway_refund_id` |
