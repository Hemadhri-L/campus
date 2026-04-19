// ============================================================
// API Client — Fetch wrapper with JWT auth
// Single source of truth for token key: 'campus_token'
// ============================================================
const IS_LOCALHOST = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const API_BASE = IS_LOCALHOST ? 'http://localhost:10000' : 'https://smart-campus-backend.onrender.com';

const API = {
  baseUrl: `${API_BASE}/api`,

  // ── Token key constant — ONE place, never duplicated ───────
  TOKEN_KEY: 'campus_token',
  USER_KEY: 'campus_user',

  // ── Read token fresh on every call (never stale) ───────────
  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  },

  setToken(token) {
    if (token) {
      localStorage.setItem(this.TOKEN_KEY, token);
    } else {
      localStorage.removeItem(this.TOKEN_KEY);
    }
  },

  getUser() {
    try {
      const raw = localStorage.getItem(this.USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      // Corrupt data — wipe it
      localStorage.removeItem(this.USER_KEY);
      return null;
    }
  },

  setUser(user) {
    if (user) {
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(this.USER_KEY);
    }
  },

  // ── Decode JWT payload locally (no verification, just read) ─
  // Used for quick checks — server always re-verifies the token
  decodeToken() {
    const token = this.getToken();
    if (!token) return null;
    try {
      const payload = token.split('.')[1];
      // atob needs padding
      const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
      const json = atob(padded.padEnd(padded.length + (4 - padded.length % 4) % 4, '='));
      return JSON.parse(json);
    } catch {
      return null;
    }
  },

  // ── Check if stored token is expired locally ───────────────
  isTokenExpired() {
    const payload = this.decodeToken();
    if (!payload || !payload.exp) return true;
    // exp is in seconds, Date.now() in ms
    return Date.now() >= payload.exp * 1000;
  },

  // ── Core request — attaches Bearer token to EVERY request ──
  async request(endpoint, options = {}) {
    // Always read token fresh — never cache at module load time
    const token = this.getToken();

    // Build headers
    const headers = {};
    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    // Attach auth header if token exists
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Merge caller headers last so they can override if needed
    const mergedHeaders = { ...headers, ...options.headers };

    // Serialize body if it's a plain object (and not FormData)
    let body = undefined;
    if (options.body !== undefined) {
      if (options.body instanceof FormData) {
        body = options.body;
      } else {
        body = typeof options.body === 'string'
          ? options.body
          : JSON.stringify(options.body);
      }
    }

    const url = `${this.baseUrl}${endpoint}`;

    console.log(
      `[API] ${options.method || 'GET'} ${url}`,
      token ? '🔑 with token' : '⚠️  no token'
    );

    try {
      const res = await fetch(url, {
        ...options,
        headers: mergedHeaders,
        body,
      });

      // ── Verify server actually returned JSON ─────────────────
      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');

      let data;
      if (isJson) {
        data = await res.json();
      } else {
        // Server returned HTML/text — usually a routing error
        const text = await res.text();
        console.error('[API] Non-JSON response:', contentType);
        console.error('[API] Body preview:', text.slice(0, 300));
        throw new Error(`Server returned non-JSON response (${res.status})`);
      }

      // ── Handle HTTP errors ───────────────────────────────────
      if (!res.ok) {
        if (res.status === 401) {
          console.warn('[API] 401 Unauthorized — clearing stored credentials');
          this.clearAuth();
          // Fire a custom event so app.js can react (redirect to login)
          // without api.js depending on App directly
          window.dispatchEvent(new CustomEvent('auth:expired'));
        }
        // Throw with server's error message if available
        let message = data?.error || data?.message;
        
        // If errors array is present (validation errors), join them
        if (!message && Array.isArray(data?.errors)) {
          message = data.errors.join('. ');
        }
        
        throw new Error(message || `HTTP ${res.status}`);
      }

      return data;

    } catch (err) {
      // Re-throw so callers can handle (don't swallow errors)
      console.error(`[API] Request failed (${endpoint}):`, err.message);
      throw err;
    }
  },

  // ── Convenience methods ─────────────────────────────────────
  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  post(endpoint, body) {
    return this.request(endpoint, { method: 'POST', body });
  },

  put(endpoint, body) {
    return this.request(endpoint, { method: 'PUT', body });
  },

  patch(endpoint, body) {
    return this.request(endpoint, { method: 'PATCH', body });
  },

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  },

  // ── Clear all auth state in one call ───────────────────────
  clearAuth() {
    this.setToken(null);
    this.setUser(null);
  },

  // ── Validate auth against server (used on app boot) ────────
  // Returns fresh user object or null
  async validateSession() {
    if (!this.getToken()) return null;

    // Quick local expiry check before hitting server
    if (this.isTokenExpired()) {
      console.warn('[API] Token expired locally — clearing auth');
      this.clearAuth();
      return null;
    }

    try {
      const user = await this.get('/v1/profile');
      // Sync latest user data from server into localStorage
      this.setUser(user);
      return user;
    } catch (err) {
      // 401 is handled inside request() — clearAuth already called
      console.warn('[API] Session validation failed:', err.message);
      return null;
    }
  },
};