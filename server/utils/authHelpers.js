import {
  VALID_ROLES,
  ERROR_CODES,
} from '../constants/auth.js';

/**
 * Send a consistent, structured auth error response.
 */
export function sendAuthError(res, status, message, code = ERROR_CODES.SERVER_ERROR) {
  return res.status(status).json({
    error: message,
    code,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Validate the shape and content of a decoded JWT payload.
 */
export function validatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, reason: 'Payload is not an object.' };
  }
  if (typeof payload.id !== 'number' || payload.id <= 0) {
    return { valid: false, reason: 'Payload "id" must be a positive number.' };
  }
  if (typeof payload.email !== 'string' || !payload.email.includes('@')) {
    return { valid: false, reason: 'Payload "email" is invalid.' };
  }
  if (typeof payload.role !== 'string' || !VALID_ROLES.includes(payload.role)) {
    return {
      valid: false,
      reason: `Payload "role" must be one of: ${VALID_ROLES.join(', ')}.`,
    };
  }
  if (typeof payload.jti !== 'string' || payload.jti.length === 0) {
    return { valid: false, reason: 'Payload "jti" is missing or invalid.' };
  }

  return { valid: true };
}

/**
 * Extract the Bearer token from an Authorization header.
 */
export function extractBearerToken(authHeader) {
  if (!authHeader || typeof authHeader !== 'string') return null;

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  if (parts[0].toLowerCase() !== 'bearer') return null;
  if (parts[1].length === 0) return null;

  return parts[1];
}

/**
 * Safely get an error message.
 */
export function getErrorMessage(err) {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'An unexpected error occurred.';
}
