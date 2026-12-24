import { useState } from 'react';
import { PageHead, Btn, Pill, Empty } from '../../ui/kit';
import Icon from '../../mobile/Icon';
import { IC } from '../../logic/constants';
import { canShareFile } from '../../lib/htmlPdf';
import { SearchPick } from './FinanceHub';

// Job cards: after a project or an invoice, the card the client signs before payment.
// Draft → Stamped (print it, the client signs) → Client signed → Sent for payment → Paid ✅.
const TONE = { draft: ['#F1EEF6', '#6E6A7C'], issued: ['#FBF1DD', '#8A6414'], signed: ['#E9EFFA', '#3559A8'], payment: ['#F1EAFB', '#6D3CC2'], paid: ['#E6F4EC', '#1F7549'] };
const STEPS = ['Draft', 'Stamped', 'Client signed', 'Sent for payment', 'Paid'];
const S = {
  steps: { display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 12px', padding: 0, listStyle: 'none', fontSize: 12, fontWeight: 600 },
  step: on => ({ padding: '4px 10px', borderRadius: 20, background: on === 2 ? '#2B1459' : on === 1 ? '#E6F4EC' : '#F4F1FA', color: on === 2 ? '#fff' : on === 1 ? '#1F7549' : '#8D88A0' }),
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 },
  card: { listStyle: 'none', border: '1px solid #ECE8F3', borderRadius: 12, padding: '12px 14px', marginBottom: 10, background: '#fff' },
  new: { border: '1px solid #ECE8F3', borderRadius: 12, padding: '14px 16px', marginBottom: 14, background: '#FBFAFD', display: 'grid', gap: 10 }
};
const blank = today => ({ date: today, desc: '', qty: '1', st: 'Done', rem: '' });

function F({ l, children }) { return <label className="ff"><span className="ff-l">{l}</span>{children}</label>; }

function NewCard({ J, close }) {
  const [by, setBy] = useState('inv');
  const [err, setErr] = useState('');
  const go = from => { const m = J.make(from); if (m) setErr(m); else close(); };
  return (
    <div style={S.new} data-jc-new>
      <b>New job card</b>
      <div className="k-chips">{[['inv', 'From an invoice'], ['p', 'From a project']].map(([k, l]) => <button key={k} type="button" className={by === k ? 'is-on' : ''} onClick={() => { setBy(k); setErr(''); }}>{l}</button>)}</div>
      {by === 'inv'
        ? <SearchPick value="" items={J.invoices} placeholder="Type the invoice number or client" aria="Invoice" showAll onPick={v => go({ inv: v })} onClear={() => {}} empty="No invoice found" />
        : <SearchPick value="" items={J.projects} placeholder="Type the project or client name" aria="Project" showAll onPick={v => go({ p: v })} onClear={() => {}} empty="No project found" />}
      <small className="k-sub">The card is filled in from the invoice’s items (or the project’s budget). Check the lines, then stamp it.</small>
      {err ? <span className="fm-err" role="alert">{err}</span> : null}
      <div><Btn kind="ghost" onClick={close}>Cancel</Btn></div>
    </div>
  );
}

