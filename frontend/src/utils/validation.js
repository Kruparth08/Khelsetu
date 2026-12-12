const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[+\d\s\-()]+$/;

export function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

export function validatePhone(phone, label = 'Phone number') {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  if (raw.length > 20) return `${label} must not exceed 20 characters.`;
  if (!PHONE_CHARS_REGEX.test(raw)) return `${label} contains invalid characters.`;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return `${label} must contain 10 to 15 digits.`;
  return '';
}

export function validateUrl(url, label = 'URL') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return `${label} must start with http:// or https://.`;
    }
    return '';
  } catch {
    return `Please enter a valid ${label.toLowerCase()} (e.g. https://example.com).`;
  }
}

export function validateRequiredText(value, label, { min = 1, max = 255 } = {}) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < min) return `${label} must be at least ${min} characters.`;
  if (trimmed.length > max) return `${label} must not exceed ${max} characters.`;
  return '';
}

export function validateOptionalText(value, label, { max = 1000 } = {}) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > max) return `${label} must not exceed ${max} characters.`;
  return '';
}

export function validateDob(dob) {
  if (!dob) return '';
  const date = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'Please enter a valid date of birth.';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date > today) return 'Date of birth cannot be in the future.';
  const age = today.getFullYear() - date.getFullYear();
  if (age > 120) return 'Please enter a valid date of birth.';
  return '';
}

