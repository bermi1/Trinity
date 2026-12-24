import { useState } from 'react';
import { MemoCard, MemoComposer } from './MemoPage';
import { Btn, Pill, Empty, faceStyle, faceText } from '../../ui/kit';
import BriefItem from '../../components/BriefItem';
import ProjectNow from './ProjectNow';

const TONE = { amber: ['#FBF1DD', '#8A6414'], green: ['#E6F4EC', '#1F7549'], red: ['#FBEDEE', '#B23A46'], blue: ['#E9EFFA', '#3559A8'] };
const Face = ({ p, size = 28 }) => <span className="pv-face" style={{ background: p.c, width: size, height: size, fontSize: size < 26 ? 9.5 : 11 }} title={p.n}>{p.i}</span>;
const Field = ({ l, children }) => <div className="rc-field"><dt>{l}</dt><dd>{children}</dd></div>;

function Feed({ P }) {
  const [t, setT] = useState('');
  return (
    <aside className="rc-feed" aria-label="Activity">
      <form className="rc-note" onSubmit={e => { e.preventDefault(); if (P.addNote(t)) setT(''); }}>
        <textarea value={t} onChange={e => setT(e.target.value)} placeholder="Log a note for the team on this project…" rows={2} aria-label="Note" />
        <Btn kind="dark" disabled={!t.trim()}>Log note</Btn>
      </form>
      <h3 className="rc-feed-h">Activity</h3>
      {P.feed.length ? (
        <ol className="rc-events">
          {P.feed.map((e, i) => (
            <li key={i} className={'is-' + e.tone}>
              <Face p={e.w} size={28} />
              <div>
                <p><b>{e.w.n.split(' ')[0]}</b> · {e.t}{e.at ? <time>{e.at}</time> : null}</p>
                {e.s ? <span className={e.note ? 'rc-bubble' : ''}>{e.s}</span> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : <Empty>Nothing yet.</Empty>}
    </aside>
  );
}

// Up to 3 purchase orders per project: each with its own number, vendor number, date and file.
function PurchaseOrder({ P }) {
  const po = P.po, list = po.list || [];
  const [adding, setAdding] = useState(false);
  return (
    <section className="rc-sec" aria-label="Purchase order">
      <h3><span className="rc-dot" style={{ background: po.has ? '#2E9B63' : '#D89B2B' }} />{list.length > 1 ? 'Purchase orders · ' + list.length + ' received' : 'Purchase order · ' + (po.has ? 'received' : 'not received')}</h3>
      {po.early ? <p className="bi-ret">Work has started before the client’s PO. Follow it up.</p> : null}
      {list.map(x => <OnePO key={x.i + x.no + x.date} x={x} n={list.length > 1 ? x.i + 1 : 0} can={po.can} />)}
      {!po.has ? (po.can ? <POForm save={po.save} label="Save purchase order" /> : <p className="k-sub">Management or the PA records the client’s purchase order.</p>) : null}
      {po.canAdd ? (adding
        ? <POForm save={async f => { const m = await po.add(f); if (!m) setAdding(false); return m; }} onCancel={() => setAdding(false)} label={'Save PO ' + (list.length + 1)} title={'PO ' + (list.length + 1)} />
        : <div className="rc-row"><Btn kind="ghost" onClick={() => setAdding(true)}>+ Add another PO ({list.length} of 3)</Btn></div>) : null}
    </section>
  );
}
function OnePO({ x, n, can }) {
  const [edit, setEdit] = useState(false);
  if (edit) return <POForm init={x} save={async f => { const m = await x.save(f); if (!m) setEdit(false); return m; }} onCancel={() => setEdit(false)} label="Save purchase order" title={n ? 'PO ' + n : ''} hasFile={x.file} />;
  return (
    <div className="po-one">
      {n ? <p className="k-sub"><b>PO {n}</b></p> : null}
      <dl className="rc-fields"><Field l="PO number">{x.no}</Field><Field l="Vendor number">{x.vendor || '—'}</Field><Field l="PO date">{x.date}</Field><Field l="Recorded by">{x.by}</Field></dl>
      <div className="rc-row">
        {x.file ? <button type="button" className="cr-file" onClick={x.file.open}><span className="cr-doc">PO</span><span><b>{x.file.name}</b><small>Client purchase order</small></span></button> : null}
        {can ? <Btn kind="ghost" onClick={() => setEdit(true)}>Edit</Btn> : null}
        {can && x.remove ? <Btn kind="ghost" onClick={() => { if (window.confirm('Remove PO ' + x.no + ' from this project?')) x.remove(); }}>Remove</Btn> : null}
      </div>
    </div>
  );
}
function POForm({ init, save, onCancel, label, title, hasFile }) {
  const [f, setF] = useState({ no: init ? init.no : '', vendor: init ? init.vendor : '', date: init ? init.date : '', file: null });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k, v) => { setErr(''); setF(y => Object.assign({}, y, { [k]: v })); };
  return (
    <div className="pn-form">
      {title ? <p className="k-sub"><b>{title}</b></p> : null}
      <div className="fh-three">
        <label className="ff"><span className="ff-l">PO number</span><input value={f.no} onChange={e => set('no', e.target.value)} placeholder="e.g. PO-55821" /></label>
        <label className="ff"><span className="ff-l">Vendor number</span><input value={f.vendor} onChange={e => set('vendor', e.target.value)} placeholder="Our number at the client" /></label>
        <label className="ff"><span className="ff-l">PO date</span><input type="date" value={f.date} onChange={e => set('date', e.target.value)} /></label>
      </div>
      <label className="bi-up"><input type="file" accept=".pdf,image/*" onChange={e => set('file', e.target.files[0] || null)} aria-label="PO file" />{f.file ? '✓ ' + f.file.name : hasFile ? '✓ ' + hasFile.name : '↑ Attach the PO (PDF or photo)'}</label>
      {err ? <div className="fm-err" role="alert">{err}</div> : null}
      <div className="fh-row">{onCancel ? <button type="button" className="me-cancel" onClick={onCancel}>Cancel</button> : null}<button type="button" className="me-save" disabled={busy} onClick={async () => { setBusy(true); const m = await save(f); setBusy(false); if (m) setErr(m); }}>{label}</button></div>
    </div>
  );
}

// Venue, setup date and pax: shown to everyone on the project; changed by those who manage it.
function EventDetails({ E }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ venue: E.venue, setupDate: E.setupDate, pax: E.paxN ? String(E.paxN) : '' });
  const [err, setErr] = useState('');
  const set = (k, v) => { setErr(''); setF(x => Object.assign({}, x, { [k]: v })); };
  const open = () => { setF({ venue: E.venue, setupDate: E.setupDate, pax: E.paxN ? String(E.paxN) : '' }); setErr(''); setEdit(true); };
  return (
    <section className="rc-sec" aria-label="Event details">
      <h3><span className="rc-dot" style={{ background: '#B49A5A' }} />Event details{E.canEdit && !edit ? <button type="button" className="td-start" style={{ marginLeft: 'auto' }} onClick={open} aria-label="Edit event details">Edit</button> : null}</h3>
      {edit ? (
        <div className="pn-form">
          <div className="fh-three">
            <label className="ff"><span className="ff-l">Venue</span><input value={f.venue} onChange={e => set('venue', e.target.value)} placeholder="e.g. Mlimani City Hall" maxLength={200} /></label>
            <label className="ff"><span className="ff-l">Setup date</span><input type="date" value={f.setupDate} onChange={e => set('setupDate', e.target.value)} /></label>
            <label className="ff"><span className="ff-l">Pax (number of people)</span><input inputMode="numeric" value={f.pax} onChange={e => set('pax', e.target.value.replace(/[^\d]/g, ''))} placeholder="e.g. 250" /></label>
          </div>
          {err ? <div className="fm-err" role="alert">{err}</div> : null}
          <div className="fh-row"><button type="button" className="me-cancel" onClick={() => setEdit(false)}>Cancel</button><button type="button" className="me-save" onClick={() => { const m = E.save(f); if (m) setErr(m); else setEdit(false); }}>Save event details</button></div>
        </div>
      ) : (
        <dl className="pv-event">
          <div><dt>Venue</dt><dd className={E.venue ? '' : 'is-empty'}>{E.venue || 'Not set'}</dd></div>
          <div><dt>Setup date</dt><dd className={E.setup ? '' : 'is-empty'}>{E.setup || 'Not set'}</dd></div>
          <div><dt>Pax</dt><dd className={E.pax ? '' : 'is-empty'}>{E.pax ? E.pax + ' people' : 'Not set'}</dd></div>
        </dl>
      )}
    </section>
  );
}

// GM / Management: put the project at any stage (e.g. Ongoing or Completed) without the full procedure,
// and set the agreed value and the budget.
const tzs = v => (String(v || '').replace(/\D/g, '') ? Number(String(v).replace(/\D/g, '')).toLocaleString('en-US') : '');
function ManageProject({ M }) {
  const [to, setTo] = useState(''), [note, setNote] = useState(''), [err, setErr] = useState('');
  const [money, setMoney] = useState(false), [f, setF] = useState({ val: M.val, bud: M.bud, note: '' }), [merr, setMerr] = useState('');
  const pick = M.stages.find(s => s.k === to);
  const [offOpen, setOffOpen] = useState(false), [why, setWhy] = useState(''), [offNote, setOffNote] = useState(''), [offErr, setOffErr] = useState('');
  if (M.off) return (
    <section className="rc-sec pm-manage" aria-label="Manage project">
      <h3><span className="rc-dot" style={{ background: '#6E6A7C' }} />{M.off}</h3>
      <p className="k-sub" style={{ margin: '0 0 8px' }}>This job did not happen. Its record is kept and it is not counted as completed work.</p>
      <div className="rc-row"><Btn kind="ghost" onClick={M.bringBack}>Bring it back</Btn></div>
    </section>
  );
  return (
    <section className="rc-sec pm-manage" aria-label="Manage project">
      <h3><span className="rc-dot" style={{ background: '#2B1459' }} />Manage project<small className="k-sub" style={{ marginLeft: 8, fontWeight: 500 }}>GM · Management</small></h3>
      <p className="k-sub" style={{ margin: '0 0 8px' }}>Set the stage directly when a project didn’t go through every step (already agreed, already running, or done).</p>
      <div className="ff-chips" role="radiogroup" aria-label="Set stage">
        {M.stages.map(s => <button key={s.k} type="button" role="radio" aria-checked={s.on || to === s.k} className={(s.on ? 'is-now ' : '') + (to === s.k ? 'is-on' : '') + (s.k === 'execution' || s.k === 'closed' ? ' is-key' : '')} disabled={s.on} onClick={() => { setTo(s.k); setErr(''); }}>{s.l}{s.on ? ' · now' : ''}</button>)}
      </div>
      {pick ? (
        <div className="pn-form" style={{ marginTop: 10 }}>
          <label className="ff"><span className="ff-l">Comment · optional</span><input value={note} onChange={e => setNote(e.target.value)} placeholder={pick.k === 'closed' ? 'e.g. Event delivered, client happy' : pick.k === 'execution' ? 'e.g. Agreed by phone, work already started' : 'What changed'} /></label>
          {err ? <div className="fm-err" role="alert">{err}</div> : null}
          <div className="fh-row"><button type="button" className="me-cancel" onClick={() => { setTo(''); setNote(''); }}>Cancel</button><button type="button" className="me-save" onClick={() => { const m = M.setStage(to, note); if (m) setErr(m); else { setTo(''); setNote(''); } }}>Mark as {pick.l}</button></div>
        </div>
      ) : null}
      {!offOpen ? <div className="rc-row" style={{ marginTop: 10 }}><Btn kind="ghost" onClick={() => setOffOpen(true)}>This job did not happen</Btn></div> : (
        <div className="pn-form" style={{ marginTop: 10 }}>
          <span className="ff-l">What happened?</span>
          <div className="ff-chips" role="radiogroup" aria-label="What happened">
            {M.offs.map(o => <button key={o.k} type="button" role="radio" aria-checked={why === o.k} className={why === o.k ? 'is-on' : ''} onClick={() => { setWhy(o.k); setOffErr(''); }}>{o.l}</button>)}
          </div>
          <label className="ff"><span className="ff-l">Comment · optional</span><input value={offNote} onChange={e => setOffNote(e.target.value)} placeholder="e.g. Client chose another supplier" /></label>
          {offErr ? <div className="fm-err" role="alert">{offErr}</div> : null}
          <div className="fh-row"><button type="button" className="me-cancel" onClick={() => { setOffOpen(false); setWhy(''); setOffErr(''); }}>Cancel</button><button type="button" className="me-save" onClick={() => { const m = M.markOff(why, offNote); if (m) setOffErr(m); }}>Save</button></div>
        </div>
      )}
      <div className="pm-money">
        <div><small>Agreed value</small><b>{M.val && M.val !== '0' ? 'TZS ' + tzs(M.val) : 'Not set'}</b></div>
        <div><small>Budget</small><b>{M.bud && M.bud !== '0' ? 'TZS ' + tzs(M.bud) : 'Not set'}</b></div>
        {!money ? <button type="button" className="td-start" onClick={() => { setF({ val: M.val, bud: M.bud, note: '' }); setMerr(''); setMoney(true); }}>Update value / budget</button> : null}
      </div>
      {money ? (
        <div className="pn-form">
          <div className="fh-two">
            <label className="ff"><span className="ff-l">Agreed value (TZS)</span><input inputMode="numeric" value={tzs(f.val)} onChange={e => setF({ ...f, val: e.target.value.replace(/\D/g, '') })} placeholder="0" aria-label="Agreed value" /></label>
            <label className="ff"><span className="ff-l">Budget (TZS)</span><input inputMode="numeric" value={tzs(f.bud)} onChange={e => setF({ ...f, bud: e.target.value.replace(/\D/g, '') })} placeholder="0" aria-label="Budget" /></label>
          </div>
          <label className="ff"><span className="ff-l">Note · optional</span><input value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder="e.g. Client added a second day" /></label>
          {merr ? <div className="fm-err" role="alert">{merr}</div> : null}
          <div className="fh-row"><button type="button" className="me-cancel" onClick={() => setMoney(false)}>Cancel</button><button type="button" className="me-save" onClick={() => { const m = M.saveMoney(f); if (m) setMerr(m); else setMoney(false); }}>Save</button></div>
        </div>
      ) : null}
    </section>
  );
}

function Overview({ P, M }) {
  return (
    <div className="rc-sections">
      {P.po && (P.po.can || P.po.has || P.money) ? <PurchaseOrder P={P} /> : null}
      {P.clientPart ? (
        <section className="rc-sec">
          <h3><span className="rc-dot" style={{ background: '#3559A8' }} />Client Service</h3>
          <dl className="rc-fields">
            <Field l="Account owner">{P.clientPart.owner}</Field>
            {P.clientPart.contact ? <Field l="Client contact">{P.clientPart.contact}</Field> : null}
            {P.clientPart.src ? <Field l="Came in by">{P.clientPart.src}</Field> : null}
            {P.clientPart.value ? <Field l="Agreed value">{P.clientPart.value}</Field> : null}
          </dl>
          <div className="rc-row">
            {P.clientPart.proposal ? <button type="button" className="cr-file" onClick={P.clientPart.proposal.open}><span className="cr-doc">PDF</span><span><b>{P.clientPart.proposal.name}</b><small>Proposal sent to the client</small></span></button> : null}
            {P.clientPart.openLead ? <Btn kind="ghost" onClick={P.clientPart.openLead}>Lead history</Btn> : null}
          </div>
        </section>
      ) : null}

      <ProjectMemos P={P} M={M} />

      <section className="rc-sec">
        <h3><span className="rc-dot" style={{ background: '#B49A5A' }} />{P.budget || P.pmOpts ? 'Operations' : 'Team'}</h3>
        {P.pmOpts ? (
          <div className="ff" data-field="Project Manager">
            <span className="ff-l">Project Manager{!P.pmSet ? <em> · choose one</em> : null}</span>
            <div className="ff-people" role="radiogroup" aria-label="Project Manager">
              {P.pmOpts.map(p => (
                <button key={p.k} type="button" role="radio" aria-checked={P.pm === p.n} aria-label={p.n} className={P.pm === p.n ? 'is-on' : ''} onClick={() => P.setPM(p.k)}>
                  <span className="ff-face" style={faceStyle(p)}>{faceText(p)}</span><span className="ff-name">{p.n.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="pv-team">{P.team.length ? P.team.map(p => <span key={p.k} className="pv-member"><Face p={p} size={26} />{p.n.split(' ')[0]}</span>) : <span className="k-sub">No team yet</span>}</div>
        {P.teamPick ? (
          <div className="ff" data-field="Execution team">
            <span className="ff-l">Execution team · tap to add or remove</span>
            <div className="ff-people" role="group" aria-label="Execution team">
              {P.teamPick.people.map(p => (
                <button key={p.k} type="button" aria-pressed={P.teamPick.on.includes(p.k)} aria-label={p.n} className={P.teamPick.on.includes(p.k) ? 'is-on' : ''} onClick={() => P.teamPick.toggle(p.k)}>
                  <span className="ff-face" style={faceStyle(p)}>{faceText(p)}</span><span className="ff-name">{p.n.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {P.budget ? (
          <div className="pv-budget">
            <div className="pv-budnums">
              <span><small>Internal budget</small><b>{P.budget.bud}</b></span>
              <span><small>Spent</small><b>{P.budget.spent}</b></span>
              <span><small>Left</small><b className={P.budget.over ? 'is-red' : ''}>{P.budget.left}</b></span>
            </div>
            <div className="pv-bar"><i style={{ width: Math.min(100, P.budget.pct) + '%', background: P.budget.over ? '#D9535F' : 'linear-gradient(90deg,#2B1459,#6D3CC2)' }} /></div>
            <span className="k-sub">{P.budget.pct}% of the internal budget used</span>
          </div>
        ) : null}
      </section>

      {P.proposalFile ? (
        <section className="rc-sec">
          <h3><span className="rc-dot" style={{ background: '#3559A8' }} />Proposal</h3>
          <button type="button" className="cr-file" onClick={P.proposalFile.open}><span className="cr-doc">PDF</span><span><b>{P.proposalFile.name}</b><small>Uploaded by {P.proposalFile.by} · {P.proposalFile.at}{P.proposalFile.note ? ' · ' + P.proposalFile.note : ''}</small></span></button>
        </section>
      ) : null}
      {P.budgetSheet ? (
        <section className="rc-sec">
          <h3><span className="rc-dot" style={{ background: '#B49A5A' }} />Internal budget · {P.budgetSheet.st}</h3>
          <div className="fr-table-wrap"><table className="fr-table"><thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Unit cost</th><th className="r">Total</th></tr></thead>
            <tbody>{P.budgetSheet.lines.map((l, i) => <tr key={i}><td>{l.item}</td><td className="r">{l.qty}</td><td className="r">{l.cost}</td><td className="r">{l.total}</td></tr>)}</tbody></table></div>
          <div className="pv-budnums"><span><small>Internal budget</small><b>{P.budgetSheet.internal}</b></span><span><small>Project value</small><b>{P.budgetSheet.value}</b></span><span><small>Margin</small><b>{P.budgetSheet.margin}</b></span></div>
          {P.budgetSheet.gm || P.budgetSheet.mgmt ? <p className="k-sub">{P.budgetSheet.gm ? 'GM: ' + P.budgetSheet.gm : ''}{P.budgetSheet.mgmt ? ' · Management: ' + P.budgetSheet.mgmt : ''}</p> : null}
          {P.budgetSheet.file ? <button type="button" className="cr-file" onClick={P.budgetSheet.file.open}><span className="cr-doc">XLS</span><span><b>{P.budgetSheet.file.name}</b><small>Budget file</small></span></button> : null}
        </section>
      ) : null}
      {P.money ? (
        <section className="rc-sec">
          <h3><span className="rc-dot" style={{ background: '#2E9B63' }} />Finance</h3>
          <div className="pv-budnums">
            <span><small>Contract value</small><b>{P.money.val}</b></span>
            <span><small>Invoiced</small><b>{P.money.invoiced}</b></span>
            {P.money.margin ? <span><small>Margin</small><b>{P.money.margin}</b></span> : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}

// A project as one record, the way Odoo and Zoho show it: breadcrumb and actions, the stage bar,
// the key fields, count buttons that open each part, and the activity on the side.
// What appears depends on the person: each department sees the part it adds.
// Memos about this project, and the work attached through them.
function ProjectMemos({ P, M }) {
  const [write, setWrite] = useState(false);
  if (!P.memos.length && !P.files.length && !P.canMemo) return null;
  return (
    <section className="rc-sec" aria-label="Memos and files">
      <h3><span className="rc-dot" style={{ background: '#6D3CC2' }} />Memos & files{P.canMemo ? <button type="button" className="td-start" style={{ marginLeft: 'auto' }} onClick={() => setWrite(!write)}>Send memo</button> : null}</h3>
      {write ? <MemoComposer M={M} project={P.id} onDone={() => setWrite(false)} /> : null}
      {P.memos.length ? <ul className="mm-list">{P.memos.map(m => <MemoCard key={m.id} m={m} />)}</ul> : <p className="k-sub">No memos on this project yet.</p>}
      {P.files.length ? <div className="mm-files">{P.files.map((f, i) => <button key={i} type="button" className="mm-file" onClick={f.open} title={f.name}>{f.img ? <img src={f.img} alt="" /> : <span className="bi-doc">FILE</span>}<span><b>{f.name}</b><small>{f.by} · {f.at}</small></span></button>)}</div> : null}
    </section>
  );
}

export default function ProjectView({ v }) {
  const P = v.PV;
  if (P.none) return <div className="rc-sheet"><Empty>This project is not shared with you.</Empty><Btn kind="ghost" onClick={P.back}>Back to projects</Btn></div>;
  const tab = P.tabs.some(t => t.k === P.tab) ? P.tab : 'overview';
  return (
    <div className="rc">
      <div className="rc-bar">
        <nav className="rc-crumbs" aria-label="Breadcrumb"><button type="button" onClick={P.back}>Projects</button><span>/</span><b>{P.id}</b></nav>
        <div className="rc-acts">
          {P.addTask ? <Btn kind="ghost" onClick={P.addTask}>Assign task</Btn> : null}
          {P.reqMoney ? <Btn kind="ghost" onClick={P.reqMoney}>Request money</Btn> : null}
          {P.newBrief ? <Btn kind="ghost" onClick={P.newBrief}>Send design brief</Btn> : null}
          {P.money && P.money.invoice ? <Btn kind="ghost" onClick={P.money.invoice}>Create invoice</Btn> : null}
          {P.jobCard ? <Btn kind="ghost" onClick={P.jobCard}>Make job card</Btn> : null}
        </div>
      </div>

      <ol className="rc-status" aria-label="Stage">
        {P.stages.map(s => <li key={s.l} className={s.done ? 'is-done' : s.cur ? 'is-cur' : ''} aria-current={s.cur ? 'step' : undefined}>{s.l}</li>)}
      </ol>

      {P.now ? <ProjectNow key={P.now.flow + (P.now.returned ? 'r' : '')} N={P.now} /> : null}
      <div className="rc-body">
        <article className="rc-sheet">
          <header className="rc-title">
            <div>
              <span className="pv-id">{P.client}</span>
              <h1>{P.name}</h1>
            </div>
            <Pill l={P.st.l} bg={P.st.bg} fg={P.st.fg} />
          </header>
          <dl className="rc-fields rc-main">
            <Field l="Client">{P.client}</Field>
            <Field l="Project Manager">{P.pmSet ? P.pm : <em className="rc-missing">Not chosen yet</em>}</Field>
            <Field l="Due">{P.due}</Field>
            <Field l="Stage">{P.stageLabel}</Field>
          </dl>
          {P.event ? <div className="pv-event-wrap"><EventDetails key={P.event.venue + P.event.setupDate + P.event.paxN} E={P.event} /></div> : null}
          {P.manage ? <div className="pv-event-wrap"><ManageProject key={P.id + ':' + P.manage.stage + ':' + P.manage.off + ':' + P.manage.val + ':' + P.manage.bud} M={P.manage} /></div> : null}

          <div className="rc-smart" role="tablist">
            {P.tabs.map(t => (
              <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} className={tab === t.k ? 'is-on' : ''} onClick={() => P.setTab(t.k)}>
                {t.n ? <b>{t.n}</b> : null}<span>{t.l}</span>
              </button>
            ))}
          </div>

          <div className="rc-tab">
            {tab === 'overview' ? <Overview P={P} M={v.MEMO} /> : null}
            {tab === 'designs' ? (P.briefs.length ? <ul className="bi-list">{P.briefs.map(b => <BriefItem key={b.id} b={b} designers={P.designers} showFrom />)}</ul> : <Empty>No design brief yet.</Empty>) : null}
            {tab === 'tasks' ? (
              P.tasks.length ? (
                <ul className="td-list">
                  {P.tasks.map(t => (
                    <li key={t.id} className={'td-item' + (t.done ? ' is-done' : '')}>
                      <button type="button" className="td-tick" onClick={t.toggle} aria-pressed={t.done} aria-label={(t.done ? 'Not done: ' : 'Done: ') + t.t}>{t.done ? '✓' : ''}</button>
                      <span className="td-text">{t.t}<span className="td-meta"><span>{t.who}</span><span>Due {t.due}</span></span></span>
                      <Face p={t.wi} size={26} />
                    </li>
                  ))}
                </ul>
              ) : <Empty>No tasks for you on this project.</Empty>
            ) : null}
            {tab === 'money' && P.reqSum ? (
              <div className="pv-budnums" data-testid="req-sum">
                <span><small>Requested</small><b>{P.reqSum.requested}</b></span>
                <span><small>Paid</small><b>{P.reqSum.paid}</b></span>
                <span><small>Waiting</small><b>{P.reqSum.waiting}</b></span>
                {P.reqSum.book ? <span><small>Cash book</small><b>{P.reqSum.book}</b></span> : null}
                <span><small>Total spent</small><b>{P.reqSum.spent}</b></span>
              </div>
            ) : null}
            {tab === 'money' ? (
              P.reqs.length ? (
                <ul className="mr-list">
                  {P.reqs.map(r => (
                    <li key={r.id}><button type="button" onClick={r.open}>
                      <span><b>{r.what}</b><small>{r.who} · {r.id}</small>{r.items ? <small>{r.items}</small> : null}</span>
                      <span className="mr-right"><b>{r.amt}</b><Pill l={r.status} bg={TONE[r.tone][0]} fg={TONE[r.tone][1]} /></span>
                    </button></li>
                  ))}
                </ul>
              ) : <Empty>No money requests.</Empty>
            ) : null}
            {tab === 'jobcards' && P.jobCards ? (
              P.jobCards.length ? <ul className="mr-list">{P.jobCards.map(j => <li key={j.id}><button type="button" onClick={j.open}><span><b>{j.no}</b><small>{j.date} · {j.lines} line{j.lines === 1 ? '' : 's'}</small></span><span className="mr-right"><span className="k-sub">{j.stepL}</span></span></button></li>)}</ul> : <Empty>No job card yet. After the work (or the invoice), make one for the client to sign.</Empty>
            ) : null}
            {tab === 'invoices' && P.money ? (
              P.money.invoices.length ? <ul className="mr-list">{P.money.invoices.map(i => <li key={i.id}><button type="button"><span><b>{i.id}</b><small>Due {i.due}</small></span><span className="mr-right"><b>{i.v}</b><span className="k-sub">{i.st}</span></span></button></li>)}</ul> : <Empty>No invoices yet.</Empty>
            ) : null}
          </div>
        </article>
        <Feed P={P} />
      </div>
    </div>
  );
}
