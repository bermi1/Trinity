// Re-entry check for ushers, no sign-in: /crdb-bmc-2026/recheck?k=<key>. Scan a pass (or type a name) to see
// if the guest is already inside. Checks nobody in. The key is checked by the server (inv_recheck).
import { useCallback, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { EVENT } from '../api';
import Camera from './Camera';
import { ScanResult, beep, unlockAudio } from './Scanner';
import { resultView, makeRepeatGuard, cleanCode } from './scanlogic';
import { fmtTime } from './logic';

async function ask(key, code, q) {
  if (!supabase) return { result: 'error', error: 'Not connected' };
  try { const { data, error } = await supabase.rpc('inv_recheck', { p_event: EVENT, p_key: key, p_code: code || '', p_q: q || '' }); if (error) throw error; return data; }
  catch (e) { return { result: 'error', error: /Not allowed/.test(String(e.message || e)) ? 'This link is not valid · ask TMS for the re-entry link' : 'No connection · try again' }; }
}

export default function Recheck({ k }) {
  const [result, setResult] = useState(null), [busy, setBusy] = useState(false), [searching, setSearching] = useState(false);
  const guard = useRef(makeRepeatGuard(3000)), timer = useRef(0), busyRef = useRef(false);
  const show = useCallback(r => {
    clearTimeout(timer.current); setResult(r); beep(resultView(r, null).tone);
    timer.current = setTimeout(() => setResult(null), r.result === 'inside' ? 1500 : 3000);
  }, []);
  const onCode = useCallback(async raw => {
    if (busyRef.current || !guard.current(raw)) return;
    busyRef.current = true; setBusy(true);
    const r = await ask(k, cleanCode(raw));
    busyRef.current = false; setBusy(false); show(r);
  }, [k, show]);
  return (
    <div className="sc-page is-recheck" onClick={unlockAudio}>
      <header className="sc-top"><div className="sc-doorname"><b>RE-ENTRY CHECK</b><small>Scan only · shows who is inside · checks nobody in</small></div></header>
      <div className="sc-counter"><span>Green = already inside · let them in</span><span>Red = not checked in · send to the entrance</span></div>
      <Camera onCode={onCode} paused={busy || searching} />
      <footer className="sc-bottom">
        <button type="button" className="sc-search-btn" onClick={() => { unlockAudio(); setSearching(true); }}>Search by name</button>
      </footer>
      {searching ? <NameSearch k={k} onClose={() => setSearching(false)} /> : null}
      {result ? <ScanResult r={result} event={null} ms={result.result === 'inside' ? 1500 : 3000} onNext={() => { clearTimeout(timer.current); setResult(null); }} /> : null}
    </div>
  );
}

function NameSearch({ k, onClose }) {
  const [q, setQ] = useState(''), [list, setList] = useState([]), [msg, setMsg] = useState(''), seq = useRef(0);
  const run = async v => {
    setQ(v); const n = ++seq.current;
    if (v.trim().length < 3) { setList([]); setMsg(''); return; }
    const r = await ask(k, '', v);
    if (n !== seq.current) return;
    if (r.result === 'list') { setList(r.items || []); setMsg((r.items || []).length ? '' : 'No guest found with that name'); } else { setList([]); setMsg(r.error || 'Try again'); }
  };
  return (
    <div className="sc-sheet" role="dialog" aria-label="Search guest">
      <div className="sc-sheet-top">
        <input autoFocus type="search" value={q} onChange={e => run(e.target.value)} placeholder="Guest name (3 letters or more)" aria-label="Guest name" />
        <button type="button" className="sc-close" onClick={onClose}>Close</button>
      </div>
      <ul className="sc-results">
        {list.map((x, i) => (
          <li key={i} className={x.result === 'inside' ? 'rc-in' : 'rc-out'}><div>
            <b>{[x.title, x.full_name].filter(Boolean).join(' ')}</b>
            <span>{x.result === 'inside' ? '✓ INSIDE · checked in ' + fmtTime(x.at) : '× NOT CHECKED IN' + (x.rsvp !== 'yes' ? ' · not confirmed' : '')}{x.branch ? ' · ' + x.branch : ''}</span>
          </div></li>
        ))}
        {msg ? <li className="sc-muted">{msg}</li> : null}
      </ul>
    </div>
  );
}