export function validateAuthForm(form, mode) {
  const errors = {};
  if (mode !== 'login') {
    const fnErr = validateRequiredText(form.first_name, 'First name', { min: 2, max: 100 });
    if (fnErr) errors.first_name = fnErr;
    const lnErr = validateRequiredText(form.last_name, 'Last name', { min: 1, max: 100 });
    if (lnErr) errors.last_name = lnErr;
  }

  if (!String(form.email || '').trim()) {
    errors.email = 'Email is required.';
  } else if (!isValidEmail(form.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!form.password) {
    errors.password = 'Password is required.';
  } else if (mode !== 'login') {
    if (form.password.length < 6 || form.password.length > 128) {
      errors.password = 'Password must be between 6 and 128 characters.';
    } else if (!form.password.trim()) {
      errors.password = 'Password cannot be only spaces.';
    }
  }

  if (mode === 'register') {
    const phoneErr = validatePhone(form.phone_no, 'Phone number');
    if (phoneErr) errors.phone_no = phoneErr;
    const cityErr = validateOptionalText(form.city, 'City', { max: 100 });
    if (cityErr) errors.city = cityErr;
    const stateErr = validateOptionalText(form.state, 'State', { max: 100 });
    if (stateErr) errors.state = stateErr;
  }

  return errors;
}

export function validateProfileForm(form) {
  const errors = {};
  const fnErr = validateRequiredText(form.first_name, 'First name', { min: 2, max: 100 });
  if (fnErr) errors.first_name = fnErr;
  const lnErr = validateRequiredText(form.last_name, 'Last name', { min: 1, max: 100 });
  if (lnErr) errors.last_name = lnErr;
  const phoneErr = validatePhone(form.phone_no, 'Phone number');
  if (phoneErr) errors.phone_no = phoneErr;
  const dobErr = validateDob(form.dob);
  if (dobErr) errors.dob = dobErr;
  const cityErr = validateOptionalText(form.city, 'City', { max: 100 });
  if (cityErr) errors.city = cityErr;
  const stateErr = validateOptionalText(form.state, 'State', { max: 100 });
  if (stateErr) errors.state = stateErr;
  const countryErr = validateOptionalText(form.country, 'Country', { max: 100 });
  if (countryErr) errors.country = countryErr;
  return errors;
}

export function validateEventForm(eventForm, existingRegisteredCount = 0) {
  const errors = {};
  const nameErr = validateRequiredText(eventForm.event_name, 'Event name', { min: 3, max: 200 });
  if (nameErr) errors.event_name = nameErr;

  if (!eventForm.event_cat_id) errors.event_cat_id = 'Please select a category.';
  if (!eventForm.event_subcat_id) errors.event_subcat_id = 'Please select a subcategory.';

  const descErr = validateOptionalText(eventForm.description, 'Description', { max: 5000 });
  if (descErr) errors.description = descErr;

  const bannerErr = validateUrl(eventForm.banner_url, 'Banner URL');
  if (bannerErr) errors.banner_url = bannerErr;

  if (!eventForm.start_date) errors.start_date = 'Event start date is required.';
  if (!eventForm.end_date) errors.end_date = 'Event end date is required.';
  if (eventForm.start_date && eventForm.end_date) {
    const start = new Date(eventForm.start_date);
    const end = new Date(eventForm.end_date);
    if (end < start) {
      errors.end_date = 'Event end date must be on or after start date.';
    }
    if (eventForm.registration_start_date && new Date(eventForm.registration_start_date) > end) {
      errors.registration_start_date = 'Registration start cannot be after event end date.';
    }
    if (eventForm.registration_end_date && new Date(eventForm.registration_end_date) > end) {
      errors.registration_end_date = 'Registration end cannot be after event end date.';
    }
  }
  if (
    eventForm.registration_start_date &&
    eventForm.registration_end_date &&
    new Date(eventForm.registration_end_date) < new Date(eventForm.registration_start_date)
  ) {
    errors.registration_end_date = 'Registration end date must be on or after registration start date.';
  }

  const venueErr = validateRequiredText(eventForm.venue, 'Venue', { min: 2, max: 500 });
  if (venueErr) errors.venue = venueErr;
  const cityErr = validateRequiredText(eventForm.city, 'City', { min: 2, max: 100 });
  if (cityErr) errors.city = cityErr;
  const stateErr = validateRequiredText(eventForm.state, 'State', { min: 2, max: 100 });
  if (stateErr) errors.state = stateErr;
  const countryErr = validateRequiredText(eventForm.country, 'Country', { min: 2, max: 100 });
  if (countryErr) errors.country = countryErr;

  const maxP = Number(eventForm.max_participants);
  if (!Number.isInteger(maxP) || maxP < 1 || maxP > 1000000) {
    errors.max_participants = 'Max participants must be a whole number of at least 1.';
  } else if (existingRegisteredCount > 0 && maxP < existingRegisteredCount) {
    errors.max_participants = `Max participants cannot be less than current registrations (${existingRegisteredCount}).`;
  }

  const hasMinAge = eventForm.min_age !== '' && eventForm.min_age !== null && eventForm.min_age !== undefined;
  const hasMaxAge = eventForm.max_age !== '' && eventForm.max_age !== null && eventForm.max_age !== undefined;
  if (hasMinAge) {
    const minAge = Number(eventForm.min_age);
    if (!Number.isInteger(minAge) || minAge < 0 || minAge > 120) {
      errors.min_age = 'Min age must be a whole number between 0 and 120.';
    }
  }
  if (hasMaxAge) {
    const maxAge = Number(eventForm.max_age);
    if (!Number.isInteger(maxAge) || maxAge < 0 || maxAge > 120) {
      errors.max_age = 'Max age must be a whole number between 0 and 120.';
    }
  }
  if (!errors.min_age && !errors.max_age && hasMinAge && hasMaxAge && Number(eventForm.max_age) < Number(eventForm.min_age)) {
    errors.max_age = 'Max age must be greater than or equal to min age.';
  }

  const fee = Number(eventForm.entry_fee === '' ? 0 : eventForm.entry_fee);
  if (!Number.isFinite(fee) || fee < 0) {
    errors.entry_fee = 'Entry fee must be 0 or greater.';
  }

  const budget = Number(eventForm.target_budget === '' ? 0 : eventForm.target_budget);
  if (!Number.isFinite(budget) || budget < 0) {
    errors.target_budget = 'Target budget must be 0 or greater.';
  }

  return errors;
}
