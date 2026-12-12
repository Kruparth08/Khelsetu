import pool from '../config/db.js';
import { hashPassword, signToken, verifyPassword } from '../middleware/auth.js';
import {
  optionalTrimmedString,
  requireTrimmedString,
  validateDob,
  validateEmail,
  validateEnum,
  validateOptionalPhone,
} from '../utils/validators.js';

const SELF_REGISTER_ROLES = ['Organizer', 'Participant', 'Volunteer'];
const GENDERS = ['Male', 'Female', 'Other'];

export async function register(req, res, next) {
  const client = await pool.connect();
  try {
    const { first_name, last_name, email, password, phone_no, gender, dob, city, state, country, role } = req.body || {};

    const cleanFirstName = requireTrimmedString(first_name, 'First name', { min: 2, max: 100 });
    const cleanLastName = requireTrimmedString(last_name, 'Last name', { min: 1, max: 100 });
    const cleanEmail = validateEmail(email, 'Email');

    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      return res.status(400).json({ success: false, message: 'Password must be between 6 and 128 characters' });
    }
    if (!password.trim()) {
      return res.status(400).json({ success: false, message: 'Password cannot be only whitespace' });
    }

    const requestedRole = role || 'Participant';
    validateEnum(requestedRole, SELF_REGISTER_ROLES, 'Role');

    const cleanPhone = validateOptionalPhone(phone_no, 'Phone number');
    const cleanGender = gender ? validateEnum(gender, GENDERS, 'Gender') : null;
    const cleanDob = validateDob(dob);
    const cleanCity = optionalTrimmedString(city, 'City', { max: 100 });
    const cleanState = optionalTrimmedString(state, 'State', { max: 100 });
    const cleanCountry = optionalTrimmedString(country, 'Country', { max: 100 }) || 'India';

    await client.query('BEGIN');

    const { rows: existing } = await client.query('SELECT user_id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }

    if (cleanPhone) {
      const { rows: existingPhone } = await client.query('SELECT user_id FROM users WHERE phone_no = $1', [cleanPhone]);
      if (existingPhone.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ success: false, message: 'Phone number is already registered' });
      }
    }

    const passwordHash = hashPassword(password);
    const { rows: userRows } = await client.query(
      `INSERT INTO users (first_name, last_name, email, password_hash, phone_no, gender, dob, city, state, country)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING user_id, first_name, last_name, email, phone_no, gender, dob, city, state, country, status`,
      [
        cleanFirstName,
        cleanLastName,
        cleanEmail,
        passwordHash,
        cleanPhone,
        cleanGender,
        cleanDob,
        cleanCity,
        cleanState,
        cleanCountry,
      ]
    );
    const newUser = userRows[0];

    const { rows: roleRows } = await client.query('SELECT role_id FROM roles WHERE role_name = $1', [requestedRole]);
    if (roleRows.length === 0) {
      throw new Error(`Role "${requestedRole}" not found`);
    }

    await client.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)', [
      newUser.user_id,
      roleRows[0].role_id,
    ]);

    await client.query('COMMIT');

    const userWithRoles = { ...newUser, roles: [requestedRole] };
    const token = signToken({ userId: newUser.user_id });

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      token,
      user: userWithRoles,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }
    const cleanEmail = validateEmail(email, 'Email');
    if (typeof password !== 'string' || !password.length) {
      return res.status(400).json({ success: false, message: 'Password is required' });
    }

    const { rows } = await pool.query(
      `SELECT u.user_id, u.first_name, u.last_name, u.email, u.password_hash, u.phone_no,
              u.gender, u.dob, u.city, u.state, u.country, u.status,
              COALESCE(ARRAY_AGG(r.role_name) FILTER (WHERE r.role_name IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.user_id
       LEFT JOIN roles r ON r.role_id = ur.role_id
       WHERE u.email = $1
       GROUP BY u.user_id`,
      [cleanEmail]
    );

    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (user.status !== 'Active') {
      return res.status(403).json({ success: false, message: 'Account is inactive or blocked' });
    }

    const { password_hash, ...safeUser } = user;
    const token = signToken({ userId: safeUser.user_id });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: safeUser,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  return res.status(200).json({ success: true, user: req.user });
}

