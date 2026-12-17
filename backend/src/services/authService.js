const crypto = require('crypto');

const TOKEN_TTL_SECONDS = 8 * 60 * 60;

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createToken(subject, secret, now = Date.now()) {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('AUTH_TOKEN_SECRET must contain at least 32 bytes.');
  }
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    sub: subject,
    role: 'admin',
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + TOKEN_TTL_SECONDS,
  }));
  const unsigned = header + '.' + payload;
  const signature = crypto.createHmac('sha256', secret).update(unsigned).digest('base64url');
  return unsigned + '.' + signature;
}

function verifyToken(token, secret, now = Date.now()) {
  if (!token || typeof token !== 'string' || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const unsigned = parts[0] + '.' + parts[1];
  const expected = crypto.createHmac('sha256', secret).update(unsigned).digest('base64url');
  if (!safeEqual(parts[2], expected)) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    const current = Math.floor(now / 1000);
    if (header.alg !== 'HS256' || payload.role !== 'admin') return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (!Number.isInteger(payload.exp) || payload.exp <= current) return null;
    if (!Number.isInteger(payload.iat) || payload.iat > current + 60) return null;
    return { id: payload.sub, role: payload.role, expiresAt: payload.exp };
  } catch {
    return null;
  }
}

function authenticateCredentials(email, password, config) {
  return safeEqual(String(email || '').trim().toLowerCase(), config.adminEmail.toLowerCase())
    && safeEqual(String(password || ''), config.adminPassword);
}

module.exports = { createToken, verifyToken, authenticateCredentials, TOKEN_TTL_SECONDS };
