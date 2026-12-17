-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "VolunteerAssignmentStatus" ADD VALUE 'Invited';
ALTER TYPE "VolunteerAssignmentStatus" ADD VALUE 'Accepted';
ALTER TYPE "VolunteerAssignmentStatus" ADD VALUE 'InProgress';
ALTER TYPE "VolunteerAssignmentStatus" ADD VALUE 'Rejected';
ALTER TYPE "VolunteerAssignmentStatus" ADD VALUE 'Cancelled';
ALTER TYPE "VolunteerAssignmentStatus" ADD VALUE 'Reassigned';

-- AlterTable
ALTER TABLE "volunteer_assignments" ADD COLUMN     "checked_in_at" TIMESTAMPTZ,
ADD COLUMN     "checked_out_at" TIMESTAMPTZ,
ADD COLUMN     "decision_remarks" TEXT,
ADD COLUMN     "performance_notes" TEXT,
ADD COLUMN     "performance_rating" INTEGER,
ADD COLUMN     "reporting_location" VARCHAR(180),
ADD COLUMN     "reporting_time" TIMESTAMPTZ,
ADD COLUMN     "source" VARCHAR(30) NOT NULL DEFAULT 'Assigned';

-- AlterTable
ALTER TABLE "volunteer_profiles" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "emergency_contact_name" VARCHAR(120),
ADD COLUMN     "experience_summary" TEXT,
ADD COLUMN     "preferred_shifts" VARCHAR(150),
ADD COLUMN     "preferred_sports" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "volunteer_tasks" (
    "task_id" BIGSERIAL NOT NULL,
    "assignment_id" BIGINT NOT NULL,
    "event_id" BIGINT NOT NULL,
    "assigned_by_id" BIGINT,
    "title" VARCHAR(160) NOT NULL,
    "category" VARCHAR(80),
    "description" TEXT,
    "location" VARCHAR(160),
    "due_time" VARCHAR(100),
    "status" VARCHAR(30) NOT NULL DEFAULT 'Assigned',
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "volunteer_tasks_pkey" PRIMARY KEY ("task_id")
);

-- CreateIndex
CREATE INDEX "volunteer_tasks_assignment_id_status_idx" ON "volunteer_tasks"("assignment_id", "status");

-- CreateIndex
CREATE INDEX "volunteer_tasks_event_id_status_idx" ON "volunteer_tasks"("event_id", "status");

-- AddForeignKey
ALTER TABLE "volunteer_tasks" ADD CONSTRAINT "volunteer_tasks_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "volunteer_assignments"("assignment_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_tasks" ADD CONSTRAINT "volunteer_tasks_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_tasks" ADD CONSTRAINT "volunteer_tasks_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
