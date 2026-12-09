import { useState, useMemo, useEffect } from 'react';
import { filterGuests, sortGuests, options, rsvpText, passShort, dayLabel, tzTime, n0, fullRows, eventDays, fileName } from './model';
import { passColor } from './charts';
import { listPdf, saveXlsx } from './exports';

const PAGE = 50;
const STATUSES = [['all', 'All'], ['yes', 'Confirmed'], ['no', 'Declined'], ['pending', 'No answer'], ['in', 'Checked in'], ['out', 'Not checked in']];

// Phones get cards instead of a table (decided in JS so only one of the two is in the page).
function useNarrow(px = 760) {
  const get = () => (typeof window !== 'undefined' ? window.innerWidth < px : false);
  const [n, setN] = useState(get);
  useEffect(() => { const f = () => setN(get()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); });
  return n;
}

export default function Guests({ event, guests }) {
  const [f, setF] = useState({ q: '', status: 'all', kind: '', day: '', branch: '', zone: '' });
  const [sort, setSort] = useState({ key: 'name', dir: 1 });
  const [page, setPage] = useState(0);
  const narrow = useNarrow();
  const set = patch => { setF(x => ({ ...x, ...patch })); setPage(0); };

  const branches = useMemo(() => options(guests, 'branch'), [guests]);
  const zones = useMemo(() => options(guests, 'zone'), [guests]);
  const passes = event.passes || [];
  const days = f.kind ? ((passes.find(p => p.kind === f.kind) || {}).days || []) : eventDays(event);
  const list = useMemo(() => sortGuests(filterGuests(guests, f), sort.key, sort.dir), [guests, f, sort]);
  const counts = useMemo(() => Object.fromEntries(STATUSES.map(([k]) => [k, filterGuests(guests, { ...f, status: k }).length])), [guests, f]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), p = Math.min(page, pages - 1);
  const shown = list.slice(p * PAGE, p * PAGE + PAGE);
  const by = key => setSort(s => ({ key, dir: s.key === key ? -s.dir : 1 }));
  const clear = () => { setF({ q: '', status: 'all', kind: '', day: '', branch: '', zone: '' }); setPage(0); };
  const filtered = f.q || f.status !== 'all' || f.kind || f.day || f.branch || f.zone;

  return (
    <section aria-labelledby="pt-gl" className="pt-guests">
      <h2 id="pt-gl" className="pt-sr">Guest list</h2>
      <div className="inv-card pt-tools">
        <label className="pt-search">
          <span className="pt-sr">Search guests</span>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <input type="search" placeholder="Search name, branch, phone or email" value={f.q} onChange={e => set({ q: e.target.value })} />
        </label>
        <div className="pt-chips pt-statusbar" role="group" aria-label="Show">
          {STATUSES.map(([k, l]) => (
            <button key={k} className={'pt-chip' + (f.status === k ? ' is-on' : '')} aria-pressed={f.status === k} onClick={() => set({ status: k })}>
              {l} <span className="pt-chip-n">{n0(counts[k])}</span>
            </button>
          ))}
        </div>
        <div className="pt-selects">
          {passes.length > 1 && (
            <label className="pt-select"><span>Pass</span>
              <select value={f.kind} onChange={e => set({ kind: e.target.value, day: '' })}>
                <option value="">All passes</option>
                {passes.map(x => <option key={x.kind} value={x.kind}>{x.label}</option>)}
              </select>
            </label>
          )}
          {days.length > 0 && (
            <label className="pt-select"><span>Check-in day</span>
              <select value={f.day} onChange={e => set({ day: e.target.value })}>
                <option value="">Any day</option>
                {days.map(d => <option key={d} value={d}>{dayLabel(d)}</option>)}
              </select>
            </label>
          )}
          {branches.length > 1 && (
            <label className="pt-select"><span>Branch</span>
              <select value={f.branch} onChange={e => set({ branch: e.target.value })}>
                <option value="">All branches</option>
                {branches.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>
          )}
          {zones.length > 1 && (
            <label className="pt-select"><span>Zone</span>
              <select value={f.zone} onChange={e => set({ zone: e.target.value })}>
                <option value="">All zones</option>
                {zones.map(z => <option key={z} value={z}>{z}</option>)}
              </select>
            </label>
          )}
        </div>
      </div>

      <div className="pt-list-head">
        <p className="pt-count" aria-live="polite"><b>{n0(list.length)}</b> {list.length === 1 ? 'guest' : 'guests'}{filtered ? ' match' : ''}{filtered && <button className="pt-link" onClick={clear}>Clear filters</button>}</p>
        {list.length > 0 && <button className="inv-btn inv-btn-ghost pt-btn-sm" onClick={() => listPdf(event, fullRows(event, list), filtered ? 'guests-selection' : 'guests', filtered ? 'Guest list (selection)' : 'Full guest list')}>Download this list (PDF)</button>}
        {list.length > 0 && <button className="inv-btn inv-btn-ghost pt-btn-sm" onClick={() => saveXlsx(fullRows(event, list), fileName(event, filtered ? 'guests-selection' : 'guests', 'xlsx'))}>Download this list (Excel)</button>}
      </div>

      {!guests.length ? (
        <div className="inv-card pt-empty"><h3 className="inv-display">No guests yet</h3><p>The guest list appears here as soon as Trinity Mark Solutions loads it.</p></div>
      ) : !list.length ? (
        <div className="inv-card pt-empty"><h3 className="inv-display">No guest matches</h3><p>Try another spelling, or clear the filters.</p><button className="inv-btn inv-btn-ghost" onClick={clear}>Clear filters</button></div>
      ) : narrow ? (
        <ul className="pt-cards">{shown.map(g => <GuestCard key={g.id} g={g} event={event} />)}</ul>
      ) : (
        <div className="inv-card pt-table-wrap">
          <table className="pt-table">
            <thead>
              <tr>
                <Th k="name" sort={sort} by={by}>Guest</Th>
                <Th k="branch" sort={sort} by={by}>Branch</Th>
                <th scope="col">Contact</th>
                <Th k="rsvp" sort={sort} by={by}>Answer</Th>
                <th scope="col">Invitation</th>
                <Th k="checkin" sort={sort} by={by}>Check-in</Th>
              </tr>
            </thead>
            <tbody>
              {shown.map(g => (
                <tr key={g.id}>
                  <td><b className="pt-g-name">{g.full_name}</b>{g.title && <span className="pt-g-sub">{g.title}</span>}</td>
                  <td>{g.branch || '–'}{g.zone && <span className="pt-g-sub">{g.zone}</span>}</td>
                  <td className="pt-g-contact">{g.phone && <span>{g.phone}</span>}{g.email && <span className="pt-g-sub">{g.email}</span>}</td>
                  <td><Answer g={g} /></td>
                  <td><Reach g={g} /></td>
                  <td><Scans g={g} event={event} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="pt-pager" aria-label="Pages">
          <button className="inv-btn inv-btn-ghost pt-btn-sm" disabled={p === 0} onClick={() => setPage(p - 1)}>← Previous</button>
          <span>Page {p + 1} of {pages} · {n0(p * PAGE + 1)}–{n0(Math.min(list.length, (p + 1) * PAGE))}</span>
          <button className="inv-btn inv-btn-ghost pt-btn-sm" disabled={p >= pages - 1} onClick={() => setPage(p + 1)}>Next →</button>
        </nav>
      )}
    </section>
  );
}

function Th({ k, sort, by, children }) {
  const on = sort.key === k;
  return (
    <th scope="col" aria-sort={on ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
      <button className={'pt-th' + (on ? ' is-on' : '')} onClick={() => by(k)}>{children}<span aria-hidden="true">{on ? (sort.dir > 0 ? ' ▲' : ' ▼') : ' ↕'}</span></button>
    </th>
  );
}

function Answer({ g }) {
  const r = g.rsvp || 'pending';
  return <span className={'pt-status is-' + r}>{rsvpText(r)}</span>;
}
function Reach({ g }) {
  const sms = { sent: 'SMS sent', delivered: 'SMS delivered', failed: 'SMS failed', queued: 'SMS sending' }[g.sms];
  return (
    <span className="pt-reach">
      {sms && <span className={'pt-tag' + (g.sms === 'failed' ? ' is-bad' : '')}>{sms}</span>}
      {g.email_status === 'sent' && <span className="pt-tag">Email sent</span>}
      {g.email_status === 'bounced' && <span className="pt-tag is-bad">Email bounced</span>}
      {g.opened && <span className="pt-tag is-good">Opened</span>}
      {!sms && !g.email_status?.match(/sent|bounced/) && !g.opened && <span className="pt-g-sub">Not sent yet</span>}
    </span>
  );
}
function Scans({ g, event }) {
  if (!(g.scans || []).length) return <span className="pt-g-sub">{g.rsvp === 'yes' ? 'Not yet' : '–'}</span>;
  return (
    <span className="pt-scans">
      {g.scans.map(s => (
        <span key={s.kind + s.day} className="pt-scan" style={{ '--c': passColor(event, s.kind) }}>
          <b>{passShort(event, s.kind)}</b> {dayLabel(s.day)}{s.at ? ' · ' + tzTime(s.at) : ''}
        </span>
      ))}
    </span>
  );
}

function GuestCard({ g, event }) {
  return (
    <li className="inv-card pt-gcard">
      <div className="pt-gcard-top">
        <div><b className="pt-g-name">{g.full_name}</b>{(g.title || g.branch) && <span className="pt-g-sub">{[g.title, g.branch].filter(Boolean).join(' · ')}</span>}</div>
        <Answer g={g} />
      </div>
      {(g.phone || g.email) && <p className="pt-gcard-contact">{g.phone && <a href={'tel:' + g.phone.replace(/\s/g, '')}>{g.phone}</a>}{g.email && <span>{g.email}</span>}</p>}
      <div className="pt-gcard-foot"><Reach g={g} />{(g.rsvp === 'yes' || (g.scans || []).length > 0) && <Scans g={g} event={event} />}</div>
    </li>
  );
}
