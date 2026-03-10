const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..', '..');
const envFilePath = path.join(rootDir, '.env');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex <= 0) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    if (!key || process.env[key] !== undefined) {
      continue;
    }

    let value = trimmed.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

function parseInteger(value, fallback) {
  const parsed = Number.parseInt(String(value || ''), 10);
  return Number.isInteger(parsed) ? parsed : fallback;
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }
  const normalized = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }
  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }
  return fallback;
}

function normalizeStorageMode(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (['file', 'memory', 'redis', 'auto'].includes(normalized)) {
    return normalized;
  }
  return 'auto';
}

loadEnvFile(envFilePath);

const vercelEnv = String(process.env.VERCEL_ENV || '').trim().toLowerCase();
const redisRestUrl = String(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim();
const redisRestToken = String(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();

const config = {
  rootDir,
  publicDir: rootDir,
  dataDir: path.join(rootDir, 'data'),
  dataFile: path.join(rootDir, 'data', 'app-state.json'),
  port: parseInteger(process.env.PORT, 3000),
  host: String(process.env.HOST || '0.0.0.0').trim() || '0.0.0.0',
  isVercel: parseBoolean(process.env.VERCEL, false),
  adminUsername: String(process.env.ADMIN_USERNAME || 'admin').trim() || 'admin',
  adminPassword: String(process.env.ADMIN_PASSWORD || 'admin'),
  adminSessionSecret:
    String(process.env.ADMIN_SESSION_SECRET || '').trim() ||
    `tendel-session:${String(process.env.ADMIN_USERNAME || 'admin').trim() || 'admin'}:${String(
      process.env.ADMIN_PASSWORD || 'admin'
    )}`,
  sessionTtlMs: Math.max(1, parseInteger(process.env.SESSION_TTL_HOURS, 8)) * 60 * 60 * 1000,
  sessionCookieName: 'tendel_admin_session',
  secureCookies:
    process.env.SECURE_COOKIES !== undefined
      ? parseBoolean(process.env.SECURE_COOKIES, false)
      : vercelEnv === 'preview' || vercelEnv === 'production',
  stateStorageMode: normalizeStorageMode(process.env.STATE_STORAGE_MODE),
  redisRestUrl,
  redisRestToken,
  stateRedisKey: String(process.env.STATE_REDIS_KEY || 'tendel:app-state').trim() || 'tendel:app-state'
};

module.exports = { config };
