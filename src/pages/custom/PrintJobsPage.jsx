import { useState } from 'react';
import { PageHead, Card, Btn, Pill, Empty } from '../../ui/kit';

const TONE = { new: ['#FBF1DD', '#8A6414'], ongoing: ['#E9EFFA', '#3559A8'], done: ['#E6F4EC', '#1F7549'] };
const blank = () => ({ p: '', pn: '', desc: '', date: new Date().toISOString().slice(0, 10), qty: '', measures: '', cost: '', who: '', from: '' });

function Field({ l, children }) { return <label className="ff"><span className="ff-l">{l}</span>{children}</label>; }

function NewJob({ P, close }) {
  const [f, setF] = useState(blank());
  const [err, setErr] = useState('');
  const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const send = () => { const m = P.add(f); setErr(m); if (!m) close(); };
  return (
    <div className="ff-form" data-pj-form>
      <Field l="Project">
        <select value={f.p} onChange={e => set('p', e.target.value)} aria-label="Project">
          <option value="">Choose a project…</option>
          {P.projects.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
        </select>
      </Field>
      {!f.p ? <Field l="…or type the project name"><input value={f.pn} onChange={e => set('pn', e.target.value)} aria-label="Project name" /></Field> : null}
      <Field l="Short description"><input value={f.desc} onChange={e => set('desc', e.target.value)} placeholder="e.g. 3 roll-up banners, 2 backdrops" aria-label="Short description" /></Field>
      <Field l="Date"><input type="date" value={f.date} onChange={e => set('date', e.target.value)} aria-label="Date" /></Field>
      <Field l="Quantity"><input inputMode="numeric" value={f.qty} onChange={e => set('qty', e.target.value)} aria-label="Quantity" /></Field>
      <Field l="Measures"><input value={f.measures} onChange={e => set('measures', e.target.value)} placeholder="e.g. 85 × 200 cm" aria-label="Measures" /></Field>
      <Field l="Cost (TZS)"><input inputMode="numeric" value={f.cost} onChange={e => set('cost', e.target.value)} aria-label="Cost" /></Field>
      {P.assign ? (
        <Field l="Assign to (Printing)">
          <select value={f.who} onChange={e => set('who', e.target.value)} aria-label="Assign to">
            <option value="">Choose…</option>
            {P.team.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        </Field>
      ) : (
        <Field l="Received from (Creative)">
          <select value={f.from} onChange={e => set('from', e.target.value)} aria-label="Received from">
            <option value="">Choose…</option>
            {P.creative.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        </Field>
      )}
      {err ? <span className="fm-err">{err}</span> : null}
      <div className="mr-acts"><Btn kind="dark" onClick={send}>{P.assign ? 'Send to Printing' : 'Record job'}</Btn><Btn kind="ghost" onClick={close}>Cancel</Btn></div>
    </div>
  );
}

function Job({ j, P }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ desc: j.desc, qty: String(j.qty), measures: j.measures, cost: String(j.costN) });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const pick = async e => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    const bad = P.fileProblem({ name: file.name, size: file.size }); if (bad) { setErr(bad); return; }
    setBusy(true); const m = await j.attach(file); setBusy(false); setErr(m || '');
  };
  const save = () => { const m = j.save(f); setErr(m); if (!m) setEdit(false); };
  const facts = [j.date, j.qty ? 'Qty ' + j.qty : '', j.measures, j.cost].filter(Boolean).join(' · ');
  return (
    <li className="mr-item" data-pj={j.id}>
      <div className="mr-row">
        <span className="mr-left"><b>{j.desc}</b><small>{j.pn}</small><small>{facts}</small><small>{'For ' + j.who + (j.by ? ' · from ' + j.by : '') + (j.doneAt ? ' · done ' + j.doneAt : '')}</small></span>
        <span className="mr-right"><Pill l={j.status} bg={TONE[j.st][0]} fg={TONE[j.st][1]} /></span>
      </div>
      {edit ? (
        <div className="ff-form">
          <Field l="Short description"><input value={f.desc} onChange={e => set('desc', e.target.value)} aria-label="Edit description" /></Field>
          <Field l="Quantity"><input inputMode="numeric" value={f.qty} onChange={e => set('qty', e.target.value)} aria-label="Edit quantity" /></Field>
          <Field l="Measures"><input value={f.measures} onChange={e => set('measures', e.target.value)} aria-label="Edit measures" /></Field>
          <Field l="Cost (TZS)"><input inputMode="numeric" value={f.cost} onChange={e => set('cost', e.target.value)} aria-label="Edit cost" /></Field>
          <div className="mr-acts"><Btn kind="dark" onClick={save}>Save</Btn><Btn kind="ghost" onClick={() => setEdit(false)}>Cancel</Btn></div>
        </div>
      ) : null}
      {j.files.length ? <div className="mr-acts">{j.files.map((x, i) => <Btn key={i} kind="ghost" onClick={x.open}>{'📎 ' + x.name}</Btn>)}</div> : null}
      <div className="mr-acts">
        {j.canMove && j.st === 'new' ? <Btn kind="dark" onClick={j.start}>Start · Ongoing</Btn> : null}
        {j.canMove && j.st !== 'done' ? <Btn kind={j.st === 'ongoing' ? 'dark' : 'ghost'} onClick={j.done}>Submit · Done ✅</Btn> : null}
        {j.canMove && j.st === 'done' ? <Btn kind="ghost" onClick={j.reopen}>Reopen</Btn> : null}
        {j.canEdit && !edit ? <Btn kind="ghost" onClick={() => setEdit(true)}>Edit details</Btn> : null}
        {j.canEdit ? <label className="bi-up"><input type="file" accept=".xlsx,.xls,.xlsm,.csv,.ods,.pdf,image/*" onChange={pick} aria-label={'Attach costs file to ' + j.desc} />{busy ? 'Uploading…' : '↑ Attach Excel (materials & expenses)'}</label> : null}
      </div>
      {err ? <span className="fm-err">{err}</span> : null}
    </li>
  );
}

// Printing jobs: Creative or Management assign; Printing works them New → Ongoing → Done ✅.
export default function PrintJobsPage({ v }) {
  const P = v.PJ;
  const [open, setOpen] = useState(false);
  if (!P) return <Card><Empty>This page is for Printing, Creative and Management.</Empty></Card>;
  return (
    <>
      <PageHead kicker="Printing department" title="Printing jobs" sub={P.assign ? 'Give print work straight to the Printing team and follow it to Done.' : 'Work given to you by Creative. Start it, attach the costs, and submit it when it is done.'}>
        {!open ? <Btn kind="dark" onClick={() => setOpen(true)}>{P.assign ? 'New print job' : 'Record a job received'}</Btn> : null}
      </PageHead>
      {open ? <Card title={P.assign ? 'New print job' : 'Job received from Creative'}><NewJob P={P} close={() => setOpen(false)} /></Card> : null}
      {P.cols.map(c => (
        <Card key={c.k} title={c.l + ' · ' + c.list.length}>
          {c.list.length ? <ul className="mr-list">{c.list.map(j => <Job key={j.id} j={j} P={P} />)}</ul> : <Empty>{c.k === 'done' ? 'Nothing finished yet.' : 'None.'}</Empty>}
        </Card>
      ))}
    </>
  );
}
