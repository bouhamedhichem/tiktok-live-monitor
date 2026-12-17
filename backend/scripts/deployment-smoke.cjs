const assert = require('node:assert/strict');
const { io } = require('socket.io-client');

const baseUrl = (process.env.BASE_URL || '').replace(/\/$/, '');
const email = process.env.ADMIN_EMAIL || '';
const password = process.env.ADMIN_PASSWORD || '';
const frontendOrigin = process.env.FRONTEND_ORIGIN || '';

async function request(path, options) {
  return fetch(baseUrl + path, options);
}

async function main() {
  assert.ok(baseUrl, 'Set BASE_URL to the deployed backend URL.');
  assert.ok(email && password, 'Set ADMIN_EMAIL and ADMIN_PASSWORD.');
  assert.ok(frontendOrigin, 'Set FRONTEND_ORIGIN to the exact deployed frontend origin.');

  const health = await request('/api/health');
  assert.equal(health.status, 200, 'Backend health endpoint must return HTTP 200.');
  assert.equal((await health.json()).ok, true, 'Backend health response must be ok.');

  const authConfig = await request('/api/auth/config');
  assert.equal(authConfig.status, 200);
  assert.equal((await authConfig.json()).authenticationRequired, true, 'Production authentication must be enabled.');

  const denied = await request('/api/comments');
  assert.equal(denied.status, 401, 'Private API must reject unauthenticated requests.');

  const preflight = await request('/api/comments', {
    method: 'OPTIONS',
    headers: {
      Origin: frontendOrigin,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization',
    },
  });
  assert.equal(preflight.headers.get('access-control-allow-origin'), frontendOrigin, 'CORS must allow the deployed frontend origin.');

  const login = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(login.status, 200, 'Configured administrator must be able to sign in.');
  const session = await login.json();
  assert.ok(session.token, 'Login response must include a session token.');

  const me = await request('/api/auth/me', {
    headers: { Authorization: 'Bearer ' + session.token },
  });
  assert.equal(me.status, 200, 'Issued session token must authorize private API access.');

  const socket = io(baseUrl, {
    transports: ['websocket'],
    auth: { token: session.token },
    reconnection: false,
    timeout: 10000,
  });

  let timer;
  try {
    const connected = new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
      timer = setTimeout(() => reject(new Error('Socket.IO connection timed out.')), 12000);
    });
    const bootstrapped = new Promise((resolve, reject) => {
      socket.once('bootstrap', resolve);
      socket.once('connect_error', reject);
      setTimeout(() => reject(new Error('Socket.IO bootstrap event timed out.')), 12000);
    });
    const [, initialState] = await Promise.all([connected, bootstrapped]);
    assert.ok(initialState && initialState.state, 'Socket.IO must send the initial dashboard state.');
  } finally {
    clearTimeout(timer);
    socket.disconnect();
  }

  process.stdout.write('Deployment smoke test passed: health, auth, CORS, REST session and Socket.IO handshake.\n');
}

main().catch((error) => {
  process.stderr.write('Deployment smoke test failed: ' + error.message + '\n');
  process.exitCode = 1;
});
