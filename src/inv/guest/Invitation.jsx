// The invitation itself: the welcome, the event, each part of it, and the two answers.
import { useState } from 'react';
import { daysText, dateTile, guestName, roleLine, partsOf, placeLines } from './format';
import { useHeading } from './useHeading';
import DeclineForm from './DeclineForm';

export function Parts({ parts }) {
  return (
    <ul className="g-parts">
      {parts.map(p => {
        const tile = dateTile(p.days), place = placeLines(p);
        return (
          <li key={p.kind} className="g-part">
            {tile && <span className="g-tile inv-wood" aria-hidden="true"><b>{tile.top}</b><small>{tile.bottom}</small></span>}
            <span className="g-part-text">
              <strong className="g-part-label">{p.label}</strong>
              <span className="g-part-when">{[daysText(p.days), p.time].filter(Boolean).join(' · ')}</span>
              {place.map(l => <span key={l} className="g-part-where">{l}</span>)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Welcome({ data, h, kicker = 'Karibu', lead }) {
  const g = data.guest, role = roleLine(g);
  return (
    <div className="g-welcome">
      <p className="g-karibu inv-display" lang="sw">{kicker}</p>
      <h1 ref={h} tabIndex={-1} className="g-hello">Welcome, <span className="g-name">{guestName(g)}</span></h1>
      {role && <p className="g-role">{role}</p>}
      {lead && <p className="g-lead">{lead}</p>}
    </div>
  );
}

export default function Invitation({ data, busy, err, onAnswer }) {
  const [declining, setDeclining] = useState(false);
  const h = useHeading();
  const ev = data.event, parts = partsOf(data);
  return (
    <section className="inv-card g-card g-invite" aria-labelledby="g-event-title">
      <div className="g-ribbon inv-wood"><span>Invitation</span><span aria-hidden="true">·</span><span lang="sw">Mwaliko</span></div>
      <Welcome data={data} h={h} lead={'CRDB Bank is delighted to invite you to'} />
      <div className="g-event">
        <h2 id="g-event-title" className="inv-display g-event-title">{ev.title}</h2>
        <p className="g-event-meta">{[ev.dates, ev.venue].filter(Boolean).join(' · ')}</p>
      </div>
      {parts.length > 0 && <>
        <p className="inv-eyebrow g-sec">Your invitation includes</p>
        <Parts parts={parts} />
      </>}
      <div className="g-answer">
        {err && <p className="g-err" role="alert">{err}</p>}
        {declining
          ? <DeclineForm busy={busy} onSend={note => onAnswer(false, note)} onBack={() => setDeclining(false)} />
          : <div className="g-actions">
            <button type="button" className="inv-btn inv-btn-primary g-btn-big" disabled={busy} onClick={() => onAnswer(true)}>
              <span className="g-btn-main">{busy ? 'Confirming…' : 'Confirm attendance'}</span>
              <span className="g-btn-sub" lang="sw">Thibitisha kuhudhuria</span>
            </button>
            <button type="button" className="inv-btn inv-btn-ghost g-btn-big" disabled={busy} onClick={() => setDeclining(true)}>
              <span className="g-btn-main">Unable to attend</span>
              <span className="g-btn-sub" lang="sw">Sitaweza kuhudhuria</span>
            </button>
          </div>}
        {!declining && <p className="g-hint">Your entry passes appear here as soon as you confirm.</p>}
      </div>
    </section>
  );
}
