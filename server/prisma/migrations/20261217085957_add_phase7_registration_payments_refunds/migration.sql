-- AlterTable
ALTER TABLE "events" ADD COLUMN     "waitlist_enabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "refund_requests" ADD COLUMN     "decision_remarks" TEXT,
ADD COLUMN     "gateway_refund_id" VARCHAR(120),
ADD COLUMN     "reviewed_by_id" BIGINT;

-- CreateTable
CREATE TABLE "registration_fields" (
    "field_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "field_key" VARCHAR(80) NOT NULL,
    "field_type" VARCHAR(30) NOT NULL DEFAULT 'text',
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registration_fields_pkey" PRIMARY KEY ("field_id")
);

-- CreateTable
CREATE TABLE "registration_answers" (
    "answer_id" BIGSERIAL NOT NULL,
    "registration_id" BIGINT NOT NULL,
    "field_id" BIGINT NOT NULL,
    "value_text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registration_answers_pkey" PRIMARY KEY ("answer_id")
);

-- CreateTable
CREATE TABLE "registration_status_history" (
    "history_id" BIGSERIAL NOT NULL,
    "registration_id" BIGINT NOT NULL,
    "changed_by_id" BIGINT,
    "previous_status" "RegistrationStatus",
    "new_status" "RegistrationStatus" NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registration_status_history_pkey" PRIMARY KEY ("history_id")
);

-- CreateTable
CREATE TABLE "payment_webhook_logs" (
    "webhook_log_id" BIGSERIAL NOT NULL,
    "event_key" VARCHAR(180) NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "payload" JSONB NOT NULL,
    "received_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_webhook_logs_pkey" PRIMARY KEY ("webhook_log_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "registration_fields_event_id_field_key_key" ON "registration_fields"("event_id", "field_key");

-- CreateIndex
CREATE UNIQUE INDEX "registration_answers_registration_id_field_id_key" ON "registration_answers"("registration_id", "field_id");

-- CreateIndex
CREATE INDEX "registration_status_history_registration_id_created_at_idx" ON "registration_status_history"("registration_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payment_webhook_logs_event_key_key" ON "payment_webhook_logs"("event_key");

-- AddForeignKey
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_fields" ADD CONSTRAINT "registration_fields_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_answers" ADD CONSTRAINT "registration_answers_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_answers" ADD CONSTRAINT "registration_answers_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "registration_fields"("field_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_status_history" ADD CONSTRAINT "registration_status_history_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_status_history" ADD CONSTRAINT "registration_status_history_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
