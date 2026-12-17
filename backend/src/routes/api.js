const express = require('express');
const path = require('path');
const storage = require('../services/storageService');
const { exportToCsv, exportToExcel } = require('../services/exportService');
const logger = require('../services/logger');
const config = require('../config');
const { createAuthenticator } = require('../middleware/authenticate');
const { createToken, authenticateCredentials } = require('../services/authService');
const { buildOverview } = require('../services/analyticsService');
const { generateInsights } = require('../services/aiInsightsService');
const { generateCreatorBrief, validateBriefInput } = require('../services/creatorStudioService');

function normalizeKeywords(value) {
  if (!Array.isArray(value) || value.length > 50) return null;
  const normalized = value.map((word) => typeof word === 'string' ? word.trim().toLowerCase() : '');
  if (normalized.some((word) => !word || word.length > 64)) return null;
  return [...new Set(normalized)];
}

function buildRouter(monitor) {
  const router = express.Router();

  const loginAttempts = new Map();
  const loginWindowMs = 15 * 60 * 1000;
  const maxLoginAttempts = 8;
  const aiRequestTimes = new Map();

  router.get('/health', (req, res) => {
    const persistence = storage.health();
    const ready = process.env.NODE_ENV !== 'production' || (persistence.enabled && persistence.writeQueueHealthy);
    res.status(ready ? 200 : 503).json({
      ok: ready,
      persistence: persistence.enabled ? 'postgres' : 'json',
    });
  });

  router.get('/auth/config', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ authenticationRequired: config.auth.enabled });
  });

  router.post('/auth/login', (req, res) => {
    if (!config.auth.enabled) {
      return res.status(404).json({ error: 'Authentication is disabled in this environment.' });
    }
    const address = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const previous = loginAttempts.get(address);
    const attempt = previous && now - previous.startedAt < loginWindowMs
      ? previous
      : { startedAt: now, count: 0 };
    if (loginAttempts.size > 5000) {
      for (const [key, value] of loginAttempts) {
        if (now - value.startedAt >= loginWindowMs) loginAttempts.delete(key);
      }
      if (loginAttempts.size > 5000) loginAttempts.delete(loginAttempts.keys().next().value);
    }
    if (attempt.count >= maxLoginAttempts) {
      res.set('Retry-After', String(Math.ceil((loginWindowMs - (now - attempt.startedAt)) / 1000)));
      return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
    }
    attempt.count += 1;
    loginAttempts.set(address, attempt);

    const { email, password } = req.body || {};
    if (!authenticateCredentials(email, password, config.auth)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    loginAttempts.delete(address);
    const token = createToken(config.auth.adminEmail, config.auth.tokenSecret);
    res.set('Cache-Control', 'no-store');
    return res.json({ token, expiresIn: 28800, user: { email: config.auth.adminEmail, role: 'admin' } });
  });

  router.use(createAuthenticator(config));

  router.get('/auth/me', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ user: { email: req.user.id, role: req.user.role } });
  });

  router.get('/comments', (req, res) => {
    res.json(storage.getComments());
  });

  router.get('/leads', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(storage.getLeads());
  });

  router.patch('/leads/:phoneNumber', (req, res) => {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const updates = {};

    if (Object.prototype.hasOwnProperty.call(body, 'status')) {
      const allowed = ['new', 'contacted', 'qualified', 'converted', 'archived'];
      if (!allowed.includes(body.status)) {
        return res.status(400).json({ error: 'status must be new, contacted, qualified, converted, or archived' });
      }
      updates.status = body.status;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'notes')) {
      if (typeof body.notes !== 'string' || body.notes.length > 1000) {
        return res.status(400).json({ error: 'notes must be a string of 1000 characters or fewer' });
      }
      updates.notes = body.notes.trim();
    }

    if (Object.prototype.hasOwnProperty.call(body, 'tags')) {
      if (!Array.isArray(body.tags) || body.tags.length > 10
        || body.tags.some((tag) => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 32)) {
        return res.status(400).json({ error: 'tags must contain at most 10 non-empty strings of 32 characters or fewer' });
      }
      updates.tags = [...new Set(body.tags.map((tag) => tag.trim().toLowerCase()))];
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'Provide at least one supported lead field to update.' });
    }

    const lead = storage.updateLead(req.params.phoneNumber, updates);
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    res.set('Cache-Control', 'no-store');
    return res.json({ lead });
  });

  router.get('/analytics/overview', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(buildOverview(storage.getComments(), storage.getLeads()));
  });

  router.post('/ai/insights', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!config.ai.apiKey) {
      return res.status(503).json({ error: 'AI insights are not configured. Set OPENAI_API_KEY on the backend service.' });
    }

    const userId = req.user.id;
    const now = Date.now();
    const previous = aiRequestTimes.get(userId) || 0;
    if (now - previous < 60000) {
      res.set('Retry-After', String(Math.ceil((60000 - (now - previous)) / 1000)));
      return res.status(429).json({ error: 'AI insights are limited to one request per minute.' });
    }

    aiRequestTimes.set(userId, now);
    try {
      const overview = buildOverview(storage.getComments(), storage.getLeads());
      const result = await generateInsights(overview, config.ai);
      return res.json(result);
    } catch (error) {
      logger.error(`AI insights request failed: ${error.message}`);
      return res.status(502).json({ error: 'AI insights are temporarily unavailable. Please try again later.' });
    }
  });

  router.get('/creator/briefs', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ briefs: storage.getCreatorBriefs(req.user.id) });
  });

  router.delete('/creator/briefs/:id', async (req, res) => {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid creator brief id.' });
    try {
      const deleted = await storage.deleteCreatorBrief(req.params.id, req.user.id);
      if (!deleted) return res.status(404).json({ error: 'Creator brief not found.' });
      return res.json({ ok: true });
    } catch (error) {
      logger.error(`Creator brief deletion failed: ${error.message}`);
      return res.status(503).json({ error: 'Saved brief storage is temporarily unavailable.' });
    }
  });

  router.post('/creator/brief', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!config.ai.apiKey) {
      return res.status(503).json({ error: 'AI Creator Studio is not configured. Set OPENAI_API_KEY on the backend service.' });
    }

    const validated = validateBriefInput(req.body);
    if (validated.error) return res.status(400).json({ error: validated.error });

    const userId = req.user.id;
    const now = Date.now();
    const previous = aiRequestTimes.get(userId) || 0;
    if (now - previous < 60000) {
      res.set('Retry-After', String(Math.ceil((60000 - (now - previous)) / 1000)));
      return res.status(429).json({ error: 'AI generation is limited to one request per minute.' });
    }

    aiRequestTimes.set(userId, now);
    try {
      const result = await generateCreatorBrief(validated.value, config.ai);
      const saved = await storage.saveCreatorBrief(userId, validated.value, result);
      return res.json({ ...result, id: saved.id });
    } catch (error) {
      logger.error(`Creator Studio generation failed: ${error.message}`);
      return res.status(502).json({ error: 'Creator Studio is temporarily unavailable. Please try again later.' });
    }
  });

  router.get('/config/keywords', (req, res) => {
    res.json({ keywords: monitor.getState().keywords });
  });

  router.post('/config/keywords', (req, res) => {
    const keywords = normalizeKeywords(req.body?.keywords);
    if (!keywords) {
      return res.status(400).json({ error: 'keywords must contain at most 50 non-empty strings of 64 characters or fewer' });
    }
    monitor.setKeywords(keywords);
    res.json({ keywords });
  });

  // --- Exports --------------------------------------------------------
  // `type` is "comments" or "leads", `format` is "csv" or "xlsx".

  router.get('/export/:type/:format', async (req, res) => {
    const { type, format } = req.params;

    if (!['comments', 'leads'].includes(type)) {
      return res.status(400).json({ error: 'type must be "comments" or "leads"' });
    }
    const rows = type === 'leads' ? storage.getLeads() : storage.getComments();
    if (rows.length === 0) {
      return res.status(404).json({ error: `No ${type} to export yet.` });
    }

    try {
      let filePath;
      if (format === 'csv') {
        filePath = exportToCsv(rows, type);
      } else if (format === 'xlsx') {
        filePath = await exportToExcel(rows, type, type === 'leads' ? 'Leads' : 'Comments');
      } else {
        return res.status(400).json({ error: 'format must be "csv" or "xlsx"' });
      }
      res.download(filePath, path.basename(filePath));
    } catch (err) {
      logger.error(`Export failed (${type}.${format}): ${err.message}`);
      res.status(500).json({ error: 'Export failed. Check server logs for details.' });
    }
  });

  router.post('/clear', (req, res) => {
    storage.clearAll();
    logger.info('Data cleared via REST endpoint');
    res.json({ ok: true });
  });

  router.get('/defaults', (req, res) => {
    res.json({
      username: config.defaultUsername,
      keywords: config.defaultKeywords,
    });
  });

  return router;
}

module.exports = buildRouter;
