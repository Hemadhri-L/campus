/** @type {Map<string, number>} jti → expiry unix timestamp */
const _revokedTokens = new Map();

const _CLEANUP_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

setInterval(() => {
  const now = Math.floor(Date.now() / 1000);
  let removed = 0;

  for (const [jti, exp] of _revokedTokens.entries()) {
    if (exp < now) {
      _revokedTokens.delete(jti);
      removed++;
    }
  }

  if (removed > 0) {
    console.info(
      `[tokenRevocationStore] Cleaned up ${removed} expired token(s).`
    );
  }
}, _CLEANUP_INTERVAL_MS);

/**
 * Mark a token as revoked until its natural expiry.
 * @param {string} jti     - JWT ID (unique token identifier)
 * @param {number} expUnix - Token expiry as Unix timestamp
 */
export function revokeToken(jti, expUnix) {
  if (!jti || typeof expUnix !== 'number') {
    throw new Error('revokeToken: jti (string) and expUnix (number) are required.');
  }
  _revokedTokens.set(jti, expUnix);
}

/**
 * Check whether a token has been revoked.
 * @param  {string}  jti
 * @returns {boolean}
 */
export function isTokenRevoked(jti) {
  if (!jti) return false;

  const exp = _revokedTokens.get(jti);
  if (exp === undefined) return false;

  // Clean up naturally-expired entry on first access
  const now = Math.floor(Date.now() / 1000);
  if (exp < now) {
    _revokedTokens.delete(jti);
    return false;
  }

  return true;
}

/**
 * Return the number of currently tracked revoked tokens (for monitoring).
 * @returns {number}
 */
export function getRevokedTokenCount() {
  return _revokedTokens.size;
}
