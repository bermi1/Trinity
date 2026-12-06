import { useState, useRef, useEffect } from 'react';
import { portalLogin } from '../api';
import { Backdrop, Sign, Flags, TrinityCredit } from '../brand';

// Sign-in for CRDB staff. Accounts are made by TMS (no sign-up). Server messages such as "Too many tries"
// are shown as they come.
export default function Login({ onIn, note = '' }) {
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const userRef = useRef(null), passRef = useRef(null);
  useEffect(() => { userRef.current && userRef.current.focus(); }, []);

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    if (!user.trim()) { setErr('Enter your username'); userRef.current.focus(); return; }
    if (!pass) { setErr('Enter your password'); passRef.current.focus(); return; }
    setBusy(true); setErr('');
    const r = await portalLogin(user.trim(), pass);
    setBusy(false);
    if (!r || r.error) { setErr((r && r.error) || 'Could not sign in · try again'); setPass(''); passRef.current && passRef.current.focus(); return; }
    onIn(r);
  };

  return (
    <Backdrop kind="green" className="pt-login-page">
      <main className="pt-login">
        <div className="pt-login-card">
          <div className="pt-login-sky">
            <Sign width={330} />
          </div>
          <form className="pt-login-form" onSubmit={submit} noValidate aria-describedby={err ? 'pt-login-err' : undefined}>
            <p className="inv-eyebrow">CRDB Bank · Event portal</p>
            <h1 className="inv-display pt-login-title">Welcome back</h1>
            <p className="pt-login-lead">Sign in to follow invitations, confirmations and check-ins as they happen.</p>
            {note && !err && <p className="pt-login-note" role="status">{note}</p>}
            <label className="pt-field">
              <span>Username</span>
              <input ref={userRef} name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" value={user}
                onChange={e => { setUser(e.target.value); setErr(''); }} aria-invalid={!!err && !user.trim()} />
            </label>
            <label className="pt-field">
              <span>Password</span>
              <span className="pt-pass">
                <input ref={passRef} name="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={pass}
                  onChange={e => { setPass(e.target.value); setErr(''); }} aria-invalid={!!err && !!user.trim()} />
                <button type="button" className="pt-pass-toggle" onClick={() => setShow(v => !v)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>
            {err && <p id="pt-login-err" className="pt-login-err" role="alert">{err}</p>}
            <button type="submit" className="inv-btn inv-btn-primary pt-login-btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            <p className="pt-login-help">No account or forgot your password? Ask your Trinity Mark Solutions event contact.</p>
          </form>
        </div>
        <Flags size={34} className="pt-login-flags" />
        <TrinityCredit light />
      </main>
    </Backdrop>
  );
}
