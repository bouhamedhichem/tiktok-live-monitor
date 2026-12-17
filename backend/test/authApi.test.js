const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('http');
const config = require('../src/config');
const buildApiRouter = require('../src/routes/api');
const storage = require('../src/services/storageService');

test('API authentication protects private routes and issues a valid session', async (t) => {
  const original = { ...config.auth };
  Object.assign(config.auth, {
    enabled: true,
    adminEmail: 'owner@example.test',
    adminPassword: 'a-long-test-password-value',
    tokenSecret: 'integration-test-secret-with-at-least-32-bytes',
  });

  let configuredKeywords = [];
  const monitor = {
    getState: () => ({ status: 'idle', keywords: configuredKeywords }),
    setKeywords: (keywords) => { configuredKeywords = keywords; },
  };
  const app = express();
  app.use(express.json());
  app.use('/api', buildApiRouter(monitor));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    Object.assign(config.auth, original);
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 200);

  const authConfig = await fetch(base + '/api/auth/config');
  assert.deepEqual(await authConfig.json(), { authenticationRequired: true });

  const denied = await fetch(base + '/api/comments');
  assert.equal(denied.status, 401);

  const invalidLogin = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@example.test', password: 'incorrect' }),
  });
  assert.equal(invalidLogin.status, 401);

  const login = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'OWNER@example.test', password: 'a-long-test-password-value' }),
  });
  assert.equal(login.status, 200);
  const session = await login.json();
  assert.ok(session.token);

  const me = await fetch(base + '/api/auth/me', {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  assert.equal(me.status, 200);
  assert.deepEqual((await me.json()).user, { email: 'owner@example.test', role: 'admin' });

  const privateData = await fetch(base + '/api/comments', {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  assert.equal(privateData.status, 200);

  const invalidKeywords = await fetch(base + '/api/config/keywords', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({ keywords: ['valid', 42] }),
  });
  assert.equal(invalidKeywords.status, 400);

  const validKeywords = await fetch(base + '/api/config/keywords', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({ keywords: ['  PRICE ', 'order', 'price'] }),
  });
  assert.equal(validKeywords.status, 200);
  assert.deepEqual((await validKeywords.json()).keywords, ['price', 'order']);
  assert.deepEqual(configuredKeywords, ['price', 'order']);

  const invalidExport = await fetch(base + '/api/export/private/csv', {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  assert.equal(invalidExport.status, 400);

  const testPhone = '19999999999';
  storage.deleteLead(testPhone);
  storage.addOrUpdateLead({
    phoneNumber: testPhone,
    uniqueId: 'crm-test',
    nickname: 'CRM Test',
    sourceComment: 'Please contact me',
    timestamp: new Date().toISOString(),
  });
  t.after(() => storage.deleteLead(testPhone));

  const leadUpdate = await fetch(base + '/api/leads/' + testPhone, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({
      status: 'qualified',
      notes: 'Requested product details.',
      tags: ['High intent', ' VIP '],
    }),
  });
  assert.equal(leadUpdate.status, 200);
  const updatedLead = (await leadUpdate.json()).lead;
  assert.equal(updatedLead.status, 'qualified');
  assert.equal(updatedLead.notes, 'Requested product details.');
  assert.deepEqual(updatedLead.tags, ['high intent', 'vip']);
  assert.ok(updatedLead.updatedAt);

  const invalidLeadStatus = await fetch(base + '/api/leads/' + testPhone, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({ status: 'untrusted-state' }),
  });
  assert.equal(invalidLeadStatus.status, 400);

  let rateLimited;
  for (let attempt = 0; attempt < 9; attempt += 1) {
    rateLimited = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.test', password: 'wrong-password' }),
    });
    if (attempt < 8) assert.equal(rateLimited.status, 401);
  }
  assert.equal(rateLimited.status, 429);
  assert.ok(Number(rateLimited.headers.get('retry-after')) > 0);
});
