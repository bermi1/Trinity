// The door scanner (/tms/events/scan): phone first, one hand. Pick the door once, point the camera at a pass,
// and the whole screen answers (green welcome, amber or red with the reason) with a sound and a buzz, then is
// ready for the next guest. Works offline from the passes downloaded before the doors open.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getEvent, listTickets, listScans, listGuests, scan, doorConfirm, checkInside, stats, tzDay, phoneKey } from '../api';
import { Sign } from '../brand';
import Camera from './Camera';
import { checkIn, syncQueue, readQueue, readCache, cacheTickets, cacheEvent, readSeen, resultView, makeRepeatGuard, deviceId, cleanCode, localInside, SK } from './scanlogic';
import { fmtTime, fmtPhone } from './logic';

// ——— Sound and buzz ———
let audio = null;
export function unlockAudio() { try { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; } }
export function beep(tone) {
  try {
    if (navigator.vibrate) navigator.vibrate(tone === 'ok' ? 80 : [180, 80, 180]);
    if (!audio) return;
    const notes = tone === 'ok' ? [[880, 0], [1320, 0.09]] : tone === 'warn' ? [[440, 0], [440, 0.2]] : [[220, 0], [180, 0.18]];
    notes.forEach(([f, t]) => {
      const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
      o.type = tone === 'ok' ? 'sine' : 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.18);
    });
  } catch (e) { /* silent is fine */ }
}

// The full-screen answer for one scan.
export function ScanResult({ r, event, onNext, ms = 2000 }) {
  const v = resultView(r, event);
  return (
    <button type="button" className={'sc-result is-' + v.tone} onClick={onNext} aria-live="assertive">
      <span className="sc-r-icon" aria-hidden="true">{v.tone === 'ok' ? '✓' : v.tone === 'warn' ? '!' : '×'}</span>
      <span className="sc-r-head">{v.head}</span>
      {v.name ? <span className="sc-r-name">{v.name}</span> : null}
      {v.sub ? <span className="sc-r-sub">{v.sub}</span> : null}
      {v.note ? <span className="sc-r-note">{v.note}</span> : null}
      {r && r.problem ? <span className="sc-r-note">Server: {r.problem}</span> : null}
      <span className="sc-r-next"><i style={{ animationDuration: ms + 'ms' }} />Tap for the next guest</span>
    </button>
  );
}

export const CHECK = 'check';
// The re-entry check has its own link (/crdb-bmc-2026/recheck) and its own colour; it is not one of the doors.
const RECHECK = { kind: CHECK, label: 'Re-entry', door: 'RE-ENTRY CHECK', sub: 'Scan only · checks nobody in' };
export const doorsOf = event => ((event && event.passes) || []).map(p => ({ kind: p.kind, label: p.label, door: p.label + ' entrance', sub: p.sub || p.venue || '' }));
const readDoor = () => { try { return localStorage.getItem(SK.door) || ''; } catch (e) { return ''; } };

