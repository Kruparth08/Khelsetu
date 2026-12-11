import pool from '../config/db.js';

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
    const { cat_name, description } = req.body;
    if (!cat_name?.trim()) {
      return res.status(400).json({ success: false, message: 'cat_name is required' });
    }
    const { rows } = await pool.query(
      `INSERT INTO event_categories (cat_name, description)
       VALUES ($1, $2)
       RETURNING *`,
      [cat_name.trim(), description || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const { id } = req.params;
    const { cat_name, description } = req.body;
    if (!cat_name?.trim()) {
      return res.status(400).json({ success: false, message: 'cat_name is required' });
    }
    const { rows } = await pool.query(
      `UPDATE event_categories
       SET cat_name = $1, description = $2, updated_at = NOW()
       WHERE event_cat_id = $3
       RETURNING *`,
      [cat_name.trim(), description || null, id]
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
    const { id } = req.params;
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
      params.push(event_cat_id);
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
    const { event_cat_id, subcat_name, description } = req.body;
    if (!event_cat_id || !subcat_name?.trim()) {
      return res.status(400).json({ success: false, message: 'event_cat_id and subcat_name are required' });
    }
    const { rows } = await pool.query(
      `INSERT INTO event_subcategories (event_cat_id, subcat_name, description)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [event_cat_id, subcat_name.trim(), description || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateSubcategory(req, res, next) {
  try {
    const { id } = req.params;
    const { event_cat_id, subcat_name, description } = req.body;
    if (!event_cat_id || !subcat_name?.trim()) {
      return res.status(400).json({ success: false, message: 'event_cat_id and subcat_name are required' });
    }
    const { rows } = await pool.query(
      `UPDATE event_subcategories
       SET event_cat_id = $1, subcat_name = $2, description = $3, updated_at = NOW()
       WHERE subcat_id = $4
       RETURNING *`,
      [event_cat_id, subcat_name.trim(), description || null, id]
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
    const { id } = req.params;
    const { rowCount } = await pool.query('DELETE FROM event_subcategories WHERE subcat_id = $1', [id]);
    if (rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Subcategory not found' });
    }
    res.json({ success: true, message: 'Subcategory deleted' });
  } catch (err) {
    next(err);
  }
}
