import pool from '../config/db.js';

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
      params.push(approval_status);
      conditions.push(`e.approval_status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(e.event_name ILIKE $${params.length} OR e.venue ILIKE $${params.length} OR e.city ILIKE $${params.length})`);
    }
    if (category_id) {
      params.push(category_id);
      conditions.push(`ec.event_cat_id = $${params.length}`);
    }
    if (subcategory_id) {
      params.push(subcategory_id);
      conditions.push(`e.event_subcat_id = $${params.length}`);
    }
    if (city) {
      params.push(`%${city.trim()}%`);
      conditions.push(`e.city ILIKE $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`e.status = $${params.length}`);
    }
    if (date) {
      params.push(date);
      conditions.push(`DATE(e.start_date) = $${params.length}`);
    }
    if (max_fee !== undefined && max_fee !== '') {
      params.push(Number(max_fee));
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
    const { id } = req.params;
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
    const {
      event_subcat_id,
      event_name,
      description,
      banner_url,
      registration_start_date,
      registration_end_date,
      start_date,
      end_date,
      venue,
      city,
      state,
      country,
      max_participants,
      min_age,
      max_age,
      gender_category,
      participation_type,
      entry_fee,
      target_budget,
    } = req.body;

    if (!event_subcat_id || !event_name?.trim() || !start_date || !end_date || !venue?.trim() || !city?.trim() || !state?.trim() || !max_participants) {
      return res.status(400).json({
        success: false,
        message: 'Required fields: event_subcat_id, event_name, start_date, end_date, venue, city, state, max_participants',
      });
    }

    if (new Date(end_date) < new Date(start_date)) {
      return res.status(400).json({
        success: false,
        message: 'Event End Date must be on or after Event Start Date',
      });
    }
    if (registration_start_date && registration_end_date && new Date(registration_end_date) < new Date(registration_start_date)) {
      return res.status(400).json({
        success: false,
        message: 'Registration End Date must be on or after Registration Start Date',
      });
    }

    // Organizers cannot publish directly: always starts as Pending Approval
    const { rows } = await pool.query(
      `INSERT INTO events (
        organizer_id, event_subcat_id, event_name, description, banner_url,
        registration_start_date, registration_end_date, start_date, end_date,
        venue, city, state, country, max_participants, min_age, max_age,
        gender_category, participation_type, entry_fee, target_budget,
        approval_status, status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'Pending','Pending Approval')
      RETURNING *`,
      [
        req.user.user_id,
        event_subcat_id,
        event_name.trim(),
        description || null,
        banner_url || null,
        registration_start_date || null,
        registration_end_date || null,
        start_date,
        end_date,
        venue.trim(),
        city.trim(),
        state.trim(),
        country || 'India',
        Number(max_participants),
        min_age !== '' && min_age !== undefined && min_age !== null ? Number(min_age) : null,
        max_age !== '' && max_age !== undefined && max_age !== null ? Number(max_age) : null,
        gender_category || 'All',
        participation_type || 'Individual',
        Number(entry_fee || 0),
        Number(target_budget || 0),
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Event request submitted for admin approval',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

export async function updateEvent(req, res, next) {
  try {
    const { id } = req.params;
    const { rows: existingRows } = await pool.query('SELECT * FROM events WHERE event_id = $1', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    const existing = existingRows[0];
    const isAdmin = req.user.roles.includes('Admin');
    if (!isAdmin && Number(existing.organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'You can only edit your own events' });
    }

    const b = req.body;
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
        b.event_subcat_id ?? existing.event_subcat_id,
        b.event_name?.trim() ?? existing.event_name,
        b.description !== undefined ? b.description : existing.description,
        b.banner_url !== undefined ? b.banner_url : existing.banner_url,
        b.registration_start_date !== undefined ? b.registration_start_date || null : existing.registration_start_date,
        b.registration_end_date !== undefined ? b.registration_end_date || null : existing.registration_end_date,
        b.start_date ?? existing.start_date,
        b.end_date ?? existing.end_date,
        b.venue?.trim() ?? existing.venue,
        b.city?.trim() ?? existing.city,
        b.state?.trim() ?? existing.state,
        b.country?.trim() ?? existing.country,
        b.max_participants ? Number(b.max_participants) : existing.max_participants,
        b.min_age !== undefined ? (b.min_age === '' || b.min_age === null ? null : Number(b.min_age)) : existing.min_age,
        b.max_age !== undefined ? (b.max_age === '' || b.max_age === null ? null : Number(b.max_age)) : existing.max_age,
        b.gender_category ?? existing.gender_category,
        b.participation_type ?? existing.participation_type,
        b.entry_fee !== undefined ? Number(b.entry_fee) : existing.entry_fee,
        b.target_budget !== undefined ? Number(b.target_budget) : existing.target_budget,
        existing.approval_status === 'Approved' && b.status ? b.status : existing.status,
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
    const { id } = req.params;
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
    const { id } = req.params;
    const { remarks } = req.body || {};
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
      [remarks || 'Approved by Admin', req.user.user_id, id]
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
    const { id } = req.params;
    const { remarks } = req.body || {};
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
      [remarks || 'Rejected by Admin', req.user.user_id, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    res.json({ success: true, message: 'Event rejected', data: rows[0] });
  } catch (err) {
    next(err);
  }
}
