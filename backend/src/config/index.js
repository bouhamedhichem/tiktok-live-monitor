// Centralized configuration. Every other module reads settings from here.
require('dotenv').config();

function parseList(value, fallback) {
  if (!value) return fallback;
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function normalizeOrigins(value) {
  return parseList(value, ['http://localhost:5173']).map((origin) =>
    /^https?:\/\//i.test(origin) ? origin : `https://${origin}`
  );
}

module.exports = {
  port: parseInt(process.env.PORT, 10) || 4000,
  trustProxyHops: Number.isInteger(Number(process.env.TRUST_PROXY_HOPS))
    ? Math.max(0, Math.min(3, Number(process.env.TRUST_PROXY_HOPS)))
    : (process.env.NODE_ENV === 'production' ? 1 : 0),
  corsOrigin: normalizeOrigins(process.env.CORS_ORIGIN),

  defaultUsername: process.env.DEFAULT_TIKTOK_USERNAME || '',
  defaultKeywords: parseList(process.env.DEFAULT_KEYWORDS, [
    'giveaway', 'discount', 'order', 'interested', 'price',
  ]),

  phone: {
    minDigits: parseInt(process.env.PHONE_MIN_DIGITS, 10) || 8,
    maxDigits: parseInt(process.env.PHONE_MAX_DIGITS, 10) || 15,
  },

  reconnect: {
    maxAttempts: parseInt(process.env.RECONNECT_MAX_ATTEMPTS, 10) || 5,
    delayMs: parseInt(process.env.RECONNECT_DELAY_MS, 10) || 4000,
  },

  connectTimeoutMs: parseInt(process.env.CONNECT_TIMEOUT_MS, 10) || 20000,
  logLevel: process.env.LOG_LEVEL || 'info',

  consentRequired: process.env.CONSENT_REQUIRED
    ? process.env.CONSENT_REQUIRED.toLowerCase() === 'true'
    : process.env.NODE_ENV === 'production',

  ai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-6.3-astra',
  },

  auth: {
    enabled: process.env.AUTH_ENABLED
      ? process.env.AUTH_ENABLED.toLowerCase() === 'true'
      : process.env.NODE_ENV === 'production',
    adminEmail: process.env.ADMIN_EMAIL || '',
    adminPassword: process.env.ADMIN_PASSWORD || '',
    tokenSecret: process.env.AUTH_TOKEN_SECRET || '',
  },

  paths: {
    dataDir: require('path').join(__dirname, '..', 'data'),
    exportsDir: require('path').join(__dirname, '..', 'data', 'exports'),
    commentsFile: require('path').join(__dirname, '..', 'data', 'comments.json'),
    leadsFile: require('path').join(__dirname, '..', 'data', 'leads.json'),
    creatorBriefsFile: require('path').join(__dirname, '..', 'data', 'creator-briefs.json'),
  },
};
