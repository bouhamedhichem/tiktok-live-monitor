const { verifyToken } = require('../services/authService');

function extractBearer(value) {
  if (typeof value !== 'string') return '';
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

function createAuthenticator(config) {
  return function authenticate(req, res, next) {
    if (!config.auth.enabled) {
      req.user = { id: 'local-development', role: 'admin' };
      return next();
    }
    const user = verifyToken(extractBearer(req.headers.authorization), config.auth.tokenSecret);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    req.user = user;
    return next();
  };
}

function authenticateSocket(socket, next, config) {
  if (!config.auth.enabled) {
    socket.data.user = { id: 'local-development', role: 'admin' };
    return next();
  }
  const token = socket.handshake.auth && socket.handshake.auth.token;
  const user = verifyToken(token, config.auth.tokenSecret);
  if (!user) return next(new Error('Authentication required.'));
  socket.data.user = user;
  const remainingMs = Math.max(0, user.expiresAt * 1000 - Date.now());
  const expiryTimer = setTimeout(() => socket.disconnect(true), remainingMs);
  if (typeof expiryTimer.unref === 'function') expiryTimer.unref();
  if (typeof socket.on === 'function') socket.on('disconnect', () => clearTimeout(expiryTimer));
  return next();
}

module.exports = { createAuthenticator, authenticateSocket, extractBearer };
