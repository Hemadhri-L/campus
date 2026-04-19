import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import db from '../config/db.js';
import { JWT_ALGORITHM } from '../constants/auth.js';
import { extractBearerToken } from '../utils/authHelpers.js';

/**
 * Middleware: verify JWT on every protected route.
 *
 * Fixes applied:
 * - Explicit check for missing Authorization header
 * - Explicit check for malformed Bearer format
 * - Clear error messages so frontend knows exactly what failed
 * - req.user populated with current DB role/email for downstream use
 */
export async function authenticateToken(req, res, next) {
  // ── Step 1: Extract token from header ─────────────────────────
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      error: 'Authorization header missing.',
      code: 'NO_AUTH_HEADER',
    });
  }

  const token = extractBearerToken(authHeader);

  if (!token) {
    return res.status(401).json({
      error: 'Malformed Authorization header. Expected: Bearer <token>',
      code: 'MALFORMED_AUTH_HEADER',
    });
  }

  // ── Step 2: Verify JWT signature and expiry ────────────────────
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });

    // ── Step 3: Attach user info to request ──────────────────────
    // Only attach what's needed — never expose full payload downstream
    const [users] = await db.query(
      'SELECT id, email, role FROM users WHERE id = ? LIMIT 1',
      [decoded.id]
    );

    if (users.length === 0) {
      return res.status(401).json({
        error: 'User account no longer exists.',
        code: 'USER_NOT_FOUND',
      });
    }

    const currentUser = users[0];

    req.user = {
      id: currentUser.id,
      role: currentUser.role,
      email: currentUser.email,
    };

    return next();

  } catch (error) {
    // Distinguish between expiry and other errors for better DX
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Token has expired. Please sign in again.',
        code: 'TOKEN_EXPIRED',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: 'Invalid token signature.',
        code: 'TOKEN_INVALID',
      });
    }

    // Catch-all for other JWT errors
    return res.status(401).json({
      error: 'Token verification failed.',
      code: 'TOKEN_ERROR',
    });
  }
}
