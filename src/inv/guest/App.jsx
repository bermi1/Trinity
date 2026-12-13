// The guest's personal invitation page (/i/<token>): the invitation, the answer, and then the guest's passes.
// The same link reopens on whatever the guest last answered.
import { useCallback, useEffect, useState } from 'react';
import { openInvite, answer } from '../api';
import { Backdrop, Sign, Flags, TrinityCredit } from '../brand';
import { supabase } from '../../lib/supabase';
import { seedDemoGuest } from './demoSeed';
import Invitation from './Invitation';
import Passes from './Passes';
import Declined from './Declined';
import Note from './Note';
import './guest.css';

export const tokenFromPath = (path = location.pathname) => decodeURIComponent(String(path).replace(/\/+$/, '').split('/').pop() || '');
const isOffline = msg => /connection|network|fetch/i.test(msg || '');
const isClosed = msg => /closed/i.test(msg || '');

// Which screen a reply from the server leads to.
function viewOf(r) {
  if (r.guest.rsvp === 'yes') return 'passes';
  if (r.guest.rsvp === 'no') return 'declined';
  return r.event && r.event.open === false ? 'closed' : 'invite';
}

// Opens the invitation and works out the first screen.
// Links of events that are over and archived (their guests are no longer in the module).
const ENDED = { '/bmc26/': 'CRDB Bank Branch Managers Conference 2026' };
const endedEvent = () => { const p = (typeof location !== 'undefined' && location.pathname) || ''; const k = Object.keys(ENDED).find(x => p.startsWith(x)); return k ? ENDED[k] : ''; };

async function opening(token) {
  if (endedEvent()) return { view: 'ended' };
  if (!token || token === 'i') return { view: 'invalid' };
  // A sample invitation at /i/demo, only when there is no database (preview and demos).
  if (token === 'demo' && !supabase) await seedDemoGuest();
  const r = await openInvite(token);
  if (!r || r.error || !r.guest) return { view: r && isOffline(r.error) ? 'offline' : 'invalid' };
  return { view: viewOf(r), data: r };
}

export default function App({ token = tokenFromPath() }) {
  const [s, setS] = useState({ view: 'loading' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let on = true;
    opening(token).then(x => { if (on) setS(x); });
    return () => { on = false; };
  }, [token, attempt]);
  const load = useCallback(() => { setS({ view: 'loading' }); setErr(''); setAttempt(n => n + 1); }, []);

  // Sends the guest's answer. yes: confirm; no: unable to attend (with an optional note).
  const respond = async (yes, note = '') => {
    if (busy) return;
    setBusy(true); setErr('');
    const r = await answer(token, yes, note);
    setBusy(false);
    if (!r || r.error || !r.guest) {
      const msg = r && r.error;
      if (isClosed(msg)) return setS(x => ({ view: x.data && x.data.guest.rsvp === 'no' ? 'declined' : 'closed', data: x.data && { ...x.data, event: { ...x.data.event, open: false } } }));
      return setErr(isOffline(msg) ? 'No connection · your answer was not sent. Check the internet and try again.' : 'We could not save your answer just now · please try again.');
    }
    setS({ view: viewOf(r), data: r, fresh: true });
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* old browsers */ }
  };

  const { view, data } = s;
  return (
    <Backdrop kind="savanna" className="g-page">
      <a className="g-skip" href="#g-main">Skip to content</a>
      <header className="g-top">
        <Sign width={360} className="g-sign" />
        <Flags size={30} className="g-flags" />
      </header>
      <main id="g-main" className={'g-main g-' + view} aria-busy={view === 'loading'}>
        {view === 'loading' && <Note busy title="Opening your invitation…" sub="Tunafungua mwaliko wako" />}
        {view === 'invalid' && <Note title="This invitation link is not valid" sub="Please check the link in your SMS or email and open it again. If it still does not open, contact the event team." />}
        {view === 'ended' && <Note title="This event has ended" sub={'Thank you for being part of the ' + endedEvent() + '. Asante.'} />}
        {view === 'offline' && <Note title="No connection" sub="We could not reach the invitation. Check the internet and try again." action={{ label: 'Try again', onClick: load }} />}
        {view === 'closed' && <Note title="Reservations are closed" sub={(data && data.event.title ? 'Answers for ' + data.event.title + ' are no longer being taken. ' : '') + 'Thank you for your interest · Asante.'} />}
        {view === 'invite' && <Invitation data={data} busy={busy} err={err} onAnswer={respond} />}
        {view === 'passes' && <Passes data={data} fresh={s.fresh} busy={busy} err={err} onDecline={note => respond(false, note)} />}
        {view === 'declined' && <Declined data={data} busy={busy} err={err} onChange={() => respond(true)} />}
      </main>
      <footer className="g-foot"><TrinityCredit /></footer>
    </Backdrop>
  );
}
