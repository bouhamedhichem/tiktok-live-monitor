const API_URL = 'https://api.openai.com/v1/responses';

function buildSafeMetrics(overview) {
  const keywordSignals = {
    pricingQuestions: 0,
    promotionInterest: 0,
    purchaseInterest: 0,
    generalInterest: 0,
    otherKeywordMatches: 0,
  };

  for (const item of Array.isArray(overview?.keywordCounts) ? overview.keywordCounts : []) {
    const keyword = String(item.keyword || '').toLowerCase();
    const count = Math.max(0, Number(item.count) || 0);
    if (/price|cost|how much|pricing/.test(keyword)) keywordSignals.pricingQuestions += count;
    else if (/discount|sale|coupon|giveaway|promo/.test(keyword)) keywordSignals.promotionInterest += count;
    else if (/order|buy|purchase|checkout/.test(keyword)) keywordSignals.purchaseInterest += count;
    else if (/interested|want|need|details/.test(keyword)) keywordSignals.generalInterest += count;
    else keywordSignals.otherKeywordMatches += count;
  }

  return {
    totals: {
      comments: Number(overview?.totals?.comments) || 0,
      recentCommentsLastHour: Number(overview?.totals?.recentCommentsLastHour) || 0,
      uniqueAuthors: Number(overview?.totals?.uniqueAuthors) || 0,
      leads: Number(overview?.totals?.leads) || 0,
    },
    keywordSignals,
    activityByMinute: (Array.isArray(overview?.activityByMinute) ? overview.activityByMinute : [])
      .slice(-60)
      .map((item) => ({ count: Number(item.count) || 0 })),
  };
}

async function generateInsights(overview, { apiKey, model = 'gpt-6.3-astra', fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('AI insights are not configured on this server.');
  const metrics = buildSafeMetrics(overview);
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
      max_output_tokens: 650,
      instructions: [
        'You are TIKSCOPE AI, an analytical assistant for a creator-owned TikTok LIVE stream.',
        'Analyze only the aggregate metrics supplied by the user.',
        'Do not infer the identity, emotions, demographics, or intent of individual viewers.',
        'Do not recommend contacting a person based only on a public comment or detected phone-like sequence.',
        'Return concise, evidence-based observations, opportunities, and practical next steps.',
        'Clearly distinguish measured facts from hypotheses and mention when the sample is too small.',
        'Never invent metrics or claim to have analyzed raw comments.',
      ].join(' '),
      input: JSON.stringify(metrics),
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

  if (!outputText.trim()) throw new Error('AI provider returned an empty insight response.');
  return { insights: outputText.trim(), model, generatedAt: new Date().toISOString() };
}

module.exports = { generateInsights, buildSafeMetrics };
