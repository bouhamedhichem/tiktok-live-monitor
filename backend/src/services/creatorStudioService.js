const API_URL = 'https://api.openai.com/v1/responses';

const OBJECTIVES = ['grow_engagement', 'educate', 'promote_product', 'announce_live', 'build_brand'];
const DURATIONS = [15, 30, 45, 60];
const FOOTAGE_SOURCES = ['original', 'licensed', 'public-domain'];

function validateBriefInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'A creator brief request is required.' };
  }
  const topic = typeof input.topic === 'string' ? input.topic.trim() : '';
  if (topic.length < 10 || topic.length > 500) {
    return { error: 'Topic must be between 10 and 500 characters.' };
  }
  if (/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(topic) || /\+?\d[\d\s().-]{6,}\d/.test(topic)) {
    return { error: 'Do not include personal contact information in the content brief.' };
  }
  if (!OBJECTIVES.includes(input.objective)) {
    return { error: 'Choose a supported creator objective.' };
  }
  const duration = Number(input.duration);
  if (!DURATIONS.includes(duration)) {
    return { error: 'Duration must be 15, 30, 45, or 60 seconds.' };
  }
  if (!FOOTAGE_SOURCES.includes(input.footageSource)) {
    return { error: 'Use original, licensed, or public-domain footage only.' };
  }
  if (input.rightsConfirmed !== true) {
    return { error: 'Confirm that you have the rights to use the planned footage and audio.' };
  }
  return { value: { topic, objective: input.objective, duration, footageSource: input.footageSource } };
}

async function generateCreatorBrief(input, { apiKey, model = 'gpt-6.3-astra', fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('AI Creator Studio is not configured on this server.');
  const validated = validateBriefInput(input);
  if (validated.error) throw new Error(validated.error);
  const briefInput = validated.value;

  const response = await fetchImpl(API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model,
      store: false,
      max_output_tokens: 1100,
      instructions: [
        'You are the TIKSCOPE AI Creator Studio, a professional short-form video strategist.',
        'Create original concepts for vertical 9:16 social videos that can be monetized responsibly.',
        'Only use the declared original, licensed, or public-domain footage source.',
        'Never suggest unlicensed movie scenes, television clips, sports broadcasts, copyrighted music, or ways to evade copyright detection.',
        'Provide a distinctive hook, scene-by-scene shot list, original voiceover, on-screen captions, pacing, sound direction using rights-cleared audio, and a clear call to action.',
        'Make every creative suggestion actionable for a solo creator using accessible editing tools.',
        'Do not promise views, virality, monetization approval, or platform distribution.',
        'Do not include personal contact information or fabricate facts about a product.',
      ].join(' '),
      input: JSON.stringify(briefInput),
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error?.message || `AI provider returned HTTP ${response.status}.`;
    throw new Error(message.slice(0, 300));
  }

  const outputText = payload.output_text || (Array.isArray(payload.output)
    ? payload.output.flatMap((item) => Array.isArray(item.content) ? item.content : [])
      .filter((item) => item.type === 'output_text' && typeof item.text === 'string')
      .map((item) => item.text)
      .join('\n')
    : '');
  if (!outputText.trim()) throw new Error('AI provider returned an empty creator brief.');

  return { brief: outputText.trim(), model, generatedAt: new Date().toISOString() };
}

module.exports = { validateBriefInput, generateCreatorBrief };
