import { useState } from 'react';
import { fullRows, confirmedRows, noAnswerRows, checkinRows, fileName, dayLabel, n0, checkins } from './model';
import { saveXlsx, checkinPdf } from './exports';
import { Plank } from './charts';

// Excel downloads of the guest list (and a printable PDF of a check-in list), built from the figures on screen.
export default function Downloads({ event, guests }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  // Every pass and day of the event (plus rehearsal days that have scans).
  const scansAgg = [];
  guests.forEach(g => (g.scans || []).forEach(s => { const x = scansAgg.find(y => y.kind === s.kind && y.day === s.day); if (x) x.n++; else scansAgg.push({ kind: s.kind, day: s.day, n: 1 }); }));
  const slots = checkins(event, { scans: scansAgg }, guests);
  const [slot, setSlot] = useState(0);
  const cur = slots[Math.min(slot, slots.length - 1)];

  const run = async (key, fn) => {
    setBusy(key); setErr('');
    try { await fn(); } catch (e) { setErr('Could not make the file · try again'); }
    setBusy('');
  };
  const yes = guests.filter(g => g.rsvp === 'yes').length, pending = guests.filter(g => (g.rsvp || 'pending') === 'pending').length;
  const items = [
    ['full', 'Full guest list', 'Everyone invited, with their answer, invitation status (SMS, email, opened) and check-ins.', guests.length, () => saveXlsx(fullRows(event, guests), fileName(event, 'guests'), 'Guest list')],
    ['yes', 'Confirmed guests', 'Guests who confirmed, with their passes and check-ins.', yes, () => saveXlsx(confirmedRows(event, guests), fileName(event, 'confirmed'), 'Confirmed')],
    ['pending', 'No answer yet', 'Guests who have not answered, to follow up.', pending, () => saveXlsx(noAnswerRows(event, guests), fileName(event, 'no-answer'), 'No answer')]
  ];

  return (
    <section className="pt-downloads" aria-labelledby="pt-dl">
      <Plank id="pt-dl">Downloads</Plank>
      <p className="pt-muted pt-dl-lead">Files are made from the latest figures on this page. Times are Tanzania time.</p>
      {err && <p className="pt-banner is-warn" role="alert">{err}</p>}
      <div className="pt-dl-grid">
        {items.map(([k, title, text, n, fn]) => (
          <div key={k} className="inv-card pt-dl">
            <div className="pt-dl-icon" aria-hidden="true">XLS</div>
            <h3>{title}</h3>
            <p>{text}</p>
            <p className="pt-dl-n"><b>{n0(n)}</b> {n === 1 ? 'guest' : 'guests'}</p>
            <button className="inv-btn inv-btn-primary" disabled={!!busy} onClick={() => run(k, fn)}>{busy === k ? 'Preparing…' : 'Download Excel'}</button>
          </div>
        ))}
        {cur && (
          <div className="inv-card pt-dl pt-dl-check">
            <div className="pt-dl-icon is-wood" aria-hidden="true">IN</div>
            <h3>Check-in list</h3>
            <p>Confirmed guests holding the pass, with the time each one was scanned in.</p>
            <label className="pt-select is-block"><span>Pass and day</span>
              <select value={Math.min(slot, slots.length - 1)} onChange={e => setSlot(+e.target.value)}>
                {slots.map((s, i) => <option key={s.kind + s.day} value={i}>{s.short} · {dayLabel(s.day)}{s.extra ? ' (rehearsal)' : ''}</option>)}
              </select>
            </label>
            <p className="pt-dl-n"><b>{n0(cur.n)}</b> of {n0(cur.of)} checked in</p>
            <div className="pt-dl-btns">
              <button className="inv-btn inv-btn-primary" disabled={!!busy} onClick={() => run('ci', () => saveXlsx(checkinRows(event, guests, cur.kind, cur.day), fileName(event, 'checkin', 'xlsx', cur.kind, cur.day), 'Check-in'))}>{busy === 'ci' ? 'Preparing…' : 'Excel'}</button>
              <button className="inv-btn inv-btn-ghost" disabled={!!busy} onClick={() => run('pdf', () => checkinPdf(event, checkinRows(event, guests, cur.kind, cur.day), cur.kind, cur.day, cur.label))}>{busy === 'pdf' ? 'Preparing…' : 'PDF'}</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
