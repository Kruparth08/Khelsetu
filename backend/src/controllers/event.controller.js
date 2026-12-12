import pool from '../config/db.js';
import {
  optionalTrimmedString,
  parseIsoDateOnly,
  parseNonNegativeNumber,
  parseOptionalInt,
  parsePositiveInt,
  parsePositiveIntId,
  parseValidDate,
  requireTrimmedString,
  validateEnum,
  validateOptionalUrl,
  validationError,
} from '../utils/validators.js';

const GENDER_CATEGORIES = ['All', 'Male', 'Female', 'Mixed'];
const PARTICIPATION_TYPES = ['Individual', 'Team', 'Both'];
const EVENT_STATUSES = ['Draft', 'Pending Approval', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled', 'Rejected'];

function validateEventPayload(body, existing = null) {
  const b = body || {};
  const subcatId =
    b.event_subcat_id !== undefined
      ? parsePositiveIntId(b.event_subcat_id, 'event_subcat_id')
      : existing
        ? existing.event_subcat_id
        : parsePositiveIntId(b.event_subcat_id, 'event_subcat_id');

  const eventName =
    b.event_name !== undefined || !existing
      ? requireTrimmedString(b.event_name, 'Event name', { min: 3, max: 200 })
      : existing.event_name;

  const description =
    b.description !== undefined
      ? optionalTrimmedString(b.description, 'Description', { max: 5000 })
      : existing?.description ?? null;

  const bannerUrl =
    b.banner_url !== undefined
      ? validateOptionalUrl(b.banner_url, 'Banner URL')
      : existing?.banner_url ?? null;

  const startDateRaw = b.start_date !== undefined ? b.start_date : existing?.start_date;
  const endDateRaw = b.end_date !== undefined ? b.end_date : existing?.end_date;
  const startDate = parseValidDate(startDateRaw, 'Event Start Date');
  const endDate = parseValidDate(endDateRaw, 'Event End Date');
  if (endDate < startDate) {
    throw validationError('Event End Date must be on or after Event Start Date');
  }

  const regStartRaw =
    b.registration_start_date !== undefined ? b.registration_start_date : existing?.registration_start_date;
  const regEndRaw =
    b.registration_end_date !== undefined ? b.registration_end_date : existing?.registration_end_date;
  const regStart = parseValidDate(regStartRaw, 'Registration Start Date', { required: false });
  const regEnd = parseValidDate(regEndRaw, 'Registration End Date', { required: false });

  if (regStart && regEnd && regEnd < regStart) {
    throw validationError('Registration End Date must be on or after Registration Start Date');
  }
  if (regEnd && regEnd > endDate) {
    throw validationError('Registration End Date cannot be after Event End Date');
  }
  if (regStart && regStart > endDate) {
    throw validationError('Registration Start Date cannot be after Event End Date');
  }

  const venue =
    b.venue !== undefined || !existing
      ? requireTrimmedString(b.venue, 'Venue', { min: 2, max: 500 })
      : existing.venue;
  const city =
    b.city !== undefined || !existing
      ? requireTrimmedString(b.city, 'City', { min: 2, max: 100 })
      : existing.city;
  const state =
    b.state !== undefined || !existing
      ? requireTrimmedString(b.state, 'State', { min: 2, max: 100 })
      : existing.state;
  const country =
    b.country !== undefined
      ? requireTrimmedString(b.country, 'Country', { min: 2, max: 100 })
      : existing?.country || 'India';

  const maxParticipants =
    b.max_participants !== undefined || !existing
      ? parsePositiveInt(b.max_participants, 'Max participants', { required: true, max: 1000000 })
      : existing.max_participants;

  const minAge =
    b.min_age !== undefined ? parseOptionalInt(b.min_age, 'Minimum age', { min: 0, max: 120 }) : existing?.min_age ?? null;
  const maxAge =
    b.max_age !== undefined ? parseOptionalInt(b.max_age, 'Maximum age', { min: 0, max: 120 }) : existing?.max_age ?? null;
  if (minAge !== null && maxAge !== null && maxAge < minAge) {
    throw validationError('Maximum age must be greater than or equal to Minimum age');
  }

  const genderCategory = validateEnum(
    b.gender_category !== undefined ? b.gender_category : existing?.gender_category || 'All',
    GENDER_CATEGORIES,
    'Gender category'
  );
  const participationType = validateEnum(
    b.participation_type !== undefined ? b.participation_type : existing?.participation_type || 'Individual',
    PARTICIPATION_TYPES,
    'Participation type'
  );

  const entryFee = parseNonNegativeNumber(
    b.entry_fee !== undefined ? b.entry_fee : existing?.entry_fee,
    'Entry fee',
    { defaultValue: 0 }
  );
  const targetBudget = parseNonNegativeNumber(
    b.target_budget !== undefined ? b.target_budget : existing?.target_budget,
    'Target budget',
    { defaultValue: 0 }
  );

  let status = existing?.status || 'Pending Approval';
  if (existing && existing.approval_status === 'Approved' && b.status !== undefined) {
    status = validateEnum(b.status, EVENT_STATUSES, 'Event status');
  }

  return {
    subcatId,
    eventName,
    description,
    bannerUrl,
    regStart: regStart ? regStart.toISOString() : null,
    regEnd: regEnd ? regEnd.toISOString() : null,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    venue,
    city,
    state,
    country,
    maxParticipants,
    minAge,
    maxAge,
    genderCategory,
    participationType,
    entryFee,
    targetBudget,
    status,
  };
}

const BASE_EVENT_SELECT = `
  SELECT e.*,
         es.subcat_name,
         ec.event_cat_id,
         ec.cat_name,
         u.first_name || ' ' || u.last_name AS organizer_name,
         u.email AS organizer_email,
         COALESCE(reg_counts.registered_count, 0)::int AS registered_count,
         GREATEST(e.max_participants - COALESCE(reg_counts.registered_count, 0), 0)::int AS available_slots
  FROM events e
  JOIN event_subcategories es ON es.subcat_id = e.event_subcat_id
  JOIN event_categories ec ON ec.event_cat_id = es.event_cat_id
  JOIN users u ON u.user_id = e.organizer_id
  LEFT JOIN (
    SELECT event_id, COUNT(*) AS registered_count
    FROM event_registrations
    WHERE status IN ('Registered', 'Attended')
    GROUP BY event_id
  ) reg_counts ON reg_counts.event_id = e.event_id
`;

export async function listEvents(req, res, next) {
  try {
    const { search, category_id, subcategory_id, city, status, approval_status, date, max_fee, organizer_only } =
      req.query;
    const conditions = [];
    const params = [];

    const isAdmin = req.user?.roles?.includes('Admin');
    const isOrganizer = req.user?.roles?.includes('Organizer');

    if (organizer_only === 'true' && req.user) {
      params.push(req.user.user_id);
      conditions.push(`e.organizer_id = $${params.length}`);
    } else if (!isAdmin) {
      // Public / Participant / Volunteer only see approved events unless viewing their own
      if (isOrganizer && req.user && approval_status) {
        params.push(req.user.user_id);
        conditions.push(`e.organizer_id = $${params.length}`);
      } else {
        conditions.push(`e.approval_status = 'Approved'`);
      }
    }

    if (approval_status && isAdmin) {
      params.push(validateEnum(approval_status, ['Pending', 'Approved', 'Rejected'], 'approval_status'));
      conditions.push(`e.approval_status = $${params.length}`);
    }
    if (search) {
      params.push(`%${String(search).trim()}%`);
      conditions.push(`(e.event_name ILIKE $${params.length} OR e.venue ILIKE $${params.length} OR e.city ILIKE $${params.length})`);
    }
    if (category_id) {
      params.push(parsePositiveIntId(category_id, 'category_id'));
      conditions.push(`ec.event_cat_id = $${params.length}`);
    }
    if (subcategory_id) {
      params.push(parsePositiveIntId(subcategory_id, 'subcategory_id'));
      conditions.push(`e.event_subcat_id = $${params.length}`);
    }
    if (city) {
      params.push(`%${String(city).trim()}%`);
      conditions.push(`e.city ILIKE $${params.length}`);
    }
    if (status) {
      params.push(validateEnum(status, EVENT_STATUSES, 'status'));
      conditions.push(`e.status = $${params.length}`);
    }
    if (date) {
      params.push(parseIsoDateOnly(date, 'date', { required: true }));
      conditions.push(`DATE(e.start_date) = $${params.length}`);
    }
    if (max_fee !== undefined && max_fee !== '') {
      params.push(parseNonNegativeNumber(max_fee, 'max_fee'));
      conditions.push(`e.entry_fee <= $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(`${BASE_EVENT_SELECT} ${where} ORDER BY e.start_date ASC, e.event_id DESC`, params);

    // Attach user's own registration status if logged in
    if (req.user && rows.length > 0) {
      const eventIds = rows.map((r) => r.event_id);
      const { rows: myRegs } = await pool.query(
        `SELECT event_id, registration_id, status, payment_status
         FROM event_registrations
         WHERE user_id = $1 AND event_id = ANY($2::bigint[])`,
        [req.user.user_id, eventIds]
      );
      const regMap = new Map(myRegs.map((r) => [String(r.event_id), r]));
      for (const row of rows) {
        row.my_registration = regMap.get(String(row.event_id)) || null;
      }
    }

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function listPendingEvents(req, res, next) {
  try {
    const { rows } = await pool.query(
      `${BASE_EVENT_SELECT}
       WHERE e.approval_status = 'Pending'
       ORDER BY e.created_at ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getEventById(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows } = await pool.query(`${BASE_EVENT_SELECT} WHERE e.event_id = $1`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    const event = rows[0];

    if (req.user) {
      const { rows: regRows } = await pool.query(
        `SELECT registration_id, bib_number, status, payment_status, registration_date
         FROM event_registrations WHERE event_id = $1 AND user_id = $2`,
        [id, req.user.user_id]
      );
      event.my_registration = regRows[0] || null;
    }

    res.json({ success: true, data: event });
  } catch (err) {
    next(err);
  }
}

export async function createEvent(req, res, next) {
  try {
    const v = validateEventPayload(req.body);

    const { rows: subcatRows } = await pool.query('SELECT subcat_id FROM event_subcategories WHERE subcat_id = $1', [
      v.subcatId,
    ]);
    if (subcatRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Selected event subcategory does not exist' });
    }

    const isAdmin = req.user.roles.includes('Admin');
    const approvalStatus = isAdmin ? 'Approved' : 'Pending';
    const initialStatus = isAdmin
      ? validateEnum(req.body?.status || 'Upcoming', ['Upcoming', 'Ongoing', 'Draft'], 'Event status')
      : 'Pending Approval';
    const approvalRemarks = isAdmin ? 'Published by Admin' : null;
    const approvedBy = isAdmin ? req.user.user_id : null;
    const approvedAt = isAdmin ? new Date().toISOString() : null;

    // Organizers start as Pending Approval; Admin-created events are published immediately
    const { rows } = await pool.query(
      `INSERT INTO events (
        organizer_id, event_subcat_id, event_name, description, banner_url,
        registration_start_date, registration_end_date, start_date, end_date,
        venue, city, state, country, max_participants, min_age, max_age,
        gender_category, participation_type, entry_fee, target_budget,
        approval_status, status, approval_remarks, approved_by, approved_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
      RETURNING *`,
      [
        req.user.user_id,
        v.subcatId,
        v.eventName,
        v.description,
        v.bannerUrl,
        v.regStart,
        v.regEnd,
        v.startDate,
        v.endDate,
        v.venue,
        v.city,
        v.state,
        v.country,
        v.maxParticipants,
        v.minAge,
        v.maxAge,
        v.genderCategory,
        v.participationType,
        v.entryFee,
        v.targetBudget,
        approvalStatus,
        initialStatus,
        approvalRemarks,
        approvedBy,
        approvedAt,
      ]
    );

    res.status(201).json({
      success: true,
      message: isAdmin ? 'Event created and published to all portals' : 'Event request submitted for admin approval',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

export async function updateEvent(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows: existingRows } = await pool.query('SELECT * FROM events WHERE event_id = $1', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    const existing = existingRows[0];
    const isAdmin = req.user.roles.includes('Admin');
    if (!isAdmin && Number(existing.organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'You can only edit your own events' });
    }

    const v = validateEventPayload(req.body, existing);

    const { rows: subcatRows } = await pool.query('SELECT subcat_id FROM event_subcategories WHERE subcat_id = $1', [
      v.subcatId,
    ]);
    if (subcatRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Selected event subcategory does not exist' });
    }

    const { rows: regCountRows } = await pool.query(
      `SELECT COUNT(*)::int AS active_count FROM event_registrations WHERE event_id = $1 AND status IN ('Registered', 'Attended')`,
      [id]
    );
    if (v.maxParticipants < regCountRows[0].active_count) {
      return res.status(400).json({
        success: false,
        message: `Max participants cannot be less than current registrations (${regCountRows[0].active_count})`,
      });
    }

    const { rows } = await pool.query(
      `UPDATE events SET
        event_subcat_id = $1,
        event_name = $2,
        description = $3,
        banner_url = $4,
        registration_start_date = $5,
        registration_end_date = $6,
        start_date = $7,
        end_date = $8,
        venue = $9,
        city = $10,
        state = $11,
        country = $12,
        max_participants = $13,
        min_age = $14,
        max_age = $15,
        gender_category = $16,
        participation_type = $17,
        entry_fee = $18,
        target_budget = $19,
        status = $20,
        updated_at = NOW()
      WHERE event_id = $21
      RETURNING *`,
      [
        v.subcatId,
        v.eventName,
        v.description,
        v.bannerUrl,
        v.regStart,
        v.regEnd,
        v.startDate,
        v.endDate,
        v.venue,
        v.city,
        v.state,
        v.country,
        v.maxParticipants,
        v.minAge,
        v.maxAge,
        v.genderCategory,
        v.participationType,
        v.entryFee,
        v.targetBudget,
        v.status,
        id,
      ]
    );
    res.json({ success: true, message: 'Event updated successfully', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteEvent(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows: existingRows } = await pool.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    const isAdmin = req.user.roles.includes('Admin');
    if (!isAdmin && Number(existingRows[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'You can only delete your own events' });
    }

    await pool.query('DELETE FROM events WHERE event_id = $1', [id]);
    res.json({ success: true, message: 'Event deleted successfully' });
  } catch (err) {
    next(err);
  }
}

export async function approveEvent(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const remarks = optionalTrimmedString(req.body?.remarks, 'Approval remarks', { max: 1000 }) || 'Approved by Admin';
    const { rows } = await pool.query(
      `UPDATE events
       SET approval_status = 'Approved',
           status = CASE WHEN status IN ('Pending Approval', 'Draft', 'Rejected') THEN 'Upcoming' ELSE status END,
           approval_remarks = $1,
           approved_by = $2,
           approved_at = NOW(),
           updated_at = NOW()
       WHERE event_id = $3
       RETURNING *`,
      [remarks, req.user.user_id, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    res.json({ success: true, message: 'Event approved and published', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function rejectEvent(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const remarks = optionalTrimmedString(req.body?.remarks, 'Rejection remarks', { max: 1000 }) || 'Rejected by Admin';
    const { rows } = await pool.query(
      `UPDATE events
       SET approval_status = 'Rejected',
           status = 'Rejected',
           approval_remarks = $1,
           approved_by = $2,
           approved_at = NOW(),
           updated_at = NOW()
       WHERE event_id = $3
       RETURNING *`,
      [remarks, req.user.user_id, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    res.json({ success: true, message: 'Event rejected', data: rows[0] });
  } catch (err) {
    next(err);
  }
}
