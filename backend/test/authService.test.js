const test = require('node:test');
const assert = require('node:assert/strict');
const { createToken, verifyToken, authenticateCredentials } = require('../src/services/authService');
const { extractBearer } = require('../src/middleware/authenticate');

const secret = 'test-secret-that-is-long-enough-for-hmac-256';

test('creates and verifies a signed admin token', () => {
  const token = createToken('admin@example.test', secret, 1700000000000);
  const user = verifyToken(token, secret, 1700000001000);
  assert.equal(user.id, 'admin@example.test');
  assert.equal(user.role, 'admin');
});

test('rejects modified, malformed, wrong-secret and expired tokens', () => {
  const token = createToken('admin@example.test', secret, 1700000000000);
  assert.equal(verifyToken(token + 'x', secret, 1700000001000), null);
  assert.equal(verifyToken(token, 'another-secret-that-is-also-long-enough', 1700000001000), null);
  assert.equal(verifyToken('not-a-token', secret), null);
  assert.equal(verifyToken(token, secret, 1700000000000 + 9 * 60 * 60 * 1000), null);
});

test('requires a sufficiently long signing secret', () => {
  assert.throws(() => createToken('admin@example.test', 'short'), /at least 32 bytes/);
});

test('compares configured admin credentials without case-sensitive email matching', () => {
  const config = { adminEmail: 'admin@example.test', adminPassword: 'strong-password' };
  assert.equal(authenticateCredentials('ADMIN@example.test', 'strong-password', config), true);
  assert.equal(authenticateCredentials('admin@example.test', 'wrong', config), false);
});

test('extracts bearer authorization tokens safely', () => {
  assert.equal(extractBearer('Bearer abc.def'), 'abc.def');
  assert.equal(extractBearer('Basic abc'), '');
  assert.equal(extractBearer(null), '');
});
