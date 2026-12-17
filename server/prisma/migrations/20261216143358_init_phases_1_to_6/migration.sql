-- CreateEnum
CREATE TYPE "RoleName" AS ENUM ('Admin', 'Organizer', 'Participant', 'Volunteer');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('Active', 'Inactive', 'Blocked');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('Male', 'Female', 'Other');

-- CreateEnum
CREATE TYPE "TokenType" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "ParticipationType" AS ENUM ('Individual', 'Team', 'Both');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('Draft', 'Pending', 'Approved', 'Rejected', 'ChangesRequested');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('Unpublished', 'Published', 'Archived');

-- CreateEnum
CREATE TYPE "ExecutionStatus" AS ENUM ('Upcoming', 'Ongoing', 'Completed', 'Cancelled');

-- CreateEnum
CREATE TYPE "BlogStatus" AS ENUM ('Draft', 'Published', 'Archived');

-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('New', 'InReview', 'Resolved');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('Pending', 'Confirmed', 'Cancelled', 'Waitlisted');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('NotCheckedIn', 'CheckedIn', 'Absent');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('Pending', 'Success', 'Failed', 'Refunded');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('Requested', 'Approved', 'Processed', 'Rejected');

-- CreateEnum
CREATE TYPE "VolunteerAssignmentStatus" AS ENUM ('Applied', 'Assigned', 'Completed', 'Declined');

-- CreateEnum
CREATE TYPE "TeamStatus" AS ENUM ('Draft', 'Submitted', 'Confirmed', 'Cancelled');

-- CreateEnum
CREATE TYPE "TeamInvitationStatus" AS ENUM ('Pending', 'Accepted', 'Declined', 'Revoked');

-- CreateTable
CREATE TABLE "roles" (
    "role_id" BIGSERIAL NOT NULL,
    "role_name" "RoleName" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("role_id")
);

-- CreateTable
CREATE TABLE "users" (
    "user_id" BIGSERIAL NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone_no" VARCHAR(20),
    "password_hash" VARCHAR(255) NOT NULL,
    "gender" "Gender",
    "dob" DATE,
    "address" TEXT,
    "city" VARCHAR(100),
    "state" VARCHAR(100),
    "country" VARCHAR(100) NOT NULL DEFAULT 'India',
    "profile_photo" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'Active',
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMPTZ,
    "terms_accepted_at" TIMESTAMPTZ,
    "deactivated_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,
    "assigned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "session_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "user_agent" VARCHAR(255),
    "ip_address" VARCHAR(64),
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("session_id")
);

-- CreateTable
CREATE TABLE "auth_tokens" (
    "token_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "type" "TokenType" NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("token_id")
);

-- CreateTable
CREATE TABLE "organizer_profiles" (
    "organizer_profile_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "organization_name" VARCHAR(150) NOT NULL,
    "organization_type" VARCHAR(80),
    "contact_person" VARCHAR(120),
    "contact_email" VARCHAR(255),
    "contact_phone" VARCHAR(20),
    "address" TEXT,
    "website" VARCHAR(255),
    "logo_url" TEXT,
    "verification_doc_url" TEXT,
    "verification_remarks" TEXT,
    "payout_account_name" VARCHAR(120),
    "payout_account_last4" VARCHAR(10),
    "payout_ifsc" VARCHAR(20),
    "description" TEXT,
    "is_approved" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "organizer_profiles_pkey" PRIMARY KEY ("organizer_profile_id")
);

-- CreateTable
CREATE TABLE "participant_profiles" (
    "participant_profile_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "emergency_contact_name" VARCHAR(120),
    "emergency_contact_phone" VARCHAR(20),
    "blood_group" VARCHAR(10),
    "medical_notes" TEXT,
    "sports_interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_city" VARCHAR(100),
    "id_document_url" TEXT,
    "verification_status" VARCHAR(30) NOT NULL DEFAULT 'Unverified',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "participant_profiles_pkey" PRIMARY KEY ("participant_profile_id")
);

-- CreateTable
CREATE TABLE "volunteer_profiles" (
    "volunteer_profile_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "skills" TEXT,
    "availability" VARCHAR(150),
    "preferred_role" VARCHAR(100),
    "tshirt_size" VARCHAR(10),
    "emergency_contact_phone" VARCHAR(20),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "volunteer_profiles_pkey" PRIMARY KEY ("volunteer_profile_id")
);

