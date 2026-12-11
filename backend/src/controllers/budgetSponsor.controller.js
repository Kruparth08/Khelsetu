import pool from '../config/db.js';

async function verifyEventOwnership(eventId, user) {
  const { rows } = await pool.query('SELECT organizer_id, target_budget FROM events WHERE event_id = $1', [eventId]);
  if (rows.length === 0) return { error: { status: 404, message: 'Event not found' } };
  if (!user.roles.includes('Admin') && Number(rows[0].organizer_id) !== Number(user.user_id)) {
    return { error: { status: 403, message: 'Access denied' } };
  }
  return { event: rows[0] };
}

export async function createOrUpdateBudget(req, res, next) {
  try {
    const { id } = req.params;
    const check = await verifyEventOwnership(id, req.user);
    if (check.error) return res.status(check.error.status).json({ success: false, message: check.error.message });

    const target = Number(req.body.total_target ?? check.event.target_budget ?? 0);
    const { rows } = await pool.query(
      `INSERT INTO event_budgets (event_id, total_target)
       VALUES ($1, $2)
       ON CONFLICT (event_id)
       DO UPDATE SET total_target = EXCLUDED.total_target, updated_at = NOW()
       RETURNING *`,
      [id, target]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function getEventBudget(req, res, next) {
  try {
    const { id } = req.params;
    const check = await verifyEventOwnership(id, req.user);
    if (check.error) return res.status(check.error.status).json({ success: false, message: check.error.message });

    let { rows: budgetRows } = await pool.query('SELECT * FROM event_budgets WHERE event_id = $1', [id]);
    if (budgetRows.length === 0) {
      const { rows: created } = await pool.query(
        'INSERT INTO event_budgets (event_id, total_target) VALUES ($1, $2) RETURNING *',
        [id, check.event.target_budget || 0]
      );
      budgetRows = created;
    }

    const { rows: items } = await pool.query(
      'SELECT * FROM event_budget_items WHERE budget_id = $1 ORDER BY item_id ASC',
      [budgetRows[0].budget_id]
    );

    res.json({ success: true, data: { ...budgetRows[0], items } });
  } catch (err) {
    next(err);
  }
}

export async function addBudgetItem(req, res, next) {
  try {
    const { id } = req.params; // event_id
    const check = await verifyEventOwnership(id, req.user);
    if (check.error) return res.status(check.error.status).json({ success: false, message: check.error.message });

    const { item_name, category, estimated_cost, actual_cost, quantity, notes } = req.body;
    if (!item_name?.trim()) {
      return res.status(400).json({ success: false, message: 'item_name is required' });
    }

    let { rows: budgetRows } = await pool.query('SELECT budget_id FROM event_budgets WHERE event_id = $1', [id]);
    if (budgetRows.length === 0) {
      const { rows: created } = await pool.query(
        'INSERT INTO event_budgets (event_id, total_target) VALUES ($1, $2) RETURNING budget_id',
        [id, check.event.target_budget || 0]
      );
      budgetRows = created;
    }

    const { rows } = await pool.query(
      `INSERT INTO event_budget_items (budget_id, item_name, category, estimated_cost, actual_cost, quantity, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        budgetRows[0].budget_id,
        item_name.trim(),
        category || null,
        Number(estimated_cost || 0),
        Number(actual_cost || 0),
        Number(quantity || 1),
        notes || null,
      ]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateBudgetItem(req, res, next) {
  try {
    const { id } = req.params; // item_id
    const { rows: existing } = await pool.query(
      `SELECT bi.*, e.organizer_id
       FROM event_budget_items bi
       JOIN event_budgets b ON b.budget_id = bi.budget_id
       JOIN events e ON e.event_id = b.event_id
       WHERE bi.item_id = $1`,
      [id]
    );
    if (existing.length === 0) return res.status(404).json({ success: false, message: 'Budget item not found' });
    if (!req.user.roles.includes('Admin') && Number(existing[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const b = req.body;
    const { rows } = await pool.query(
      `UPDATE event_budget_items
       SET item_name = $1, category = $2, estimated_cost = $3, actual_cost = $4, quantity = $5, notes = $6, updated_at = NOW()
       WHERE item_id = $7
       RETURNING *`,
      [
        b.item_name?.trim() ?? existing[0].item_name,
        b.category !== undefined ? b.category : existing[0].category,
        b.estimated_cost !== undefined ? Number(b.estimated_cost) : existing[0].estimated_cost,
        b.actual_cost !== undefined ? Number(b.actual_cost) : existing[0].actual_cost,
        b.quantity !== undefined ? Number(b.quantity) : existing[0].quantity,
        b.notes !== undefined ? b.notes : existing[0].notes,
        id,
      ]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteBudgetItem(req, res, next) {
  try {
    const { id } = req.params;
    const { rows: existing } = await pool.query(
      `SELECT e.organizer_id
       FROM event_budget_items bi
       JOIN event_budgets b ON b.budget_id = bi.budget_id
       JOIN events e ON e.event_id = b.event_id
       WHERE bi.item_id = $1`,
      [id]
    );
    if (existing.length === 0) return res.status(404).json({ success: false, message: 'Budget item not found' });
    if (!req.user.roles.includes('Admin') && Number(existing[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    await pool.query('DELETE FROM event_budget_items WHERE item_id = $1', [id]);
    res.json({ success: true, message: 'Budget item deleted' });
  } catch (err) {
    next(err);
  }
}

export async function listSponsors(req, res, next) {
  try {
    const { rows } = await pool.query('SELECT * FROM sponsors ORDER BY sponsor_name ASC');
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function createSponsor(req, res, next) {
  try {
    const { sponsor_name, logo_url, website, contact_email, contact_phone } = req.body;
    if (!sponsor_name?.trim()) {
      return res.status(400).json({ success: false, message: 'sponsor_name is required' });
    }
    const { rows } = await pool.query(
      `INSERT INTO sponsors (sponsor_name, logo_url, website, contact_email, contact_phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [sponsor_name.trim(), logo_url || null, website || null, contact_email || null, contact_phone || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteSponsor(req, res, next) {
  try {
    const { id } = req.params;
    const { rowCount } = await pool.query('DELETE FROM sponsors WHERE sponsor_id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ success: false, message: 'Sponsor not found' });
    res.json({ success: true, message: 'Sponsor deleted' });
  } catch (err) {
    next(err);
  }
}

export async function getEventSponsors(req, res, next) {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      `SELECT es.*, s.sponsor_name, s.logo_url, s.website, s.contact_email, s.contact_phone
       FROM event_sponsors es
       JOIN sponsors s ON s.sponsor_id = es.sponsor_id
       WHERE es.event_id = $1
       ORDER BY es.sponsorship_amount DESC`,
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function addEventSponsor(req, res, next) {
  try {
    const { id } = req.params;
    const check = await verifyEventOwnership(id, req.user);
    if (check.error) return res.status(check.error.status).json({ success: false, message: check.error.message });

    const { sponsor_id, sponsorship_amount, tier } = req.body;
    if (!sponsor_id) return res.status(400).json({ success: false, message: 'sponsor_id is required' });

    const { rows } = await pool.query(
      `INSERT INTO event_sponsors (event_id, sponsor_id, sponsorship_amount, tier)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, sponsor_id, Number(sponsorship_amount || 0), tier || 'Standard']
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function removeEventSponsor(req, res, next) {
  try {
    const { id } = req.params;
    const { rows: existing } = await pool.query(
      `SELECT e.organizer_id
       FROM event_sponsors es
       JOIN events e ON e.event_id = es.event_id
       WHERE es.event_sponsor_id = $1`,
      [id]
    );
    if (existing.length === 0) return res.status(404).json({ success: false, message: 'Event sponsor not found' });
    if (!req.user.roles.includes('Admin') && Number(existing[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    await pool.query('DELETE FROM event_sponsors WHERE event_sponsor_id = $1', [id]);
    res.json({ success: true, message: 'Sponsor removed from event' });
  } catch (err) {
    next(err);
  }
}
