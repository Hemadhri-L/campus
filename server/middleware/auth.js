import jwt from 'jsonwebtoken';
import crypto from 'crypto';

import { ENV } from '../config/env.js';
import db from '../config/db.js';
import {
  ROLES,
  VALID_ROLES,
  ERROR_CODES,
  JWT_ALGORITHM,
} from '../constants/auth.js';

import {
  isTokenRevoked,
  revokeToken,
} from '../services/tokenRevocationStore.js';

import {
  sendAuthError,
  validatePayload,
  extractBearerToken,
} from '../utils/authHelpers.js';

/**
 * Middleware: verify the JWT in the Authorization header.
 */
export async function authenticate(req, res, next) {
  const token = extractBearerToken(req.headers.authorization);

  if (!token) {
    const hasHeader = Boolean(req.headers.authorization);
    return sendAuthError(
      res,
      401,
      hasHeader
        ? 'Malformed authorization header. Expected: Bearer <token>'
        : 'Access denied. No token provided.',
      hasHeader ? ERROR_CODES.BAD_HEADER : ERROR_CODES.NO_TOKEN
    );
  }

  let decoded;
  try {
    decoded = jwt.verify(token, ENV.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return sendAuthError(
        res, 401,
        'Your session has expired. Please log in again.',
        ERROR_CODES.TOKEN_EXPIRED
      );
    }
    if (err.name === 'JsonWebTokenError') {
      return sendAuthError(
        res, 401,
        'Invalid token. Please log in again.',
        ERROR_CODES.TOKEN_INVALID
      );
    }
    return sendAuthError(
      res, 500,
      'Authentication failed due to a server error.',
      ERROR_CODES.SERVER_ERROR
    );
  }

  const { valid, reason } = validatePayload(decoded);
  if (!valid) {
    console.warn('[auth] Malformed token payload:', reason, decoded);
    return sendAuthError(
      res, 401,
      'Token payload is malformed.',
      ERROR_CODES.BAD_PAYLOAD
    );
  }

  if (isTokenRevoked(decoded.jti)) {
    return sendAuthError(
      res, 401,
      'This token has been revoked. Please log in again.',
      ERROR_CODES.TOKEN_REVOKED
    );
  }

  const [users] = await db.query(
    'SELECT id, email, role FROM users WHERE id = ? LIMIT 1',
    [decoded.id]
  );

  if (users.length === 0) {
    return sendAuthError(
      res, 401,
      'User account no longer exists.',
      ERROR_CODES.NO_USER
    );
  }

  const currentUser = users[0];

  req.user = {
    id: currentUser.id,
    email: currentUser.email,
    role: currentUser.role,
    jti: decoded.jti,
    iat: decoded.iat,
    exp: decoded.exp,
  };

  next();
}

/**
 * Middleware: allow only the admin role.
 */
export function requireAdmin(req, res, next) {
  if (!req.user) return sendAuthError(res, 401, 'Authentication required.', ERROR_CODES.NO_USER);
  if (req.user.role !== ROLES.ADMIN) {
    return sendAuthError(res, 403, 'Admin access required.', ERROR_CODES.FORBIDDEN);
  }
  next();
}

/**
 * Middleware: allow teacher or admin roles.
 */
export function requireTeacher(req, res, next) {
  if (!req.user) return sendAuthError(res, 401, 'Authentication required.', ERROR_CODES.NO_USER);
  if (![ROLES.TEACHER, ROLES.ADMIN].includes(req.user.role)) {
    return sendAuthError(res, 403, 'Teacher access required.', ERROR_CODES.FORBIDDEN);
  }
  next();
}

/**
 * Sign and return a short-lived JWT access token.
 */
export function generateToken(user) {
  if (!VALID_ROLES.includes(user.role)) {
    throw new Error(`generateToken: invalid role "${user.role}"`);
  }

  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      jti: crypto.randomUUID(),
    },
    ENV.JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: ENV.JWT_EXPIRY,
    }
  );
}

/**
 * Log out and revoke the current token.
 */
export function logout(req, res) {
  if (!req.user?.jti || !req.user?.exp) {
    return sendAuthError(res, 400, 'No active token to revoke.', ERROR_CODES.BAD_PAYLOAD);
  }

  try {
    revokeToken(req.user.jti, req.user.exp);
    return res.status(200).json({ message: 'Logged out successfully.' });
  } catch (err) {
    return sendAuthError(res, 500, 'Logout failed.', ERROR_CODES.SERVER_ERROR);
  }
}
