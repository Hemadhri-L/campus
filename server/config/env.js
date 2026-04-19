import dotenv from 'dotenv';
dotenv.config();

const ENV_SCHEMA = {
  JWT_SECRET: { type: 'string', minLength: 32, required: true },
  JWT_EXPIRY: { type: 'string', required: false, default: '7d' },
  JWT_REFRESH_EXPIRY: { type: 'string', required: false, default: '30d' },
  NODE_ENV: { type: 'string', required: false, default: 'development' },
};

const _errors = [];
const _config = {};

for (const [key, rules] of Object.entries(ENV_SCHEMA)) {
  const value = process.env[key];
  const resolved = value ?? rules.default;

  if (!resolved && rules.required) {
    _errors.push(`  ✗ ${key} is required but not set.`);
    continue;
  }

  if (
    rules.type === 'string' &&
    rules.minLength &&
    resolved && resolved.length < rules.minLength
  ) {
    _errors.push(
      `  ✗ ${key} must be at least ${rules.minLength} characters. ` +
      `(Got ${resolved.length})`
    );
    continue;
  }

  _config[key] = resolved;
}

if (_errors.length > 0) {
  console.error('\n[env] FATAL: Environment validation failed:\n');
  _errors.forEach((e) => console.error(e));
  console.error('\nFix the above in your .env file and restart.\n');
  process.exit(1);
}

export const ENV = Object.freeze(_config);
