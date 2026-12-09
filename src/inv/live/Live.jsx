import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { EVENT } from '../api';
import { board, bumps, ago, pct, hourLabel } from './model';

const EVERY = 5000;
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

// Counts up smoothly to the new number so each check-in is seen on the screen.
function Count({ n }) {
  const [v, setV] = useState(n); const from = useRef(n);
  useEffect(() => {
    const a = from.current, t0 = performance.now(); let raf;
    const step = t => { const k = Math.min(1, (t - t0) / 900); setV(Math.round(a + (n - a) * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); else from.current = n; };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [n]);
  return <>{v.toLocaleString('en')}</>;
}

function Ring({ p }) {
  const r = 88, c = 2 * Math.PI * r;
  return (<svg className="lv-ring" viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r={r} className="lv-ring-bg" />
    <circle cx="100" cy="100" r={r} className="lv-ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} transform="rotate(-90 100 100)" />
  </svg>);
}

function Clock() {
  const [t, setT] = useState(new Date());
  useEffect(() => { const i = setInterval(() => setT(new Date()), 1000); return () => clearInterval(i); }, []);
  return <span className="lv-clock">{t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Dar_es_Salaam' })}</span>;
}

export default function Live() {
  const [data, setData] = useState(null); const [err, setErr] = useState(''); const [stale, setStale] = useState(false);
  const [pulse, setPulse] = useState({}); const last = useRef(null);
  const key = q.get('k') || '', kind = (q.get('pass') || 'conference').replace(/[^a-z]/g, '');
  useEffect(() => {
    let stop = false, timer;
    const load = async () => {
      try {
        if (!supabase) throw new Error('Not allowed');
        const { data: d, error } = await supabase.rpc('inv_live', { p_event: EVENT, p_key: key, p_kind: kind });
        if (error) throw error;
        if (stop) return;
        const b = bumps(last.current, d); last.current = d;
        setData(d); setErr(''); setStale(false);
        if (Object.keys(b).length) { setPulse(b); setTimeout(() => !stop && setPulse({}), 4000); }
      } catch (e) {
        if (stop) return;
        if (/not allowed/i.test(String((e && e.message) || e))) setErr('This screen link is not valid. Ask TMS for the live screen link.');
        else setStale(true);
      }
      if (!stop) timer = setTimeout(load, EVERY);
    };
    load();
    return () => { stop = true; clearTimeout(timer); };
  }, [key, kind]);

  if (err) return <main className="inv-page lv lv-msg"><img src="/inv/crdb/logo-white.png" alt="CRDB Bank" /><p>{err}</p></main>;
  if (!data) return <main className="inv-page lv lv-msg"><img src="/inv/crdb/logo-white.png" alt="CRDB Bank" /><p>Loading the live count…</p></main>;

  const { zones, other } = board(data), P = pct(data.in, data.confirmed);
  const hours = data.hours || [], maxH = Math.max(1, ...hours.map(h => h.n));
  const total = (data.bm && data.bm.confirmed) || 0;
  return (
    <main className="inv-page lv">
      <header className="lv-head">
        <img className="lv-logo" src="/inv/crdb/logo-white.png" alt="CRDB Bank" />
        <div className="lv-title"><h1>{data.title}</h1><p>{data.kind === 'conference' ? 'Main Hall' : data.kind.charAt(0).toUpperCase() + data.kind.slice(1)} · {data.venue}</p></div>
        <div className="lv-live"><span className={'lv-dot' + (stale ? ' is-stale' : '')} />{stale ? 'Reconnecting' : 'Live'}<Clock /></div>
      </header>

      <section className="lv-main">
        <div className="lv-hero">
          <div className="lv-big">
            <Ring p={P} />
            <div className="lv-big-n"><b><Count n={data.in} /></b><span>in the house</span></div>
          </div>
          <p className="lv-of">of <b>{data.confirmed}</b> confirmed · <b>{P}%</b> arrived</p>
          <div className="lv-tiles">
            <div className="lv-tile"><span>Branch managers</span><b><Count n={data.bm.in} /></b><small>of {total}</small><i style={{ width: pct(data.bm.in, total) + '%' }} /></div>
            <div className="lv-tile"><span>Executive leadership</span><b><Count n={data.leaders.in} /></b><small>of {data.leaders.confirmed}</small><i style={{ width: pct(data.leaders.in, data.leaders.confirmed) + '%' }} /></div>
          </div>
          {hours.length ? <div className="lv-hours" aria-label="Arrivals by hour">
            <span className="lv-cap">Arrivals by hour</span>
            <div className="lv-bars">{hours.map(h => <div key={h.h} className="lv-bar"><em>{h.n}</em><i style={{ height: Math.max(6, (h.n / maxH) * 100) + '%' }} /><small>{hourLabel(h.h)}</small></div>)}</div>
          </div> : null}
        </div>

        <div className="lv-zones">
          <h2>Zones in the house</h2>
          <div className="lv-grid">
            {zones.map((z, i) => (
              <div key={z.name} className={'lv-zone' + (pulse[z.name] ? ' is-bump' : '') + (i === 0 && z.in ? ' is-lead' : '')}>
                <span className="lv-rank">{i + 1}</span>
                <h3>{z.name}{z.name === 'Dar es Salaam' ? '' : ' Zone'}</h3>
                <div className="lv-zn"><b><Count n={z.in} /></b><small>/ {z.confirmed}</small>{pulse[z.name] ? <em className="lv-plus">+{pulse[z.name]}</em> : null}</div>
                <div className="lv-bar-h"><i style={{ width: z.p + '%' }} /></div>
                <p><b>{z.p}%</b> arrived · branch managers {z.bmIn}/{z.bmConfirmed}</p>
              </div>
            ))}
          </div>
          <div className="lv-grid lv-grid-2">
            {other.map(z => (
              <div key={z.name} className={'lv-zone lv-hq' + (pulse[z.name] ? ' is-bump' : '')}>
                <h3>{z.name}</h3>
                <div className="lv-zn"><b><Count n={z.in} /></b><small>/ {z.confirmed}</small>{pulse[z.name] ? <em className="lv-plus">+{pulse[z.name]}</em> : null}</div>
                <div className="lv-bar-h"><i style={{ width: z.p + '%' }} /></div>
                <p>{z.p}% arrived</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="lv-ticker">
        <span className="lv-cap">Just arrived</span>
        <div className="lv-feed">{(data.recent || []).length ? data.recent.slice(0, 8).map((r, i) => <span key={r.at + i}>+1 <b>{r.grp}{/zone|office|subsid|salaam/i.test(r.grp) ? '' : ' Zone'}</b> · {ago(r.at)}</span>) : <span>Doors open soon · the count starts with the first check-in</span>}</div>
        <span className="lv-brand">CRDB NI MIMI · One Team · One Ambition · One Future</span>
      </footer>
    </main>
  );
}
