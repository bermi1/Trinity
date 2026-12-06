// Downloads: the check-in list of each pass and day, and the full status list of every guest.
import { checkinRows, statusRows, fmtDay } from './logic';
import { downloadXlsx, stamp } from './files';

export default function Downloads({ event, guests, scans }) {
  const slots = [];
  (event.passes || []).forEach(p => (p.days || []).forEach(d => slots.push({ p, d, n: scans.filter(s => s.kind === p.kind && String(s.day).slice(0, 10) === d).length })));
  return (
    <div className="ec-stack">
      <section className="ec-card">
        <div className="ec-card-head"><h2>Check-in lists</h2></div>
        <p className="ec-muted ec-small">One Excel list per pass and day: who came in, in order, with the time and the door.</p>
        <ul className="ec-dl">
          {slots.map(({ p, d, n }) => (
            <li key={p.kind + d}>
              <div><b>{p.label}</b><small className="ec-muted ec-block">{fmtDay(d)} · {n} checked in</small></div>
              <button type="button" className="ec-btn" onClick={() => downloadXlsx(checkinRows(scans, guests, p.kind, d), 'checkin-' + p.kind + '-' + d + '.xlsx', p.label + ' ' + d)}>Download .xlsx</button>
            </li>
          ))}
        </ul>
      </section>
      <section className="ec-card">
        <div className="ec-card-head"><h2>Full status list</h2></div>
        <p className="ec-muted ec-small">Every guest ({guests.length}) with contact details, passes, answer, SMS and email status, personal link and check-in times per pass and day.</p>
        <button type="button" className="ec-btn is-primary" onClick={() => downloadXlsx(statusRows(guests, scans, event), 'guests-' + event.id + '-' + stamp() + '.xlsx', 'Guests')} disabled={!guests.length}>Download full list .xlsx</button>
      </section>
    </div>
  );
}
