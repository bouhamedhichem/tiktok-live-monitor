const { Server } = require('socket.io');
const config = require('../config');
const logger = require('../services/logger');
const storage = require('../services/storageService');
const { authenticateSocket } = require('../middleware/authenticate');

function normalizeKeywords(keywords) {
  if (!Array.isArray(keywords) || keywords.length > 50) return null;
  const normalized = keywords.map((word) => typeof word === 'string' ? word.trim().toLowerCase() : '');
  if (normalized.some((word) => !word || word.length > 64)) return null;
  return [...new Set(normalized)];
}

function attachWebSocket(httpServer, monitor) {
  const io = new Server(httpServer, {
    cors: { origin: config.corsOrigin, methods: ['GET', 'POST'] },
    maxHttpBufferSize: 1e5,
  });

  io.use((socket, next) => authenticateSocket(socket, next, config));

  monitor.on('status', (payload) => io.emit('status', payload));
  monitor.on('comment', (comment) => io.emit('comment', comment));
  monitor.on('lead', (payload) => io.emit('lead', payload));
  monitor.on('keyword-match', (payload) => io.emit('keyword-match', payload));

  io.on('connection', (socket) => {
    logger.info(`Dashboard client connected (${socket.id})`);
    socket.emit('bootstrap', {
      state: monitor.getState(),
      comments: storage.getComments(),
      leads: storage.getLeads(),
    });

    socket.on('connect-room', async ({ username, keywords, consent } = {}) => {
      if (!username || typeof username !== 'string' || username.length > 100) {
        socket.emit('status', { status: 'error', message: 'A valid TikTok username is required.' });
        return;
      }
      if (config.consentRequired && (!consent || consent.authorized !== true || consent.privacyNoticeAccepted !== true)) {
        socket.emit('status', { status: 'error', message: 'Confirm room authorization and the privacy notice before connecting.' });
        return;
      }
      if (config.consentRequired) {
        const acknowledgedAt = new Date().toISOString();
        try {
          await storage.recordConsent({
            userId: socket.data.user.id,
            username,
            acknowledgedAt,
            authorized: true,
            privacyNoticeAccepted: true,
            socketId: socket.id,
          });
        } catch (error) {
          logger.error(`Unable to persist monitoring consent: ${error.message}`);
          socket.emit('status', {
            status: 'error',
            message: 'Authorization could not be recorded. The LIVE connection was not started.',
          });
          return;
        }
        logger.info('Monitoring authorization and privacy notice acknowledgement recorded', {
          userId: socket.data.user.id,
          username,
          acknowledgedAt,
        });
      }
      if (keywords !== undefined) {
        const normalizedKeywords = normalizeKeywords(keywords);
        if (!normalizedKeywords) {
          socket.emit('status', { status: 'error', message: 'Keywords must contain at most 50 non-empty strings of 64 characters or fewer.' });
          return;
        }
        monitor.setKeywords(normalizedKeywords);
      }
      try {
        await monitor.connect(username);
      } catch {}
    });

    socket.on('pause', () => monitor.pause());
    socket.on('resume', () => monitor.resume());
    socket.on('disconnect-room', () => monitor.disconnect());
    socket.on('update-keywords', (keywords) => {
      const normalizedKeywords = normalizeKeywords(keywords);
      if (!normalizedKeywords) {
        socket.emit('status', { status: 'error', message: 'Keywords must contain at most 50 non-empty strings of 64 characters or fewer.' });
        return;
      }
      monitor.setKeywords(normalizedKeywords);
    });
    socket.on('clear-data', () => {
      storage.clearAll();
      io.emit('cleared');
      logger.info('Comment and lead history cleared by authenticated dashboard user');
    });
    socket.on('disconnect', () => logger.info(`Dashboard client disconnected (${socket.id})`));
  });

  return io;
}

module.exports = attachWebSocket;
