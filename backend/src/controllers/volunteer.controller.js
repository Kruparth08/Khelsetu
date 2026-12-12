import pool from '../config/db.js';
import {
  optionalTrimmedString,
  parseIsoDateOnly,
  parsePositiveIntId,
  validateEnum,
} from '../utils/validators.js';

const VOLUNTEER_REQUEST_STATUSES = ['Requested', 'Approved', 'Rejected', 'Completed'];
const VOLUNTEER_ATTENDANCE_STATUSES = ['Present', 'Absent', 'Late', 'Excused'];

export async function listAvailableVolunteerEvents(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT e.event_id, e.event_name, e.start_date, e.end_date, e.venue, e.city, e.state, e.status,
              ec.cat_name, es.subcat_name,
              ev.volunteer_assignment_id, ev.request_status, ev.task_title, ev.role_label
       FROM events e
       JOIN event_subcategories es ON es.subcat_id = e.event_subcat_id
       JOIN event_categories ec ON ec.event_cat_id = es.event_cat_id
       LEFT JOIN event_volunteers ev ON ev.event_id = e.event_id AND ev.user_id = $1
       WHERE e.approval_status = 'Approved' AND e.status IN ('Upcoming', 'Ongoing')
       ORDER BY e.start_date ASC`,
      [req.user.user_id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function assignOrRequestVolunteer(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { user_id, task_title, task_description, role_label } = req.body || {};
    const isOrganizerOrAdmin = req.user.roles.includes('Organizer') || req.user.roles.includes('Admin');

    // Volunteer self-requests for themselves; Organizer/Admin can assign a specific volunteer
    const targetUserId = isOrganizerOrAdmin && user_id ? parsePositiveIntId(user_id, 'user_id') : req.user.user_id;
    const requestStatus = isOrganizerOrAdmin && user_id ? 'Approved' : 'Requested';
    const assignedBy = isOrganizerOrAdmin && user_id ? req.user.user_id : null;

    const cleanTaskTitle = optionalTrimmedString(task_title, 'Task title', { max: 150 });
    const cleanTaskDesc = optionalTrimmedString(task_description, 'Task description', { max: 2000 });
    const cleanRoleLabel = optionalTrimmedString(role_label, 'Role label', { max: 100 }) || 'General Volunteer';

    const { rows: ev } = await pool.query(
      `SELECT event_id, organizer_id, approval_status, status FROM events WHERE event_id = $1`,
      [id]
    );
    if (ev.length === 0) return res.status(404).json({ success: false, message: 'Event not found' });
    if (ev[0].approval_status !== 'Approved' || !['Upcoming', 'Ongoing'].includes(ev[0].status)) {
      return res.status(400).json({ success: false, message: 'Volunteers can only join approved upcoming or ongoing events' });
    }

    if (isOrganizerOrAdmin && user_id) {
      if (!req.user.roles.includes('Admin') && Number(ev[0].organizer_id) !== Number(req.user.user_id)) {
        return res.status(403).json({ success: false, message: 'You can only assign volunteers to your own events' });
      }
      const { rows: targetUser } = await pool.query('SELECT user_id, status FROM users WHERE user_id = $1', [targetUserId]);
      if (targetUser.length === 0 || targetUser[0].status !== 'Active') {
        return res.status(404).json({ success: false, message: 'Target volunteer account not found or inactive' });
      }
    }

    const { rows: dup } = await pool.query(
      'SELECT volunteer_assignment_id FROM event_volunteers WHERE event_id = $1 AND user_id = $2',
      [id, targetUserId]
    );
    if (dup.length > 0) {
      return res.status(409).json({ success: false, message: 'Volunteer request or assignment already exists for this event' });
    }

    const { rows } = await pool.query(
      `INSERT INTO event_volunteers (event_id, user_id, assigned_by, task_title, task_description, role_label, request_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [id, targetUserId, assignedBy, cleanTaskTitle, cleanTaskDesc, cleanRoleLabel, requestStatus]
    );
    res.status(201).json({
      success: true,
      message: requestStatus === 'Requested' ? 'Volunteer request submitted' : 'Volunteer assigned',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

export async function getEventVolunteers(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const { rows } = await pool.query(
      `SELECT ev.*, u.first_name, u.last_name, u.email, u.phone_no,
              COALESCE(
                JSON_AGG(
                  JSON_BUILD_OBJECT(
                    'attendance_id', va.attendance_id,
                    'attendance_date', va.attendance_date,
                    'status', va.status,
                    'check_in', va.check_in,
                    'check_out', va.check_out
                  )
                  ORDER BY va.attendance_date DESC
                ) FILTER (WHERE va.attendance_id IS NOT NULL),
                '[]'
              ) AS attendance_history
       FROM event_volunteers ev
       JOIN users u ON u.user_id = ev.user_id
       LEFT JOIN volunteer_attendance va ON va.volunteer_assignment_id = ev.volunteer_assignment_id
       WHERE ev.event_id = $1
       GROUP BY ev.volunteer_assignment_id, u.user_id
       ORDER BY ev.created_at DESC`,
      [id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getMyVolunteerAssignments(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT ev.*, e.event_name, e.start_date, e.end_date, e.venue, e.city, e.status AS event_status,
              COALESCE(
                JSON_AGG(
                  JSON_BUILD_OBJECT(
                    'attendance_id', va.attendance_id,
                    'attendance_date', va.attendance_date,
                    'status', va.status,
                    'check_in', va.check_in,
                    'check_out', va.check_out
                  )
                  ORDER BY va.attendance_date DESC
                ) FILTER (WHERE va.attendance_id IS NOT NULL),
                '[]'
              ) AS attendance_history
       FROM event_volunteers ev
       JOIN events e ON e.event_id = ev.event_id
       LEFT JOIN volunteer_attendance va ON va.volunteer_assignment_id = ev.volunteer_assignment_id
       WHERE ev.user_id = $1
       GROUP BY ev.volunteer_assignment_id, e.event_id
       ORDER BY e.start_date ASC`,
      [req.user.user_id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function updateVolunteerAssignment(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'volunteer assignment ID');
    const { request_status, task_title, task_description, role_label } = req.body || {};

    const cleanStatus =
      request_status !== undefined
        ? validateEnum(request_status, VOLUNTEER_REQUEST_STATUSES, 'Request status')
        : undefined;
    const cleanTaskTitle =
      task_title !== undefined ? optionalTrimmedString(task_title, 'Task title', { max: 150 }) : undefined;
    const cleanTaskDesc =
      task_description !== undefined
        ? optionalTrimmedString(task_description, 'Task description', { max: 2000 })
        : undefined;
    const cleanRoleLabel =
      role_label !== undefined ? optionalTrimmedString(role_label, 'Role label', { max: 100 }) : undefined;

    const { rows: existing } = await pool.query(
      `SELECT ev.*, e.organizer_id
       FROM event_volunteers ev
       JOIN events e ON e.event_id = ev.event_id
       WHERE ev.volunteer_assignment_id = $1`,
      [id]
    );
    if (existing.length === 0) return res.status(404).json({ success: false, message: 'Assignment not found' });
    if (!req.user.roles.includes('Admin') && Number(existing[0].organizer_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { rows } = await pool.query(
      `UPDATE event_volunteers
       SET request_status = $1,
           task_title = $2,
           task_description = $3,
           role_label = $4,
           assigned_by = COALESCE(assigned_by, $5),
           updated_at = NOW()
       WHERE volunteer_assignment_id = $6
       RETURNING *`,
      [
        cleanStatus ?? existing[0].request_status,
        cleanTaskTitle !== undefined ? cleanTaskTitle : existing[0].task_title,
        cleanTaskDesc !== undefined ? cleanTaskDesc : existing[0].task_description,
        cleanRoleLabel !== undefined ? cleanRoleLabel || 'General Volunteer' : existing[0].role_label,
        req.user.user_id,
        id,
      ]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function markVolunteerAttendance(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id, 'volunteer assignment ID');
    const { attendance_date, status, notes, check_out } = req.body || {};

    const cleanStatus = validateEnum(status || 'Present', VOLUNTEER_ATTENDANCE_STATUSES, 'Attendance status');
    const dateVal = parseIsoDateOnly(attendance_date, 'Attendance date') || new Date().toISOString().slice(0, 10);
    const cleanNotes = optionalTrimmedString(notes, 'Notes', { max: 500 });

    const { rows: assignRows } = await pool.query(
      `SELECT ev.*, e.organizer_id
       FROM event_volunteers ev
       JOIN events e ON e.event_id = ev.event_id
       WHERE ev.volunteer_assignment_id = $1`,
      [id]
    );
    if (assignRows.length === 0) return res.status(404).json({ success: false, message: 'Assignment not found' });
    const assign = assignRows[0];

    const isOwner = Number(assign.user_id) === Number(req.user.user_id);
    const isOrganizer = Number(assign.organizer_id) === Number(req.user.user_id);
    const isAdmin = req.user.roles.includes('Admin');
    if (!isOwner && !isOrganizer && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (assign.request_status !== 'Approved' && assign.request_status !== 'Completed') {
      return res.status(400).json({ success: false, message: 'Volunteer assignment must be Approved first' });
    }

    const { rows } = await pool.query(
      `INSERT INTO volunteer_attendance (volunteer_assignment_id, attendance_date, check_in, check_out, status, notes)
       VALUES ($1, $2, NOW(), $3, $4, $5)
       ON CONFLICT (volunteer_assignment_id, attendance_date)
       DO UPDATE SET status = EXCLUDED.status,
                     check_out = COALESCE(EXCLUDED.check_out, volunteer_attendance.check_out),
                     notes = COALESCE(EXCLUDED.notes, volunteer_attendance.notes),
                     updated_at = NOW()
       RETURNING *`,
      [id, dateVal, check_out ? new Date() : null, cleanStatus, cleanNotes]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function listAllVolunteersAdmin(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT ev.*, u.first_name, u.last_name, u.email, u.phone_no, e.event_name, e.city, e.start_date
       FROM event_volunteers ev
       JOIN users u ON u.user_id = ev.user_id
       JOIN events e ON e.event_id = ev.event_id
       ORDER BY ev.created_at DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}
