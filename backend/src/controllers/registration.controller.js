import pool from '../config/db.js';
import {
  optionalTrimmedString,
  parseIsoDateOnly,
  parsePositiveIntId,
  requireTrimmedString,
  validateEnum,
  validateOptionalPhone,
} from '../utils/validators.js';

function calculateAgeAtDate(dobValue, targetDateValue) {
  const dob = new Date(dobValue);
  const ref = new Date(targetDateValue);
  let age = ref.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = ref.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && ref.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export async function registerForEvent(req, res, next) {
  const client = await pool.connect();
  try {
    const { event_id, team_name, emergency_contact } = req.body || {};
    const eventId = parsePositiveIntId(event_id, 'event_id');
    const cleanEmergencyContact = validateOptionalPhone(emergency_contact, 'Emergency contact');

    await client.query('BEGIN');

    const { rows: eventRows } = await client.query(
      `SELECT event_id, event_name, approval_status, status, max_participants, entry_fee,
              registration_start_date, registration_end_date, start_date,
              min_age, max_age, gender_category, participation_type
       FROM events
       WHERE event_id = $1
       FOR UPDATE`,
      [eventId]
    );
    if (eventRows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    const event = eventRows[0];

    if (event.approval_status !== 'Approved' || !['Upcoming', 'Ongoing'].includes(event.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Event is not open for registration' });
    }

    const now = new Date();
    if (event.registration_start_date && now < new Date(event.registration_start_date)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Registration has not started yet' });
    }
    if (event.registration_end_date && now > new Date(event.registration_end_date)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Registration window has closed' });
    }

    // Validate team name requirement & length
    const cleanTeamName =
      event.participation_type === 'Team'
        ? requireTrimmedString(team_name, 'Team name', { min: 2, max: 150 })
        : optionalTrimmedString(team_name, 'Team name', { max: 150 });

    // Validate gender eligibility if event restricts gender
    if (['Male', 'Female'].includes(event.gender_category)) {
      if (!req.user.gender) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Please update your gender in your profile to register for this ${event.gender_category} event`,
        });
      }
      if (req.user.gender !== event.gender_category) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `This event is restricted to ${event.gender_category} participants`,
        });
      }
    }

    // Validate age eligibility if event specifies min_age / max_age
    if (event.min_age !== null || event.max_age !== null) {
      if (!req.user.dob) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Please update your Date of Birth in your profile to verify age eligibility for this event',
        });
      }
      const age = calculateAgeAtDate(req.user.dob, event.start_date);
      if (event.min_age !== null && age < event.min_age) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Minimum age requirement for this event is ${event.min_age} years`,
        });
      }
      if (event.max_age !== null && age > event.max_age) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Maximum age limit for this event is ${event.max_age} years`,
        });
      }
    }

    const { rows: dupRows } = await client.query(
      'SELECT registration_id, status FROM event_registrations WHERE event_id = $1 AND user_id = $2',
      [eventId, req.user.user_id]
    );
    if (dupRows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, message: 'You are already registered for this event' });
    }

    const { rows: countRows } = await client.query(
      `SELECT COUNT(*)::int AS active_count
       FROM event_registrations
       WHERE event_id = $1 AND status IN ('Registered', 'Attended')`,
      [eventId]
    );
    if (countRows[0].active_count >= event.max_participants) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Event has reached maximum participant capacity' });
    }

    const { rows: seqRows } = await client.query(
      'SELECT COUNT(*)::int + 1 AS next_seq FROM event_registrations WHERE event_id = $1',
      [eventId]
    );
    const bibNumber = `KS-${eventId}-${String(seqRows[0].next_seq).padStart(4, '0')}`;
    const paymentStatus = Number(event.entry_fee) === 0 ? 'Free' : 'Pending';

    const { rows: regRows } = await client.query(
      `INSERT INTO event_registrations (event_id, user_id, bib_number, team_name, emergency_contact, payment_status, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Registered')
       RETURNING *`,
      [eventId, req.user.user_id, bibNumber, cleanTeamName, cleanEmergencyContact, paymentStatus]
    );

    await client.query('COMMIT');
    res.status(201).json({
      success: true,
      message: paymentStatus === 'Free' ? 'Registration confirmed' : 'Registration created; complete payment to confirm',
      data: regRows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

export async function getMyRegistrations(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT r.*, e.event_name, e.start_date, e.end_date, e.venue, e.city, e.entry_fee, e.status AS event_status,
              e.banner_url, ec.cat_name, es.subcat_name
       FROM event_registrations r
       JOIN events e ON e.event_id = r.event_id
       JOIN event_subcategories es ON es.subcat_id = e.event_subcat_id
       JOIN event_categories ec ON ec.event_cat_id = es.event_cat_id
       WHERE r.user_id = $1
       ORDER BY r.registration_date DESC`,
      [req.user.user_id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getEventRegistrations(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows: eventRows } = await pool.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (eventRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    const isAdmin = req.user.roles.includes('Admin');
    if (!isAdmin && Number(eventRows[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows } = await pool.query(
      `SELECT r.*, u.first_name, u.last_name, u.email, u.phone_no, u.gender,
              pa.status AS attendance_status, pa.attendance_date
       FROM event_registrations r
       JOIN users u ON u.user_id = r.user_id
       LEFT JOIN participant_attendance pa ON pa.registration_id = r.registration_id
       WHERE r.event_id = $1
       ORDER BY r.registration_date DESC`,
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getAllParticipantsAdmin(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT r.*, u.first_name, u.last_name, u.email, u.phone_no, e.event_name, e.city, e.start_date
       FROM event_registrations r
       JOIN users u ON u.user_id = r.user_id
       JOIN events e ON e.event_id = r.event_id
       ORDER BY r.registration_date DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function updateRegistrationStatus(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'registration ID');
    const status = validateEnum(req.body?.status, ['Registered', 'Cancelled', 'Attended'], 'Registration status');

    const { rows: existing } = await pool.query(
      `SELECT r.*, e.organizer_id
       FROM event_registrations r
       JOIN events e ON e.event_id = r.event_id
       WHERE r.registration_id = $1`,
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Registration not found' });
    }

    const reg = existing[0];
    const isAdmin = req.user.roles.includes('Admin');
    const isOrganizer = Number(reg.organizer_id) === Number(req.user.user_id);
    const isOwner = Number(reg.user_id) === Number(req.user.user_id);

    if (!isAdmin && !isOrganizer && !(isOwner && status === 'Cancelled')) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this registration' });
    }

    const { rows } = await pool.query(
      `UPDATE event_registrations
       SET status = $1, updated_at = NOW()
       WHERE registration_id = $2
       RETURNING *`,
      [status, id]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteRegistration(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'registration ID');
    const { rows: existing } = await pool.query(
      `SELECT r.user_id, r.status, e.organizer_id
       FROM event_registrations r
       JOIN events e ON e.event_id = r.event_id
       WHERE r.registration_id = $1`,
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Registration not found' });
    }
    const isAdmin = req.user.roles.includes('Admin');
    const isOrganizer = Number(existing[0].organizer_id) === Number(req.user.user_id);
    const isOwner = Number(existing[0].user_id) === Number(req.user.user_id);
    if (!isAdmin && !isOrganizer && !isOwner) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (existing[0].status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Registration is already cancelled' });
    }

    await pool.query(
      `UPDATE event_registrations SET status = 'Cancelled', updated_at = NOW() WHERE registration_id = $1`,
      [id]
    );
    res.json({ success: true, message: 'Registration cancelled' });
  } catch (err) {
    next(err);
  }
}

export async function markParticipantAttendance(req, res, next) {
  const client = await pool.connect();
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { registration_id, status, attendance_date, notes } = req.body || {};
    const registrationId = parsePositiveIntId(registration_id, 'registration_id');
    const cleanStatus = validateEnum(status || 'Present', ['Present', 'Absent', 'Late'], 'Attendance status');
    const dateVal = parseIsoDateOnly(attendance_date, 'Attendance date') || new Date().toISOString().slice(0, 10);
    const cleanNotes = optionalTrimmedString(notes, 'Notes', { max: 500 });

    const { rows: eventRows } = await client.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (eventRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    if (!req.user.roles.includes('Admin') && Number(eventRows[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows: regRows } = await client.query(
      'SELECT registration_id, status FROM event_registrations WHERE registration_id = $1 AND event_id = $2',
      [registrationId, id]
    );
    if (regRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Registration not found for this event' });
    }
    if (regRows[0].status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot mark attendance for a cancelled registration' });
    }

    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO participant_attendance (registration_id, attendance_date, check_in, status, notes)
       VALUES ($1, $2, NOW(), $3, $4)
       ON CONFLICT (registration_id, attendance_date)
       DO UPDATE SET status = EXCLUDED.status, notes = EXCLUDED.notes, check_in = NOW(), updated_at = NOW()
       RETURNING *`,
      [registrationId, dateVal, cleanStatus, cleanNotes]
    );

    if (cleanStatus === 'Present' || cleanStatus === 'Late') {
      await client.query(
        `UPDATE event_registrations SET status = 'Attended', updated_at = NOW() WHERE registration_id = $1`,
        [registrationId]
      );
    }

    await client.query('COMMIT');
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}
