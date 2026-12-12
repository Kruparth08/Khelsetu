import crypto from 'node:crypto';
import pool from '../config/db.js';
import {
  optionalTrimmedString,
  parseIsoDateOnly,
  parsePositiveInt,
  parsePositiveIntId,
  validateOptionalUrl,
} from '../utils/validators.js';

export async function publishEventResult(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { user_id, ranking, score, category, remarks, result_date } = req.body || {};
    const userId = parsePositiveIntId(user_id, 'user_id');

    const cleanRanking =
      ranking !== undefined && ranking !== null && ranking !== ''
        ? parsePositiveInt(ranking, 'Ranking', { required: false, max: 100000 })
        : null;
    const cleanScore = optionalTrimmedString(score, 'Score', { max: 100 });
    const cleanCategory = optionalTrimmedString(category, 'Category', { max: 100 }) || 'General';
    const cleanRemarks = optionalTrimmedString(remarks, 'Remarks', { max: 1000 });
    const cleanDate = parseIsoDateOnly(result_date, 'Result date') || new Date().toISOString().slice(0, 10);

    if (cleanRanking === null && !cleanScore) {
      return res.status(400).json({ success: false, message: 'Provide either a ranking or a score' });
    }

    const { rows: ev } = await pool.query('SELECT organizer_id FROM events WHERE event_id = $1', [id]);
    if (ev.length === 0) return res.status(404).json({ success: false, message: 'Event not found' });
    if (!req.user.roles.includes('Admin') && Number(ev[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows: reg } = await pool.query(
      `SELECT 1 FROM event_registrations WHERE event_id = $1 AND user_id = $2 AND status IN ('Registered', 'Attended')`,
      [id, userId]
    );
    if (reg.length === 0) {
      return res.status(400).json({ success: false, message: 'User is not an active participant of this event' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_results (event_id, user_id, ranking, score, category, remarks, result_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (event_id, user_id, category)
       DO UPDATE SET ranking = EXCLUDED.ranking, score = EXCLUDED.score, remarks = EXCLUDED.remarks,
                     result_date = EXCLUDED.result_date, updated_at = NOW()
       RETURNING *`,
      [id, userId, cleanRanking, cleanScore, cleanCategory, cleanRemarks, cleanDate]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function getEventResults(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows } = await pool.query(
      `SELECT er.*, u.first_name, u.last_name, u.email, reg.bib_number
       FROM event_results er
       JOIN users u ON u.user_id = er.user_id
       LEFT JOIN event_registrations reg ON reg.event_id = er.event_id AND reg.user_id = er.user_id
       WHERE er.event_id = $1
       ORDER BY er.ranking ASC NULLS LAST, er.result_id ASC`,
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function generateCertificate(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { user_id, certificate_url } = req.body || {};
    const userId = parsePositiveIntId(user_id, 'user_id');
    const cleanUrl = validateOptionalUrl(certificate_url, 'Certificate URL', { allowRelative: true });

    const { rows: ev } = await pool.query('SELECT organizer_id, event_name FROM events WHERE event_id = $1', [id]);
    if (ev.length === 0) return res.status(404).json({ success: false, message: 'Event not found' });
    if (!req.user.roles.includes('Admin') && Number(ev[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows: reg } = await pool.query(
      `SELECT 1 FROM event_registrations WHERE event_id = $1 AND user_id = $2 AND status IN ('Registered', 'Attended')`,
      [id, userId]
    );
    if (reg.length === 0) {
      return res.status(400).json({ success: false, message: 'User is not an active participant of this event' });
    }

    const certNo = `KS-CERT-${id}-${userId}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const url = cleanUrl || `/api/certificates/verify/${certNo}`;

    const { rows } = await pool.query(
      `INSERT INTO event_certificates (event_id, user_id, certificate_no, certificate_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (event_id, user_id)
       DO UPDATE SET certificate_url = EXCLUDED.certificate_url, updated_at = NOW()
       RETURNING *`,
      [id, userId, certNo, url]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function getMyCertificates(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT c.*, e.event_name, e.start_date, e.venue, e.city,
              u.first_name || ' ' || u.last_name AS participant_name
       FROM event_certificates c
       JOIN events e ON e.event_id = c.event_id
       JOIN users u ON u.user_id = c.user_id
       WHERE c.user_id = $1
       ORDER BY c.issue_date DESC`,
      [req.user.user_id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getEventCertificates(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows } = await pool.query(
      `SELECT c.*, u.first_name, u.last_name, u.email
       FROM event_certificates c
       JOIN users u ON u.user_id = c.user_id
       WHERE c.event_id = $1
       ORDER BY c.issue_date DESC`,
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}
