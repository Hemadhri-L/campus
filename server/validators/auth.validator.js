import { VALID_ROLES } from '../constants/auth.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

export function validateSignupInput(payload) {
  const errors = [];
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';
  const role = typeof payload.role === 'string' ? payload.role.trim().toLowerCase() : '';
  const phoneNumberRaw = payload.phone_number;
  const phoneNumber = typeof phoneNumberRaw === 'string' ? phoneNumberRaw.trim() : '';

  if (!name || name.length < 2 || name.length > 100) {
    errors.push('Name must be between 2 and 100 characters.');
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.push('A valid email is required.');
  }

  if (!password || password.length < 6 || password.length > 100) {
    errors.push('Password must be between 6 and 100 characters.');
  }

  if (!VALID_ROLES.includes(role)) {
    errors.push(`Role must be one of: ${VALID_ROLES.join(', ')}.`);
  }

  if (phoneNumber && !PHONE_REGEX.test(phoneNumber)) {
    errors.push('Phone number format is invalid.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    value: {
      name,
      email,
      password,
      role,
      phone_number: phoneNumber || null,
    },
  };
}

export function validateLoginInput(payload) {
  const errors = [];
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.push('A valid email is required.');
  }

  if (!password) {
    errors.push('Password is required.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    value: {
      email,
      password,
    },
  };
}

export function validateUpdateProfileInput(payload) {
  const errors = [];
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const phoneNumberRaw = payload.phone_number;
  const phoneNumber = typeof phoneNumberRaw === 'string' ? phoneNumberRaw.trim() : '';
  const department = typeof payload.department === 'string' ? payload.department.trim() : '';
  const bio = typeof payload.bio === 'string' ? payload.bio.trim() : '';
  const year = Number.isInteger(payload.year) ? payload.year : null;

  if (name && (name.length < 2 || name.length > 100)) {
    errors.push('Name must be between 2 and 100 characters.');
  }

  if (phoneNumber && !PHONE_REGEX.test(phoneNumber)) {
    errors.push('Phone number format is invalid.');
  }

  if (year !== null && (year < 1 || year > 10)) {
    errors.push('Year must be between 1 and 10.');
  }

  if (bio && bio.length > 1000) {
    errors.push('Bio must be less than 1000 characters.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    value: {
      name: name || undefined,
      phone_number: phoneNumber || undefined,
      department: department || undefined,
      bio: bio || undefined,
      year: year || undefined,
    },
  };
}
