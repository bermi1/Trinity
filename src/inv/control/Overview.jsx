// The figures CRDB sees in its portal (from stats()), and the event settings: reservations, rehearsal mode,
// clearing rehearsal scans, and CRDB portal accounts.
import { useState } from 'react';
import { saveEvent, clearScans, setPortalUser } from '../api';
import { Kpi, Note, Toggle, useConfirm, copyText } from './ui';
import { fmtDay, fmtWhen, strongPassword } from './logic';

const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '');

export function figures(s) {
  const sms = (s && s.sms) || {};
  const sent = (sms.sent || 0) + (sms.delivered || 0) + (sms.queued || 0);
  return { sms, sent, emails: ((s && s.email_marked) || 0) + ((s && s.email_batches) || 0) };
}

export default function Overview({ event, stats: s, reload, setEvent }) {
  const [ask, confirmEl] = useConfirm();
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState('');
  const f = figures(s);
  const set = async (patch, done) => {
    setBusy(Object.keys(patch)[0]);
    const e = await saveEvent(patch);
    setBusy('');
    if (e) { setMsg(e); return; }
    setEvent(Object.assign({}, event, patch)); setMsg(done); reload();
  };
  const scanCount = (s && s.scans || []).reduce((a, x) => a + x.n, 0);
  const clear = async () => {
    if (!(await ask({ title: 'Clear all scans?', danger: true, ok: 'Clear ' + scanCount + ' scans', body: <><p>This deletes <b>all {scanCount} check-ins</b> of this event, so every pass can be scanned again.</p><p>Do this only after a rehearsal, never once the doors are open.</p></> }))) return;
    const r = await clearScans();
    setMsg(r && r.error ? r.error : 'Cleared ' + r + ' rehearsal scans'); reload();
  };
  return (
    <div className="ec-stack">
      {confirmEl}
      {msg ? <Note tone={/^(Cleared|Saved|Reservations|Rehearsal)/.test(msg) ? 'ok' : 'bad'}>{msg}</Note> : null}
      <section className="ec-card">
        <div className="ec-card-head"><h2>Invitations</h2><small className="ec-muted">{s && s.at ? 'Updated ' + fmtWhen(s.at) : ''}</small></div>
        <div className="ec-kpis">
          <Kpi n={s && s.invited} label="Invited" sub={s ? (s.has_phone + ' with phone · ' + s.has_email + ' with email') : ''} />
          <Kpi n={f.sent} label="SMS sent" sub={pct(f.sent, s && s.invited) + ' of invited'} />
          <Kpi n={f.sms.delivered || 0} label="SMS delivered" tone="ok" />
          <Kpi n={f.sms.failed || 0} label="SMS failed" tone={f.sms.failed ? 'bad' : ''} />
          <Kpi n={f.emails} label="Emails sent" sub={s ? (s.email_marked + ' marked · ' + s.email_batches + ' in batches') : ''} />
          <Kpi n={s && s.email_bounced} label="Emails bounced" tone={s && s.email_bounced ? 'bad' : ''} />
          <Kpi n={s && s.opened} label="Opened their link" sub={pct(s && s.opened, s && s.invited)} />
        </div>
      </section>
      <section className="ec-card">
        <div className="ec-card-head"><h2>Answers</h2></div>
        <div className="ec-kpis">
          <Kpi n={s && s.yes} label="Confirmed" tone="ok" sub={pct(s && s.yes, s && s.invited)} />
          <Kpi n={s && s.no} label="Declined" sub={pct(s && s.no, s && s.invited)} />
          <Kpi n={s && s.pending} label="No answer yet" tone="warn" sub={pct(s && s.pending, s && s.invited)} />
        </div>
        <Bar s={s} />
      </section>
      <section className="ec-card">
        <div className="ec-card-head"><h2>Check-ins</h2></div>
        <div className="ec-checkins">
          {(event.passes || []).map(p => (p.days || []).map(d => {
            const n = ((s && s.scans) || []).find(x => x.kind === p.kind && String(x.day).slice(0, 10) === d), of = (s && s.tickets && s.tickets[p.kind]) || 0;
            return (
              <div key={p.kind + d} className="ec-checkin">
                <span>{p.label}</span><small>{fmtDay(d)} · {p.venue || p.sub}</small>
                <b>{n ? n.n : 0}<i> of {of}</i></b>
                <div className="ec-meter"><div style={{ width: (of ? Math.min(100, ((n ? n.n : 0) / of) * 100) : 0) + '%' }} /></div>
              </div>
            );
          }))}
        </div>
        {(s && s.scans || []).filter(x => !(event.passes || []).some(p => p.kind === x.kind && (p.days || []).includes(String(x.day).slice(0, 10)))).length ? <p className="ec-muted ec-small">Plus {(s.scans).filter(x => !(event.passes || []).some(p => p.kind === x.kind && (p.days || []).includes(String(x.day).slice(0, 10)))).reduce((a, x) => a + x.n, 0)} scans on other days (rehearsal).</p> : null}
      </section>

      <section className="ec-card">
        <div className="ec-card-head"><h2>Event settings</h2></div>
        <div className="ec-settings">
          <Toggle on={event.open} disabled={busy === 'open'} onChange={v => set({ open: v }, v ? 'Reservations are open' : 'Reservations are closed: guests can no longer change their answer')} label={event.open ? 'Reservations open' : 'Reservations closed'} sub="When closed, guests see their answer but cannot confirm or decline any more." />
          <Toggle on={event.rehearsal} disabled={busy === 'rehearsal'} onChange={v => set({ rehearsal: v }, v ? 'Rehearsal mode is on' : 'Rehearsal mode is off: passes work only on their days')} label={event.rehearsal ? 'Rehearsal mode on' : 'Rehearsal mode off'} sub="On: passes scan on any day, for a dry run. Turn it off before the doors open." />
          <div className="ec-row">
            <div><b>Clear scans</b><small className="ec-muted ec-block">After a rehearsal: removes every check-in ({scanCount}).</small></div>
            <button type="button" className="ec-btn is-danger" onClick={clear} disabled={!scanCount}>Clear scans…</button>
          </div>
        </div>
      </section>
      <Portal />
    </div>
  );
}

