import crypto from 'node:crypto';
import pool from '../config/db.js';

export async function createEventPayment(req, res, next) {
  const client = await pool.connect();
  try {
    const { registration_id, payment_method, gateway_reference } = req.body;
    if (!registration_id || !payment_method) {
      return res.status(400).json({ success: false, message: 'registration_id and payment_method are required' });
    }

    await client.query('BEGIN');

    const { rows: regRows } = await client.query(
      `SELECT r.registration_id, r.user_id, r.payment_status, r.status, e.entry_fee, e.event_name
       FROM event_registrations r
       JOIN events e ON e.event_id = r.event_id
       WHERE r.registration_id = $1
       FOR UPDATE`,
      [registration_id]
    );
    if (regRows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Registration not found' });
    }
    const reg = regRows[0];

    if (Number(reg.user_id) !== Number(req.user.user_id) && !req.user.roles.includes('Admin')) {
      await client.query('ROLLBACK');
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (reg.status === 'Cancelled') {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Cannot pay for a cancelled registration' });
    }
    if (reg.payment_status === 'Success' || reg.payment_status === 'Free') {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Registration is already paid' });
    }

    const txId = `KS-PAY-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const { rows: payRows } = await client.query(
      `INSERT INTO event_payments (registration_id, user_id, amount, payment_method, payment_status, transaction_id, gateway_reference)
       VALUES ($1, $2, $3, $4, 'Success', $5, $6)
       RETURNING *`,
      [
        registration_id,
        reg.user_id,
        Number(reg.entry_fee),
        payment_method,
        txId,
        gateway_reference || `GW-${txId}`,
      ]
    );

    await client.query(
      `UPDATE event_registrations SET payment_status = 'Success', updated_at = NOW() WHERE registration_id = $1`,
      [registration_id]
    );

    await client.query('COMMIT');
    res.status(201).json({
      success: true,
      message: 'Payment recorded and registration confirmed',
      data: payRows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

export async function getAllEventPayments(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, r.bib_number, e.event_id, e.event_name,
              u.first_name || ' ' || u.last_name AS participant_name, u.email
       FROM event_payments p
       JOIN event_registrations r ON r.registration_id = p.registration_id
       JOIN events e ON e.event_id = r.event_id
       JOIN users u ON u.user_id = p.user_id
       ORDER BY p.payment_date DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getMyEventPayments(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, r.bib_number, e.event_id, e.event_name
       FROM event_payments p
       JOIN event_registrations r ON r.registration_id = p.registration_id
       JOIN events e ON e.event_id = r.event_id
       WHERE p.user_id = $1
       ORDER BY p.payment_date DESC`,
      [req.user.user_id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}
