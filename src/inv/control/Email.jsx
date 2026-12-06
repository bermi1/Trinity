// Email by mail merge (no email service is connected): export the merge file, send it from Outlook/Word,
// then record what went out: mark the exported guests, upload the merge report or a list of addresses, or
// count a batch. Bounced addresses are marked so the list shows who still needs another way.
import { useMemo, useState } from 'react';
import { markEmails, addEmailBatch } from '../api';
import { Note, useConfirm } from './ui';
import { mergeRows, emailsIn, emailsInRows, matchEmails } from './logic';
import { downloadXlsx, downloadCsv, readUpload, stamp } from './files';

const XK = 'tm-inv-merge-exported';
const readExported = () => { try { return JSON.parse(localStorage.getItem(XK)) || []; } catch (e) { return []; } };

export default function Email({ event, guests, stats: s, selected, reload }) {
  const [onlyNew, setOnlyNew] = useState(true), [exported, setExported] = useState(readExported), [msg, setMsg] = useState(null);
  const [found, setFound] = useState(null), [paste, setPaste] = useState(''), [n, setN] = useState(''), [note, setNote] = useState('');
  const [ask, confirmEl] = useConfirm();
  const rows = useMemo(() => mergeRows(guests, event, onlyNew), [guests, event, onlyNew]);
  const withEmail = guests.filter(g => g.email).length;
  const exportNow = kind => {
    const name = 'mail-merge-' + event.id + '-' + stamp() + '.' + kind;
    (kind === 'xlsx' ? downloadXlsx : downloadCsv)(rows.map(r => r.row), name, 'Mail merge');
    const ids = rows.map(r => r.id); setExported(ids);
    try { localStorage.setItem(XK, JSON.stringify(ids)); } catch (e) { /* the button still works this time */ }
    setMsg({ tone: 'ok', t: rows.length + ' guests exported to ' + name });
  };
  const mark = async (ids, status, what) => {
    const word = status === 'sent' ? 'sent' : status === 'bounced' ? 'bounced' : 'not sent';
    if (!ids.length) return;
    if (!(await ask({ title: 'Mark ' + ids.length + ' emails as ' + word + '?', ok: 'Mark ' + ids.length + ' as ' + word, danger: status === 'bounced', body: what }))) return;
    const e = await markEmails(ids, status);
    setMsg(e ? { tone: 'bad', t: e } : { tone: 'ok', t: ids.length + ' emails marked as ' + word });
    if (!e && status === 'sent' && ids === exported) { setExported([]); try { localStorage.removeItem(XK); } catch (x) { /* fine */ } }
    if (!e) setFound(null);
    reload();
  };
  const fromFile = async f => {
    if (!f) return;
    try { const b = await readUpload(f); setFound(Object.assign({ from: f.name }, matchEmails(emailsInRows(b.rows), guests))); }
    catch (e) { setMsg({ tone: 'bad', t: 'Could not read this file' }); }
  };
  const fromPaste = () => setFound(Object.assign({ from: 'the pasted text' }, matchEmails(emailsIn(paste), guests)));
  const batch = async () => {
    const k = Math.round(+n || 0);
    if (k <= 0) { setMsg({ tone: 'bad', t: 'Enter how many emails went out' }); return; }
    const e = await addEmailBatch(k, note.trim());
    setMsg(e ? { tone: 'bad', t: e } : { tone: 'ok', t: 'Counted a batch of ' + k + ' emails' }); if (!e) { setN(''); setNote(''); }
    reload();
  };
  const sel = guests.filter(g => selected.has(g.id) && g.email);

  return (
    <div className="ec-stack">
      {confirmEl}
      {msg ? <Note tone={msg.tone}>{msg.t}</Note> : null}
      <section className="ec-card">
        <div className="ec-card-head"><h2>Emails</h2></div>
        <div className="ec-kpis is-small">
          <div className="ec-kpi"><b>{withEmail}</b><span>guests with an email</span></div>
          <div className="ec-kpi is-ok"><b>{s ? s.email_marked : '–'}</b><span>marked sent</span></div>
          <div className="ec-kpi"><b>{s ? s.email_batches : '–'}</b><span>counted in batches</span></div>
          <div className={'ec-kpi' + (s && s.email_bounced ? ' is-bad' : '')}><b>{s ? s.email_bounced : '–'}</b><span>bounced</span></div>
        </div>
      </section>
      <div className="ec-split">
        <section className="ec-card">
          <div className="ec-card-head"><h2>1 · Export the mail-merge file</h2></div>
          <p className="ec-muted ec-small">Columns: Full name, Title, Email, Personal link, Passes, Branch. Only guests with a usable email; bounced addresses are left out until corrected.</p>
          <label className="ec-check"><input type="checkbox" checked={onlyNew} onChange={e => setOnlyNew(e.target.checked)} /> Only guests not yet marked sent</label>
          <p><b>{rows.length}</b> guests in the file</p>
          <div className="ec-actions">
            <button type="button" className="ec-btn is-primary" onClick={() => exportNow('xlsx')} disabled={!rows.length}>Download .xlsx</button>
            <button type="button" className="ec-btn" onClick={() => exportNow('csv')} disabled={!rows.length}>Download .csv</button>
          </div>
          {exported.length ? (
            <div className="ec-row ec-gap">
              <div><b>Sent the merge?</b><small className="ec-muted ec-block">{exported.length} guests in the last exported file.</small></div>
              <button type="button" className="ec-btn is-primary" onClick={() => mark(exported, 'sent', 'Every guest in the last exported file (' + exported.length + ') is marked as emailed.')}>Mark all {exported.length} exported as sent</button>
            </div>
          ) : null}
          {sel.length ? (
            <div className="ec-row ec-gap">
              <div><b>{sel.length} selected</b><small className="ec-muted ec-block">ticked in Guests, with an email</small></div>
              <div className="ec-actions"><button type="button" className="ec-btn" onClick={() => mark(sel.map(g => g.id), 'sent', 'The ticked guests are marked as emailed.')}>Mark sent</button><button type="button" className="ec-btn is-danger" onClick={() => mark(sel.map(g => g.id), 'bounced', 'The ticked guests are marked as bounced.')}>Mark bounced</button></div>
            </div>
          ) : null}
        </section>
        <section className="ec-card">
          <div className="ec-card-head"><h2>2 · Record what went out</h2></div>
          <label className="ec-drop is-small">
            <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={e => { fromFile(e.target.files[0]); e.target.value = ''; }} />
            <b>Upload the mail-merge report or a list of emails</b>
            <small className="ec-muted">Any Excel/CSV/text file: every email address in it is matched to the guest list.</small>
          </label>
          <label className="ec-field"><span>…or paste email addresses (e.g. bounce messages)</span><textarea rows={3} value={paste} onChange={e => setPaste(e.target.value)} placeholder="one@example.com, two@example.com" /></label>
          <button type="button" className="ec-btn" onClick={fromPaste} disabled={!paste.trim()}>Find these addresses</button>
          {found ? (
            <div className="ec-found" role="status">
              <p>From {found.from}: <b>{found.matched.length}</b> guests found{found.unknown.length ? <> · <b>{found.unknown.length}</b> addresses not on the guest list</> : null}.</p>
              {found.unknown.length ? <details><summary>Not on the list</summary><p className="ec-small ec-muted">{found.unknown.slice(0, 50).join(', ')}{found.unknown.length > 50 ? '…' : ''}</p></details> : null}
              <div className="ec-actions">
                <button type="button" className="ec-btn is-primary" disabled={!found.matched.length} onClick={() => mark(found.matched.map(g => g.id), 'sent', found.matched.length + ' guests from ' + found.from + ' are marked as emailed.')}>Mark {found.matched.length} as sent</button>
                <button type="button" className="ec-btn is-danger" disabled={!found.matched.length} onClick={() => mark(found.matched.map(g => g.id), 'bounced', found.matched.length + ' guests from ' + found.from + ' are marked as bounced: they need an SMS, a call or a corrected email.')}>Mark {found.matched.length} as bounced</button>
                <button type="button" className="ec-link" onClick={() => setFound(null)}>Cancel</button>
              </div>
            </div>
          ) : null}
          <div className="ec-card-head ec-gap"><h3>Or count a batch</h3></div>
          <p className="ec-muted ec-small">When you only know how many went out (for example sent from another mailbox).</p>
          <div className="ec-form-row">
            <label className="ec-field is-narrow"><span>Emails sent</span><input type="number" min="1" inputMode="numeric" value={n} onChange={e => setN(e.target.value)} /></label>
            <label className="ec-field"><span>Note</span><input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Zone 3 list, from the HR mailbox" /></label>
            <button type="button" className="ec-btn" onClick={batch}>Count batch</button>
          </div>
        </section>
      </div>
    </div>
  );
}
