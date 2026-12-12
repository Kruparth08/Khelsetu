import pool from '../config/db.js';
import {
  optionalTrimmedString,
  parsePositiveInt,
  parsePositiveIntId,
  requireTrimmedString,
  validateOptionalUrl,
} from '../utils/validators.js';

export async function addGalleryImage(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { image_url, caption, is_banner } = req.body || {};
    const rawUrl = requireTrimmedString(image_url, 'Image URL', { min: 8, max: 2048 });
    const cleanUrl = validateOptionalUrl(rawUrl, 'Image URL');
    const cleanCaption = optionalTrimmedString(caption, 'Caption', { max: 250 });

    const { rows: ev } = await pool.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (ev.length === 0) return res.status(404).json({ success: false, message: 'Event not found' });
    if (!req.user.roles.includes('Admin') && Number(ev[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_gallery (event_id, uploaded_by, image_url, caption, is_banner)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, req.user.user_id, cleanUrl, cleanCaption, Boolean(is_banner)]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function getEventGallery(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows } = await pool.query(
      'SELECT * FROM event_gallery WHERE event_id = $1 ORDER BY is_banner DESC, created_at DESC',
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function deleteGalleryImage(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'gallery image ID');
    const { rows: existing } = await pool.query(
      `SELECT e.organizer_id
       FROM event_gallery g
       JOIN events e ON e.event_id = g.event_id
       WHERE g.gallery_id = $1`,
      [id]
    );
    if (existing.length === 0) return res.status(404).json({ success: false, message: 'Image not found' });
    if (!req.user.roles.includes('Admin') && Number(existing[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    await pool.query('DELETE FROM event_gallery WHERE gallery_id = $1', [id]);
    res.json({ success: true, message: 'Image deleted' });
  } catch (err) {
    next(err);
  }
}

export async function submitEventFeedback(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rating, comments } = req.body || {};
    const cleanRating = parsePositiveInt(rating, 'Rating', { required: true, max: 5 });
    const cleanComments = optionalTrimmedString(comments, 'Comments', { max: 2000 });

    const { rows: ev } = await pool.query('SELECT event_id, approval_status FROM events WHERE event_id = $1', [id]);
    if (ev.length === 0) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }
    if (ev[0].approval_status !== 'Approved') {
      return res.status(400).json({ success: false, message: 'Feedback can only be submitted for approved events' });
    }

    const isAdmin = req.user.roles.includes('Admin');
    if (!isAdmin) {
      const [{ rows: regRows }, { rows: volRows }] = await Promise.all([
        pool.query(
          `SELECT 1 FROM event_registrations WHERE event_id = $1 AND user_id = $2 AND status IN ('Registered', 'Attended')`,
          [id, req.user.user_id]
        ),
        pool.query(
          `SELECT 1 FROM event_volunteers WHERE event_id = $1 AND user_id = $2 AND request_status IN ('Approved', 'Completed')`,
          [id, req.user.user_id]
        ),
      ]);
      if (regRows.length === 0 && volRows.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'Only registered participants or approved volunteers of this event can submit feedback',
        });
      }
    }

    const reviewerRole = req.user.roles.includes('Volunteer') && !req.user.roles.includes('Participant')
      ? 'Volunteer'
      : 'Participant';

    const { rows } = await pool.query(
      `INSERT INTO event_feedback (event_id, user_id, reviewer_role, rating, comments)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (event_id, user_id)
       DO UPDATE SET rating = EXCLUDED.rating, comments = EXCLUDED.comments, updated_at = NOW()
       RETURNING *`,
      [id, req.user.user_id, reviewerRole, cleanRating, cleanComments]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function getEventFeedback(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows } = await pool.query(
      `SELECT f.*, u.first_name, u.last_name
       FROM event_feedback f
       JOIN users u ON u.user_id = f.user_id
       WHERE f.event_id = $1
       ORDER BY f.created_at DESC`,
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}