-- CreateTable
CREATE TABLE "event_categories" (
    "event_cat_id" BIGSERIAL NOT NULL,
    "cat_name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "image_url" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_categories_pkey" PRIMARY KEY ("event_cat_id")
);

-- CreateTable
CREATE TABLE "event_subcategories" (
    "subcat_id" BIGSERIAL NOT NULL,
    "event_cat_id" BIGINT NOT NULL,
    "subcat_name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_subcategories_pkey" PRIMARY KEY ("subcat_id")
);

-- CreateTable
CREATE TABLE "venues" (
    "venue_id" BIGSERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "address_line" TEXT NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "postal_code" VARCHAR(20),
    "map_link" TEXT,
    "facilities" TEXT,
    "accessibility_info" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "venues_pkey" PRIMARY KEY ("venue_id")
);

-- CreateTable
CREATE TABLE "events" (
    "event_id" BIGSERIAL NOT NULL,
    "organizer_id" BIGINT NOT NULL,
    "event_cat_id" BIGINT NOT NULL,
    "subcat_id" BIGINT,
    "venue_id" BIGINT,
    "title" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "short_summary" VARCHAR(320),
    "description" TEXT NOT NULL,
    "banner_url" TEXT,
    "thumbnail_url" TEXT,
    "event_type" VARCHAR(80),
    "participation_type" "ParticipationType" NOT NULL DEFAULT 'Individual',
    "eligibility" VARCHAR(200),
    "age_group" VARCHAR(100),
    "gender_division" VARCHAR(80),
    "participation_category" VARCHAR(120),
    "rules" TEXT,
    "participant_instructions" TEXT,
    "required_documents" TEXT,
    "facilities_info" TEXT,
    "accessibility_info" TEXT,
    "cancellation_policy" TEXT,
    "time_zone" VARCHAR(60) NOT NULL DEFAULT 'Asia/Kolkata',
    "start_date" TIMESTAMPTZ NOT NULL,
    "end_date" TIMESTAMPTZ NOT NULL,
    "reg_open_date" TIMESTAMPTZ NOT NULL,
    "reg_close_date" TIMESTAMPTZ NOT NULL,
    "is_free" BOOLEAN NOT NULL DEFAULT false,
    "registration_fee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "platform_charge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "early_bird_fee" DECIMAL(10,2),
    "early_bird_end_date" TIMESTAMPTZ,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "max_capacity" INTEGER NOT NULL,
    "registered_count" INTEGER NOT NULL DEFAULT 0,
    "approval_status" "ApprovalStatus" NOT NULL DEFAULT 'Draft',
    "publication_status" "PublicationStatus" NOT NULL DEFAULT 'Unpublished',
    "execution_status" "ExecutionStatus" NOT NULL DEFAULT 'Upcoming',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "cancellation_reason" TEXT,
    "published_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("event_id")
);

-- CreateTable
CREATE TABLE "event_approvals" (
    "approval_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "reviewer_id" BIGINT,
    "previous_status" "ApprovalStatus",
    "decision" "ApprovalStatus" NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_approvals_pkey" PRIMARY KEY ("approval_id")
);

-- CreateTable
CREATE TABLE "event_schedules" (
    "schedule_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "session_date" DATE NOT NULL,
    "start_time" VARCHAR(20) NOT NULL,
    "end_time" VARCHAR(20),
    "venue_area" VARCHAR(120),
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_schedules_pkey" PRIMARY KEY ("schedule_id")
);

-- CreateTable
CREATE TABLE "registrations" (
    "registration_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "participant_id" BIGINT NOT NULL,
    "team_id" BIGINT,
    "participation_mode" "ParticipationType" NOT NULL DEFAULT 'Individual',
    "registration_code" VARCHAR(60) NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'Confirmed',
    "attendance_status" "AttendanceStatus" NOT NULL DEFAULT 'NotCheckedIn',
    "bib_number" VARCHAR(30),
    "qr_token_hash" VARCHAR(128),
    "qr_token_preview" VARCHAR(80),
    "required_doc_url" TEXT,
    "custom_answers_json" JSONB,
    "rules_accepted_at" TIMESTAMPTZ,
    "cancelled_at" TIMESTAMPTZ,
    "cancellation_reason" TEXT,
    "fee_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "registered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "registrations_pkey" PRIMARY KEY ("registration_id")
);

