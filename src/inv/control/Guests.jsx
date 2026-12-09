// The guest list: import from Excel/CSV, search and filter, edit, remove, copy or open a guest's personal link,
// add one guest by hand. Ticked guests can be sent an SMS (SMS tab) or marked in the Email tab.
import { useMemo, useState } from 'react';
import { updateGuest, removeGuest, importGuests, inviteUrl } from '../api';
import { Modal, Note, useConfirm, copyText } from './ui';
import { contactFlags, fmtPhone, normPhone, emailOk, passLabels, RSVP, SMS_WORD, EMAIL_WORD, fmtWhen, statusRows } from './logic';
import ImportGuests from './ImportGuests';
import { downloadXlsx, stamp } from './files';

const FILTERS = {
  rsvp: [['', 'Any answer'], ['yes', 'Confirmed'], ['no', 'Declined'], ['pending', 'No answer']],
  sms: [['', 'Any SMS'], ['none', 'SMS not sent'], ['sent', 'SMS sent'], ['delivered', 'SMS delivered'], ['failed', 'SMS failed']],
  email: [['', 'Any email'], ['none', 'Email not sent'], ['sent', 'Email sent'], ['bounced', 'Email bounced']],
  inn: [['', 'Checked in or not'], ['yes', 'Checked in'], ['no', 'Not checked in']],
  flag: [['', 'All contacts'], ['any', 'Contact problems'], ['no phone', 'No phone'], ['check phone', 'Phone to check'], ['no email', 'No email'], ['check email', 'Email to check']]
};

export function filterGuests(guests, scans, q, f) {
  const inn = new Set(scans.map(s => s.guest_id)), t = q.trim().toLowerCase(), qd = t.replace(/\D/g, '');
  return guests.filter(g => {
    if (f.rsvp && g.rsvp !== f.rsvp) return false;
    if (f.sms && (f.sms === 'sent' ? !['sent', 'queued'].includes(g.sms_status) : g.sms_status !== f.sms)) return false;
    if (f.email && g.email_status !== f.email) return false;
    if (f.inn && (f.inn === 'yes') !== inn.has(g.id)) return false;
    if (f.flag) { const fl = contactFlags(g); if (f.flag === 'any' ? !fl.length : !fl.includes(f.flag)) return false; }
    if (!t) return true;
    if (qd.length >= 3 && String(g.phone || '').replace(/\D/g, '').includes(qd)) return true;
    return [g.full_name, g.title, g.email, g.org, g.branch, g.zone, g.category].join(' ').toLowerCase().includes(t);
  });
}

