import pool from '../config/db.js';
import {
  optionalTrimmedString,
  parsePositiveIntId,
  parseValidDate,
  requireTrimmedString,
} from '../utils/validators.js';

export async function getEventSchedules(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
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
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { title, description, start_time, end_time, location } = req.body || {};
    const cleanTitle = requireTrimmedString(title, 'Schedule title', { min: 2, max: 200 });
    const startDt = parseValidDate(start_time, 'Start time');
    const endDt = parseValidDate(end_time, 'End time');
    if (endDt < startDt) {
      return res.status(400).json({ success: false, message: 'Schedule end time must be on or after start time' });
    }
    const cleanDesc = optionalTrimmedString(description, 'Description', { max: 2000 });
    const cleanLoc = optionalTrimmedString(location, 'Location', { max: 200 });

    const { rows: ev } = await pool.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (ev.length === 0) return res.status(404).json({ success: false, message: 'Event not found' });
    if (!req.user.roles.includes('Admin') && Number(ev[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_schedules (event_id, title, description, start_time, end_time, location)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, cleanTitle, cleanDesc, startDt.toISOString(), endDt.toISOString(), cleanLoc]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateEventSchedule(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'schedule ID');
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

    const { title, description, start_time, end_time, location } = req.body || {};
    const cleanTitle =
      title !== undefined ? requireTrimmedString(title, 'Schedule title', { min: 2, max: 200 }) : existing[0].title;
    const startDt = parseValidDate(start_time ?? existing[0].start_time, 'Start time');
    const endDt = parseValidDate(end_time ?? existing[0].end_time, 'End time');
    if (endDt < startDt) {
      return res.status(400).json({ success: false, message: 'Schedule end time must be on or after start time' });
    }
    const cleanDesc =
      description !== undefined ? optionalTrimmedString(description, 'Description', { max: 2000 }) : existing[0].description;
    const cleanLoc =
      location !== undefined ? optionalTrimmedString(location, 'Location', { max: 200 }) : existing[0].location;

    const { rows } = await pool.query(
      `UPDATE event_schedules
       SET title = $1, description = $2, start_time = $3, end_time = $4, location = $5, updated_at = NOW()
       WHERE schedule_id = $6
       RETURNING *`,
      [cleanTitle, cleanDesc, startDt.toISOString(), endDt.toISOString(), cleanLoc, id]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteEventSchedule(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'schedule ID');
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
