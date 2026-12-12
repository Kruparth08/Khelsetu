import pool from '../config/db.js';
import { optionalTrimmedString, parsePositiveIntId, requireTrimmedString } from '../utils/validators.js';

export async function listCategories(req, res, next) {
  try {
    const { rows: categories } = await pool.query(
      `SELECT c.event_cat_id, c.cat_name, c.description, c.created_at, c.updated_at,
              COALESCE(
                JSON_AGG(
                  JSON_BUILD_OBJECT('subcat_id', s.subcat_id, 'subcat_name', s.subcat_name, 'description', s.description)
                  ORDER BY s.subcat_name
                ) FILTER (WHERE s.subcat_id IS NOT NULL),
                '[]'
              ) AS subcategories
       FROM event_categories c
       LEFT JOIN event_subcategories s ON s.event_cat_id = c.event_cat_id
       GROUP BY c.event_cat_id
       ORDER BY c.cat_name`
    );
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
}

export async function createCategory(req, res, next) {
  try {
    const { cat_name, description } = req.body || {};
    const cleanName = requireTrimmedString(cat_name, 'Category name', { min: 2, max: 100 });
    const cleanDesc = optionalTrimmedString(description, 'Description', { max: 1000 });

    const { rows: dup } = await pool.query(
      'SELECT event_cat_id FROM event_categories WHERE LOWER(cat_name) = LOWER($1)',
      [cleanName]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'A category with this name already exists' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_categories (cat_name, description)
       VALUES ($1, $2)
       RETURNING *`,
      [cleanName, cleanDesc]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'category ID');
    const { cat_name, description } = req.body || {};
    const cleanName = requireTrimmedString(cat_name, 'Category name', { min: 2, max: 100 });
    const cleanDesc = optionalTrimmedString(description, 'Description', { max: 1000 });

    const { rows: dup } = await pool.query(
      'SELECT event_cat_id FROM event_categories WHERE LOWER(cat_name) = LOWER($1) AND event_cat_id <> $2',
      [cleanName, id]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'A category with this name already exists' });
    }

    const { rows } = await pool.query(
      `UPDATE event_categories
       SET cat_name = $1, description = $2, updated_at = NOW()
       WHERE event_cat_id = $3
       RETURNING *`,
      [cleanName, cleanDesc, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'category ID');
    const { rowCount } = await pool.query('DELETE FROM event_categories WHERE event_cat_id = $1', [id]);
    if (rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }
    res.json({ success: true, message: 'Category deleted' });
  } catch (err) {
    next(err);
  }
}

export async function listSubcategories(req, res, next) {
  try {
    const { event_cat_id } = req.query;
    const params = [];
    let where = '';
    if (event_cat_id) {
      params.push(parsePositiveIntId(event_cat_id, 'event_cat_id'));
      where = 'WHERE s.event_cat_id = $1';
    }
    const { rows } = await pool.query(
      `SELECT s.*, c.cat_name
       FROM event_subcategories s
       JOIN event_categories c ON c.event_cat_id = s.event_cat_id
       ${where}
       ORDER BY c.cat_name, s.subcat_name`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function createSubcategory(req, res, next) {
  try {
    const { event_cat_id, subcat_name, description } = req.body || {};
    const catId = parsePositiveIntId(event_cat_id, 'category ID');
    const cleanName = requireTrimmedString(subcat_name, 'Subcategory name', { min: 2, max: 100 });
    const cleanDesc = optionalTrimmedString(description, 'Description', { max: 1000 });

    const { rows: catRows } = await pool.query('SELECT event_cat_id FROM event_categories WHERE event_cat_id = $1', [catId]);
    if (catRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Parent category not found' });
    }

    const { rows: dup } = await pool.query(
      'SELECT subcat_id FROM event_subcategories WHERE event_cat_id = $1 AND LOWER(subcat_name) = LOWER($2)',
      [catId, cleanName]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'This subcategory already exists under the selected category' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_subcategories (event_cat_id, subcat_name, description)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [catId, cleanName, cleanDesc]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateSubcategory(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'subcategory ID');
    const { event_cat_id, subcat_name, description } = req.body || {};
    const catId = parsePositiveIntId(event_cat_id, 'category ID');
    const cleanName = requireTrimmedString(subcat_name, 'Subcategory name', { min: 2, max: 100 });
    const cleanDesc = optionalTrimmedString(description, 'Description', { max: 1000 });

    const { rows: catRows } = await pool.query('SELECT event_cat_id FROM event_categories WHERE event_cat_id = $1', [catId]);
    if (catRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Parent category not found' });
    }

    const { rows } = await pool.query(
      `UPDATE event_subcategories
       SET event_cat_id = $1, subcat_name = $2, description = $3, updated_at = NOW()
       WHERE subcat_id = $4
       RETURNING *`,
      [catId, cleanName, cleanDesc, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Subcategory not found' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteSubcategory(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'subcategory ID');
    const { rowCount } = await pool.query('DELETE FROM event_subcategories WHERE subcat_id = $1', [id]);
    if (rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Subcategory not found' });
    }
    res.json({ success: true, message: 'Subcategory deleted' });
  } catch (err) {
    next(err);
  }
}
