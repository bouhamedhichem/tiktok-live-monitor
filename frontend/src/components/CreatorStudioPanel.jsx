import React, { useEffect, useState } from 'react';
import { Clapperboard, Sparkles, LoaderCircle, AlertCircle, Clock3, Trash2, FolderOpen } from 'lucide-react';
import { fetchJson } from '../services/api.js';

const OBJECTIVES = [
  { value: 'grow_engagement', label: 'Grow engagement' },
  { value: 'educate', label: 'Educate the audience' },
  { value: 'promote_product', label: 'Promote a product' },
  { value: 'announce_live', label: 'Promote an upcoming LIVE' },
  { value: 'build_brand', label: 'Build creator brand' },
];

export default function CreatorStudioPanel() {
  const [topic, setTopic] = useState('');
  const [objective, setObjective] = useState('grow_engagement');
  const [duration, setDuration] = useState('30');
  const [footageSource, setFootageSource] = useState('original');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [brief, setBrief] = useState('');
  const [model, setModel] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchJson('/api/creator/briefs')
      .then((result) => { if (active) setHistory(result.briefs || []); })
      .catch((requestError) => { if (active) setError(requestError.message || 'Unable to load saved creator briefs.'); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, []);

  async function generate() {
    setLoading(true);
    setError('');
    try {
      const result = await fetchJson('/api/creator/brief', {
        method: 'POST',
        body: JSON.stringify({ topic, objective, duration: Number(duration), footageSource, rightsConfirmed }),
      });
      setBrief(result.brief);
      setModel(result.model);
      setHistory((current) => [{
        id: result.id,
        topic: topic.trim(),
        objective,
        duration: Number(duration),
        footageSource,
        brief: result.brief,
        model: result.model,
        createdAt: result.generatedAt,
      }, ...current].slice(0, 50));
    } catch (requestError) {
      setError(requestError.message || 'Unable to generate this creator brief.');
    } finally {
      setLoading(false);
    }
  }

  function openBrief(item) {
    setTopic(item.topic);
    setObjective(item.objective);
    setDuration(String(item.duration));
    setFootageSource(item.footageSource);
    setRightsConfirmed(false);
    setBrief(item.brief);
    setModel(item.model);
    setError('');
  }

  async function removeBrief(id) {
    try {
      await fetchJson(`/api/creator/briefs/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setHistory((current) => current.filter((item) => item.id !== id));
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete this saved brief.');
    }
  }

  return (
    <section className="creator-studio-panel">
      <div className="creator-studio-heading">
        <div className="creator-studio-title">
          <span className="creator-studio-icon"><Clapperboard size={16} /></span>
          <div>
            <h2>Creator Studio</h2>
            <p>Free original vertical-video plans, scripts and shot lists</p>
          </div>
        </div>
        <span className="creator-studio-format">9:16 · SHORT-FORM</span>
      </div>

      <div className="creator-studio-form">
        <label className="creator-studio-field creator-studio-topic">
          <span>Video idea or product context</span>
          <textarea
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Example: Show how a handmade order is packaged, from the first fold to the finished parcel…"
          />
          <small>{topic.length}/500 · Do not include private contact information.</small>
        </label>

        <div className="creator-studio-options">
          <label className="creator-studio-field">
            <span>Objective</span>
            <select value={objective} onChange={(event) => setObjective(event.target.value)}>
              {OBJECTIVES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="creator-studio-field">
            <span>Duration</span>
            <select value={duration} onChange={(event) => setDuration(event.target.value)}>
              {[15, 30, 45, 60].map((seconds) => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
            </select>
          </label>
          <label className="creator-studio-field">
            <span>Footage rights</span>
            <select value={footageSource} onChange={(event) => setFootageSource(event.target.value)}>
              <option value="original">My original footage</option>
              <option value="licensed">Licensed footage</option>
              <option value="public-domain">Public-domain footage</option>
            </select>
          </label>
        </div>

        <label className="creator-studio-rights">
          <input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} />
          <span>I have the necessary rights to use the footage and audio for this project.</span>
        </label>

        <button className="creator-studio-button" type="button" onClick={generate} disabled={loading || topic.trim().length < 10 || !rightsConfirmed}>
          {loading ? <LoaderCircle size={15} className="is-spinning" /> : <Sparkles size={15} />}
          {loading ? 'Creating your brief…' : 'Generate creator brief'}
        </button>
      </div>

      {error && <div className="creator-studio-error" role="alert"><AlertCircle size={14} />{error}</div>}
      {brief && (
        <div className="creator-studio-output">
          <div className="creator-studio-output-label">YOUR CREATIVE BRIEF</div>
          <pre>{brief}</pre>
          <span>{model} · Original concept · Rights-cleared media only</span>
        </div>
      )}

      <div className="creator-studio-history">
        <div className="creator-studio-history-heading">
          <span><FolderOpen size={15} /> Saved briefs</span>
          <small>{historyLoading ? 'Loading…' : `${history.length} saved`}</small>
        </div>
        {!historyLoading && history.length === 0 && <p className="creator-studio-history-empty">Your generated briefs will be saved here.</p>}
        {history.slice(0, 8).map((item) => (
          <div className="creator-studio-history-item" key={item.id}>
            <button className="creator-studio-history-open" type="button" onClick={() => openBrief(item)}>
              <strong>{item.topic}</strong>
              <small><Clock3 size={12} /> {new Date(item.createdAt).toLocaleString()} · {item.duration}s · {item.footageSource}</small>
            </button>
            <button className="creator-studio-history-delete" type="button" onClick={() => removeBrief(item.id)} aria-label="Delete saved brief">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <p className="creator-studio-footnote">This creates a plan, not a finished video or a copyright licence. Use only original, licensed or public-domain visuals and audio.</p>
    </section>
  );
}
