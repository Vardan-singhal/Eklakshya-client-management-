'use client';

import { useMemo, useState } from 'react';
import {
  FaArrowRight,
  FaCheck,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaShieldAlt,
  FaUserShield,
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/ui/BrandLogo';

export function Splash({ message = 'Verifying your session…' }) {
  return (
    <div className="splash">
      <BrandLogo className="brand-logo-splash" priority />
      <div className="splash-title">Eklakshya Business Manager</div>
      <div className="splash-sub">{message}</div>
      <div className="splash-bar">
        <span />
      </div>
    </div>
  );
}

function strength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

const STRENGTH_LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'];

export default function Login() {
  const { login, register, setupRequired, authError, refresh } = useAuth();
  const mode = setupRequired ? 'setup' : 'login';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const score = useMemo(() => strength(password), [password]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (mode === 'setup') {
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirm) {
        setError('Passwords do not match.');
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === 'setup') await register(name, email, password);
      else await login(email, password);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <aside className="auth-panel">
        <div className="auth-brand">
          <BrandLogo className="brand-logo-auth" priority />
        </div>

        <div className="auth-hero">
          <h1>Your business data, private by design.</h1>
          <p>
            Clients, projects, payments, invoices and renewals for Eklakshya Solutions — protected behind your account
            and stored on the server, never in a shared browser.
          </p>
        </div>

        <ul className="auth-points">
          <li>
            <span className="ap-icon">
              <FaLock />
            </span>
            <div>
              <strong>Password protected</strong>
              <span>Passwords are salted and hashed; sessions use secure http-only cookies.</span>
            </div>
          </li>
          <li>
            <span className="ap-icon">
              <FaShieldAlt />
            </span>
            <div>
              <strong>Server-side storage</strong>
              <span>Records live in your private workspace, isolated per account.</span>
            </div>
          </li>
          <li>
            <span className="ap-icon">
              <FaUserShield />
            </span>
            <div>
              <strong>Owner controlled access</strong>
              <span>Only the account owner can add or remove team logins.</span>
            </div>
          </li>
        </ul>

        <div className="auth-foot">Eklakshya Solutions · Internal business management</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-card-head">
            <div className="eyebrow">{mode === 'setup' ? 'First-time setup' : 'Welcome back'}</div>
            <h2>{mode === 'setup' ? 'Create your owner account' : 'Sign in to your workspace'}</h2>
            <p>
              {mode === 'setup'
                ? 'This is the only account you can create without an invite. It becomes the owner of this workspace and comes pre-loaded with sample data you can clear anytime.'
                : 'Enter your credentials to unlock Eklakshya Business Manager.'}
            </p>
          </div>

          <form onSubmit={submit} className="auth-form" noValidate>
            {mode === 'setup' ? (
              <div>
                <label className="form-label" htmlFor="name">
                  Your name
                </label>
                <input
                  id="name"
                  className="bm-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Eklakshya Admin"
                  autoComplete="name"
                  required
                />
              </div>
            ) : null}

            <div>
              <label className="form-label" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                type="email"
                className="bm-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@eklakshyasolutions.in"
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label className="form-label" htmlFor="password">
                Password
              </label>
              <div className="pw-wrap">
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  className="bm-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'setup' ? 'Minimum 8 characters' : '••••••••'}
                  autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                  required
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)} aria-label="Toggle password visibility">
                  {showPw ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
              {mode === 'setup' && password ? (
                <div className="pw-meter">
                  <div className="pw-bars">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span key={i} className={i < score ? `on s${score}` : ''} />
                    ))}
                  </div>
                  <span className="pw-label">{STRENGTH_LABELS[score]}</span>
                </div>
              ) : null}
            </div>

            {mode === 'setup' ? (
              <div>
                <label className="form-label" htmlFor="confirm">
                  Confirm password
                </label>
                <input
                  id="confirm"
                  type={showPw ? 'text' : 'password'}
                  className="bm-input"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                />
              </div>
            ) : null}

            {error || authError ? <div className="auth-error" role="alert">{error || authError}</div> : null}
            {authError ? (
              <button type="button" className="btn btn-outline-soft w-100" onClick={refresh}>Retry connection</button>
            ) : null}

            <button type="submit" className="btn btn-gold btn-lg w-100" disabled={busy || Boolean(authError)}>
              {busy ? 'Please wait…' : mode === 'setup' ? 'Create account & open workspace' : 'Sign in'}
              <FaArrowRight />
            </button>

            {mode === 'setup' ? (
              <ul className="auth-checklist">
                <li className={password.length >= 8 ? 'done' : ''}>
                  <FaCheck /> At least 8 characters
                </li>
                <li className={/[A-Z]/.test(password) && /[a-z]/.test(password) ? 'done' : ''}>
                  <FaCheck /> Upper and lower case
                </li>
                <li className={/[0-9]/.test(password) ? 'done' : ''}>
                  <FaCheck /> A number
                </li>
              </ul>
            ) : (
              <div className="auth-note">
                <FaLock /> Protected workspace — data is fetched only after a successful sign-in.
              </div>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
