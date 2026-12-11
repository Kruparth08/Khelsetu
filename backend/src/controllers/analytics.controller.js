import pool from '../config/db.js';

export async function getAdminAnalytics(req, res, next) {
  try {
    const [
      eventStatsRes,
      regStatsRes,
      volStatsRes,
      revStatsRes,
      statusDistRes,
      monthlyRegsRes,
      catDistRes,
      eventRevRes,
    ] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_events,
          COUNT(*) FILTER (WHERE status = 'Upcoming' AND approval_status = 'Approved')::int AS upcoming_events,
          COUNT(*) FILTER (WHERE status = 'Ongoing' AND approval_status = 'Approved')::int AS ongoing_events,
          COUNT(*) FILTER (WHERE status = 'Completed')::int AS completed_events,
          COUNT(*) FILTER (WHERE approval_status = 'Pending')::int AS pending_approvals
        FROM events
      `),
      pool.query(`
        SELECT COUNT(DISTINCT user_id)::int AS total_participants
        FROM event_registrations
        WHERE status IN ('Registered', 'Attended')
      `),
      pool.query(`
        SELECT COUNT(DISTINCT user_id)::int AS total_volunteers
        FROM event_volunteers
        WHERE request_status IN ('Approved', 'Completed')
      `),
      pool.query(`
        SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS total_event_revenue
        FROM event_payments
        WHERE payment_status = 'Success'
      `),
      pool.query(`
        SELECT status AS label, COUNT(*)::int AS value
        FROM events
        GROUP BY status
        ORDER BY value DESC
      `),
      pool.query(`
        SELECT TO_CHAR(DATE_TRUNC('month', registration_date), 'Mon YYYY') AS label,
               DATE_TRUNC('month', registration_date) AS month_date,
               COUNT(*)::int AS value
        FROM event_registrations
        GROUP BY DATE_TRUNC('month', registration_date)
        ORDER BY month_date ASC
        LIMIT 12
      `),
      pool.query(`
        SELECT ec.cat_name AS label, COUNT(e.event_id)::int AS value
        FROM event_categories ec
        LEFT JOIN event_subcategories es ON es.event_cat_id = ec.event_cat_id
        LEFT JOIN events e ON e.event_subcat_id = es.subcat_id
        GROUP BY ec.cat_name
        ORDER BY value DESC
      `),
      pool.query(`
        SELECT e.event_name AS label,
               COALESCE(SUM(p.amount) FILTER (WHERE p.payment_status = 'Success'), 0)::numeric(12,2) AS value
        FROM events e
        LEFT JOIN event_registrations r ON r.event_id = e.event_id
        LEFT JOIN event_payments p ON p.registration_id = r.registration_id
        GROUP BY e.event_id, e.event_name
        ORDER BY value DESC
        LIMIT 8
      `),
    ]);

    res.json({
      success: true,
      data: {
        summary: {
          ...eventStatsRes.rows[0],
          total_participants: regStatsRes.rows[0].total_participants,
          total_volunteers: volStatsRes.rows[0].total_volunteers,
          total_event_revenue: Number(revStatsRes.rows[0].total_event_revenue),
        },
        charts: {
          status_distribution: statusDistRes.rows,
          monthly_registrations: monthlyRegsRes.rows.map(({ label, value }) => ({ label, value })),
          category_distribution: catDistRes.rows,
          event_revenue: eventRevRes.rows.map((r) => ({ label: r.label, value: Number(r.value) })),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getEventReports(req, res, next) {
  try {
    const isAdmin = req.user.roles.includes('Admin');
    const params = [];
    let where = '';
    if (!isAdmin) {
      params.push(req.user.user_id);
      where = 'WHERE e.organizer_id = $1';
    }

    const { rows } = await pool.query(
      `SELECT e.event_id, e.event_name, e.status, e.approval_status, e.start_date, e.city,
              e.max_participants, e.entry_fee,
              COUNT(DISTINCT r.registration_id) FILTER (WHERE r.status IN ('Registered', 'Attended'))::int AS total_registrations,
              COUNT(DISTINCT r.registration_id) FILTER (WHERE r.status = 'Attended')::int AS attended_count,
              COUNT(DISTINCT ev.volunteer_assignment_id) FILTER (WHERE ev.request_status IN ('Approved', 'Completed'))::int AS volunteer_count,
              COALESCE(SUM(p.amount) FILTER (WHERE p.payment_status = 'Success'), 0)::numeric(12,2) AS registration_revenue,
              COALESCE(eb.total_allocated, 0)::numeric(12,2) AS budget_allocated,
              COALESCE(eb.total_actual_spent, 0)::numeric(12,2) AS budget_spent,
              COALESCE(eb.remaining_budget, 0)::numeric(12,2) AS budget_remaining,
              COALESCE((SELECT SUM(es.sponsorship_amount) FROM event_sponsors es WHERE es.event_id = e.event_id), 0)::numeric(12,2) AS sponsorship_total
       FROM events e
       LEFT JOIN event_registrations r ON r.event_id = e.event_id
       LEFT JOIN event_payments p ON p.registration_id = r.registration_id
       LEFT JOIN event_volunteers ev ON ev.event_id = e.event_id
       LEFT JOIN event_budgets eb ON eb.event_id = e.event_id
       ${where}
       GROUP BY e.event_id, eb.budget_id
       ORDER BY e.start_date DESC`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}