export default function Scanner({ onExit, signedOut = false, onSignIn, recheck = false }) {
  const cached = readCache();
  const [event, setEvent] = useState(cached ? Object.assign({ title: '', passes: cached.event.passes }, cached.event) : null);
  const [door, setDoorState] = useState(() => recheck ? CHECK : (readDoor() === CHECK ? '' : readDoor())), [result, setResult] = useState(null), [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(typeof navigator === 'undefined' || navigator.onLine !== false), [queue, setQueue] = useState(() => readQueue().length);
  const [cache, setCache] = useState(cached), [st, setSt] = useState(null), [bump, setBump] = useState(0), [searching, setSearching] = useState(false), [msg, setMsg] = useState('');
  const guard = useRef(makeRepeatGuard(3000)), timer = useRef(0), busyRef = useRef(false);
  const doors = doorsOf(event), d = door === CHECK ? RECHECK : doors.find(x => x.kind === door);
  const setDoor = k => { if (recheck) return; unlockAudio(); setDoorState(k); try { if (k) localStorage.setItem(SK.door, k); else localStorage.removeItem(SK.door); } catch (e) { /* this session only */ } };

  // Passes for offline use: downloaded on open and every 5 minutes while online.
  const download = useCallback(async (say) => {
    const [e, t, s, g] = await Promise.all([getEvent(), listTickets(), listScans(), listGuests()]);
    if (e && !e.error) { setEvent(e); cacheEvent(e); }
    if (!e || e.error || t.error || s.error) { if (say) setMsg('Could not download the passes · ' + ((t && t.error) || (e && e.error) || 'no connection')); return; }
    const phones = {}; if (g && !g.error) g.forEach(x => { phones[x.id] = x.phone; });
    setCache(cacheTickets(t, s, e, phones));
    if (say) setMsg('Passes downloaded · ' + t.length + ' passes');
  }, []);
  const refreshStats = useCallback(async () => { const x = await stats(); if (x && !x.error) { setSt(x); setBump(0); setOnline(true); } }, []);
  const sync = useCallback(async () => {
    if (!readQueue().length) return;
    const r = await syncQueue(scan);
    setQueue(r.left);
    if (r.sent) { setOnline(true); refreshStats(); }
  }, [refreshStats]);
  useEffect(() => {
    const t0 = setTimeout(() => { if (!signedOut) { download(false); refreshStats(); sync(); } }, 0);
    const a = setInterval(() => { if (!signedOut && navigator.onLine !== false) download(false); }, 5 * 60000);
    const b = setInterval(() => { if (signedOut) return; if (navigator.onLine !== false) sync(); refreshStats(); }, 12000);
    const on = () => { setOnline(true); if (!signedOut) { sync(); refreshStats(); } }, off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { clearTimeout(t0); clearInterval(a); clearInterval(b); window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [download, refreshStats, sync, signedOut]);
  // Keep the screen awake while scanning.
  useEffect(() => {
    let lock = null;
    const get = async () => { try { if (navigator.wakeLock && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); } catch (e) { lock = null; } };
    get(); document.addEventListener('visibilitychange', get);
    return () => { document.removeEventListener('visibilitychange', get); if (lock) lock.release().catch(() => {}); };
  }, []);

  const show = useCallback(r => {
    clearTimeout(timer.current);
    setResult(r); beep(resultView(r, event).tone);
    timer.current = setTimeout(() => setResult(null), r.result === 'ok' ? 1000 : 3000);
  }, [event]);
  const handle = useCallback(async (raw, manual = false, confirm = false) => {
    if (busyRef.current || !door) return;
    if (!manual && !guard.current(raw)) return;
    busyRef.current = true; setBusy(true);
    const dd = doorsOf(event).find(x => x.kind === door);
    if (door === CHECK) {
      const code = cleanCode(raw), on = navigator.onLine !== false && !signedOut;
      let r = on ? await Promise.race([checkInside(code, deviceId(dd ? dd.door : door)), new Promise(res => setTimeout(() => res({ error: 'timeout' }), 5000))]) : null;
      if (!r || !r.result) r = localInside(code, readCache());
      busyRef.current = false; setBusy(false);
      show(r);
      return;
    }
    const r = await checkIn(raw, door, deviceId(dd ? dd.door : door), { scan: confirm ? (c, k, a, dv) => doorConfirm(c, k, dv) : scan, online: navigator.onLine !== false && !signedOut });
    // Confirmed at the door: this phone's copy now knows the guest has passes.
    if (confirm && r.result === 'ok' && !r.offline) {
      const c = readCache(), t = c && c.tickets.find(x => x.code === cleanCode(raw));
      if (t) { c.tickets.forEach(x => { if (x.guest_id === t.guest_id) x.rsvp = 'yes'; }); try { localStorage.setItem(SK.cache, JSON.stringify(c)); } catch (e) { /* storage full */ } setCache(c); }
    }
    busyRef.current = false; setBusy(false);
    if (r.offline) setOnline(false); else if (r.result && r.result !== 'error') setOnline(true);
    setQueue(readQueue().length);
    if (r.result === 'ok' && !r.offline) setBump(b => b + 1);
    show(r);
  }, [door, event, show, signedOut]);
  // Demo only (no database): lets a test or a screenshot drive the scanner without a camera.
  useEffect(() => { if (!supabase) { window.__ecScan = c => handle(c, true); window.__ecShow = show; } return () => { delete window.__ecScan; delete window.__ecShow; }; }, [handle, show]);

  // Checked in today for this door's pass: the server's count, plus scans this phone made since.
  const today = tzDay();
  const queuedToday = useMemo(() => readQueue().filter(q => q.kind === door && tzDay(new Date(q.at)) === today).length, [queue, door, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const server = st ? ((st.scans || []).find(x => x.kind === door && String(x.day).slice(0, 10) === today) || { n: 0 }).n : null;
  const seenToday = useMemo(() => { const s = readSeen()[today] || {}; return cache ? cache.tickets.filter(t => t.kind === door && s[t.code]).length : 0; }, [cache, door, today, queue, result]); // eslint-disable-line react-hooks/exhaustive-deps
  const inToday = server == null ? seenToday : server + bump + queuedToday;
  const ofN = st && st.tickets ? (st.tickets[door] || 0) : cache ? cache.tickets.filter(t => t.kind === door && t.rsvp === 'yes').length : 0;

  if (!door || !d) {
    return (
      <div className="sc-page">
        <div className="sc-pick">
          <Sign width={200} swing={false} />
          <small>TMS door scanner</small>
          <h1>Which door are you at?</h1>
          {!doors.length ? <p className="sc-muted">{msg || 'Loading the event…'}</p> : null}
          {doors.map(x => <button key={x.kind} type="button" className="sc-door" onClick={() => setDoor(x.kind)}><b>{x.door}</b><span>{x.sub}</span></button>)}
          <button type="button" className="sc-linkbtn" onClick={onExit}>{signedOut ? 'Sign in' : '‹ Back to Event Control'}</button>
        </div>
      </div>
    );
  }
  return (
    <div className={'sc-page' + (door === CHECK ? ' is-recheck' : '')}>
      <header className="sc-top">
        <button type="button" className="sc-back" onClick={onExit} aria-label="Back to Event Control">‹</button>
        {recheck ? <div className="sc-doorname"><b>{d.door}</b><small>Scan only · shows who is inside · checks nobody in</small></div> : <button type="button" className="sc-doorname" onClick={() => setDoor('')}><b>{d.door}</b><small>tap to change door</small></button>}
        <span className={'sc-net' + (online ? ' is-on' : ' is-off')}>{online ? 'Online' : 'Offline'}</span>
      </header>
      {!online || queue ? <div className={'sc-sync' + (online ? '' : ' is-off')} role="status">{online ? 'Online · sending ' + queue + ' waiting scans…' : 'Offline · ' + queue + ' waiting to sync'}</div> : null}
      {event && event.rehearsal ? <div className="ec-rehearsal is-scan"><b>Rehearsal</b>: scans accepted on any day · turn off before the doors open</div> : null}
      {signedOut ? <div className="sc-warn">Signed out · scanning from the downloaded passes. <button type="button" className="sc-linkbtn" onClick={onSignIn}>Sign in</button> to send {queue} waiting scans.</div> : null}
      {door === CHECK
        ? <div className="sc-counter"><span>Re-entry check</span><b>Scan</b><span>Green = already inside · Red = not checked in · nobody is checked in here</span></div>
        : <div className="sc-counter"><span>Checked in today</span><b>{inToday}</b><span>of {ofN} confirmed for this pass</span></div>}
      <Camera onCode={handle} paused={busy || searching} />
      <footer className="sc-bottom">
        <button type="button" className="sc-search-btn" onClick={() => { unlockAudio(); setSearching(true); }}>Search name or phone</button>
        <p className="sc-muted">
          {cache ? 'Offline copy: ' + cache.tickets.length + ' passes · ' + fmtTime(cache.at) : 'Passes not downloaded yet'}
          {' · '}<button type="button" className="sc-linkbtn" onClick={() => download(true)}>Download now</button>
        </p>
        {msg ? <p className="sc-muted" role="status">{msg}</p> : null}
      </footer>
      {searching ? <Search cache={cache} door={door} doors={doors} onClose={() => setSearching(false)} check={door === CHECK} online={online && !signedOut} onPick={(code, confirm) => { setSearching(false); handle(code, true, confirm); }} /> : null}
      {result ? <ScanResult r={result} event={event} ms={result.result === 'ok' ? 1000 : 3000} onNext={() => { clearTimeout(timer.current); setResult(null); }} /> : null}
    </div>
  );
}

// For a guest without their phone: find them by name or phone in the downloaded passes and check them in.
export function searchTickets(tickets, q, door) {
  const t = q.trim().toLowerCase(), qd = t.replace(/\D/g, '');
  if (t.length < 2) return [];
  return tickets.filter(x => (qd.length >= 3 && String(x.phone || '').replace(/\D/g, '').includes(qd.length >= 9 ? phoneKey(qd) : qd)) || [x.title, x.full_name, x.branch].join(' ').toLowerCase().includes(t))
    .sort((a, b) => (a.kind === door ? 0 : 1) - (b.kind === door ? 0 : 1) || String(a.full_name).localeCompare(String(b.full_name))).slice(0, 30);
}
function Search({ cache, door, doors, check, online, onClose, onPick }) {
  const [q, setQ] = useState(''), [pick, setPick] = useState(null);
  const list = useMemo(() => searchTickets(cache ? cache.tickets : [], q, door), [cache, q, door]);
  const label = k => (doors.find(x => x.kind === k) || {}).label || k;
  return (
    <div className="sc-sheet" role="dialog" aria-label="Search guest">
      <div className="sc-sheet-top">
        <input autoFocus type="search" value={q} onChange={e => { setQ(e.target.value); setPick(null); }} placeholder="Name or phone number" aria-label="Name or phone number" />
        <button type="button" className="sc-close" onClick={onClose}>Close</button>
      </div>
      {!cache ? <p className="sc-muted">Passes not downloaded on this phone yet · tap “Download now”.</p> : null}
      {pick ? (
        <div className="sc-confirm">
          <p>{check ? 'Re-entry check' : 'Check in'}</p>
          <b>{[pick.title, pick.full_name].filter(Boolean).join(' ')}</b>
          <span>{[pick.branch, label(pick.kind) + ' pass', pick.rsvp === 'yes' ? '' : 'not confirmed'].filter(Boolean).join(' · ')}</span>
          {check
            ? <button type="button" className="sc-big is-ok" onClick={() => onPick(pick.code)}>Is this guest inside?</button>
            : pick.rsvp === 'yes'
            ? <button type="button" className="sc-big is-ok" onClick={() => onPick(pick.code)}>Check in now</button>
            : online
              ? <button type="button" className="sc-big is-ok" onClick={() => onPick(pick.code, true)}>Confirm and check in</button>
              : <p className="sc-muted">Not confirmed · confirming needs the internet. Connect, then try again.</p>}
          <button type="button" className="sc-linkbtn" onClick={() => setPick(null)}>Back to the list</button>
        </div>
      ) : (
        <ul className="sc-results">
          {list.map(x => (
            <li key={x.code}><button type="button" onClick={() => setPick(x)}>
              <b>{[x.title, x.full_name].filter(Boolean).join(' ')}</b>
              <span>{[x.branch, x.phone ? fmtPhone(x.phone) : '', label(x.kind)].filter(Boolean).join(' · ')}{x.rsvp !== 'yes' ? ' · not confirmed' : ''}</span>
            </button></li>
          ))}
          {q.trim().length >= 2 && !list.length ? <li className="sc-muted">No guest found with that name or phone. Send them to the desk.</li> : null}
        </ul>
      )}
    </div>
  );
}
