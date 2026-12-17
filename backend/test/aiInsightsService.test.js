const test = require('node:test');
const assert = require('node:assert/strict');
const { generateInsights, buildSafeMetrics } = require('../src/services/aiInsightsService');

test('sends only aggregate metrics and disables provider response storage', async () => {
  let request;
  const overview = {
    totals: { comments: 100, recentCommentsLastHour: 20, uniqueAuthors: 15, leads: 4 },
    keywordCounts: [{ keyword: 'price', count: 8 }],
    activityByMinute: [{ timestamp: '2026-12-17T00:00:00.000Z', count: 2 }],
    topAuthors: [{ username: 'private_user', count: 99 }],
    privatePhoneNumbers: ['+15551234567'],
  };

  const result = await generateInsights(overview, {
    apiKey: 'test-secret',
    model: 'gpt-test-model',
    fetchImpl: async (url, options) => {
      request = { url, options, body: JSON.parse(options.body) };
      return {
        ok: true,
        json: async () => ({ output_text: 'Activity increased during the final 15 minutes.' }),
      };
    },
  });

  assert.equal(request.url, 'https://api.openai.com/v1/responses');
  assert.equal(request.options.headers.Authorization, 'Bearer test-secret');
  assert.equal(request.body.store, false);
  assert.equal(request.body.model, 'gpt-test-model');
  assert.equal(request.body.input.includes('private_user'), false);
  assert.equal(request.body.input.includes('+15551234567'), false);
  assert.equal(result.insights, 'Activity increased during the final 15 minutes.');
});

test('limits the AI payload to aggregate fields and bounded arrays', () => {
  const metrics = buildSafeMetrics({
    totals: { comments: 1, recentCommentsLastHour: 1, uniqueAuthors: 1, leads: 1 },
    keywordCounts: Array.from({ length: 20 }, (_, index) => ({ keyword: 'kw' + index, count: index })),
    activityByMinute: Array.from({ length: 90 }, (_, count) => ({ count })),
    topAuthors: [{ username: 'not-included' }],
  });

  assert.equal(metrics.keywordSignals.otherKeywordMatches, 190);
  assert.equal(JSON.stringify(metrics).includes('kw0'), false);
  assert.equal(metrics.activityByMinute.length, 60);
  assert.equal(JSON.stringify(metrics).includes('not-included'), false);
});

test('generates useful local insights without paid provider credentials', async () => {
  const result = await generateInsights({ totals: { comments: 10, recentCommentsLastHour: 4, uniqueAuthors: 8, leads: 2 }, keywordCounts: [{ keyword: 'price', count: 3 }], activityByMinute: [{ count: 2 }] }, { apiKey: '' });
  assert.equal(result.mode, 'free');
  assert.match(result.insights, /TIKSCOPE FREE ANALYTICS/);
  assert.match(result.insights, /Pricing questions: 3/);
});

test('rejects provider errors when an optional API key is configured', async () => {

  await assert.rejects(
    generateInsights({}, {
      apiKey: 'test-secret',
      fetchImpl: async () => ({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Rate limit reached' } }),
      }),
    }),
    /Rate limit reached/,
  );
});
