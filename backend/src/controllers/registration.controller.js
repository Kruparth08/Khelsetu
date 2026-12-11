import pool from '../config/db.js';

export async function registerForEvent(req, res, next) {
  const client = await pool.connect();
  try {
    const { event_id, team_name, emergency_contact } = req.body;
    if (!event_id) {
      return res.status(400).json({ success: false, message: 'event_id is required' });
    }

    await client.query('BEGIN');

    const { rows: eventRows } = await client.query(
      `SELECT event_id, event_name, approval_status, status, max_participants, entry_fee,
              registration_start_date, registration_end_date
       FROM events
       WHERE event_id = $1
       FOR UPDATE`,
      [event_id]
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

    const { rows: dupRows } = await client.query(
      'SELECT registration_id, status FROM event_registrations WHERE event_id = $1 AND user_id = $2',
      [event_id, req.user.user_id]
    );
    if (dupRows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, message: 'You are already registered for this event' });
    }

    const { rows: countRows } = await client.query(
      `SELECT COUNT(*)::int AS active_count
       FROM event_registrations
       WHERE event_id = $1 AND status IN ('Registered', 'Attended')`,
      [event_id]
    );
    if (countRows[0].active_count >= event.max_participants) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Event has reached maximum participant capacity' });
    }

    const { rows: seqRows } = await client.query(
      'SELECT COUNT(*)::int + 1 AS next_seq FROM event_registrations WHERE event_id = $1',
      [event_id]
    );
    const bibNumber = `KS-${event_id}-${String(seqRows[0].next_seq).padStart(4, '0')}`;
    const paymentStatus = Number(event.entry_fee) === 0 ? 'Free' : 'Pending';

    const { rows: regRows } = await client.query(
      `INSERT INTO event_registrations (event_id, user_id, bib_number, team_name, emergency_contact, payment_status, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Registered')
       RETURNING *`,
      [event_id, req.user.user_id, bibNumber, team_name || null, emergency_contact || null, paymentStatus]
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
    const { id } = req.params;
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
    const { id } = req.params;
    const { status } = req.body;
    if (!['Registered', 'Cancelled', 'Attended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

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
    const { id } = req.params;
    const { rows: existing } = await pool.query(
      `SELECT r.user_id, e.organizer_id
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
    const { id } = req.params; // event_id
    const { registration_id, status, attendance_date, notes } = req.body;
    if (!registration_id || !['Present', 'Absent', 'Late'].includes(status || 'Present')) {
      return res.status(400).json({ success: false, message: 'Valid registration_id and status are required' });
    }

    const { rows: eventRows } = await client.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (eventRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    if (!req.user.roles.includes('Admin') && Number(eventRows[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    await client.query('BEGIN');
    const dateVal = attendance_date || new Date().toISOString().slice(0, 10);
    const { rows } = await client.query(
      `INSERT INTO participant_attendance (registration_id, attendance_date, check_in, status, notes)
       VALUES ($1, $2, NOW(), $3, $4)
       ON CONFLICT (registration_id, attendance_date)
       DO UPDATE SET status = EXCLUDED.status, notes = EXCLUDED.notes, check_in = NOW(), updated_at = NOW()
       RETURNING *`,
      [registration_id, dateVal, status || 'Present', notes || null]
    );

    if ((status || 'Present') === 'Present' || status === 'Late') {
      await client.query(
        `UPDATE event_registrations SET status = 'Attended', updated_at = NOW() WHERE registration_id = $1`,
        [registration_id]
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
