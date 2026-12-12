const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_DIGITS_REGEX = /^\d{10,15}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function validationError(message, field) {
  const err = new Error(message);
  err.status = 400;
  if (field) err.field = field;
  return err;
}

export function sendValidationError(res, message, field) {
  return res.status(400).json({
    success: false,
    message,
    ...(field ? { field } : {}),
  });
}

export function parsePositiveIntId(value, label = 'ID') {
  const str = String(value ?? '').trim();
  if (!/^\d+$/.test(str)) {
    throw validationError(`Invalid ${label}: must be a positive integer`);
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw validationError(`Invalid ${label}: must be a positive integer`);
  }
  return num;
}

export function requireTrimmedString(value, label, { min = 1, max = 255 } = {}) {
  if (typeof value !== 'string' || !value.trim()) {
    throw validationError(`${label} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw validationError(`${label} must be at least ${min} characters`);
  }
  if (trimmed.length > max) {
    throw validationError(`${label} must not exceed ${max} characters`);
  }
  return trimmed;
}

export function optionalTrimmedString(value, label, { max = 1000 } = {}) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const trimmed = String(value).trim();
  if (trimmed.length > max) {
    throw validationError(`${label} must not exceed ${max} characters`);
  }
  return trimmed;
}

export function validateEmail(email, label = 'Email') {
  const trimmed = requireTrimmedString(email, label, { min: 5, max: 255 }).toLowerCase();
  if (!EMAIL_REGEX.test(trimmed)) {
    throw validationError(`Please enter a valid ${label.toLowerCase()}`);
  }
  return trimmed;
}

export function validateOptionalEmail(email, label = 'Contact email') {
  if (email === undefined || email === null || String(email).trim() === '') {
    return null;
  }
  return validateEmail(email, label);
}

export function validateOptionalPhone(phone, label = 'Phone number') {
  if (phone === undefined || phone === null || String(phone).trim() === '') {
    return null;
  }
  const raw = String(phone).trim();
  if (raw.length > 20) {
    throw validationError(`${label} must not exceed 20 characters`);
  }
  if (!/^[+\d\s\-()]+$/.test(raw)) {
    throw validationError(`${label} contains invalid characters`);
  }
  const digits = raw.replace(/\D/g, '');
  if (!PHONE_DIGITS_REGEX.test(digits)) {
    throw validationError(`${label} must contain 10 to 15 digits`);
  }
  return raw;
}

export function validateOptionalUrl(url, label = 'URL', { allowRelative = false } = {}) {
  if (url === undefined || url === null || String(url).trim() === '') {
    return null;
  }
  const trimmed = String(url).trim();
  if (allowRelative && trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Invalid protocol');
    }
    return trimmed;
  } catch {
    throw validationError(`${label} must be a valid http:// or https:// URL`);
  }
}

export function validateEnum(value, allowedValues, label) {
  if (!allowedValues.includes(value)) {
    throw validationError(`${label} must be one of: ${allowedValues.join(', ')}`);
  }
  return value;
}

export function parseNonNegativeNumber(value, label, { defaultValue = 0 } = {}) {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw validationError(`${label} must be a non-negative number`);
  }
  return num;
}

export function parsePositiveInt(value, label, { required = true, defaultValue = null, max = 1000000 } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw validationError(`${label} is required`);
    }
    return defaultValue;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > max) {
    throw validationError(`${label} must be a whole number between 1 and ${max}`);
  }
  return num;
}

export function parseOptionalInt(value, label, { min = 0, max = 120 } = {}) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw validationError(`${label} must be a whole number between ${min} and ${max}`);
  }
  return num;
}

export function parseValidDate(value, label, { required = true } = {}) {
  if (value === undefined || value === null || String(value).trim() === '') {
    if (required) {
      throw validationError(`${label} is required`);
    }
    return null;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw validationError(`${label} is not a valid date`);
  }
  return d;
}

export function parseIsoDateOnly(value, label, { required = false } = {}) {
  if (value === undefined || value === null || String(value).trim() === '') {
    if (required) {
      throw validationError(`${label} is required`);
    }
    return null;
  }
  const trimmed = String(value).trim();
  if (!ISO_DATE_REGEX.test(trimmed)) {
    throw validationError(`${label} must be in YYYY-MM-DD format`);
  }
  const d = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== trimmed) {
    throw validationError(`${label} is not a valid calendar date`);
  }
  return trimmed;
}

export function validateDob(value) {
  const dateStr = parseIsoDateOnly(value, 'Date of birth', { required: false });
  if (!dateStr) return null;
  const dob = new Date(`${dateStr}T00:00:00Z`);
  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (dob > todayUtc) {
    throw validationError('Date of birth cannot be in the future');
  }
  const ageYears = todayUtc.getUTCFullYear() - dob.getUTCFullYear();
  if (ageYears > 120) {
    throw validationError('Please enter a valid date of birth');
  }
  return dateStr;
}
