-- AlterTable
ALTER TABLE "event_schedules" ADD COLUMN     "assigned_official_id" BIGINT,
ADD COLUMN     "is_published" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "official_name" VARCHAR(120),
ADD COLUMN     "session_type" VARCHAR(40) NOT NULL DEFAULT 'Competition',
ADD COLUMN     "status" VARCHAR(30) NOT NULL DEFAULT 'Scheduled';

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "emergency_contacts_json" JSONB,
ADD COLUMN     "tournament_format" VARCHAR(40);

-- AlterTable
ALTER TABLE "venues" ADD COLUMN     "booking_status" VARCHAR(30) NOT NULL DEFAULT 'Available',
ADD COLUMN     "capacity" INTEGER,
ADD COLUMN     "contact_person" VARCHAR(120),
ADD COLUMN     "contact_phone" VARCHAR(20),
ADD COLUMN     "court_identifiers" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "image_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "instructions" TEXT;

-- CreateTable
CREATE TABLE "tournament_rounds" (
    "round_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "round_number" INTEGER NOT NULL DEFAULT 1,
    "format" VARCHAR(30) NOT NULL DEFAULT 'Knockout',
    "group_name" VARCHAR(60),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tournament_rounds_pkey" PRIMARY KEY ("round_id")
);

-- CreateTable
CREATE TABLE "tournament_matches" (
    "match_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "round_id" BIGINT NOT NULL,
    "match_number" INTEGER NOT NULL DEFAULT 1,
    "group_name" VARCHAR(60),
    "venue_area" VARCHAR(120),
    "scheduled_at" TIMESTAMPTZ,
    "status" VARCHAR(30) NOT NULL DEFAULT 'Scheduled',
    "participant_a_id" BIGINT,
    "team_a_id" BIGINT,
    "competitor_a_label" VARCHAR(160),
    "participant_b_id" BIGINT,
    "team_b_id" BIGINT,
    "competitor_b_label" VARCHAR(160),
    "score_a" INTEGER NOT NULL DEFAULT 0,
    "score_b" INTEGER NOT NULL DEFAULT 0,
    "score_detail" VARCHAR(120),
    "winner_slot" VARCHAR(10),
    "winner_label" VARCHAR(160),
    "next_match_id" BIGINT,
    "next_match_slot" VARCHAR(10),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tournament_matches_pkey" PRIMARY KEY ("match_id")
);

-- CreateTable
CREATE TABLE "event_checklist_items" (
    "checklist_item_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "category" VARCHAR(60) NOT NULL DEFAULT 'Logistics',
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "owner_name" VARCHAR(120),
    "notes" TEXT,
    "completed_by_id" BIGINT,
    "completed_at" TIMESTAMPTZ,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_checklist_items_pkey" PRIMARY KEY ("checklist_item_id")
);

-- CreateTable
CREATE TABLE "event_incidents" (
    "incident_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "reported_by_id" BIGINT,
    "title" VARCHAR(180) NOT NULL,
    "severity" VARCHAR(20) NOT NULL DEFAULT 'Medium',
    "category" VARCHAR(40) NOT NULL DEFAULT 'Logistics',
    "location" VARCHAR(160),
    "description" TEXT NOT NULL,
    "emergency_contact_used" VARCHAR(120),
    "status" VARCHAR(30) NOT NULL DEFAULT 'Open',
    "resolution_notes" TEXT,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_incidents_pkey" PRIMARY KEY ("incident_id")
);

-- CreateIndex
CREATE INDEX "tournament_rounds_event_id_round_number_idx" ON "tournament_rounds"("event_id", "round_number");

-- CreateIndex
CREATE INDEX "tournament_matches_event_id_status_idx" ON "tournament_matches"("event_id", "status");

-- CreateIndex
CREATE INDEX "tournament_matches_round_id_match_number_idx" ON "tournament_matches"("round_id", "match_number");

-- CreateIndex
CREATE INDEX "event_checklist_items_event_id_display_order_idx" ON "event_checklist_items"("event_id", "display_order");

-- CreateIndex
CREATE INDEX "event_incidents_event_id_status_idx" ON "event_incidents"("event_id", "status");

-- AddForeignKey
ALTER TABLE "event_schedules" ADD CONSTRAINT "event_schedules_assigned_official_id_fkey" FOREIGN KEY ("assigned_official_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_rounds" ADD CONSTRAINT "tournament_rounds_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "tournament_rounds"("round_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_participant_a_id_fkey" FOREIGN KEY ("participant_a_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_participant_b_id_fkey" FOREIGN KEY ("participant_b_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_team_a_id_fkey" FOREIGN KEY ("team_a_id") REFERENCES "event_teams"("team_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_team_b_id_fkey" FOREIGN KEY ("team_b_id") REFERENCES "event_teams"("team_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_checklist_items" ADD CONSTRAINT "event_checklist_items_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_checklist_items" ADD CONSTRAINT "event_checklist_items_completed_by_id_fkey" FOREIGN KEY ("completed_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_incidents" ADD CONSTRAINT "event_incidents_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_incidents" ADD CONSTRAINT "event_incidents_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