export async function updateProfile(req, res, next) {
  try {
    const { first_name, last_name, phone_no, gender, dob, city, state, country } = req.body || {};
    const cleanFirstName = requireTrimmedString(first_name, 'First name', { min: 2, max: 100 });
    const cleanLastName = requireTrimmedString(last_name, 'Last name', { min: 1, max: 100 });
    const cleanPhone = validateOptionalPhone(phone_no, 'Phone number');
    const cleanGender = gender ? validateEnum(gender, GENDERS, 'Gender') : null;
    const cleanDob = validateDob(dob);
    const cleanCity = optionalTrimmedString(city, 'City', { max: 100 });
    const cleanState = optionalTrimmedString(state, 'State', { max: 100 });
    const cleanCountry = optionalTrimmedString(country, 'Country', { max: 100 }) || 'India';

    if (cleanPhone) {
      const { rows: existingPhone } = await pool.query(
        'SELECT user_id FROM users WHERE phone_no = $1 AND user_id <> $2',
        [cleanPhone, req.user.user_id]
      );
      if (existingPhone.length > 0) {
        return res.status(409).json({ success: false, message: 'Phone number is already registered to another account' });
      }
    }

    const { rows } = await pool.query(
      `UPDATE users
       SET first_name = $1,
           last_name = $2,
           phone_no = $3,
           gender = $4,
           dob = $5,
           city = $6,
           state = $7,
           country = $8,
           updated_at = NOW()
       WHERE user_id = $9
       RETURNING user_id, first_name, last_name, email, phone_no, gender, dob, city, state, country, status`,
      [
        cleanFirstName,
        cleanLastName,
        cleanPhone,
        cleanGender,
        cleanDob,
        cleanCity,
        cleanState,
        cleanCountry,
        req.user.user_id,
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: { ...rows[0], roles: req.user.roles },
    });
  } catch (err) {
    next(err);
  }
}

// One-time bootstrap for initial Admin when no Admin exists in DB
export async function bootstrapAdmin(req, res, next) {
  const client = await pool.connect();
  try {
    const { first_name, last_name, email, password } = req.body || {};
    const cleanFirstName = requireTrimmedString(first_name, 'First name', { min: 2, max: 100 });
    const cleanLastName = requireTrimmedString(last_name, 'Last name', { min: 1, max: 100 });
    const cleanEmail = validateEmail(email, 'Email');

    if (typeof password !== 'string' || password.length < 6 || password.length > 128 || !password.trim()) {
      return res.status(400).json({ success: false, message: 'Password must be between 6 and 128 characters' });
    }

    await client.query('BEGIN');
    const { rows: adminCheck } = await client.query(
      `SELECT 1 FROM user_roles ur
       JOIN roles r ON r.role_id = ur.role_id
       WHERE r.role_name = 'Admin' LIMIT 1`
    );
    if (adminCheck.length > 0) {
      await client.query('ROLLBACK');
      return res.status(403).json({ success: false, message: 'An Admin account already exists' });
    }

    const { rows: existing } = await client.query('SELECT user_id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }

    const passwordHash = hashPassword(password);
    const { rows: userRows } = await client.query(
      `INSERT INTO users (first_name, last_name, email, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING user_id, first_name, last_name, email, status`,
      [cleanFirstName, cleanLastName, cleanEmail, passwordHash]
    );
    const { rows: roleRows } = await client.query(`SELECT role_id FROM roles WHERE role_name = 'Admin'`);
    await client.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)', [
      userRows[0].user_id,
      roleRows[0].role_id,
    ]);
    await client.query('COMMIT');

    const token = signToken({ userId: userRows[0].user_id });
    return res.status(201).json({
      success: true,
      message: 'Initial Admin created successfully',
      token,
      user: { ...userRows[0], roles: ['Admin'] },
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
}
