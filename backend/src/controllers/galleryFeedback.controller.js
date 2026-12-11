import pool from '../config/db.js';

export async function addGalleryImage(req, res, next) {
  try {
    const { id } = req.params;
    const { image_url, caption, is_banner } = req.body;
    if (!image_url?.trim()) {
      return res.status(400).json({ success: false, message: 'image_url is required' });
    }

    const { rows: ev } = await pool.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (ev.length === 0) return res.status(404).json({ success: false, message: 'Event not found' });
    if (!req.user.roles.includes('Admin') && Number(ev[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_gallery (event_id, uploaded_by, image_url, caption, is_banner)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, req.user.user_id, image_url.trim(), caption || null, Boolean(is_banner)]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function getEventGallery(req, res, next) {
  try {
    const { id } = req.params;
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
    const { id } = req.params;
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
    const { id } = req.params;
    const { rating, comments } = req.body;
    if (!rating || Number(rating) < 1 || Number(rating) > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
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
      [id, req.user.user_id, reviewerRole, Number(rating), comments || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function getEventFeedback(req, res, next) {
  try {
    const { id } = req.params;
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
