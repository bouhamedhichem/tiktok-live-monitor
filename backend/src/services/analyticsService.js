function buildOverview(comments, leads, now = Date.now()) {
  const source = Array.isArray(comments) ? comments : [];
  const leadRows = Array.isArray(leads) ? leads : [];
  const cutoff = now - 60 * 60 * 1000;
  const buckets = new Map();
  for (let offset = 59; offset >= 0; offset -= 1) {
    const minute = Math.floor((now - offset * 60 * 1000) / 60000) * 60000;
    buckets.set(minute, 0);
  }

  const authors = new Map();
  const keywords = new Map();
  let recentComments = 0;

  for (const comment of source) {
    if (!comment || typeof comment !== 'object') continue;
    const timestamp = Date.parse(comment.timestamp);
    const author = String(comment.uniqueId || comment.userId || 'unknown');
    authors.set(author, (authors.get(author) || 0) + 1);
    for (const keyword of Array.isArray(comment.matchedKeywords) ? comment.matchedKeywords : []) {
      if (typeof keyword === 'string' && keyword.length <= 64) {
        keywords.set(keyword, (keywords.get(keyword) || 0) + 1);
      }
    }
    if (Number.isFinite(timestamp) && timestamp >= cutoff && timestamp <= now) {
      recentComments += 1;
      const minute = Math.floor(timestamp / 60000) * 60000;
      if (buckets.has(minute)) buckets.set(minute, buckets.get(minute) + 1);
    }
  }

  const topAuthors = [...authors.entries()]
    .map(([username, count]) => ({ username, count }))
    .sort((a, b) => b.count - a.count || a.username.localeCompare(b.username))
    .slice(0, 8);
  const keywordCounts = [...keywords.entries()]
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword))
    .slice(0, 10);

  return {
    totals: {
      comments: source.length,
      recentCommentsLastHour: recentComments,
      uniqueAuthors: authors.size,
      leads: leadRows.length,
    },
    activityByMinute: [...buckets.entries()].map(([timestamp, count]) => ({ timestamp: new Date(timestamp).toISOString(), count })),
    topAuthors,
    keywordCounts,
    generatedAt: new Date(now).toISOString(),
  };
}

module.exports = { buildOverview };
