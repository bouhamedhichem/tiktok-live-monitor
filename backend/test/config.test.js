const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const configPath = path.join(__dirname, '..', 'src', 'config', 'index.js');
const script = "const config = require(process.argv[1]); process.stdout.write(JSON.stringify(config.corsOrigin));";

test('normalizes multiple configured frontend origins for HTTP and Socket.IO CORS', () => {
  const result = spawnSync(process.execPath, ['-e', script, configPath], {
    encoding: 'utf8',
    env: {
      ...process.env,
      CORS_ORIGIN: 'https://app.example.com, www.example.com',
    },
  });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [
    'https://app.example.com',
    'https://www.example.com',
  ]);
});

test('defaults to the local Vite origin when CORS_ORIGIN is unset', () => {
  const env = { ...process.env };
  delete env.CORS_ORIGIN;
  const result = spawnSync(process.execPath, ['-e', script, configPath], {
    encoding: 'utf8',
    env,
  });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), ['http://localhost:5173']);
});
