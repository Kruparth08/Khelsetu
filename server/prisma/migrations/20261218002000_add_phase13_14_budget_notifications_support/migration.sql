-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('Venue', 'Equipment', 'StaffAndOfficials', 'VolunteerSupport', 'Marketing', 'Medical', 'Hospitality', 'Awards', 'Technology', 'Miscellaneous');

-- CreateEnum
CREATE TYPE "ExpensePaymentStatus" AS ENUM ('Planned', 'Approved', 'Paid', 'Rejected');

-- CreateEnum
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('Delivered', 'Skipped', 'Failed', 'Retrying');

-- AlterTable
ALTER TABLE "contact_inquiries" ADD COLUMN     "assigned_role" VARCHAR(30) NOT NULL DEFAULT 'Admin',
ADD COLUMN     "responded_at" TIMESTAMPTZ,
ADD COLUMN     "responded_by_id" BIGINT,
ADD COLUMN     "response_notes" TEXT,
ADD COLUMN     "ticket_code" VARCHAR(40),
ADD COLUMN     "user_id" BIGINT;

-- CreateTable
CREATE TABLE "event_expenses" (
    "expense_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "budget_id" BIGINT,
    "created_by_id" BIGINT,
    "category" "ExpenseCategory" NOT NULL DEFAULT 'Miscellaneous',
    "title" VARCHAR(180) NOT NULL,
    "vendor_name" VARCHAR(150),
    "expense_date" TIMESTAMPTZ,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "estimated_cost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "actual_cost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "receipt_url" TEXT,
    "payment_status" "ExpensePaymentStatus" NOT NULL DEFAULT 'Planned',
    "remarks" TEXT,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_expenses_pkey" PRIMARY KEY ("expense_id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "notification_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "event_id" BIGINT,
    "actor_id" BIGINT,
    "trigger_type" VARCHAR(80) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "message" TEXT NOT NULL,
    "link_url" VARCHAR(300),
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ,
    "send_email" BOOLEAN NOT NULL DEFAULT true,
    "email_status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'Skipped',
    "email_error" TEXT,
    "email_attempts" INTEGER NOT NULL DEFAULT 0,
    "emailed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("notification_id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "preference_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "registration_updates" BOOLEAN NOT NULL DEFAULT true,
    "payment_updates" BOOLEAN NOT NULL DEFAULT true,
    "event_updates" BOOLEAN NOT NULL DEFAULT true,
    "volunteer_updates" BOOLEAN NOT NULL DEFAULT true,
    "certificate_updates" BOOLEAN NOT NULL DEFAULT true,
    "announcements_enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("preference_id")
);

-- CreateIndex
CREATE INDEX "event_expenses_event_id_category_is_archived_idx" ON "event_expenses"("event_id", "category", "is_archived");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX "notifications_event_id_created_at_idx" ON "notifications"("event_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "notification_preferences"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "contact_inquiries_ticket_code_key" ON "contact_inquiries"("ticket_code");

-- CreateIndex
CREATE INDEX "contact_inquiries_user_id_idx" ON "contact_inquiries"("user_id");

-- AddForeignKey
ALTER TABLE "contact_inquiries" ADD CONSTRAINT "contact_inquiries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_inquiries" ADD CONSTRAINT "contact_inquiries_responded_by_id_fkey" FOREIGN KEY ("responded_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_expenses" ADD CONSTRAINT "event_expenses_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_expenses" ADD CONSTRAINT "event_expenses_budget_id_fkey" FOREIGN KEY ("budget_id") REFERENCES "event_budgets"("budget_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_expenses" ADD CONSTRAINT "event_expenses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
