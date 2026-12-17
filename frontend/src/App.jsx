import React, { useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import ConnectionPanel from './components/ConnectionPanel.jsx';
import LiveFeed from './components/LiveFeed.jsx';
import LeadsTable from './components/LeadsTable.jsx';
import LiveAnalyticsPanel from './components/LiveAnalyticsPanel.jsx';
import AIInsightsPanel from './components/AIInsightsPanel.jsx';
import CreatorStudioPanel from './components/CreatorStudioPanel.jsx';
import { useSocket } from './hooks/useSocket.js';
import { clearAuthToken, fetchJson, getAuthToken, setAuthToken } from './services/api.js';

function Dashboard({ token, onLogout }) {
  const {
    state, comments, leads, logs, liveSince,
    connectRoom, pause, resume, disconnectRoom, updateKeywords, clearData, updateLead,
  } = useSocket(token);
  const actions = { connectRoom, pause, resume, disconnectRoom, updateKeywords, clearData };

  return (
    <div className="app-shell">
      <Header status={state.status} username={state.username} onLogout={onLogout} />
      <div className="app-body">
        <ConnectionPanel state={state} comments={comments} leads={leads} logs={logs} liveSince={liveSince} actions={actions} />
        <main className="main-content">
          <LiveAnalyticsPanel commentsVersion={comments.length} />
          <AIInsightsPanel />
          <CreatorStudioPanel />
          <div className="panes">
            <LiveFeed comments={comments} />
            <LeadsTable leads={leads} onUpdateLead={updateLead} />
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [authRequired, setAuthRequired] = useState(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [token, setToken] = useState('');
  const [startupError, setStartupError] = useState('');

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const config = await fetchJson('/api/auth/config');
        if (!active) return;
        setAuthRequired(Boolean(config.authenticationRequired));
        if (!config.authenticationRequired) {
          setAuthenticated(true);
          return;
        }
        const existingToken = getAuthToken();
        if (!existingToken) return;
        try {
          await fetchJson('/api/auth/me');
          if (active) {
            setToken(existingToken);
            setAuthenticated(true);
          }
        } catch {
          clearAuthToken();
        }
      } catch (error) {
        if (active) setStartupError(error.message || 'Unable to reach the backend.');
      }
    }
    initialize();
    return () => { active = false; };
  }, []);

  async function login(email, password) {
    const result = await fetchJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(result.token);
    setToken(result.token);
    setAuthenticated(true);
  }

  function logout() {
    clearAuthToken();
    setToken('');
    setAuthenticated(false);
  }

  if (startupError) {
    return <main className="auth-screen"><section className="auth-card"><h1>Backend unavailable</h1><p>{startupError}</p><button className="auth-submit" onClick={() => window.location.reload()}>Retry connection</button></section></main>;
  }
  if (authRequired === null) {
    return <main className="auth-screen"><div className="auth-loading"><span className="auth-pulse" /> Initializing secure workspace…</div></main>;
  }
  if (authRequired && !authenticated) return <AuthScreen onLogin={login} />;
  return <Dashboard token={token} onLogout={logout} />;
}
