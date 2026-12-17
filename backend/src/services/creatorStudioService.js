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

function generateFreeCreatorBrief(input) {
  const objectiveLabels = {
    grow_engagement: "Encourage meaningful comments and audience participation",
    educate: "Teach one useful idea clearly",
    promote_product: "Present product value transparently without unsupported claims",
    announce_live: "Invite viewers to an upcoming LIVE session",
    build_brand: "Build recognition through a consistent creator voice",
  };
  const topic = input.topic;
  const duration = input.duration;
  const hook = {
    grow_engagement: "Stop scrolling: here is one detail you should not miss.",
    educate: "In the next ${duration} seconds, you will learn one useful thing.",
    promote_product: "Here is what this product does and who it may help.",
    announce_live: "Join the next LIVE and bring your questions.",
    build_brand: "A closer look at how we create, choose and improve.",
  }[input.objective];
  const beats = duration <= 15
    ? [{ start: 0, end: 3, label: "Hook" }, { start: 3, end: 10, label: "Main demonstration" }, { start: 10, end: 15, label: "Payoff and CTA" }]
    : duration <= 30
      ? [{ start: 0, end: 3, label: "Hook" }, { start: 3, end: 10, label: "Context" }, { start: 10, end: 23, label: "Demonstration / explanation" }, { start: 23, end: 30, label: "Payoff and CTA" }]
      : [{ start: 0, end: 4, label: "Hook" }, { start: 4, end: 12, label: "Set the context" }, { start: 12, end: Math.round(duration * 0.68), label: "Main demonstration" }, { start: Math.round(duration * 0.68), end: duration - 5, label: "Detail and proof" }, { start: duration - 5, end: duration, label: "Payoff and CTA" }];
  const scenes = beats.map((beat, index) =>
    `${index + 1}. ${String(beat.start).padStart(2, "0")}–${String(beat.end).padStart(2, "0")}s — ${beat.label}: ${index === 0 ? "Open with a close-up or the most visually interesting moment. On-screen text: “${hook}”" : index === beats.length - 1 ? "Show the finished result and invite one specific action. On-screen text: “Save this and tell us what you would like to see next.”" : `Show an original, rights-cleared shot connected to “${topic}”. Use a clear visual change and one concise caption.`}`
  ).join("\\n");
  return [
    "TIKSCOPE CREATOR STUDIO — FREE CREATIVE BLUEPRINT",
    "",
    `TOPIC: ${topic}`,
    `OBJECTIVE: ${objectiveLabels[input.objective]}`,
    `FORMAT: Vertical 9:16 · ${duration} seconds · ${input.footageSource} footage`,
    "",
    "HOOK",
    hook,
    "",
    "SHOT-BY-SHOT PLAN",
    scenes,
    "",
    "ORIGINAL VOICEOVER DRAFT",
    `“Today we are looking at ${topic}. Here is the detail that matters, why it is useful, and what to look for. Take a moment to see the result for yourself. What would you like us to cover next?”`,
    "",
    "EDITING AND ACCESSIBILITY",
    "• Capture vertical 9:16 footage; keep the subject centered with safe margins for platform controls.",
    "• Use original narration and original, licensed or public-domain audio only.",
    "• Add accurate captions, strong contrast and readable text; avoid flashing transitions.",
    "• Cut on meaningful visual changes; do not add misleading claims, fake testimonials or fabricated product specifications.",
    "",
    "CALL TO ACTION",
    "Ask viewers to save the video, share a relevant question or join the next LIVE. Choose one CTA rather than stacking several.",
    "",
    "PUBLISHING CHECKLIST",
    "• Confirm rights to every visual, sound and font asset.",
    "• Check captions, spelling, product details and disclosure requirements.",
    "• Review the final edit on a phone before publishing.",
    "",
    "This blueprint is generated locally from templates. It is not a finished video, a copyright licence, or a promise of reach or monetization.",
  ].join("\\n");
}

async function generateCreatorBrief(input, { apiKey, model = 'gpt-6.3-astra', fetchImpl = fetch } = {}) {
  const validated = validateBriefInput(input);
  if (validated.error) throw new Error(validated.error);
  const briefInput = validated.value;
  if (!apiKey) {
    return {
      brief: generateFreeCreatorBrief(briefInput),
      model: 'TIKSCOPE Free Creator Engine',
      generatedAt: new Date().toISOString(),
      mode: 'free',
    };
  }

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

module.exports = { validateBriefInput, generateCreatorBrief, generateFreeCreatorBrief };