function Editor({ j, J, done }) {
  const [f, setF] = useState({ c: j.c, pn: j.pn, dur: j.dur, date: j.date, inv: j.invId, lines: j.lines.map(l => ({ date: l.date, desc: l.desc, qty: String(l.qty || ''), st: l.st, rem: l.rem })) });
  const [err, setErr] = useState('');
  const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const setLine = (i, k, v) => setF(x => Object.assign({}, x, { lines: x.lines.map((l, n) => (n === i ? Object.assign({}, l, { [k]: v }) : l)) }));
  const save = () => { const m = j.save(f); setErr(m); if (!m && done) done(); };
  return (
    <div className="ff-form" data-jc-form style={{ marginTop: 12 }}>
      <div style={S.grid}>
        <F l="Project name"><input value={f.pn} onChange={e => set('pn', e.target.value)} placeholder="e.g. TPDC Marathon 2026" aria-label="Project name" /></F>
        <F l="Customer name"><input value={f.c} onChange={e => set('c', e.target.value)} placeholder="e.g. CRDB Bank PLC" aria-label="Customer name" /></F>
        <F l="Project duration"><input value={f.dur} onChange={e => set('dur', e.target.value)} placeholder="e.g. 1 day" aria-label="Project duration" /></F>
        <F l="Date"><input type="date" value={f.date} onChange={e => set('date', e.target.value)} aria-label="Job card date" /></F>
      </div>
      {j.invOpts.length ? (
        <F l="Invoice">
          <select value={f.inv} onChange={e => set('inv', e.target.value)} aria-label="Invoice">
            <option value="">No invoice yet</option>
            {j.invOpts.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        </F>
      ) : null}
      <div className="ff"><span className="ff-l">Work done</span>
        <div className="fh-lines">
          {f.lines.map((l, i) => (
            <div key={i} className="fh-line jc-line" data-jc-line>
              <input className="fh-line-item" value={l.desc} onChange={e => setLine(i, 'desc', e.target.value)} placeholder={'Line ' + (i + 1) + ' · e.g. Tent, Music, Banner printing'} aria-label={'Description ' + (i + 1)} />
              <label><small>Date</small><input type="date" value={l.date} onChange={e => setLine(i, 'date', e.target.value)} aria-label={'Date ' + (i + 1)} /></label>
              <label><small>Remarks</small><input value={l.rem} onChange={e => setLine(i, 'rem', e.target.value)} placeholder="optional" aria-label={'Remarks ' + (i + 1)} /></label>
              <label><small>Quantity</small><input inputMode="numeric" value={l.qty} onChange={e => setLine(i, 'qty', e.target.value.replace(/[^\d.]/g, ''))} aria-label={'Quantity ' + (i + 1)} /></label>
              <label><small>Status</small><select value={l.st} onChange={e => setLine(i, 'st', e.target.value)} aria-label={'Status ' + (i + 1)}>{J.lineSt.map(x => <option key={x}>{x}</option>)}</select></label>
              {f.lines.length > 1 ? <button type="button" className="td-x" onClick={() => setF(x => Object.assign({}, x, { lines: x.lines.filter((_, n) => n !== i) }))} aria-label={'Remove line ' + (i + 1)}>×</button> : <span />}
            </div>
          ))}
          <button type="button" className="fh-addline" onClick={() => setF(x => Object.assign({}, x, { lines: [...x.lines, blank(J.today)] }))}>+ Add line</button>
        </div>
      </div>
      {j.st === 'issued' ? <small className="k-sub">Saving a change takes the stamp off: it is stamped and printed again.</small> : null}
      {err ? <span className="fm-err" role="alert">{err}</span> : null}
      <div className="fh-row"><Btn kind="dark" onClick={save} data-jc-save>Save job card</Btn>{done ? <Btn kind="ghost" onClick={done}>Cancel</Btn> : null}</div>
    </div>
  );
}

function SignedForm({ j, J }) {
  const [f, setF] = useState({ name: '', at: J.today, file: null });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const file = async x => { const bad = j.fileProblem({ name: x.name, size: x.size }); if (bad) return setErr(bad); setBusy(true); const r = await j.upload(x); setBusy(false); if (typeof r === 'string') setErr(r); else { setErr(''); setF(y => Object.assign({}, y, { file: r })); } };
  return (
    <div className="fh-pay" data-jc-sign>
      <b>The client signed the printed card</b>
      <div style={S.grid}>
        <F l="Signed by (client’s name)"><input value={f.name} onChange={e => { setF(y => Object.assign({}, y, { name: e.target.value })); setErr(''); }} placeholder="e.g. Asha M., Marketing" aria-label="Signed by" /></F>
        <F l="Date signed"><input type="date" value={f.at} onChange={e => setF(y => Object.assign({}, y, { at: e.target.value }))} aria-label="Date signed" /></F>
      </div>
      <label className="bi-up">
        <input type="file" accept=".pdf,image/*" onChange={e => { const x = e.target.files && e.target.files[0]; e.target.value = ''; if (x) file(x); }} aria-label="Photo or scan of the signed card" />
        {busy ? 'Uploading…' : f.file ? '✓ ' + f.file.name : <><Icon d={IC.paperclip} size={15} width={2} /> Photo or scan of the signed card</>}
      </label>
      {err ? <span className="fm-err" role="alert">{err}</span> : null}
      <div className="fh-row"><Btn kind="dark" onClick={() => { const m = j.sign(f); if (m) setErr(m); }} disabled={busy}>Mark as signed</Btn></div>
    </div>
  );
}

function Card({ j, J }) {
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState('');
  const [dl, setDl] = useState('');
  const pdf = async share => { if (dl) return; setDl(share ? 'share' : 'down'); setErr(''); const m = await (share ? j.share() : j.download()); setDl(''); if (m) setErr(m); };
  const run = fn => () => { const m = fn(); if (m && m !== 'Not deleted') setErr(m); };
  const tone = TONE[j.st] || TONE.draft;
  return (
    <li style={S.card} data-jc={j.id}>
      <button type="button" onClick={j.open} style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', width: '100%' }} aria-expanded={j.sel} aria-label={'Job card ' + j.no}>
        <span style={{ minWidth: 0 }}>
          <b style={{ fontSize: 15 }}>{j.no}</b> <span className="k-sub">· {j.c}</span>
          <div className="k-sub">{[j.pn, j.dateT, j.lines.length + ' line' + (j.lines.length === 1 ? '' : 's'), j.inv ? 'Invoice ' + j.inv.no : ''].filter(Boolean).join(' · ')}</div>
        </span>
        <Pill l={j.step} bg={tone[0]} fg={tone[1]} />
      </button>
      {j.sel ? (
        <div style={{ marginTop: 12 }}>
          <ol style={S.steps} aria-label="Steps">{STEPS.map((l, k) => <li key={l} style={S.step(k < j.stepN ? 1 : k === j.stepN ? 2 : 0)} aria-current={k === j.stepN ? 'step' : undefined}>{k < j.stepN ? '✓ ' : ''}{l}</li>)}</ol>
          <div className="fh-row">
            <Btn kind="dark" icon={IC.download} onClick={() => pdf(false)} disabled={!!dl} data-jc-download>{dl === 'down' ? 'Preparing PDF…' : 'Download PDF'}</Btn>
            {canShareFile() ? <Btn kind="ghost" onClick={() => pdf(true)} disabled={!!dl}>{dl === 'share' ? 'Preparing…' : 'Share PDF'}</Btn> : null}
            <Btn kind="ghost" onClick={j.print} data-jc-open>Open / print</Btn>
            {j.doStamp ? <Btn kind="dark" onClick={run(j.doStamp)} data-jc-stamp>Stamp &amp; issue</Btn> : null}
            {j.send ? <Btn kind="dark" onClick={run(j.send)} data-jc-send>Send for payment</Btn> : null}
            {j.makeInvoice ? <Btn kind="dark" onClick={j.makeInvoice}>Create invoice</Btn> : null}
            {j.inv ? <Btn kind="ghost" onClick={j.inv.open}>Invoice {j.inv.no}</Btn> : null}
            {j.canEdit && j.st === 'issued' && !edit ? <Btn kind="ghost" onClick={() => setEdit(true)} data-jc-edit>Edit</Btn> : null}
            {j.back ? <Btn kind="ghost" onClick={run(j.back)}>Back one step</Btn> : null}
            {j.del ? <Btn kind="ghost" onClick={run(j.del)}>Delete draft</Btn> : null}
          </div>
          {err ? <div className="fm-err" role="alert">{err}</div> : null}
          {j.needsStamp ? <p className="k-sub">Waiting for Management, the GM or Finance to stamp it. The stamp appears on the PDF only after stamping.</p> : null}
          {j.st === 'issued' ? <p className="k-sub">Stamped {j.stamp}. Print it, give it to the client to sign, then record the signature below.</p> : null}
          {j.signed ? <p className="k-sub">Signed by <b>{j.signed.name}</b> on {j.signed.at}{j.signed.file ? <> · <button type="button" className="me-cancel" onClick={j.signed.file.open}><Icon d={IC.paperclip} size={15} width={2} /> {j.signed.file.name}</button></> : ' · no copy attached'}</p> : null}
          {j.sentPay ? <p className="k-sub">Sent for payment {j.sentPay}{j.inv ? ' · invoice ' + j.inv.no : ' · no invoice yet: Finance makes it'}.</p> : null}
          {j.sign ? <SignedForm j={j} J={J} /> : null}
          {edit || (j.st === 'draft' && j.canEdit) ? <Editor key={j.id + j.st} j={j} J={J} done={edit ? () => setEdit(false) : null} /> : null}
          {j.log.length ? <ul className="k-sub" style={{ margin: '12px 0 0', paddingLeft: 18 }}>{j.log.map((x, k) => <li key={k}>{x.at} · {x.t} · {x.by}</li>)}</ul> : null}
        </div>
      ) : null}
    </li>
  );
}

export default function JobCardsPage({ v }) {
  const J = v.JC;
  const [adding, setAdding] = useState(false);
  if (!J) return <Empty>Job cards are for Management, the GM, Finance, Operations and project managers.</Empty>;
  return (
    <div className="jc-page">
      <PageHead kicker="Projects" title="Job cards" sub="After a project or invoice: a stamped job card, signed by the client, then sent for payment.">
        <Btn kind="dark" onClick={() => setAdding(true)} data-jc-add>New job card</Btn>
      </PageHead>
      <div className="jc-nums">
        {[['Drafts', J.nums.draft], ['With the client', J.nums.issued], ['Signed · to send', J.nums.signed], ['Sent for payment', J.nums.payment]].map(([l, n]) => <div key={l}><span>{l}</span><b>{n}</b></div>)}
      </div>
      {adding ? <NewCard J={J} close={() => setAdding(false)} /> : null}
      <div className="k-chips fh-filter" style={{ marginBottom: 12 }}>{[['open', 'Open'], ['payment', 'Sent for payment'], ['paid', 'Paid'], ['all', 'All']].map(([k, l]) => <button key={k} type="button" className={J.filter === k ? 'is-on' : ''} onClick={() => J.setFilter(k)}>{l}</button>)}</div>
      {J.list.length ? <ul style={{ padding: 0, margin: 0 }}>{J.list.map(j => <Card key={j.id} j={j} J={J} />)}</ul> : <Empty>{J.filter === 'open' ? 'No open job cards. Make one from an invoice or a project.' : 'No job cards here.'}</Empty>}
    </div>
  );
}