-- CreateTable
CREATE TABLE "event_teams" (
    "team_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "captain_id" BIGINT NOT NULL,
    "team_name" VARCHAR(120) NOT NULL,
    "status" "TeamStatus" NOT NULL DEFAULT 'Draft',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_teams_pkey" PRIMARY KEY ("team_id")
);

-- CreateTable
CREATE TABLE "team_members" (
    "team_member_id" BIGSERIAL NOT NULL,
    "team_id" BIGINT NOT NULL,
    "event_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "role_label" VARCHAR(50) NOT NULL DEFAULT 'Player',
    "joined_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("team_member_id")
);

-- CreateTable
CREATE TABLE "team_invitations" (
    "invitation_id" BIGSERIAL NOT NULL,
    "team_id" BIGINT NOT NULL,
    "event_id" BIGINT NOT NULL,
    "invited_email" VARCHAR(255) NOT NULL,
    "invited_user_id" BIGINT,
    "status" "TeamInvitationStatus" NOT NULL DEFAULT 'Pending',
    "responded_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_invitations_pkey" PRIMARY KEY ("invitation_id")
);

-- CreateTable
CREATE TABLE "event_results" (
    "result_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "participant_id" BIGINT NOT NULL,
    "rank" INTEGER,
    "score_or_time" VARCHAR(80),
    "medal" VARCHAR(40),
    "remarks" TEXT,
    "published_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_results_pkey" PRIMARY KEY ("result_id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "certificate_id" BIGSERIAL NOT NULL,
    "certificate_no" VARCHAR(60) NOT NULL,
    "verification_code" VARCHAR(80) NOT NULL,
    "event_id" BIGINT NOT NULL,
    "participant_id" BIGINT NOT NULL,
    "type" VARCHAR(40) NOT NULL DEFAULT 'Participation',
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("certificate_id")
);

-- CreateTable
CREATE TABLE "payments" (
    "payment_id" BIGSERIAL NOT NULL,
    "registration_id" BIGINT,
    "event_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "gateway" VARCHAR(40) NOT NULL DEFAULT 'Razorpay',
    "gateway_order_id" VARCHAR(120),
    "gateway_payment_id" VARCHAR(120),
    "status" "PaymentStatus" NOT NULL DEFAULT 'Pending',
    "paid_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "refund_requests" (
    "refund_id" BIGSERIAL NOT NULL,
    "payment_id" BIGINT NOT NULL,
    "event_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT,
    "status" "RefundStatus" NOT NULL DEFAULT 'Requested',
    "processed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "refund_requests_pkey" PRIMARY KEY ("refund_id")
);

-- CreateTable
CREATE TABLE "event_budgets" (
    "budget_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "target_budget" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estimated_revenue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estimated_sponsorship" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "expected_registrations" INTEGER NOT NULL DEFAULT 0,
    "actual_expenses" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "expense_items_json" JSONB,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_budgets_pkey" PRIMARY KEY ("budget_id")
);

-- CreateTable
CREATE TABLE "volunteer_assignments" (
    "assignment_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "volunteer_id" BIGINT NOT NULL,
    "department" VARCHAR(80),
    "role_title" VARCHAR(120) NOT NULL,
    "shift_time" VARCHAR(100),
    "status" "VolunteerAssignmentStatus" NOT NULL DEFAULT 'Assigned',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "volunteer_assignments_pkey" PRIMARY KEY ("assignment_id")
);

-- CreateTable
CREATE TABLE "event_announcements" (
    "announcement_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "author_id" BIGINT,
    "title" VARCHAR(180) NOT NULL,
    "message" TEXT NOT NULL,
    "audience" VARCHAR(40) NOT NULL DEFAULT 'All',
    "sent_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_announcements_pkey" PRIMARY KEY ("announcement_id")
);

-- CreateTable
CREATE TABLE "sponsors" (
    "sponsor_id" BIGSERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "logo_url" TEXT,
    "website" VARCHAR(255),
    "tier" VARCHAR(50) NOT NULL DEFAULT 'Partner',
    "contact_email" VARCHAR(255),
    "description" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sponsors_pkey" PRIMARY KEY ("sponsor_id")
);

-- CreateTable
CREATE TABLE "event_sponsors" (
    "event_sponsor_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT NOT NULL,
    "sponsor_id" BIGINT NOT NULL,
    "tier" VARCHAR(50) NOT NULL DEFAULT 'Partner',
    "amount" DECIMAL(12,2),
    "display_position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "event_sponsors_pkey" PRIMARY KEY ("event_sponsor_id")
);

-- CreateTable
CREATE TABLE "gallery_albums" (
    "album_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT,
    "title" VARCHAR(160) NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "cover_image_url" TEXT,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "gallery_albums_pkey" PRIMARY KEY ("album_id")
);

-- CreateTable
CREATE TABLE "gallery_media" (
    "media_id" BIGSERIAL NOT NULL,
    "album_id" BIGINT NOT NULL,
    "event_id" BIGINT,
    "title" VARCHAR(160),
    "caption" TEXT,
    "image_url" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "gallery_media_pkey" PRIMARY KEY ("media_id")
);

-- CreateTable
CREATE TABLE "blog_posts" (
    "blog_id" BIGSERIAL NOT NULL,
    "author_id" BIGINT,
    "title" VARCHAR(200) NOT NULL,
    "slug" VARCHAR(220) NOT NULL,
    "excerpt" VARCHAR(360),
    "content" TEXT NOT NULL,
    "featured_image_url" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "BlogStatus" NOT NULL DEFAULT 'Draft',
    "published_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "blog_posts_pkey" PRIMARY KEY ("blog_id")
);

-- CreateTable
CREATE TABLE "faqs" (
    "faq_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT,
    "category" VARCHAR(80) NOT NULL DEFAULT 'General',
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "faqs_pkey" PRIMARY KEY ("faq_id")
);

-- CreateTable
CREATE TABLE "feedbacks" (
    "feedback_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT,
    "user_id" BIGINT,
    "author_name" VARCHAR(120) NOT NULL,
    "author_role_label" VARCHAR(80),
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "is_approved" BOOLEAN NOT NULL DEFAULT false,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "admin_reply" TEXT,
    "replied_by_id" BIGINT,
    "replied_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "feedbacks_pkey" PRIMARY KEY ("feedback_id")
);

-- CreateTable
CREATE TABLE "contact_inquiries" (
    "inquiry_id" BIGSERIAL NOT NULL,
    "event_id" BIGINT,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone_no" VARCHAR(20),
    "subject" VARCHAR(180) NOT NULL,
    "message" TEXT NOT NULL,
    "status" "InquiryStatus" NOT NULL DEFAULT 'New',
    "ip_address" VARCHAR(64),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "contact_inquiries_pkey" PRIMARY KEY ("inquiry_id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "setting_id" BIGSERIAL NOT NULL,
    "key" VARCHAR(50) NOT NULL DEFAULT 'default',
    "platform_name" VARCHAR(120) NOT NULL DEFAULT 'KhelSetu',
    "tagline" VARCHAR(200),
    "logo_url" TEXT,
    "support_email" VARCHAR(255) NOT NULL DEFAULT 'support@khelsetu.in',
    "support_phone" VARCHAR(20),
    "address" TEXT,
    "email_sender_name" VARCHAR(120) NOT NULL DEFAULT 'KhelSetu Notifications',
    "email_sender_address" VARCHAR(255) NOT NULL DEFAULT 'noreply@khelsetu.in',
    "payment_gateway_mode" VARCHAR(20) NOT NULL DEFAULT 'test',
    "default_platform_fee_percent" DECIMAL(5,2) NOT NULL DEFAULT 5,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("setting_id")
);

-- CreateTable
CREATE TABLE "certificate_templates" (
    "template_id" BIGSERIAL NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "type" VARCHAR(40) NOT NULL DEFAULT 'Participation',
    "title_text" VARCHAR(180) NOT NULL,
    "body_template" TEXT NOT NULL,
    "signature_name" VARCHAR(120),
    "signature_title" VARCHAR(120),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("template_id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "notif_template_id" BIGSERIAL NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "channel" VARCHAR(30) NOT NULL DEFAULT 'Email',
    "subject" VARCHAR(200) NOT NULL,
    "body_template" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("notif_template_id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "audit_id" BIGSERIAL NOT NULL,
    "actor_id" BIGINT,
    "action" VARCHAR(120) NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" VARCHAR(80),
    "details" JSONB,
    "ip_address" VARCHAR(64),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("audit_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_role_name_key" ON "roles"("role_name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_no_key" ON "users"("phone_no");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_token_hash_key" ON "auth_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions"("user_id");

-- CreateIndex
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_token_hash_key" ON "auth_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "auth_tokens_user_id_type_idx" ON "auth_tokens"("user_id", "type");

-- CreateIndex
CREATE INDEX "auth_tokens_expires_at_idx" ON "auth_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "organizer_profiles_user_id_key" ON "organizer_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "participant_profiles_user_id_key" ON "participant_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_profiles_user_id_key" ON "volunteer_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_categories_cat_name_key" ON "event_categories"("cat_name");

-- CreateIndex
CREATE UNIQUE INDEX "event_subcategories_event_cat_id_subcat_name_key" ON "event_subcategories"("event_cat_id", "subcat_name");

-- CreateIndex
CREATE INDEX "venues_city_idx" ON "venues"("city");

-- CreateIndex
CREATE UNIQUE INDEX "venues_name_city_key" ON "venues"("name", "city");

-- CreateIndex
CREATE UNIQUE INDEX "events_slug_key" ON "events"("slug");

-- CreateIndex
CREATE INDEX "events_approval_status_publication_status_execution_status_idx" ON "events"("approval_status", "publication_status", "execution_status");

-- CreateIndex
CREATE INDEX "events_event_cat_id_subcat_id_idx" ON "events"("event_cat_id", "subcat_id");

-- CreateIndex
CREATE INDEX "events_start_date_idx" ON "events"("start_date");

-- CreateIndex
CREATE INDEX "events_is_featured_idx" ON "events"("is_featured");

-- CreateIndex
CREATE INDEX "event_approvals_event_id_created_at_idx" ON "event_approvals"("event_id", "created_at");

-- CreateIndex
CREATE INDEX "event_schedules_event_id_display_order_idx" ON "event_schedules"("event_id", "display_order");

-- CreateIndex
CREATE UNIQUE INDEX "registrations_registration_code_key" ON "registrations"("registration_code");

-- CreateIndex
CREATE UNIQUE INDEX "registrations_qr_token_hash_key" ON "registrations"("qr_token_hash");

-- CreateIndex
CREATE INDEX "registrations_event_id_status_idx" ON "registrations"("event_id", "status");

-- CreateIndex
CREATE INDEX "registrations_participant_id_idx" ON "registrations"("participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "registrations_event_id_bib_number_key" ON "registrations"("event_id", "bib_number");

-- CreateIndex
CREATE UNIQUE INDEX "event_teams_event_id_team_name_key" ON "event_teams"("event_id", "team_name");

-- CreateIndex
CREATE UNIQUE INDEX "team_members_event_id_user_id_key" ON "team_members"("event_id", "user_id");

-- CreateIndex
CREATE INDEX "team_invitations_invited_email_status_idx" ON "team_invitations"("invited_email", "status");

-- CreateIndex
CREATE UNIQUE INDEX "team_invitations_team_id_invited_email_key" ON "team_invitations"("team_id", "invited_email");

-- CreateIndex
CREATE UNIQUE INDEX "event_results_event_id_participant_id_key" ON "event_results"("event_id", "participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_certificate_no_key" ON "certificates"("certificate_no");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_verification_code_key" ON "certificates"("verification_code");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_event_id_participant_id_type_key" ON "certificates"("event_id", "participant_id", "type");

-- CreateIndex
CREATE INDEX "payments_status_created_at_idx" ON "payments"("status", "created_at");

-- CreateIndex
CREATE INDEX "payments_event_id_idx" ON "payments"("event_id");

-- CreateIndex
CREATE INDEX "refund_requests_status_idx" ON "refund_requests"("status");

-- CreateIndex
CREATE UNIQUE INDEX "event_budgets_event_id_key" ON "event_budgets"("event_id");

-- CreateIndex
CREATE INDEX "volunteer_assignments_volunteer_id_status_idx" ON "volunteer_assignments"("volunteer_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_assignments_event_id_volunteer_id_key" ON "volunteer_assignments"("event_id", "volunteer_id");

-- CreateIndex
CREATE INDEX "event_announcements_event_id_sent_at_idx" ON "event_announcements"("event_id", "sent_at");

-- CreateIndex
CREATE UNIQUE INDEX "sponsors_slug_key" ON "sponsors"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "event_sponsors_event_id_sponsor_id_key" ON "event_sponsors"("event_id", "sponsor_id");

-- CreateIndex
CREATE UNIQUE INDEX "gallery_albums_slug_key" ON "gallery_albums"("slug");

-- CreateIndex
CREATE INDEX "gallery_media_album_id_is_published_idx" ON "gallery_media"("album_id", "is_published");

-- CreateIndex
CREATE UNIQUE INDEX "blog_posts_slug_key" ON "blog_posts"("slug");

-- CreateIndex
CREATE INDEX "blog_posts_status_published_at_idx" ON "blog_posts"("status", "published_at");

-- CreateIndex
CREATE INDEX "faqs_event_id_is_published_idx" ON "faqs"("event_id", "is_published");

-- CreateIndex
CREATE INDEX "feedbacks_is_public_is_approved_idx" ON "feedbacks"("is_public", "is_approved");

-- CreateIndex
CREATE INDEX "contact_inquiries_status_idx" ON "contact_inquiries"("status");

-- CreateIndex
CREATE UNIQUE INDEX "platform_settings_key_key" ON "platform_settings"("key");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_templates_name_key" ON "certificate_templates"("name");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_code_key" ON "notification_templates"("code");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_profiles" ADD CONSTRAINT "organizer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participant_profiles" ADD CONSTRAINT "participant_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_profiles" ADD CONSTRAINT "volunteer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_subcategories" ADD CONSTRAINT "event_subcategories_event_cat_id_fkey" FOREIGN KEY ("event_cat_id") REFERENCES "event_categories"("event_cat_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_event_cat_id_fkey" FOREIGN KEY ("event_cat_id") REFERENCES "event_categories"("event_cat_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_subcat_id_fkey" FOREIGN KEY ("subcat_id") REFERENCES "event_subcategories"("subcat_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("venue_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_approvals" ADD CONSTRAINT "event_approvals_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_approvals" ADD CONSTRAINT "event_approvals_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_schedules" ADD CONSTRAINT "event_schedules_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "event_teams"("team_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_teams" ADD CONSTRAINT "event_teams_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_teams" ADD CONSTRAINT "event_teams_captain_id_fkey" FOREIGN KEY ("captain_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "event_teams"("team_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_invitations" ADD CONSTRAINT "team_invitations_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "event_teams"("team_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_invitations" ADD CONSTRAINT "team_invitations_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_invitations" ADD CONSTRAINT "team_invitations_invited_user_id_fkey" FOREIGN KEY ("invited_user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_results" ADD CONSTRAINT "event_results_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_results" ADD CONSTRAINT "event_results_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "registrations"("registration_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("payment_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_budgets" ADD CONSTRAINT "event_budgets_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_assignments" ADD CONSTRAINT "volunteer_assignments_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_assignments" ADD CONSTRAINT "volunteer_assignments_volunteer_id_fkey" FOREIGN KEY ("volunteer_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_announcements" ADD CONSTRAINT "event_announcements_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_announcements" ADD CONSTRAINT "event_announcements_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sponsors" ADD CONSTRAINT "event_sponsors_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sponsors" ADD CONSTRAINT "event_sponsors_sponsor_id_fkey" FOREIGN KEY ("sponsor_id") REFERENCES "sponsors"("sponsor_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gallery_albums" ADD CONSTRAINT "gallery_albums_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gallery_media" ADD CONSTRAINT "gallery_media_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "gallery_albums"("album_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gallery_media" ADD CONSTRAINT "gallery_media_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faqs" ADD CONSTRAINT "faqs_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_replied_by_id_fkey" FOREIGN KEY ("replied_by_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_inquiries" ADD CONSTRAINT "contact_inquiries_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("event_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;
