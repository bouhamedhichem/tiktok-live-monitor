import React, { useEffect, useState } from 'react';
import { Activity, Users, MessageSquare, UserRound, RefreshCw, TrendingUp } from 'lucide-react';
import { fetchJson } from '../services/api.js';

function Metric({ label, value, icon: Icon, tone }) {
  return (
    <div className="analytics-metric">
      <span className={`analytics-metric-icon ${tone}`}><Icon size={16} /></span>
      <div><strong>{value ?? '—'}</strong><small>{label}</small></div>
    </div>
  );
}

export default function LiveAnalyticsPanel({ commentsVersion }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      setData(await fetchJson('/api/analytics/overview'));
    } catch (err) {
      setError(err.message || 'Analytics unavailable');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(refresh, 450);
    return () => clearTimeout(timer);
  }, [commentsVersion]);

  const maximum = Math.max(1, ...(data?.activityByMinute || []).map((point) => point.count));
  const chartPoints = data?.activityByMinute || [];

  return (
    <section className="analytics-panel" aria-labelledby="analytics-title">
      <div className="analytics-heading">
        <div>
          <span className="analytics-eyebrow"><Activity size={13} /> LIVE INTELLIGENCE</span>
          <h2 id="analytics-title">Audience signals</h2>
        </div>
        <button className="analytics-refresh" type="button" onClick={refresh} disabled={loading} aria-label="Refresh analytics">
          <RefreshCw size={14} className={loading ? 'is-spinning' : ''} /> Refresh
        </button>
      </div>
      {error && <p className="analytics-error" role="status">{error}</p>}
      <div className="analytics-metrics">
        <Metric label="Total comments" value={data?.totals.comments} icon={MessageSquare} tone="tone-violet" />
        <Metric label="Last 60 minutes" value={data?.totals.recentCommentsLastHour} icon={TrendingUp} tone="tone-teal" />
        <Metric label="Unique authors" value={data?.totals.uniqueAuthors} icon={Users} tone="tone-blue" />
        <Metric label="Detected contacts" value={data?.totals.leads} icon={UserRound} tone="tone-amber" />
      </div>
      <div className="analytics-details">
        <div className="analytics-chart-card">
          <div className="analytics-card-title"><strong>Comment activity</strong><span>Last 60 minutes</span></div>
          <div className="analytics-bars" role="img" aria-label="Comment activity per minute for the last 60 minutes">
            {chartPoints.map((point) => (
              <span key={point.timestamp} title={`${new Date(point.timestamp).toLocaleTimeString()} · ${point.count} comments`} style={{ height: `${Math.max(3, (point.count / maximum) * 100)}%` }} />
            ))}
          </div>
        </div>
        <div className="analytics-list-card">
          <div className="analytics-card-title"><strong>Top keywords</strong><span>By matches</span></div>
          {data?.keywordCounts?.length ? data.keywordCounts.slice(0, 5).map((item) => (
            <div className="analytics-rank" key={item.keyword}><span>{item.keyword}</span><strong>{item.count}</strong></div>
          )) : <p className="analytics-empty">No keyword matches yet.</p>}
        </div>
        <div className="analytics-list-card">
          <div className="analytics-card-title"><strong>Most active</strong><span>Authors</span></div>
          {data?.topAuthors?.length ? data.topAuthors.slice(0, 5).map((item) => (
            <div className="analytics-rank" key={item.username}><span>@{item.username}</span><strong>{item.count}</strong></div>
          )) : <p className="analytics-empty">No authors yet.</p>}
        </div>
      </div>
      <p className="analytics-footnote">Descriptive analytics calculated from collected comments. These metrics are not AI-generated sentiment or identity assessments.</p>
    </section>
  );
}
