// Staff sign in with their normal office account (as in the office app: first name or full email + password).
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Sign, Flags, TrinityCredit } from '../brand';

export const signInEmail = typed => { const t = String(typed || '').trim().toLowerCase(); return t.includes('@') ? t : t.replace(/[^a-z]/g, '') + '@trinitymark.co.tz'; };

export default function SignIn({ onIn, scan }) {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const submit = async e => {
    e.preventDefault();
    if (!email.trim() || !pw) { setErr('Enter your name (or email) and your password.'); return; }
    setBusy(true); setErr('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: signInEmail(email), password: pw });
      if (error) setErr(error.message === 'Invalid login credentials' ? 'Wrong name or password.' : /fetch|network/i.test(error.message) ? 'No connection · check the internet and try again' : error.message);
      else onIn(data.user);
    } catch (x) { setErr('No connection · check the internet and try again'); }
    setBusy(false);
  };
  return (
    <div className="ec-page ec-signin">
      <form className="ec-signin-card" onSubmit={submit}>
        <Sign width={220} swing={false} />
        <Flags size={26} />
        <h1>TMS Event Control</h1>
        <p className="ec-muted">{scan ? 'Door scanner · ' : ''}Sign in with your Trinity Mark office account.</p>
        <label className="ec-field"><span>Name or email</span><input autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="Your first name or email" /></label>
        <label className="ec-field"><span>Password</span><input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label>
        {err ? <p className="ec-err" role="alert">{err}</p> : null}
        <button type="submit" className="ec-btn is-primary is-big" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <TrinityCredit />
      </form>
    </div>
  );
}
