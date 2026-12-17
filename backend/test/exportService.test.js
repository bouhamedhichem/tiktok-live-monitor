const test = require('node:test');
const assert = require('node:assert/strict');
const { safeCell, safeRows } = require('../src/services/exportService');

test('neutralizes CSV formula prefixes without altering ordinary text', () => {
  for (const value of ['=1+1', '+SUM(A1:A2)', '-2+3', '@SUM(A1)', '  =cmd']) {
    assert.equal(safeCell(value), "'" + value);
  }
  assert.equal(safeCell('ordinary comment'), 'ordinary comment');
  assert.equal(safeCell(42), 42);
  assert.equal(safeCell(null), null);
});

test('removes unsafe control characters from exported text', () => {
  assert.equal(safeCell('hello\u0000world'), 'helloworld');
});

test('sanitizes every exported cell while preserving field names', () => {
  assert.deepEqual(safeRows([{ username: '=HYPERLINK("x")', count: 3 }]), [
    { username: "'=HYPERLINK(\"x\")", count: 3 },
  ]);
});
