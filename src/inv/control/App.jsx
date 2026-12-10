// TMS Event Control: Trinity Mark staff run an invitation-only event here (guest list, SMS, email mail merge,
// figures, settings, downloads) and scan passes at the doors (/tms/events/scan).
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getEvent, listGuests, listScans, stats } from '../api';
import { Sign } from '../brand';
import SignIn from './SignIn';
import Overview from './Overview';
import Guests from './Guests';
import Sms from './Sms';
import Broadcast from './Broadcast';
import Email from './Email';
import Downloads from './Downloads';
import Scanner from './Scanner';
import Recheck from './Recheck';
import { readCache } from './scanlogic';
import { Note } from './ui';
import './control.css';

const TABS = [['overview', 'Overview'], ['guests', 'Guests'], ['sms', 'SMS'], ['broadcast', 'WhatsApp & Voice'], ['email', 'Email'], ['downloads', 'Downloads']];
export const isUsher = u => /^usher\d*@/i.test(String((u && u.email) || ''));
const isRecheck = () => /\/recheck\/?$/.test(location.pathname);
const isScanPath = () => /\/(scan|recheck)\/?$/.test(location.pathname) || location.hash === '#scan';
const tabFromHash = () => { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) ? h : 'overview'; };

export function RehearsalBanner({ event }) {
  if (!event || !event.rehearsal) return null;
  return <div className="ec-rehearsal" role="status"><b>Rehearsal</b>: scans accepted on any day · turn off before the doors open</div>;
}

export default function App() {
  // Demo (no database): no sign-in. Live: the office account must be signed in.
  const [user, setUser] = useState(supabase ? undefined : { email: 'demo' });
  const [scanView, setScanView] = useState(isScanPath), [wantSignIn, setWantSignIn] = useState(false);
  useEffect(() => {
    if (!supabase) return undefined;
    let live = true;
    supabase.auth.getSession().then(({ data }) => { if (live) setUser(data && data.session ? data.session.user : null); }).catch(() => { if (live) setUser(null); });
    const { data } = supabase.auth.onAuthStateChange((ev, s) => setUser(s ? s.user : null));
    return () => { live = false; data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => { const f = () => setScanView(isScanPath()); window.addEventListener('popstate', f); window.addEventListener('hashchange', f); return () => { window.removeEventListener('popstate', f); window.removeEventListener('hashchange', f); }; }, []);
  const go = scan => {
    const base = location.pathname.replace(/\/scan\/?$/, '');
    if (/^\/tms\/events/.test(location.pathname)) history.pushState(null, '', scan ? '/tms/events/scan' : '/tms/events');
    else if (/^\/crdb-bmc-2026\//.test(location.pathname)) history.pushState(null, '', scan ? '/crdb-bmc-2026/scan' : '/crdb-bmc-2026/control');
    else history.pushState(null, '', base + (scan ? '#scan' : ''));
    setScanView(scan);
  };
  const signOut = async () => { if (supabase) await supabase.auth.signOut().catch(() => {}); setUser(null); };

  // Re-entry link with its key: ushers check without signing in.
  const rk = isRecheck() ? new URLSearchParams(location.search).get('k') : '';
  if (rk) return <Recheck k={rk} />;
  if (user === undefined) return <div className="ec-page ec-center"><p className="ec-muted">Loading…</p></div>;
  // A door phone whose sign-in ran out without internet keeps scanning from its downloaded passes; the scans
  // wait in its queue until someone signs in again.
  if (!user && scanView && readCache() && !wantSignIn) return <Scanner recheck={isRecheck()} signedOut onSignIn={() => setWantSignIn(true)} onExit={() => setWantSignIn(true)} />;
  if (!user) return <SignIn onIn={u => { setWantSignIn(false); setUser(u); }} scan={scanView} />;
  // Usher accounts (usher@, usher2@ …) only scan at the doors: no guest list, SMS or settings. Leaving signs out.
  if (isUsher(user)) return <Scanner recheck={isRecheck()} onExit={signOut} />;
  if (scanView) return <Scanner recheck={isRecheck()} onExit={() => go(false)} />;
  return <Control onScanner={() => go(true)} onSignOut={signOut} user={user} />;
}

function Control({ onScanner, onSignOut, user }) {
  const [tab, setTabState] = useState(tabFromHash);
  const [event, setEvent] = useState(null), [guests, setGuests] = useState([]), [scans, setScans] = useState([]), [st, setSt] = useState(null);
  const [err, setErr] = useState(''), [selected, setSelected] = useState(() => new Set());
  const setTab = t => { setTabState(t); try { history.replaceState(null, '', location.pathname + '#' + t); } catch (e) { /* not in a browser */ } };
  const reload = useCallback(async () => {
    const [e, g, s, x] = await Promise.all([getEvent(), listGuests(), listScans(), stats()]);
    if (!e) { setErr('This account cannot open Event Control (TMS office accounts only).'); return; }
    const bad = [e, g, s, x].find(v => v && v.error);
    setErr(bad ? bad.error : '');
    if (!e.error) setEvent(e);
    if (!g.error) setGuests(g);
    if (!s.error) setScans(s);
    if (!x.error) setSt(x);
  }, []);
  useEffect(() => {
    const t0 = setTimeout(reload, 0);
    // Answers come in all the time: refresh while the page is open and visible.
    const t = setInterval(() => { if (document.visibilityState !== 'hidden') reload(); }, 30000);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [reload]);
  const props = { event, guests, scans, stats: st, reload, setEvent, selected, setSelected, setTab };

  return (
    <div className="ec-page">
      <header className="ec-top">
        <div className="ec-top-in">
          <Sign width={132} swing={false} className="ec-sign" />
          <div className="ec-brand">
            <small>TMS Event Control</small>
            <h1>{event ? event.title : 'Loading…'}</h1>
            <p>{event ? [event.client, event.dates, event.venue].filter(Boolean).join(' · ') : ''}</p>
          </div>
          <div className="ec-top-side">
            <div className="ec-top-actions">
              <button type="button" className="ec-btn is-scan" onClick={onScanner}>Open scanner</button>
              {supabase ? <button type="button" className="ec-btn is-quiet" onClick={onSignOut} title={user.email}>Sign out</button> : <span className="ec-demo" title="No database: data is kept in this browser">Demo data</span>}
            </div>
          </div>
        </div>
        <nav className="ec-tabs" role="tablist" aria-label="Sections">
          {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}{k === 'guests' && guests.length ? <em>{guests.length}</em> : null}</button>)}
        </nav>
      </header>
      <RehearsalBanner event={event} />
      <main className="ec-main">
        {err ? <Note tone="bad">{err}</Note> : null}
        {!event ? (err ? null : <p className="ec-muted">Loading…</p>) : (
          tab === 'overview' ? <Overview {...props} /> :
          tab === 'guests' ? <Guests {...props} /> :
          tab === 'sms' ? <Sms {...props} /> :
          tab === 'broadcast' ? <Broadcast {...props} /> :
          tab === 'email' ? <Email {...props} /> :
          <Downloads {...props} />
        )}
      </main>
      <footer className="ec-foot">Trinity Mark Solutions · TMS Event Control</footer>
    </div>
  );
}
