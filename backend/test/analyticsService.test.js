const test = require('node:test');
const assert = require('node:assert/strict');
const { buildOverview } = require('../src/services/analyticsService');

test('builds deterministic LIVE analytics from stored comments and leads', () => {
  const now = Date.parse('2026-12-17T20:00:00.000Z');
  const comments = [
    { uniqueId: 'alpha', timestamp: '2026-12-17T19:59:10.000Z', matchedKeywords: ['price', 'order'] },
    { uniqueId: 'alpha', timestamp: '2026-12-17T19:58:10.000Z', matchedKeywords: ['price'] },
    { uniqueId: 'beta', timestamp: '2026-12-17T19:30:00.000Z', matchedKeywords: ['giveaway'] },
    { uniqueId: 'old', timestamp: '2026-12-17T18:00:00.000Z', matchedKeywords: ['price'] },
    { uniqueId: 'bad', timestamp: 'invalid', matchedKeywords: [] },
  ];
  const result = buildOverview(comments, [{ phoneNumber: '+21612345678' }], now);
  assert.deepEqual(result.totals, {
    comments: 5,
    recentCommentsLastHour: 3,
    uniqueAuthors: 4,
    leads: 1,
  });
  assert.deepEqual(result.keywordCounts, [
    { keyword: 'price', count: 3 },
    { keyword: 'order', count: 1 },
    { keyword: 'giveaway', count: 1 },
  ]);
  assert.equal(result.topAuthors[0].username, 'alpha');
  assert.equal(result.activityByMinute.length, 60);
  assert.equal(result.generatedAt, '2026-12-17T20:00:00.000Z');
});

test('handles empty and malformed collections safely', () => {
  const result = buildOverview(null, undefined, 0);
  assert.equal(result.totals.comments, 0);
  assert.equal(result.totals.leads, 0);
  assert.equal(result.totals.uniqueAuthors, 0);
  assert.equal(result.activityByMinute.length, 60);
});