export default function Guests({ event, guests, scans, reload, selected, setSelected, setTab }) {
  const [q, setQ] = useState(''), [f, setF] = useState({ rsvp: '', sms: '', email: '', inn: '', flag: '' });
  const [edit, setEdit] = useState(null), [importing, setImporting] = useState(false), [msg, setMsg] = useState(null), [limit, setLimit] = useState(200);
  const [ask, confirmEl] = useConfirm();
  const list = useMemo(() => filterGuests(guests, scans, q, f), [guests, scans, q, f]);
  const inn = useMemo(() => new Set(scans.map(s => s.guest_id)), [scans]);
  const problems = useMemo(() => guests.filter(g => contactFlags(g).some(x => x !== 'no email')).length, [guests]);
  const allOn = list.length > 0 && list.every(g => selected.has(g.id));
  const toggle = id => { const s = new Set(selected); if (s.has(id)) s.delete(id); else s.add(id); setSelected(s); };
  const toggleAll = () => { const s = new Set(selected); list.forEach(g => (allOn ? s.delete(g.id) : s.add(g.id))); setSelected(s); };
  const remove = async g => {
    if (!(await ask({ title: 'Remove ' + g.full_name + '?', danger: true, ok: 'Remove guest', body: 'Their personal link and passes stop working, and their check-ins are deleted. This cannot be undone.' }))) return;
    const e = await removeGuest(g.id); setMsg(e ? { tone: 'bad', t: e } : { tone: 'ok', t: g.full_name + ' removed' });
    const s = new Set(selected); s.delete(g.id); setSelected(s); reload();
  };
  const copy = async g => setMsg((await copyText(inviteUrl(g.token))) ? { tone: 'ok', t: 'Link copied · ' + g.full_name } : { tone: 'bad', t: 'Could not copy: ' + inviteUrl(g.token) });

  return (
    <div className="ec-stack">
      {confirmEl}
      <section className="ec-card">
        <div className="ec-card-head">
          <h2>Guests <small className="ec-muted">{list.length === guests.length ? guests.length : list.length + ' of ' + guests.length}</small></h2>
          <div className="ec-actions">
            <button type="button" className="ec-btn" onClick={() => setEdit({})}>Add a guest</button>
            <button type="button" className="ec-btn is-primary" onClick={() => setImporting(true)}>Import Excel / CSV</button>
            <button type="button" className="ec-btn" disabled={!list.length} onClick={() => downloadXlsx(statusRows(list, scans, event), 'guests-' + event.id + (list.length === guests.length ? '' : '-selection') + '-' + stamp() + '.xlsx', 'Guests')}>Download Excel{list.length === guests.length ? '' : ' (' + list.length + ')'}</button>
          </div>
        </div>
        {msg ? <Note tone={msg.tone}>{msg.t}</Note> : null}
        {problems ? <Note tone="warn"><b>{problems}</b> guest{problems === 1 ? ' has' : 's have'} a missing or doubtful phone number · <button type="button" className="ec-link" onClick={() => setF(Object.assign({}, f, { flag: 'any' }))}>show them</button></Note> : null}
        <div className="ec-filters">
          <input className="ec-search" type="search" value={q} onChange={e => { setQ(e.target.value); setLimit(200); }} placeholder="Search name, phone, email, branch, zone" aria-label="Search guests" />
          {Object.keys(FILTERS).map(k => <select key={k} value={f[k]} aria-label={'Filter ' + k} onChange={e => setF(Object.assign({}, f, { [k]: e.target.value }))} className={f[k] ? 'is-on' : ''}>{FILTERS[k].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
          {(q || Object.values(f).some(Boolean)) ? <button type="button" className="ec-link" onClick={() => { setQ(''); setF({ rsvp: '', sms: '', email: '', inn: '', flag: '' }); }}>Clear</button> : null}
        </div>
        {selected.size ? (
          <div className="ec-selbar" role="status">
            <b>{selected.size} selected</b>
            <button type="button" className="ec-btn is-small is-primary" onClick={() => setTab('sms')}>Send SMS…</button>
            <button type="button" className="ec-btn is-small" onClick={() => setTab('email')}>Email…</button>
            <button type="button" className="ec-link" onClick={() => setSelected(new Set())}>Clear selection</button>
          </div>
        ) : null}
        {!guests.length ? <div className="ec-empty"><p><b>No guests yet.</b></p><p className="ec-muted">Import the invitation list from Excel or CSV, or add guests one by one.</p></div> : (
          <div className="ec-table-wrap">
            <table className="ec-table ec-guests">
              <thead><tr>
                <th className="ec-chk"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all shown" /></th>
                <th>Guest</th><th>Contact</th><th>Answer</th><th>SMS</th><th>Email</th><th>Passes</th><th className="ec-right">Link</th>
              </tr></thead>
              <tbody>
                {list.slice(0, limit).map(g => {
                  const fl = contactFlags(g);
                  return (
                    <tr key={g.id} className={selected.has(g.id) ? 'is-sel' : ''}>
                      <td className="ec-chk"><input type="checkbox" checked={selected.has(g.id)} onChange={() => toggle(g.id)} aria-label={'Select ' + g.full_name} /></td>
                      <td data-l="Guest"><button type="button" className="ec-name" onClick={() => setEdit(g)}>{[g.title, g.full_name].filter(Boolean).join(' ')}</button><small>{[g.branch, g.zone, g.category].filter(Boolean).join(' · ') || g.org}</small></td>
                      <td data-l="Contact"><span className={normPhone(g.phone).ok ? '' : 'ec-bad'}>{fmtPhone(g.phone) || '—'}</span><small className={g.email && !emailOk(g.email) ? 'ec-bad' : ''}>{g.email || 'no email'}</small>{fl.filter(x => x !== 'no email').map(x => <em key={x} className="ec-flag">{x}</em>)}</td>
                      <td data-l="Answer"><span className={'ec-pill is-' + g.rsvp}>{RSVP[g.rsvp]}</span>{inn.has(g.id) ? <span className="ec-pill is-in">In</span> : null}{g.opened_at && g.rsvp === 'pending' ? <small>opened link</small> : null}</td>
                      <td data-l="SMS"><span className={'ec-st is-' + g.sms_status}>{SMS_WORD[g.sms_status] || g.sms_status}</span>{g.sms_at ? <small>{fmtWhen(g.sms_at)}</small> : null}</td>
                      <td data-l="Email"><span className={'ec-st is-' + g.email_status}>{EMAIL_WORD[g.email_status] || g.email_status}</span></td>
                      <td data-l="Passes"><small>{passLabels(g.passes, event) || '—'}</small></td>
                      <td className="ec-right ec-linkcell">
                        <button type="button" className="ec-btn is-small" onClick={() => copy(g)}>Copy link</button>
                        <a className="ec-btn is-small is-quiet" href={inviteUrl(g.token)} target="_blank" rel="noreferrer">Open</a>
                        <button type="button" className="ec-btn is-small is-quiet ec-del" onClick={() => remove(g)} aria-label={'Remove ' + g.full_name}>Remove</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {list.length > limit ? <button type="button" className="ec-btn ec-more" onClick={() => setLimit(limit + 400)}>Show {Math.min(400, list.length - limit)} more ({list.length - limit} not shown)</button> : null}
            {!list.length ? <p className="ec-empty ec-muted">No guest matches.</p> : null}
          </div>
        )}
      </section>
      {edit ? <GuestEdit guest={edit} event={event} onClose={() => setEdit(null)} onSaved={t => { setEdit(null); setMsg({ tone: 'ok', t }); reload(); }} /> : null}
      {importing ? <ImportGuests event={event} guests={guests} onClose={() => setImporting(false)} onDone={r => { setImporting(false); setMsg({ tone: 'ok', t: 'Import done · ' + r.added + ' added · ' + r.updated + ' updated' }); reload(); }} /> : null}
    </div>
  );
}

// Edit a guest, or add one by hand (guest = {}).
function GuestEdit({ guest, event, onClose, onSaved }) {
  const isNew = !guest.id;
  const [v, setV] = useState({ full_name: guest.full_name || '', title: guest.title || '', phone: guest.phone || '', email: guest.email || '', org: guest.org || (isNew ? event.client || '' : ''), branch: guest.branch || '', zone: guest.zone || '', category: guest.category || '', passes: guest.passes || (event.passes || []).map(p => p.kind) });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const p = normPhone(v.phone);
  const set = k => e => setV(Object.assign({}, v, { [k]: e.target.value }));
  const save = async e => {
    e.preventDefault();
    if (v.full_name.trim().length < 2) { setErr('Enter the guest\'s full name'); return; }
    if (v.email.trim() && !emailOk(v.email)) { setErr('The email address does not look right'); return; }
    if (!v.passes.length) { setErr('Choose at least one pass'); return; }
    const row = Object.assign({}, v, { full_name: v.full_name.trim().replace(/\s+/g, ' '), phone: p.ok ? p.phone : v.phone.trim(), email: v.email.trim().toLowerCase() });
    setBusy(true);
    let r, done = (isNew ? 'Added · ' : 'Saved · ') + row.full_name;
    if (isNew) {
      const x = await importGuests([row]); r = x.error || '';
      if (x.updated) done = 'Already on the list (same phone or email) · updated ' + row.full_name;
    }
    else {
      // A corrected email is a new address: it has not been sent anything yet.
      if (row.email !== (guest.email || '')) Object.assign(row, { email_status: 'none', email_at: null });
      r = await updateGuest(guest.id, row);
    }
    setBusy(false);
    if (r) setErr(r); else onSaved(done);
  };
  return (
    <Modal title={isNew ? 'Add a guest' : 'Edit guest'} onClose={onClose} wide>
      <form onSubmit={save} className="ec-grid2">
        <label className="ec-field ec-span2"><span>Full name</span><input value={v.full_name} onChange={set('full_name')} /></label>
        <label className="ec-field"><span>Title</span><input value={v.title} onChange={set('title')} placeholder="Mr, Ms, Dr…" /></label>
        <label className="ec-field"><span>Category / position</span><input value={v.category} onChange={set('category')} /></label>
        <label className="ec-field"><span>Phone</span><input value={v.phone} onChange={set('phone')} inputMode="tel" />{v.phone ? <small className={p.ok ? 'ec-ok' : 'ec-bad'}>{p.ok ? fmtPhone(v.phone) : 'Not a phone number an SMS can reach'}</small> : <small className="ec-muted">No phone: no SMS</small>}</label>
        <label className="ec-field"><span>Email</span><input value={v.email} onChange={set('email')} inputMode="email" />{v.email && !emailOk(v.email) ? <small className="ec-bad">Check the address</small> : null}</label>
        <label className="ec-field"><span>Organisation</span><input value={v.org} onChange={set('org')} /></label>
        <label className="ec-field"><span>Branch</span><input value={v.branch} onChange={set('branch')} /></label>
        <label className="ec-field"><span>Zone</span><input value={v.zone} onChange={set('zone')} /></label>
        <fieldset className="ec-field ec-span2"><legend>Passes</legend>
          {(event.passes || []).map(x => <label key={x.kind} className="ec-check"><input type="checkbox" checked={v.passes.includes(x.kind)} onChange={e => setV(Object.assign({}, v, { passes: e.target.checked ? v.passes.concat(x.kind) : v.passes.filter(k => k !== x.kind) }))} /> {x.label}</label>)}
          {!isNew && guest.rsvp === 'yes' ? <small className="ec-muted ec-block">A pass added to a guest who already confirmed is made when they open their link and confirm again.</small> : null}
        </fieldset>
        {!isNew ? <p className="ec-muted ec-small ec-span2">Answer: <b>{RSVP[guest.rsvp]}</b>{guest.rsvp_at ? ' · ' + fmtWhen(guest.rsvp_at) : ''}{guest.rsvp_note ? ' · “' + guest.rsvp_note + '”' : ''} · Link: <a href={inviteUrl(guest.token)} target="_blank" rel="noreferrer">{inviteUrl(guest.token)}</a></p> : null}
        {err ? <p className="ec-err ec-span2" role="alert">{err}</p> : null}
        <div className="ec-actions ec-span2 ec-end"><button type="button" className="ec-btn" onClick={onClose}>Cancel</button><button type="submit" className="ec-btn is-primary" disabled={busy}>{busy ? 'Saving…' : isNew ? 'Add guest' : 'Save'}</button></div>
      </form>
    </Modal>
  );
}
