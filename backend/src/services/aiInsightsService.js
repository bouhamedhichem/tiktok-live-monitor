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

function generateFreeInsights(metrics) {
  const total = metrics.totals.comments;
  const leads = metrics.totals.leads;
  const activity = metrics.totals.recentCommentsLastHour;
  const signals = metrics.keywordSignals;
  const topSignal = Object.entries(signals).sort((a, b) => b[1] - a[1])[0];
  const peak = Math.max(0, ...metrics.activityByMinute.map((item) => item.count));
  const lines = [
    "TIKSCOPE FREE ANALYTICS",
    "",
    "PERFORMANCE SNAPSHOT",
    `• ${total} comments recorded; ${activity} arrived during the last hour.`,
    `• ${metrics.totals.uniqueAuthors} unique authors and ${leads} captured leads.`,
    `• Lead-to-comment ratio: ${total ? ((leads / total) * 100).toFixed(1) : "0.0"}% (descriptive only).`,
    "",
    "AUDIENCE SIGNALS",
    `• Pricing questions: ${signals.pricingQuestions}.`,
    `• Purchase-related signals: ${signals.purchaseInterest}.`,
    `• Promotion interest: ${signals.promotionInterest}.`,
    `• General interest: ${signals.generalInterest}.`,
    `• Most frequent signal group: ${topSignal ? topSignal[0] : "no keyword signals"} (${topSignal ? topSignal[1] : 0}).`,
    "",
    "PRACTICAL NEXT STEPS",
    leads > 0
      ? "• Review captured leads manually and contact people only where you have a lawful basis and appropriate consent."
      : "• No leads have been captured yet. Review your keyword set and test it against your product vocabulary.",
    signals.pricingQuestions > 0
      ? "• Prepare a clear price, delivery and availability explanation for recurring questions."
      : "• Add product and pricing keywords if those topics matter to this LIVE session.",
    peak > 0
      ? `• Peak observed minute: ${peak} comments. Compare the timing with your own LIVE content to understand what coincided with activity.`
      : "• Collect more activity before drawing conclusions about engagement peaks.",
    "",
    "LIMITATIONS",
    "These are deterministic observations from aggregate counts, not a generative AI model. They do not identify individual viewers, establish purchase intent, or prove that one event caused another.",
  ];
  return lines.join("\\n");
}

async function generateInsights(overview, { apiKey, model = 'gpt-6.3-astra', fetchImpl = fetch } = {}) {
  const metrics = buildSafeMetrics(overview);
  if (!apiKey) {
    return {
      insights: generateFreeInsights(metrics),
      model: 'TIKSCOPE Free Analytics Engine',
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

module.exports = { generateInsights, buildSafeMetrics, generateFreeInsights };
