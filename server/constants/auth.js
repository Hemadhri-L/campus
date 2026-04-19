export const ROLES = Object.freeze({
  STUDENT: 'student',
  TEACHER: 'teacher',
  ADMIN: 'admin',
});

export const VALID_ROLES = Object.freeze(['student', 'teacher', 'admin']);

export const ERROR_CODES = Object.freeze({
  NO_TOKEN: 'NO_TOKEN',
  BAD_HEADER: 'BAD_HEADER',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  TOKEN_REVOKED: 'TOKEN_REVOKED',
  NOT_BEFORE: 'TOKEN_NOT_BEFORE',
  BAD_PAYLOAD: 'BAD_PAYLOAD',
  NO_USER: 'NO_USER',
  FORBIDDEN: 'FORBIDDEN',
  SERVER_ERROR: 'SERVER_ERROR',
});

export const JWT_ALGORITHM = 'HS256';
