import pool from '../config/db.js';

export async function getEventSchedules(req, res, next) {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      'SELECT * FROM event_schedules WHERE event_id = $1 ORDER BY start_time ASC',
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function createEventSchedule(req, res, next) {
  try {
    const { id } = req.params;
    const { title, description, start_time, end_time, location } = req.body;
    if (!title?.trim() || !start_time || !end_time) {
      return res.status(400).json({ success: false, message: 'title, start_time, and end_time are required' });
    }

    const { rows: ev } = await pool.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (ev.length === 0) return res.status(404).json({ success: false, message: 'Event not found' });
    if (!req.user.roles.includes('Admin') && Number(ev[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_schedules (event_id, title, description, start_time, end_time, location)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, title.trim(), description || null, start_time, end_time, location || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateEventSchedule(req, res, next) {
  try {
    const { id } = req.params;
    const { rows: existing } = await pool.query(
      `SELECT s.*, e.organizer_id
       FROM event_schedules s
       JOIN events e ON e.event_id = s.event_id
       WHERE s.schedule_id = $1`,
      [id]
    );
    if (existing.length === 0) return res.status(404).json({ success: false, message: 'Schedule item not found' });
    if (!req.user.roles.includes('Admin') && Number(existing[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { title, description, start_time, end_time, location } = req.body;
    const { rows } = await pool.query(
      `UPDATE event_schedules
       SET title = $1, description = $2, start_time = $3, end_time = $4, location = $5, updated_at = NOW()
       WHERE schedule_id = $6
       RETURNING *`,
      [
        title?.trim() ?? existing[0].title,
        description !== undefined ? description : existing[0].description,
        start_time ?? existing[0].start_time,
        end_time ?? existing[0].end_time,
        location !== undefined ? location : existing[0].location,
        id,
      ]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteEventSchedule(req, res, next) {
  try {
    const { id } = req.params;
    const { rows: existing } = await pool.query(
      `SELECT e.organizer_id
       FROM event_schedules s
       JOIN events e ON e.event_id = s.event_id
       WHERE s.schedule_id = $1`,
      [id]
    );
    if (existing.length === 0) return res.status(404).json({ success: false, message: 'Schedule item not found' });
    if (!req.user.roles.includes('Admin') && Number(existing[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    await pool.query('DELETE FROM event_schedules WHERE schedule_id = $1', [id]);
    res.json({ success: true, message: 'Schedule item deleted' });
  } catch (err) {
    next(err);
  }
}
