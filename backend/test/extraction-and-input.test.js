const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizePhone,
  extractPhoneNumbers,
  extractMentions,
  extractKeywords,
  analyzeComment,
} = require('../src/services/extractionService');
const { parseTikTokInput } = require('../src/utils/tiktokInput');

test('normalizes valid phone-like values and rejects out-of-range values', () => {
  assert.equal(normalizePhone('+216 12 345 678'), '+21612345678');
  assert.equal(normalizePhone('12345'), null);
});

test('extracts and deduplicates phone-like sequences', () => {
  assert.deepEqual(extractPhoneNumbers('Call +216 12 345 678 or +216 12 345 678'), ['+21612345678']);
  assert.deepEqual(extractPhoneNumbers('No contact details here'), []);
});

test('extracts unique @mentions', () => {
  assert.deepEqual(extractMentions('Hello @hichem and @nourhen, again @hichem'), ['hichem', 'nourhen']);
  assert.deepEqual(extractMentions('No mentions'), []);
});

test('matches configured keywords case-insensitively', () => {
  assert.deepEqual(extractKeywords('I want the DISCOUNT and the price', ['discount', 'price', 'giveaway']), ['discount', 'price']);
  assert.deepEqual(extractKeywords('Nothing relevant', []), []);
});

test('returns the expected comment analysis contract', () => {
  assert.deepEqual(analyzeComment('Price please @creator', ['price']), {
    phoneNumbers: [],
    mentions: ['creator'],
    matchedKeywords: ['price'],
  });
});

test('normalizes supported TikTok profile and LIVE inputs', () => {
  assert.equal(parseTikTokInput(' @hichem '), 'hichem');
  assert.equal(parseTikTokInput('https://www.tiktok.com/@hichem/live'), 'hichem');
  assert.equal(parseTikTokInput('hichem'), 'hichem');
  assert.equal(parseTikTokInput(''), '');
});
