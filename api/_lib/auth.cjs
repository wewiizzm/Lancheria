const crypto = require('crypto');

function toBase64Url(value) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(value) {
  const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(`${normalized}${padding}`, 'base64').toString('utf8');
}

function signValue(value, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(value)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) {
    return cookies;
  }

  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex <= 0) {
      continue;
    }
    const key = part.slice(0, separatorIndex).trim();
    const value = part.slice(separatorIndex + 1).trim();
    cookies[key] = decodeURIComponent(value);
  }
  return cookies;
}

function createSignedSessionToken({ username, secret, ttlMs }) {
  const payload = {
    sub: username,
    iat: Date.now(),
    exp: Date.now() + ttlMs
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = signValue(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

function verifySignedSessionToken(token, { secret, expectedSubject }) {
  const [encodedPayload, signature] = String(token || '').split('.');
  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = signValue(encodedPayload, secret);
  const receivedSignature = Buffer.from(signature);
  const computedSignature = Buffer.from(expectedSignature);
  if (receivedSignature.length !== computedSignature.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(receivedSignature, computedSignature)) {
    return null;
  }

  try {
    const payload = JSON.parse(fromBase64Url(encodedPayload));
    if (payload?.sub !== expectedSubject) {
      return null;
    }
    if (!Number.isFinite(payload?.exp) || payload.exp <= Date.now()) {
      return null;
    }
    return payload;
  } catch (_) {
    return null;
  }
}

function createSessionCookieHeader(config, token) {
  const parts = [
    `${config.sessionCookieName}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${Math.floor(config.sessionTtlMs / 1000)}`
  ];
  if (config.secureCookies) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function clearSessionCookieHeader(config) {
  const parts = [
    `${config.sessionCookieName}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (config.secureCookies) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

module.exports = {
  clearSessionCookieHeader,
  createSessionCookieHeader,
  createSignedSessionToken,
  parseCookies,
  verifySignedSessionToken
};
