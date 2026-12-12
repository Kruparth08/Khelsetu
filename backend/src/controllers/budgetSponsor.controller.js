import pool from '../config/db.js';
import {
  optionalTrimmedString,
  parseNonNegativeNumber,
  parsePositiveInt,
  parsePositiveIntId,
  requireTrimmedString,
  validateOptionalEmail,
  validateOptionalPhone,
  validateOptionalUrl,
} from '../utils/validators.js';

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
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const check = await verifyEventOwnership(id, req.user);
    if (check.error) return res.status(check.error.status).json({ success: false, message: check.error.message });

    const target = parseNonNegativeNumber(req.body?.total_target ?? check.event.target_budget ?? 0, 'Total target budget');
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
    const id = parsePositiveIntId(req.params.id, 'event ID');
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
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const check = await verifyEventOwnership(id, req.user);
    if (check.error) return res.status(check.error.status).json({ success: false, message: check.error.message });

    const { item_name, category, estimated_cost, actual_cost, quantity, notes } = req.body || {};
    const cleanName = requireTrimmedString(item_name, 'Item name', { min: 2, max: 150 });
    const cleanCat = optionalTrimmedString(category, 'Category', { max: 100 });
    const estCost = parseNonNegativeNumber(estimated_cost, 'Estimated cost', { defaultValue: 0 });
    const actCost = parseNonNegativeNumber(actual_cost, 'Actual cost', { defaultValue: 0 });
    const qty = parsePositiveInt(quantity ?? 1, 'Quantity', { required: false, defaultValue: 1, max: 100000 });
    const cleanNotes = optionalTrimmedString(notes, 'Notes', { max: 1000 });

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
      [budgetRows[0].budget_id, cleanName, cleanCat, estCost, actCost, qty, cleanNotes]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateBudgetItem(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'budget item ID');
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

    const b = req.body || {};
    const cleanName =
      b.item_name !== undefined ? requireTrimmedString(b.item_name, 'Item name', { min: 2, max: 150 }) : existing[0].item_name;
    const cleanCat =
      b.category !== undefined ? optionalTrimmedString(b.category, 'Category', { max: 100 }) : existing[0].category;
    const estCost =
      b.estimated_cost !== undefined ? parseNonNegativeNumber(b.estimated_cost, 'Estimated cost') : existing[0].estimated_cost;
    const actCost =
      b.actual_cost !== undefined ? parseNonNegativeNumber(b.actual_cost, 'Actual cost') : existing[0].actual_cost;
    const qty =
      b.quantity !== undefined ? parsePositiveInt(b.quantity, 'Quantity', { max: 100000 }) : existing[0].quantity;
    const cleanNotes =
      b.notes !== undefined ? optionalTrimmedString(b.notes, 'Notes', { max: 1000 }) : existing[0].notes;

    const { rows } = await pool.query(
      `UPDATE event_budget_items
       SET item_name = $1, category = $2, estimated_cost = $3, actual_cost = $4, quantity = $5, notes = $6, updated_at = NOW()
       WHERE item_id = $7
       RETURNING *`,
      [cleanName, cleanCat, estCost, actCost, qty, cleanNotes, id]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteBudgetItem(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'budget item ID');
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
    const { sponsor_name, logo_url, website, contact_email, contact_phone } = req.body || {};
    const cleanName = requireTrimmedString(sponsor_name, 'Sponsor name', { min: 2, max: 150 });
    const cleanLogo = validateOptionalUrl(logo_url, 'Logo URL');
    const cleanWebsite = validateOptionalUrl(website, 'Website URL');
    const cleanEmail = validateOptionalEmail(contact_email, 'Contact email');
    const cleanPhone = validateOptionalPhone(contact_phone, 'Contact phone');

    const { rows } = await pool.query(
      `INSERT INTO sponsors (sponsor_name, logo_url, website, contact_email, contact_phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [cleanName, cleanLogo, cleanWebsite, cleanEmail, cleanPhone]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteSponsor(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'sponsor ID');
    const { rowCount } = await pool.query('DELETE FROM sponsors WHERE sponsor_id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ success: false, message: 'Sponsor not found' });
    res.json({ success: true, message: 'Sponsor deleted' });
  } catch (err) {
    next(err);
  }
}

export async function getEventSponsors(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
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
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const check = await verifyEventOwnership(id, req.user);
    if (check.error) return res.status(check.error.status).json({ success: false, message: check.error.message });

    const { sponsor_id, sponsorship_amount, tier } = req.body || {};
    const sponsorId = parsePositiveIntId(sponsor_id, 'sponsor_id');
    const amount = parseNonNegativeNumber(sponsorship_amount, 'Sponsorship amount', { defaultValue: 0 });
    const cleanTier = optionalTrimmedString(tier, 'Sponsorship tier', { max: 50 }) || 'Standard';

    const { rows: spRows } = await pool.query('SELECT sponsor_id FROM sponsors WHERE sponsor_id = $1', [sponsorId]);
    if (spRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Selected sponsor does not exist' });
    }

    const { rows: dup } = await pool.query(
      'SELECT event_sponsor_id FROM event_sponsors WHERE event_id = $1 AND sponsor_id = $2',
      [id, sponsorId]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'This sponsor is already linked to the event' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_sponsors (event_id, sponsor_id, sponsorship_amount, tier)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, sponsorId, amount, cleanTier]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function removeEventSponsor(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event sponsor ID');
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
