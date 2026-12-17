import React, { useState } from 'react';
import { Activity, Eye, EyeOff, ShieldCheck } from 'lucide-react';

export default function AuthScreen({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <div className="auth-orbit auth-orbit-one" />
      <div className="auth-orbit auth-orbit-two" />
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-mark"><Activity size={21} /></span>
          <div><strong>TIKSCOPE <span>AI</span></strong><small>CREATOR INTELLIGENCE PLATFORM</small></div>
        </div>
        <div className="auth-heading">
          <div className="auth-eyebrow"><ShieldCheck size={14} /> SECURE WORKSPACE</div>
          <h1>Welcome back.</h1>
          <p>Sign in to access your live intelligence workspace.</p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="auth-email">Email address</label>
          <input id="auth-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" required />
          <label htmlFor="auth-password">Password</label>
          <div className="auth-password">
            <input id="auth-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required />
            <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Authenticating…' : 'Sign in securely'}</button>
        </form>
        <div className="auth-foot"><span className="auth-pulse" /> Protected session · 8-hour expiry</div>
      </section>
      <p className="auth-caption">TIKSCOPE AI <span>·</span> LIVE SIGNAL. CLEAR INSIGHT.</p>
    </main>
  );
}
