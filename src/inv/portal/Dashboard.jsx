import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { portalStats, portalGuests } from '../api';
import { Sign, Flags, TrinityCredit, ART } from '../brand';
import { reach, answers, checkins, arrivals, scanDays, eventDays, tzDay, tzTime, dayLabel, n0, pct } from './model';
import { Donut, Bar, Arrivals, Plank, passColor } from './charts';
import Guests from './Guests';
import Downloads from './Downloads';

const EVERY = 20000; // refresh every 20 s while the tab is visible

// Loads the figures and the guest list, again every 20 s while the page is visible. When a refresh fails the
// last figures stay on screen with "Not updated"; a signed-out answer goes back to sign-in.
function useLive(onSignedOut) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState({ busy: true, error: '' });
  const last = useRef(0), alive = useRef(true), out = useRef(onSignedOut);
  out.current = onSignedOut;

  const load = useCallback(async () => {
    const [stats, guests] = await Promise.all([portalStats(), portalGuests()]);
    if (!alive.current) return;
    if ((stats && stats.signedOut) || (guests && guests.signedOut)) { out.current(); return; }
    const bad = (!stats || stats.error) ? stats : (!Array.isArray(guests) ? guests : null);
    if (bad || !stats) { setStatus({ busy: false, error: (bad && bad.error) || 'Could not load' }); return; }
    last.current = Date.now();
    setData({ stats, guests, at: new Date() });
    setStatus({ busy: false, error: '' });
  }, []);

  const refresh = useCallback(() => { setStatus(s => ({ ...s, busy: true })); return load(); }, [load]);

  useEffect(() => {
    alive.current = true;
    const first = setTimeout(load, 0);
    const t = setInterval(() => { if (!document.hidden) refresh(); }, EVERY);
    // Back on the tab after a while: refresh at once instead of waiting for the next tick.
    const vis = () => { if (!document.hidden && Date.now() - last.current > EVERY / 2) refresh(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('online', vis);
    return () => { alive.current = false; clearTimeout(first); clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', vis); };
  }, [load, refresh]);

  return { data, status, load: refresh };
}

const TABS = [['overview', 'Overview'], ['guests', 'Guest list'], ['downloads', 'Downloads']];

export default function Dashboard({ session, onSignOut, onSignedOut }) {
  const event = session.event || {};
  const { data, status, load } = useLive(onSignedOut);
  const [tab, setTab] = useState(() => { try { return sessionStorage.getItem('tm-inv-portal-tab') || 'overview'; } catch (e) { return 'overview'; } });
  const pick = t => { setTab(t); try { sessionStorage.setItem('tm-inv-portal-tab', t); } catch (e) { /* private mode */ } };
  const guests = useMemo(() => (data && data.guests) || [], [data]);

  const onTabKey = e => {
    const i = TABS.findIndex(t => t[0] === tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const next = TABS[(i + d + TABS.length) % TABS.length][0]; pick(next);
    setTimeout(() => { const b = document.getElementById('pt-tab-' + next); b && b.focus(); }, 0);
  };

  return (
    <div className="inv-page pt-dash">
      <header className="pt-top">
        <div className="pt-wrap pt-top-row">
          <img className="pt-top-logo" src={ART.logoWhite} alt="CRDB Bank" width="110" height="40" />
          <span className="pt-top-name">Event portal</span>
          <div className="pt-top-end">
            <Refresh status={status} at={data && data.at} onRefresh={load} />
            <span className="pt-user" title="Signed in">{session.name || 'Signed in'}</span>
            <button className="pt-signout" onClick={onSignOut}>Sign out</button>
          </div>
        </div>
      </header>

      <section className={'pt-hero' + (tab !== 'overview' ? ' is-compact' : '')} aria-labelledby="pt-event-title">
        <div className="pt-wrap pt-hero-row">
          <div className="pt-hero-sign"><Sign width={360} /></div>
          <div className="pt-hero-text">
            <p className="pt-hero-client">{event.client || 'CRDB Bank'}</p>
            <h1 id="pt-event-title" className="inv-display pt-hero-title">{event.title}</h1>
            {event.tagline && <p className="pt-hero-tag">{event.tagline}</p>}
            <p className="pt-hero-meta">
              {event.dates && <span className="pt-pill">{event.dates}</span>}
              {event.venue && <span className="pt-pill">{event.venue}</span>}
            </p>
            <Flags size={30} className="pt-hero-flags" />
          </div>
        </div>
      </section>

      <nav className="pt-tabs-bar" aria-label="Portal sections">
        <div className="pt-wrap">
          <div className="pt-tabs inv-wood" role="tablist" onKeyDown={onTabKey}>
            {TABS.map(([k, l]) => (
              <button key={k} id={'pt-tab-' + k} role="tab" aria-selected={tab === k} aria-controls={'pt-panel-' + k} tabIndex={tab === k ? 0 : -1}
                className={'pt-tab' + (tab === k ? ' is-on' : '')} onClick={() => pick(k)}>
                {l}{k === 'guests' && data ? <span className="pt-tab-n">{n0(guests.length)}</span> : null}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="pt-wrap pt-main" id={'pt-panel-' + tab} role="tabpanel" aria-labelledby={'pt-tab-' + tab}>
        {status.error && data && <p className="pt-banner is-warn" role="status"><b>Not updated</b> · {/connection/i.test(status.error) ? 'no connection' : status.error}. Showing the figures from {tzTime(data.at.toISOString(), true)}; trying again automatically.</p>}
        {!data ? (status.error ? <LoadError error={status.error} onRetry={load} /> : <Skeleton />)
          : tab === 'guests' ? <Guests event={event} guests={guests} />
            : tab === 'downloads' ? <Downloads event={event} guests={guests} />
              : <Overview event={event} stats={data.stats} guests={guests} onTab={pick} />}
      </main>
      <footer className="pt-foot"><TrinityCredit /></footer>
    </div>
  );
}

function Refresh({ status, at, onRefresh }) {
  const off = !!status.error;
  return (
    <span className={'pt-refresh' + (off ? ' is-off' : '')}>
      <span className="pt-refresh-text" aria-live="polite">
        <i className="pt-dot" aria-hidden="true" />
        {off ? 'Not updated · ' + (/connection/i.test(status.error) ? 'no connection' : 'try again') : at ? 'Updated ' + tzTime(at.toISOString(), true) : 'Loading…'}
      </span>
      <button className={'pt-refresh-btn' + (status.busy ? ' is-busy' : '')} onClick={onRefresh} disabled={status.busy} aria-label="Refresh now" title="Refresh now">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </span>
  );
}

function Skeleton() {
  return <div className="pt-skeleton" aria-busy="true" aria-label="Loading figures">{[0, 1, 2].map(i => <div key={i} className="inv-card pt-skel" />)}</div>;
}
function LoadError({ error, onRetry }) {
  return (
    <div className="inv-card pt-empty" role="alert">
      <h2 className="inv-display">Could not load the figures</h2>
      <p>{/connection/i.test(error) ? 'No connection · check the internet.' : error}</p>
      <button className="inv-btn inv-btn-primary" onClick={onRetry}>Try again</button>
    </div>
  );
}


function Overview({ event, stats, guests, onTab }) {
  const today = tzDay();
  const R = reach(stats), A = answers(stats);
  const rows = checkins(event, stats, guests, today);
  const days = eventDays(event), live = days.includes(today);
  const checkEl = <CheckIn event={event} rows={rows} guests={guests} today={today} live={live} days={days} />;
  return (
    <>
      {A.invited === 0 && (
        <div className="inv-card pt-guide">
          <h2 className="inv-display">Invitations have not gone out yet</h2>
          <p>Trinity Mark Solutions is preparing the guest list. As soon as invitations are sent by SMS and email, the figures below fill in by themselves: who received the invitation, who opened their personal link, who confirmed or declined, and, on the event days, who has arrived.</p>
        </div>
      )}
      {/* During the event the doors matter most, so check-in and arrivals come first. */}
      {live && checkEl}
      {live && <ArrivalsCard event={event} guests={guests} today={today} />}
      <Reach R={R} />
      <section className="pt-grid2">
        <div className="pt-col">
          <Reservations A={A} onTab={onTab} />
          {!live && <Passes event={event} stats={stats} guests={guests} />}
        </div>
        {live ? <Passes event={event} stats={stats} guests={guests} /> : checkEl}
      </section>
      {!live && <ArrivalsCard event={event} guests={guests} today={today} />}
      <p className="pt-footnote" id="pt-email-note"><sup>*</sup> Emails go out by mail merge from Trinity Mark Solutions, so they are counted by TMS (per batch sent, or guest by guest) rather than by a mail system. SMS come from the TMS sender ID; “Delivered” shows only when the network confirms delivery. Times are Tanzania time.</p>
    </>
  );
}

function Stat({ label, value, sub, accent, note, tone }) {
  return (
    <div className={'pt-stat' + (tone ? ' is-' + tone : '')}>
      <span className="pt-stat-label">{label}{note && <sup title={note}><a href="#pt-email-note" aria-label="About this figure">*</a></sup>}</span>
      <b className="pt-stat-value" style={accent ? { color: accent } : null}>{value}</b>
      {sub && <span className="pt-stat-sub">{sub}</span>}
    </div>
  );
}

function Reach({ R }) {
  const sub = [];
  if (R.smsDelivered > 0) sub.push(n0(R.smsDelivered) + ' delivered');
  if (R.smsQueued > 0) sub.push(n0(R.smsQueued) + ' sending');
  return (
    <section className="inv-card pt-card" aria-labelledby="pt-reach">
      <Plank id="pt-reach">Invitations reach</Plank>
      <div className="pt-stats">
        <Stat label="Invited" value={n0(R.invited)} sub={R.invited ? n0(R.hasPhone) + ' with phone · ' + n0(R.hasEmail) + ' with email' : 'Guest list being prepared'} tone="lead" />
        <Stat label="SMS sent" value={n0(R.smsSent)} sub={sub.length ? sub.join(' · ') : R.smsSent ? pct(R.smsSent, R.hasPhone || R.invited) + '% of guests with a phone' : 'From the TMS sender ID'} />
        {R.smsFailed > 0 && <Stat label="SMS failed" value={n0(R.smsFailed)} sub="TMS follows these up by phone or email" tone="warn" />}
        <Stat label="Emails sent" value={n0(R.emailsSent)} note="Emails go out by mail merge and are counted by TMS" sub={R.emailsBounced ? n0(R.emailsBounced) + ' bounced' : 'Mail merge, counted by TMS'} />
        <Stat label="Opened the link" value={n0(R.opened)} sub={R.invited ? pct(R.opened, R.invited) + '% of invited' : 'Personal invitation link'} />
      </div>
    </section>
  );
}

const ANS = [['yes', 'Confirmed', '#14843C'], ['no', 'Declined', '#C8372D'], ['pending', 'No answer yet', '#D8C9A3']];

function Reservations({ A, onTab }) {
  const parts = ANS.map(([k, label, color]) => ({ key: k, label, color, value: A[k] }));
  return (
    <section className="inv-card pt-card" aria-labelledby="pt-res">
      <Plank id="pt-res">Reservations</Plank>
      <div className="pt-res">
        <Donut parts={parts} total={A.invited} center={A.invited ? A.yesPct + '%' : '0'} sub={A.invited ? 'confirmed' : 'invited'} />
        <ul className="pt-res-list">
          {parts.map(p => (
            <li key={p.key}>
              <i style={{ background: p.color }} aria-hidden="true" />
              <span className="pt-res-label">{p.label}</span>
              <b>{n0(p.value)}</b>
              <span className="pt-res-pct">{A.invited ? pct(p.value, A.invited) + '%' : '–'}</span>
            </li>
          ))}
          <li className="pt-res-total"><span className="pt-res-label">Invited</span><b>{n0(A.invited)}</b><span className="pt-res-pct" /></li>
        </ul>
      </div>
      {A.pending > 0 && <button className="pt-link" onClick={() => onTab('guests')}>See who has not answered →</button>}
    </section>
  );
}

function CheckIn({ event, rows, today, live, days }) {
  const any = rows.some(r => r.n > 0), first = days[0];
  const before = !any && first && today < first;
  return (
    <section className={'inv-card pt-card pt-checkin' + (live ? ' is-live' : '')} aria-labelledby="pt-check">
      <div className="pt-card-head">
        <Plank id="pt-check">Check-in</Plank>
        {live && <span className="pt-live"><i aria-hidden="true" />Live · {dayLabel(today)}</span>}
      </div>
      {before && <p className="pt-muted">Doors open {dayLabel(first)}. Each pass scanned at the door appears here within seconds.</p>}
      {!rows.length && <p className="pt-muted">No passes set up for this event yet.</p>}
      <ul className={'pt-check-list' + (live ? ' is-wide' : '')}>
        {rows.map(r => (
          <li key={r.kind + r.day} className={'pt-check' + (r.today ? ' is-today' : '') + (live && !r.today ? ' is-dim' : '')}>
            <div className="pt-check-head">
              <span className="pt-check-pass"><i style={{ background: passColor(event, r.kind) }} aria-hidden="true" />{r.label}</span>
              <span className="pt-check-day">{r.dayLabel}{r.today && <em>Today</em>}{r.extra && <em className="is-extra">Rehearsal</em>}</span>
            </div>
            <div className="pt-check-fig"><b>{n0(r.n)}</b> <span>of {n0(r.of)} confirmed</span><span className="pt-check-pct">{r.pct}%</span></div>
            <Bar value={r.n} max={r.of} color={passColor(event, r.kind)} thick={r.today} label={`${r.label}, ${r.dayLabel}: ${r.n} of ${r.of} checked in`} />
            {r.venue && <span className="pt-check-venue">{r.venue}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// During the event, the second column shows how many confirmed guests hold each pass.
function Passes({ event, stats, guests }) {
  const t = (stats && stats.tickets) || {};
  return (
    <section className="inv-card pt-card" aria-labelledby="pt-passes">
      <Plank id="pt-passes">Passes issued</Plank>
      <ul className="pt-pass-list">
        {(event.passes || []).map(p => {
          const n = t[p.kind] != null ? t[p.kind] : guests.filter(g => g.rsvp === 'yes' && (g.passes || []).includes(p.kind)).length;
          return <li key={p.kind}><i style={{ background: passColor(event, p.kind) }} aria-hidden="true" /><span>{p.label}<small>{(p.days || []).map(d => dayLabel(d)).join(' · ')}{p.sub ? ' · ' + p.sub : ''}</small></span><b>{n0(n)}</b></li>;
        })}
      </ul>
    </section>
  );
}

function ArrivalsCard({ event, guests, today }) {
  const days = scanDays(guests);
  const [day, setDay] = useState('');
  const d = days.includes(day) ? day : days.includes(today) ? today : days[days.length - 1];
  const data = d ? arrivals(guests, d) : null;
  if (!days.length) return null;
  return (
    <section className="inv-card pt-card" aria-labelledby="pt-arr">
      <div className="pt-card-head">
        <Plank id="pt-arr">Arrivals</Plank>
        {days.length > 1 && (
          <div className="pt-chips" role="group" aria-label="Day">
            {days.map(x => <button key={x} className={'pt-chip' + (x === d ? ' is-on' : '')} aria-pressed={x === d} onClick={() => setDay(x)}>{dayLabel(x)}</button>)}
          </div>
        )}
      </div>
      <p className="pt-muted">Guests scanned in per 15 minutes · {dayLabel(d)} · {n0(data.total)} arrivals{data.buckets.length ? ', busiest ' + data.buckets.reduce((a, b) => (b.n > a.n ? b : a)).t : ''}</p>
      <Arrivals data={data} event={event} colorOf={k => passColor(event, k)} />
    </section>
  );
}
