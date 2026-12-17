const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBriefInput, generateCreatorBrief } = require('../src/services/creatorStudioService');

const validInput = {
  topic: 'A short behind-the-scenes video about handmade product packaging.',
  objective: 'grow_engagement',
  duration: 30,
  footageSource: 'original',
  rightsConfirmed: true,
};

test('requires rights-cleared footage and valid brief inputs', () => {
  assert.equal(validateBriefInput(validInput).value.duration, 30);
  assert.match(validateBriefInput({ ...validInput, rightsConfirmed: false }).error, /rights/i);
  assert.match(validateBriefInput({ ...validInput, footageSource: 'movie-scenes' }).error, /original, licensed, or public-domain/i);
  assert.match(validateBriefInput({ ...validInput, topic: 'Call me at +1 555 123 4567' }).error, /personal contact information/i);
  assert.match(validateBriefInput({ ...validInput, duration: 90 }).error, /15, 30, 45, or 60/i);
});

test('generates an original rights-aware creator brief without storing provider response', async () => {
  let request;
  const result = await generateCreatorBrief(validInput, {
    apiKey: 'test-secret',
    model: 'gpt-test-model',
    fetchImpl: async (url, options) => {
      request = { url, options, body: JSON.parse(options.body) };
      return {
        ok: true,
        json: async () => ({ output_text: 'Hook: Pack an order with me.\nShot 1: Close-up of materials.' }),
      };
    },
  });

  assert.equal(request.url, 'https://api.openai.com/v1/responses');
  assert.equal(request.body.store, false);
  assert.equal(request.body.model, 'gpt-test-model');
  assert.ok(request.body.instructions.includes('Never suggest unlicensed movie scenes'));
  assert.equal(result.brief.startsWith('Hook:'), true);
});

test('rejects missing provider credentials', async () => {
  await assert.rejects(generateCreatorBrief(validInput, { apiKey: '' }), /not configured/i);
});
