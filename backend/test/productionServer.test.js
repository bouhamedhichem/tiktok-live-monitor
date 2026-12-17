const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { io } = require('socket.io-client');

async function reservePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitForHealth(url, child) {
  const deadline = Date.now() + 10000;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Backend exited before becoming healthy (code ${child.exitCode}).`);
    try {
      const response = await fetch(url + '/api/health');
      if (response.ok) return response;
      lastError = new Error(`Health endpoint returned ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw lastError || new Error('Backend did not become healthy in time.');
}

test('production server boots with secure configuration and serves authenticated REST and Socket.IO', { timeout: 30000, skip: !process.env.DATABASE_URL }, async (t) => {
  const port = await reservePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const frontendOrigin = 'https://dashboard.example.test';
  const password = 'integration-test-admin-password';
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      AUTH_ENABLED: 'true',
      CONSENT_REQUIRED: 'true',
      TRUST_PROXY_HOPS: '1',
      ADMIN_EMAIL: 'admin@example.test',
      ADMIN_PASSWORD: password,
      AUTH_TOKEN_SECRET: 'integration-test-secret-with-more-than-32-bytes',
      CORS_ORIGIN: frontendOrigin,
      LOG_LEVEL: 'error',
    },
    stdio: 'ignore',
  });

  let unauthenticatedSocket;
  let authenticatedSocket;
  let integrationStorage;
  t.after(async () => {
    unauthenticatedSocket?.disconnect();
    authenticatedSocket?.disconnect();
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 3000))]);
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
    if (integrationStorage) await integrationStorage.close().catch(() => {});
  });

  const health = await waitForHealth(baseUrl, child);
  const healthPayload = await health.json();
  assert.equal(healthPayload.ok, true);
  assert.equal(healthPayload.persistence, 'postgres');

  const cors = await fetch(baseUrl + '/api/comments', {
    method: 'OPTIONS',
    headers: {
      Origin: frontendOrigin,
      'Access-Control-Request-Method': 'PATCH',
      'Access-Control-Request-Headers': 'authorization',
    },
  });
  assert.equal(cors.headers.get('access-control-allow-origin'), frontendOrigin);
  assert.match(cors.headers.get('access-control-allow-methods') || '', /PATCH/);

  const denied = await fetch(baseUrl + '/api/comments');
  assert.equal(denied.status, 401);

  const login = await fetch(baseUrl + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.test', password }),
  });
  assert.equal(login.status, 200);
  const session = await login.json();
  assert.ok(session.token);

  const creatorHistory = await fetch(baseUrl + '/api/creator/briefs', {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  assert.equal(creatorHistory.status, 200);
  assert.deepEqual((await creatorHistory.json()).briefs, []);

  integrationStorage = require('../src/services/storageService');
  const storage = integrationStorage;
  await storage.initialize();
  const timestamp = new Date().toISOString();
  const comment = {
    id: 'postgres-integration-comment',
    userId: 'integration-user',
    uniqueId: 'integration-user',
    nickname: 'Integration User',
    text: 'PostgreSQL persistence integration test',
    timestamp,
    matchedKeywords: ['integration'],
    hasPhoneNumber: false,
    mentions: [],
  };
  storage.addComment(comment);
  storage.addOrUpdateLead({
    phoneNumber: '+21699990001',
    uniqueId: 'integration-user',
    nickname: 'Integration User',
    sourceComment: 'Please contact me about the test order',
    timestamp,
  });
  await storage.recordConsent({
    userId: 'admin@example.test',
    username: 'integration-room',
    acknowledgedAt: timestamp,
    authorized: true,
    privacyNoticeAccepted: true,
    socketId: 'integration-socket',
  });
  const savedBrief = await storage.saveCreatorBrief('admin@example.test', {
    topic: 'Integration test creator brief',
    objective: 'educate',
    duration: 30,
    footageSource: 'original',
  }, {
    brief: 'A persisted integration test brief.',
    model: 'integration-test',
    generatedAt: timestamp,
  });
  await storage.flush();
  await storage.close();

  await storage.initialize();
  assert.ok(storage.getComments().some((item) => item.id === comment.id));
  assert.ok(storage.getLeads().some((item) => item.phoneNumber === '+21699990001'));
  assert.ok(storage.getCreatorBriefs('admin@example.test').some((item) => item.id === savedBrief.id));
  assert.equal(await storage.deleteCreatorBrief(savedBrief.id, 'admin@example.test'), true);
  storage.clearAll();
  await storage.flush();
  await storage.close();

  const me = await fetch(baseUrl + '/api/auth/me', {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  assert.equal(me.status, 200);
  assert.deepEqual((await me.json()).user, { email: 'admin@example.test', role: 'admin' });

  const freeInsights = await fetch(baseUrl + '/api/ai/insights', {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(freeInsights.status, 200);
  const freeInsightPayload = await freeInsights.json();
  assert.equal(freeInsightPayload.mode, 'free');
  assert.equal(freeInsightPayload.model, 'TIKSCOPE Free Analytics Engine');

  const freeCreatorBrief = await fetch(baseUrl + '/api/creator/brief', {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      topic: 'A short original behind-the-scenes product video.',
      objective: 'grow_engagement',
      duration: 30,
      footageSource: 'original',
      rightsConfirmed: true,
    }),
  });
  const freeCreatorPayload = await freeCreatorBrief.json();
  assert.equal(freeCreatorBrief.status, 200, JSON.stringify(freeCreatorPayload));
  assert.equal(freeCreatorPayload.mode, 'free');
  assert.equal(freeCreatorPayload.model, 'TIKSCOPE Free Creator Engine');
  assert.ok(freeCreatorPayload.id);
  const savedCreatorBriefs = await fetch(baseUrl + '/api/creator/briefs', {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  assert.ok((await savedCreatorBriefs.json()).briefs.some((item) => item.id === freeCreatorPayload.id));
  const deleteCreatorBrief = await fetch(baseUrl + `/api/creator/briefs/${freeCreatorPayload.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${session.token}` },
  });
  assert.equal(deleteCreatorBrief.status, 200);

  unauthenticatedSocket = io(baseUrl, {
    transports: ['websocket'],
    reconnection: false,
    timeout: 3000,
  });
  const rejected = await new Promise((resolve, reject) => {
    unauthenticatedSocket.once('connect_error', resolve);
    unauthenticatedSocket.once('connect', () => reject(new Error('Unauthenticated Socket.IO connection was accepted.')));
  });
  assert.match(rejected.message, /Authentication required/);

  authenticatedSocket = io(baseUrl, {
    transports: ['websocket'],
    auth: { token: session.token },
    reconnection: false,
    timeout: 3000,
  });
  const bootstrap = await new Promise((resolve, reject) => {
    authenticatedSocket.once('bootstrap', resolve);
    authenticatedSocket.once('connect_error', reject);
  });
  assert.equal(bootstrap.state.status, 'idle');

  const consentDenied = await new Promise((resolve, reject) => {
    authenticatedSocket.once('status', resolve);
    authenticatedSocket.once('connect_error', reject);
    authenticatedSocket.emit('connect-room', {
      username: 'authorized-test-room',
      consent: { authorized: false, privacyNoticeAccepted: false },
    });
  });
  assert.equal(consentDenied.status, 'error');
  assert.match(consentDenied.message, /authorization and the privacy notice/i);

  const invalidSocketKeywords = await new Promise((resolve, reject) => {
    authenticatedSocket.once('status', resolve);
    authenticatedSocket.once('connect_error', reject);
    authenticatedSocket.emit('update-keywords', ['valid', 42]);
  });
  assert.equal(invalidSocketKeywords.status, 'error');
  assert.match(invalidSocketKeywords.message, /Keywords must contain/i);

  const invalidConnectKeywords = await new Promise((resolve, reject) => {
    authenticatedSocket.once('status', resolve);
    authenticatedSocket.once('connect_error', reject);
    authenticatedSocket.emit('connect-room', {
      username: 'authorized-test-room',
      keywords: [''],
      consent: { authorized: true, privacyNoticeAccepted: true },
    });
  });
  assert.equal(invalidConnectKeywords.status, 'error');
  assert.match(invalidConnectKeywords.message, /Keywords must contain/i);
});
