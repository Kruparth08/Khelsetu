-- DropIndex
DROP INDEX "gallery_media_album_id_is_published_idx";

-- AlterTable
ALTER TABLE "certificates" ADD COLUMN     "achievement_text" VARCHAR(200),
ADD COLUMN     "category_label" VARCHAR(100),
ADD COLUMN     "issued_by_id" BIGINT,
ADD COLUMN     "previous_cert_no" VARCHAR(60),
ADD COLUMN     "recipient_name" VARCHAR(160),
ADD COLUMN     "reissue_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "status" VARCHAR(30) NOT NULL DEFAULT 'Issued',
ADD COLUMN     "team_id" BIGINT,
ADD COLUMN     "template_id" BIGINT,
ADD COLUMN     "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "event_results" ADD COLUMN     "category_label" VARCHAR(100),
ADD COLUMN     "competitor_label" VARCHAR(160),
ADD COLUMN     "division_label" VARCHAR(80),
ADD COLUMN     "is_published" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "numeric_score" DECIMAL(12,3),
ADD COLUMN     "recorded_by_id" BIGINT,
ADD COLUMN     "team_id" BIGINT,
ADD COLUMN     "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "participant_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "event_sponsors" ADD COLUMN     "agreement_url" TEXT,
ADD COLUMN     "notes" TEXT;

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "certificate_rule_json" JSONB;

-- AlterTable
ALTER TABLE "gallery_media" ADD COLUMN     "archived_at" TIMESTAMPTZ,
ADD COLUMN     "is_archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_banner" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "participant_consent_confirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "uploaded_by_id" BIGINT;

-- AlterTable
ALTER TABLE "sponsors" ADD COLUMN     "contact_name" VARCHAR(120),
ADD COLUMN     "contact_phone" VARCHAR(25);

-- CreateTable
CREATE TABLE "event_result_histories" (
    "history_id" BIGSERIAL NOT NULL,
    "result_id" BIGINT NOT NULL,
    "editor_id" BIGINT,
    "previous_rank" INTEGER,
    "new_rank" INTEGER,
    "previous_score" VARCHAR(80),
    "new_score" VARCHAR(80),
    "previous_medal" VARCHAR(40),
    "new_medal" VARCHAR(40),
    "reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_result_histories_pkey" PRIMARY KEY ("history_id")
);

-- CreateIndex
CREATE INDEX "event_result_histories_result_id_created_at_idx" ON "event_result_histories"("result_id", "created_at");

-- CreateIndex
CREATE INDEX "event_results_event_id_is_published_rank_idx" ON "event_results"("event_id", "is_published", "rank");

-- CreateIndex
CREATE INDEX "gallery_media_album_id_is_published_is_archived_idx" ON "gallery_media"("album_id", "is_published", "is_archived");

-- AddForeignKey
ALTER TABLE "event_results" ADD CONSTRAINT "event_results_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "event_teams"("team_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_results" ADD CONSTRAINT "event_results_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_result_histories" ADD CONSTRAINT "event_result_histories_result_id_fkey" FOREIGN KEY ("result_id") REFERENCES "event_results"("result_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_result_histories" ADD CONSTRAINT "event_result_histories_editor_id_fkey" FOREIGN KEY ("editor_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "event_teams"("team_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "certificate_templates"("template_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gallery_media" ADD CONSTRAINT "gallery_media_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
