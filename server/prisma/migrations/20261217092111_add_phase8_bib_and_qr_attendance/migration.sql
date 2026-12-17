-- AlterTable
ALTER TABLE "events" ADD COLUMN     "bib_config_json" JSONB,
ADD COLUMN     "checkpoints_json" JSONB;

-- CreateTable
CREATE TABLE "bib_allocation_histories" (
    "bib_history_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "registration_id" BIGINT NOT NULL,
    "actor_id" BIGINT,
    "previous_bib" VARCHAR(30),
    "new_bib" VARCHAR(30) NOT NULL,
    "allocation_mode" VARCHAR(30) NOT NULL DEFAULT 'Manual',
    "group_label" VARCHAR(120),
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bib_allocation_histories_pkey" PRIMARY KEY ("bib_history_id")
);

-- CreateTable
CREATE TABLE "attendance_logs" (
    "attendance_log_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "registration_id" BIGINT NOT NULL,
    "scanned_by_id" BIGINT,
    "checkpoint_name" VARCHAR(100) NOT NULL DEFAULT 'Main Entry',
    "action_type" VARCHAR(30) NOT NULL DEFAULT 'QRScan',
    "previous_status" "AttendanceStatus",
    "new_status" "AttendanceStatus" NOT NULL,
    "is_override" BOOLEAN NOT NULL DEFAULT false,
    "device_info" VARCHAR(200),
    "remarks" TEXT,
    "scanned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_logs_pkey" PRIMARY KEY ("attendance_log_id")
);

-- CreateIndex
CREATE INDEX "bib_allocation_histories_event_id_created_at_idx" ON "bib_allocation_histories"("event_id", "created_at");

-- CreateIndex
CREATE INDEX "bib_allocation_histories_registration_id_idx" ON "bib_allocation_histories"("registration_id");

-- CreateIndex
CREATE INDEX "attendance_logs_event_id_checkpoint_name_scanned_at_idx" ON "attendance_logs"("event_id", "checkpoint_name", "scanned_at");

-- CreateIndex
CREATE INDEX "attendance_logs_registration_id_scanned_at_idx" ON "attendance_logs"("registration_id", "scanned_at");

-- AddForeignKey
ALTER TABLE "bib_allocation_histories" ADD CONSTRAINT "bib_allocation_histories_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bib_allocation_histories" ADD CONSTRAINT "bib_allocation_histories_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bib_allocation_histories" ADD CONSTRAINT "bib_allocation_histories_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_logs" ADD CONSTRAINT "attendance_logs_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_logs" ADD CONSTRAINT "attendance_logs_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("registration_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_logs" ADD CONSTRAINT "attendance_logs_scanned_by_id_fkey" FOREIGN KEY ("scanned_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