// Confirmed / declined / no answer as one bar.
function Bar({ s }) {
  if (!s || !s.invited) return null;
  const w = n => (n / s.invited) * 100 + '%';
  return <div className="ec-bar" aria-hidden="true"><span className="is-yes" style={{ width: w(s.yes) }} /><span className="is-no" style={{ width: w(s.no) }} /><span className="is-pending" style={{ width: w(s.pending) }} /></div>;
}

// CRDB portal accounts: create or reset. The password is generated here and shown once.
function Portal() {
  const [u, setU] = useState('crdb'), [name, setName] = useState('CRDB Bank'), [shown, setShown] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [ask, confirmEl] = useConfirm();
  const go = async () => {
    const user = u.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(user)) { setErr('Username: 3–40 letters, digits, dot, dash or underscore'); return; }
    if (!(await ask({ title: 'Create or reset ' + user + '?', ok: 'Create / reset', body: 'A new password is made for "' + user + '". If the account exists, its old password stops working and anyone signed in with it is signed out.' }))) return;
    const pw = strongPassword(); setBusy(true);
    const e = await setPortalUser(user, pw, name.trim());
    setBusy(false);
    if (e) { setErr(e); return; }
    setErr(''); setShown({ user, pw, copied: false });
  };
  return (
    <section className="ec-card">
      {confirmEl}
      <div className="ec-card-head"><h2>CRDB portal accounts</h2></div>
      <p className="ec-muted ec-small">CRDB follows answers and check-ins in its own read-only portal (/crdb). Create an account, or reset a forgotten password.</p>
      <div className="ec-form-row">
        <label className="ec-field"><span>Username</span><input value={u} onChange={e => setU(e.target.value)} autoCapitalize="none" /></label>
        <label className="ec-field"><span>Name shown</span><input value={name} onChange={e => setName(e.target.value)} /></label>
        <button type="button" className="ec-btn is-primary" onClick={go} disabled={busy}>Create / reset password</button>
      </div>
      {err ? <p className="ec-err" role="alert">{err}</p> : null}
      {shown ? (
        <div className="ec-secret" role="status">
          <p><b>Password for {shown.user}</b> · shown only now. Copy it and give it to CRDB in person or by phone.</p>
          <code>{shown.pw}</code>
          <div className="ec-actions">
            <button type="button" className="ec-btn" onClick={async () => setShown(Object.assign({}, shown, { copied: await copyText(shown.pw) }))}>{shown.copied ? 'Copied' : 'Copy password'}</button>
            <button type="button" className="ec-btn is-quiet" onClick={() => setShown(null)}>Done · hide it</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
