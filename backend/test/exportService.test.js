const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { safeCell, safeRows, createXlsxBuffer } = require('../src/services/exportService');

function readZipEntries(buffer) {
  const entries = {};
  let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034B50) {
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = buffer.subarray(nameStart, nameStart + nameLength).toString('utf8');
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
    entries[name] = zlib.inflateRawSync(compressed).toString('utf8');
    offset = dataStart + compressedSize;
  }
  return entries;
}

test('neutralizes spreadsheet formula prefixes without altering ordinary text', () => {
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

test('creates a valid XLSX ZIP package with escaped and formula-safe cell values', () => {
  const buffer = createXlsxBuffer([
    { username: '=HYPERLINK("x")', message: 'Hello & <world>', count: 3 },
  ], 'Leads');
  assert.equal(buffer.readUInt32LE(0), 0x04034B50);
  assert.equal(buffer.readUInt32LE(buffer.length - 22), 0x06054B50);
  const entries = readZipEntries(buffer);
  assert.ok(entries['[Content_Types].xml']);
  assert.ok(entries['xl/workbook.xml'].includes('name="Leads"'));
  assert.ok(entries['xl/worksheets/sheet1.xml'].includes('&apos;=HYPERLINK(&quot;x&quot;)'));
  assert.ok(entries['xl/worksheets/sheet1.xml'].includes('Hello &amp; &lt;world&gt;'));
  assert.ok(entries['xl/worksheets/sheet1.xml'].includes('<v>3</v>'));
});
