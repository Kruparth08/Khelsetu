-- ============================================================================
-- KhelSetu: Sports Event Management Module Schema
-- Foundation (roles, users, user_roles) + 17 Sports Event Management Tables
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- Foundation: User Management & Roles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    role_id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_name  VARCHAR(50) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    user_id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    first_name    VARCHAR(100) NOT NULL,
    last_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phone_no      VARCHAR(20) UNIQUE,
    gender        VARCHAR(10) CHECK (gender IN ('Male', 'Female', 'Other')),
    dob           DATE,
    city          VARCHAR(100),
    state         VARCHAR(100),
    country       VARCHAR(100) DEFAULT 'India',
    status        VARCHAR(20) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive', 'Blocked')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_roles (
    user_id     BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    role_id     BIGINT NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

-- Seed core Sports Event Management roles
INSERT INTO roles (role_name)
VALUES ('Admin'), ('Organizer'), ('Participant'), ('Volunteer')
ON CONFLICT (role_name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 1. event_categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_categories (
    event_cat_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cat_name     VARCHAR(100) NOT NULL UNIQUE,
    description  TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. event_subcategories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_subcategories (
    subcat_id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_cat_id BIGINT NOT NULL REFERENCES event_categories(event_cat_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    subcat_name  VARCHAR(100) NOT NULL,
    description  TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_event_subcategories_cat_name UNIQUE (event_cat_id, subcat_name)
);

-- ----------------------------------------------------------------------------
-- 3. events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
    event_id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organizer_id            BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    event_subcat_id         BIGINT NOT NULL REFERENCES event_subcategories(subcat_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    event_name              VARCHAR(200) NOT NULL,
    description             TEXT,
    banner_url              TEXT,
    registration_start_date TIMESTAMPTZ,
    registration_end_date   TIMESTAMPTZ,
    start_date              TIMESTAMPTZ NOT NULL,
    end_date                TIMESTAMPTZ NOT NULL,
    venue                   TEXT NOT NULL,
    city                    VARCHAR(100) NOT NULL,
    state                   VARCHAR(100) NOT NULL,
    country                 VARCHAR(100) NOT NULL DEFAULT 'India',
    max_participants        INTEGER NOT NULL CHECK (max_participants > 0),
    min_age                 INTEGER CHECK (min_age IS NULL OR min_age >= 0),
    max_age                 INTEGER CHECK (max_age IS NULL OR max_age >= 0),
    gender_category         VARCHAR(20) NOT NULL DEFAULT 'All' CHECK (gender_category IN ('All', 'Male', 'Female', 'Mixed')),
    participation_type      VARCHAR(20) NOT NULL DEFAULT 'Individual' CHECK (participation_type IN ('Individual', 'Team', 'Both')),
    entry_fee               NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (entry_fee >= 0),
    target_budget           NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (target_budget >= 0),
    approval_status         VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected')),
    approval_remarks        TEXT,
    approved_by             BIGINT REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    approved_at             TIMESTAMPTZ,
    status                  VARCHAR(30) NOT NULL DEFAULT 'Pending Approval' CHECK (
        status IN ('Draft', 'Pending Approval', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled', 'Rejected')
    ),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_events_date_range CHECK (end_date >= start_date),
    CONSTRAINT chk_events_reg_date_range CHECK (
        registration_start_date IS NULL OR registration_end_date IS NULL OR registration_end_date >= registration_start_date
    ),
    CONSTRAINT chk_events_age_range CHECK (min_age IS NULL OR max_age IS NULL OR max_age >= min_age)
);

-- ----------------------------------------------------------------------------
-- 4. event_registrations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_registrations (
    registration_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id          BIGINT NOT NULL REFERENCES events(event_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    user_id           BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    bib_number        VARCHAR(50),
    team_name         VARCHAR(150),
    emergency_contact VARCHAR(30),
    payment_status    VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Success', 'Failed', 'Refunded', 'Free')),
    status            VARCHAR(20) NOT NULL DEFAULT 'Registered' CHECK (status IN ('Registered', 'Cancelled', 'Attended')),
    registration_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_event_registrations_event_user UNIQUE (event_id, user_id),
    CONSTRAINT uq_event_registrations_event_bib UNIQUE (event_id, bib_number)
);

-- ----------------------------------------------------------------------------
-- 5. event_payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_payments (
    payment_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    registration_id   BIGINT NOT NULL REFERENCES event_registrations(registration_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    user_id           BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    amount            NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    payment_method    VARCHAR(30) NOT NULL CHECK (payment_method IN ('Card', 'UPI', 'NetBanking', 'Wallet', 'Cash')),
    payment_status    VARCHAR(20) NOT NULL DEFAULT 'Success' CHECK (payment_status IN ('Pending', 'Success', 'Failed', 'Refunded')),
    transaction_id    VARCHAR(150) UNIQUE,
    gateway_reference VARCHAR(150),
    payment_date      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. event_schedules
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_schedules (
    schedule_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id    BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    title       VARCHAR(200) NOT NULL,
    description TEXT,
    start_time  TIMESTAMPTZ NOT NULL,
    end_time    TIMESTAMPTZ NOT NULL,
    location    VARCHAR(200),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_event_schedules_times CHECK (end_time >= start_time)
);

-- ----------------------------------------------------------------------------
-- 7. event_results
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_results (
    result_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id    BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    user_id     BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    ranking     INTEGER CHECK (ranking > 0),
    score       VARCHAR(100),
    category    VARCHAR(100) NOT NULL DEFAULT 'General',
    remarks     TEXT,
    result_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_event_results_event_user_cat UNIQUE (event_id, user_id, category)
);

-- ----------------------------------------------------------------------------
-- 8. event_certificates
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_certificates (
    certificate_id  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id        BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    user_id         BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    certificate_no  VARCHAR(100) NOT NULL UNIQUE,
    issue_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    certificate_url TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_event_certificates_event_user UNIQUE (event_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 9. sponsors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sponsors (
    sponsor_id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sponsor_name  VARCHAR(150) NOT NULL,
    logo_url      TEXT,
    website       TEXT,
    contact_email VARCHAR(255),
    contact_phone VARCHAR(20),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. event_sponsors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_sponsors (
    event_sponsor_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id           BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    sponsor_id         BIGINT NOT NULL REFERENCES sponsors(sponsor_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    sponsorship_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (sponsorship_amount >= 0),
    tier               VARCHAR(50) DEFAULT 'Standard',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_event_sponsors_event_sponsor UNIQUE (event_id, sponsor_id)
);

-- ----------------------------------------------------------------------------
-- 11. event_budgets
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_budgets (
    budget_id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id           BIGINT NOT NULL UNIQUE REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    total_target       NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (total_target >= 0),
    total_allocated    NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (total_allocated >= 0),
    total_actual_spent NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (total_actual_spent >= 0),
    remaining_budget   NUMERIC(12,2) GENERATED ALWAYS AS (total_allocated - total_actual_spent) STORED,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 12. event_budget_items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_budget_items (
    item_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    budget_id      BIGINT NOT NULL REFERENCES event_budgets(budget_id) ON DELETE CASCADE ON UPDATE CASCADE,
    item_name      VARCHAR(150) NOT NULL,
    category       VARCHAR(100),
    estimated_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (estimated_cost >= 0),
    actual_cost    NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (actual_cost >= 0),
    quantity       INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    notes          TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION sync_event_budget_totals()
RETURNS TRIGGER AS $$
DECLARE
    v_budget_id BIGINT;
BEGIN
    v_budget_id := COALESCE(NEW.budget_id, OLD.budget_id);

    UPDATE event_budgets
    SET total_allocated = COALESCE((
            SELECT SUM(estimated_cost * quantity)
            FROM event_budget_items
            WHERE budget_id = v_budget_id
        ), 0.00),
        total_actual_spent = COALESCE((
            SELECT SUM(actual_cost * quantity)
            FROM event_budget_items
            WHERE budget_id = v_budget_id
        ), 0.00),
        updated_at = NOW()
    WHERE budget_id = v_budget_id;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_event_budget_totals ON event_budget_items;
CREATE TRIGGER trg_sync_event_budget_totals
AFTER INSERT OR UPDATE OR DELETE ON event_budget_items
FOR EACH ROW
EXECUTE FUNCTION sync_event_budget_totals();

-- ----------------------------------------------------------------------------
-- 13. event_volunteers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_volunteers (
    volunteer_assignment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id                BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    user_id                 BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    assigned_by             BIGINT REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    task_title              VARCHAR(150),
    task_description        TEXT,
    role_label              VARCHAR(100) DEFAULT 'General Volunteer',
    request_status          VARCHAR(20) NOT NULL DEFAULT 'Requested' CHECK (
        request_status IN ('Requested', 'Approved', 'Rejected', 'Completed')
    ),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_event_volunteers_event_user UNIQUE (event_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 14. volunteer_attendance
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS volunteer_attendance (
    attendance_id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    volunteer_assignment_id BIGINT NOT NULL REFERENCES event_volunteers(volunteer_assignment_id) ON DELETE CASCADE ON UPDATE CASCADE,
    attendance_date         DATE NOT NULL DEFAULT CURRENT_DATE,
    check_in                TIMESTAMPTZ,
    check_out               TIMESTAMPTZ,
    status                  VARCHAR(20) NOT NULL DEFAULT 'Present' CHECK (status IN ('Present', 'Absent', 'Late', 'Excused')),
    notes                   TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_volunteer_attendance_assign_date UNIQUE (volunteer_assignment_id, attendance_date),
    CONSTRAINT chk_volunteer_attendance_times CHECK (check_out IS NULL OR check_in IS NULL OR check_out >= check_in)
);

-- ----------------------------------------------------------------------------
-- 15. participant_attendance
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS participant_attendance (
    attendance_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    registration_id BIGINT NOT NULL REFERENCES event_registrations(registration_id) ON DELETE CASCADE ON UPDATE CASCADE,
    attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
    check_in        TIMESTAMPTZ,
    status          VARCHAR(20) NOT NULL DEFAULT 'Present' CHECK (status IN ('Present', 'Absent', 'Late')),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_participant_attendance_reg_date UNIQUE (registration_id, attendance_date)
);

-- ----------------------------------------------------------------------------
-- 16. event_gallery
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_gallery (
    gallery_id  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id    BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    uploaded_by BIGINT REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    image_url   TEXT NOT NULL,
    caption     VARCHAR(250),
    is_banner   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 17. event_feedback
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_feedback (
    feedback_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id      BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE ON UPDATE CASCADE,
    user_id       BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    reviewer_role VARCHAR(20) NOT NULL DEFAULT 'Participant' CHECK (reviewer_role IN ('Participant', 'Volunteer')),
    rating        INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comments      TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_event_feedback_event_user UNIQUE (event_id, user_id)
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_events_organizer_id ON events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_subcat_id ON events(event_subcat_id);
CREATE INDEX IF NOT EXISTS idx_events_approval_status ON events(approval_status);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_start_date ON events(start_date);
CREATE INDEX IF NOT EXISTS idx_events_city ON events(city);
CREATE INDEX IF NOT EXISTS idx_event_registrations_event_id ON event_registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_user_id ON event_registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_event_payments_reg_id ON event_payments(registration_id);
CREATE INDEX IF NOT EXISTS idx_event_payments_user_id ON event_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_event_schedules_event_id ON event_schedules(event_id);
CREATE INDEX IF NOT EXISTS idx_event_results_event_id ON event_results(event_id);
CREATE INDEX IF NOT EXISTS idx_event_certificates_user_id ON event_certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_event_volunteers_event_id ON event_volunteers(event_id);
CREATE INDEX IF NOT EXISTS idx_event_volunteers_user_id ON event_volunteers(user_id);
CREATE INDEX IF NOT EXISTS idx_event_gallery_event_id ON event_gallery(event_id);
CREATE INDEX IF NOT EXISTS idx_event_feedback_event_id ON event_feedback(event_id);

-- Seed initial event categories & subcategories (idempotent)
INSERT INTO event_categories (cat_name, description)
VALUES
    ('Athletics', 'Track, marathon, and road running events'),
    ('Cricket', 'Tournaments, leagues, and knockout matches'),
    ('Football', '5-a-side, 7-a-side, and full-pitch tournaments'),
    ('Badminton', 'Singles, doubles, and mixed doubles championships')
ON CONFLICT (cat_name) DO NOTHING;

INSERT INTO event_subcategories (event_cat_id, subcat_name, description)
SELECT ec.event_cat_id, sub.subcat_name, sub.description
FROM (
    VALUES
        ('Athletics', '5K Run', '5 kilometer community run'),
        ('Athletics', 'Half Marathon', '21.1 kilometer endurance race'),
        ('Cricket', 'T20 Tournament', '20-over knockout or league format'),
        ('Football', '7-a-Side', 'Short-format 7-a-side football league'),
        ('Badminton', 'Open Singles', 'Open age singles badminton tournament')
) AS sub(cat_name, subcat_name, description)
JOIN event_categories ec ON ec.cat_name = sub.cat_name
ON CONFLICT (event_cat_id, subcat_name) DO NOTHING;

COMMIT;
