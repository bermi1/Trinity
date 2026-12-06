// The guest said they cannot attend: a gracious note, and a way to change the answer while reservations are open.
import { guestName } from './format';
import { useHeading } from './useHeading';

export default function Declined({ data, busy, err, onChange }) {
  const h = useHeading();
  const ev = data.event, open = ev.open !== false;
  return (
    <section className="inv-card g-card g-declined">
      <div className="g-ribbon inv-wood"><span>Thank you</span><span aria-hidden="true">·</span><span lang="sw">Asante</span></div>
      <p className="g-karibu inv-display" lang="sw">Tutakukumbuka</p>
      <h1 ref={h} tabIndex={-1} className="g-hello">We will miss you, <span className="g-name">{guestName(data.guest)}</span></h1>
      <p className="g-lead">Thank you for letting us know that you are unable to attend {ev.title ? 'the ' + ev.title : 'the event'}. We hope to see you at the next CRDB gathering.</p>
      {open ? <div className="g-answer">
        <p className="g-hint">Plans changed? You can still join us.</p>
        {err && <p className="g-err" role="alert">{err}</p>}
        <button type="button" className="inv-btn inv-btn-primary g-btn-big g-btn-wide" disabled={busy} onClick={onChange}>
          <span className="g-btn-main">{busy ? 'Confirming…' : 'I can attend after all'}</span>
          <span className="g-btn-sub" lang="sw">Nitahudhuria</span>
        </button>
      </div> : <p className="g-hint">Reservations are now closed.</p>}
    </section>
  );
}
