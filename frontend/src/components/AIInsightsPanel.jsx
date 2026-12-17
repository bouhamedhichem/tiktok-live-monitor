import React, { useState } from 'react';
import { Sparkles, RefreshCw, AlertCircle } from 'lucide-react';
import { fetchJson } from '../services/api.js';

export default function AIInsightsPanel() {
  const [insights, setInsights] = useState('');
  const [generatedAt, setGeneratedAt] = useState('');
  const [model, setModel] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function generate() {
    setLoading(true);
    setError('');
    try {
      const result = await fetchJson('/api/ai/insights', { method: 'POST', body: '{}' });
      setInsights(result.insights);
      setGeneratedAt(result.generatedAt);
      setModel(result.model);
    } catch (requestError) {
      setError(requestError.message || 'AI insights are unavailable.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="ai-insights-panel">
      <div className="ai-insights-heading">
        <div className="ai-insights-title">
          <span className="ai-insights-icon"><Sparkles size={16} /></span>
          <div>
            <h2>Free analytics intelligence</h2>
            <p>Free rule-based recommendations from aggregate LIVE metrics</p>
          </div>
        </div>
        <button className="ai-insights-button" type="button" onClick={generate} disabled={loading}>
          {loading ? <RefreshCw size={14} className="is-spinning" /> : <Sparkles size={14} />}
          {loading ? 'Analyzing…' : insights ? 'Refresh insights' : 'Generate insights'}
        </button>
      </div>

      {error ? (
        <div className="ai-insights-error" role="alert"><AlertCircle size={14} />{error}</div>
      ) : insights ? (
        <div className="ai-insights-result">
          <p>{insights}</p>
          <span>{model} · {new Date(generatedAt).toLocaleString()}</span>
        </div>
      ) : (
        <p className="ai-insights-empty">Connect an authorized LIVE room and generate a free analytics summary. The server sends aggregate counts and keyword totals only—not raw comments, usernames, phone numbers or CRM notes.</p>
      )}
    </section>
  );
}
