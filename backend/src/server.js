const express = require('express');
const cors = require('cors');
const http = require('http');

const config = require('./config');
const storage = require('./services/storageService');
const logger = require('./services/logger');
const { TikTokMonitor } = require('./services/tiktokService');
const attachWebSocket = require('./websocket');
const buildApiRouter = require('./routes/api');

if (process.env.NODE_ENV === 'production' && !config.auth.enabled) {
  throw new Error('Production deployments must not disable AUTH_ENABLED.');
}
if (process.env.NODE_ENV === 'production' && !config.consentRequired) {
  throw new Error('Production deployments must keep CONSENT_REQUIRED enabled.');
}
if (process.env.NODE_ENV === 'production') {
  if (!config.corsOrigin.length) {
    throw new Error('Production CORS_ORIGIN must contain at least one HTTPS origin.');
  }
  for (const configuredOrigin of config.corsOrigin) {
    try {
      const origin = new URL(configuredOrigin);
      if (origin.protocol !== 'https:' || origin.origin === 'null' || origin.origin !== configuredOrigin) {
        throw new Error('invalid origin');
      }
    } catch {
      throw new Error('Every production CORS_ORIGIN entry must be a valid HTTPS origin.');
    }
  }
}

if (config.auth.enabled) {
  const missing = [];
  if (!config.auth.adminEmail) missing.push('ADMIN_EMAIL');
  if (!config.auth.adminPassword || config.auth.adminPassword.length < 14) missing.push('ADMIN_PASSWORD (minimum 14 characters)');
  if (!config.auth.tokenSecret || Buffer.byteLength(config.auth.tokenSecret) < 32) missing.push('AUTH_TOKEN_SECRET (minimum 32 bytes)');
  if (missing.length) {
    throw new Error('Authentication is enabled but configuration is incomplete: ' + missing.join(', '));
  }
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxyHops);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (config.auth.enabled) res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(cors({
  origin: config.corsOrigin,
  methods: ['GET', 'POST', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '32kb' }));

const monitor = new TikTokMonitor();
app.use('/api', buildApiRouter(monitor));

app.use((err, req, res, next) => {
  logger.error(`Unhandled request error: ${err.message}`);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Internal server error' });
});

const httpServer = http.createServer(app);
attachWebSocket(httpServer, monitor);

storage.initialize().then(() => {
  httpServer.listen(config.port, '0.0.0.0', () => {
    logger.info(`TikTok Live Monitor backend listening on http://0.0.0.0:${config.port}`);
    logger.info(`API authentication: ${config.auth.enabled ? 'enabled' : 'disabled (local development only)'}`);
    logger.info(`Persistence: ${storage.health().enabled ? 'PostgreSQL' : 'local JSON (development only)'}`);
  });
}).catch((error) => {
  logger.error(`Backend initialization failed: ${error.message}`);
  process.exit(1);
});

async function shutdown(signal) {
  logger.info(`Received ${signal}; shutting down...`);
  await monitor.disconnect();
  try {
    await storage.close();
  } catch (error) {
    logger.error(`Storage shutdown failed: ${error.message}`);
  }
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
