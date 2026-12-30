import { useState } from 'react';
import { Card, Btn, Empty } from '../../ui/kit';
import Icon from '../../mobile/Icon';
import { IC } from '../../logic/constants';

// Printing desk: one big "New job" button, four lists, one main button per job (it moves the job to its next step).
// Tap a job for its details: sizes, material, wastage, cost and the Excel of materials.
const COL = { todo: '#8A6414', ongoing: '#3559A8', ready: '#7A4CC2', done: '#1F7549' };
const S = {
  head: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: '4px 0 14px' },
  nums: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBottom: 14 },
  num: { background: '#fff', border: '1px solid #ECE8F3', borderRadius: 12, padding: '10px 12px' },
  job: { listStyle: 'none', border: '1px solid #ECE8F3', borderRadius: 12, padding: '12px 14px', marginBottom: 10, background: '#fff' },
  row: { display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between' },
  tag: c => ({ fontSize: 11, fontWeight: 700, color: c, background: c + '18', borderRadius: 20, padding: '2px 8px', marginLeft: 6, whiteSpace: 'nowrap' }),
  big: { minWidth: 104, padding: '12px 16px', fontSize: 15 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }
};

function F({ l, children }) { return <label className="ff"><span className="ff-l">{l}</span>{children}</label>; }

function Upload({ label, onFile, busy }) {
  return (
    <label className="bi-up">
      <input type="file" accept=".xlsx,.xls,.xlsm,.csv,.ods,.pdf,image/*" onChange={e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) onFile(f); }} aria-label={label} />
      <Icon d={IC.paperclip} size={15} width={2} /> {busy ? 'Uploading…' : label}
    </label>
  );
}

function NewJob({ P, close }) {
  const [f, setF] = useState({ p: '', pn: '', desc: '', qty: '', measures: '', due: '', cost: '', who: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const file = async x => { const bad = P.fileProblem({ name: x.name, size: x.size }); if (bad) return setErr(bad); setBusy(true); const r = await P.upload(x); setBusy(false); if (typeof r === 'string') setErr(r); else { setErr(''); set('file', r); } };
  const save = () => { const m = P.add(f); setErr(m); if (!m) close(); };
  return (
    <Card title="New job">
      <div className="ff-form" data-pj-form>
        <F l="Project or customer">
          <select value={f.p} onChange={e => set('p', e.target.value)} aria-label="Project">
            <option value="">Other customer (type below)</option>
            {P.projects.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        </F>
        {!f.p ? <F l="Customer name"><input value={f.pn} onChange={e => set('pn', e.target.value)} placeholder="e.g. Walk-in · Mama Neema shop" aria-label="Customer name" /></F> : null}
        <F l="What to print"><input value={f.desc} onChange={e => set('desc', e.target.value)} placeholder="e.g. Roll-up banners" aria-label="What to print" /></F>
        <div style={S.grid}>
          <F l="Quantity"><input inputMode="numeric" value={f.qty} onChange={e => set('qty', e.target.value)} placeholder="3" aria-label="Quantity" /></F>
          <F l="Measures"><input value={f.measures} onChange={e => set('measures', e.target.value)} placeholder="85 × 200 cm" aria-label="Measures" /></F>
          <F l="Needed by"><input type="date" value={f.due} onChange={e => set('due', e.target.value)} aria-label="Needed by" /></F>
          <F l="Cost (TZS)"><input inputMode="numeric" value={f.cost} onChange={e => set('cost', e.target.value)} placeholder="optional" aria-label="Cost" /></F>
        </div>
        {P.team.length > 1 ? (
          <F l="Who prints it">
            <select value={f.who} onChange={e => set('who', e.target.value)} aria-label="Who prints it">
              <option value="">Me</option>
              {P.team.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
            </select>
          </F>
        ) : null}
        <Upload label={f.file ? '✓ ' + f.file.name : 'Excel of materials & costs (optional)'} onFile={file} busy={busy} />
        {err ? <span className="fm-err" role="alert">{err}</span> : null}
        <div className="mr-acts"><Btn kind="dark" onClick={save} style={S.big}>Save job</Btn><Btn kind="ghost" onClick={close}>Cancel</Btn></div>
      </div>
    </Card>
  );
}

function Job({ j, P }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ desc: j.desc, qty: String(j.qty), measures: j.measures, due: j.due, cost: String(j.costN), who: j.whoK, material: j.material, waste: j.waste });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const file = async x => { setBusy(true); const m = await j.attach(x); setBusy(false); setErr(m || ''); };
  const save = () => { const m = j.save(f); setErr(m); if (!m) setOpen(false); };
  const line = [j.qty ? j.qty + ' pcs' : '', j.measures, j.due && j.st !== 'done' ? 'by ' + j.due : '', j.st === 'done' && j.doneAt ? 'done ' + j.doneAt : ''].filter(Boolean).join(' · ');
  return (
    <li style={S.job} data-pj={j.id}>
      <div style={S.row}>
        <button type="button" onClick={() => setOpen(!open)} style={{ all: 'unset', cursor: 'pointer', flex: 1, minWidth: 0 }} aria-expanded={open} aria-label={'Details: ' + j.desc}>
          <b style={{ fontSize: 15 }}>{j.desc}</b>
          <span style={S.tag(j.st === 'done' ? COL.done : j.st === 'ready' ? COL.ready : j.day ? COL.ongoing : COL.todo)}>{j.step}{j.day ? ' · day ' + j.day : ''}</span>
          {j.late ? <span style={S.tag('#B23A46')}>Late</span> : null}
          {j.files.length ? <span style={S.tag('#6E6A7C')}>{j.files.length} file{j.files.length === 1 ? '' : 's'}</span> : null}
          <div className="k-sub">{j.pn}</div>
          {line ? <div className="k-sub">{line}</div> : null}
          {P.head || !P.inP ? <div className="k-sub">{j.who}{j.by ? ' · from ' + j.by : ''}</div> : null}
        </button>
        {j.main ? <Btn kind="dark" onClick={j.main.go} style={S.big} data-main>{j.main.l}</Btn> : null}
      </div>
      {open ? (
        <div className="ff-form" style={{ marginTop: 12 }}>
          {j.canEdit && j.st !== 'done' ? (
            <>
              <F l="What to print"><input value={f.desc} onChange={e => set('desc', e.target.value)} aria-label="Edit what to print" /></F>
              <div style={S.grid}>
                <F l="Quantity"><input inputMode="numeric" value={f.qty} onChange={e => set('qty', e.target.value)} aria-label="Edit quantity" /></F>
                <F l="Measures"><input value={f.measures} onChange={e => set('measures', e.target.value)} aria-label="Edit measures" /></F>
                <F l="Needed by"><input type="date" value={f.due} onChange={e => set('due', e.target.value)} aria-label="Edit needed by" /></F>
                <F l="Cost (TZS)"><input inputMode="numeric" value={f.cost} onChange={e => set('cost', e.target.value)} aria-label="Edit cost" /></F>
                <F l="Material used"><input value={f.material} onChange={e => set('material', e.target.value)} placeholder="e.g. Vinyl 6 m²" aria-label="Material used" /></F>
                <F l="Wastage / reprints"><input value={f.waste} onChange={e => set('waste', e.target.value)} placeholder="e.g. 0.5 m²" aria-label="Wastage" /></F>
              </div>
              {P.team.length > 1 ? (
                <F l="Who prints it"><select value={f.who} onChange={e => set('who', e.target.value)} aria-label="Edit who prints it">{P.team.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select></F>
              ) : null}
            </>
          ) : null}
          {j.files.map((x, i) => <Btn key={i} kind="ghost" icon={IC.paperclip} onClick={x.open}>{x.name}</Btn>)}
          {j.canEdit ? <Upload label="Add Excel of materials & costs" onFile={file} busy={busy} /> : null}
          {err ? <span className="fm-err" role="alert">{err}</span> : null}
          <div className="mr-acts">
            {j.canEdit && j.st !== 'done' ? <Btn kind="dark" onClick={save}>Save</Btn> : null}
            {j.undo ? <Btn kind="ghost" onClick={j.undo}>Back one step</Btn> : null}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export default function PrintJobsPage({ v }) {
  const P = v.PJ;
  const [adding, setAdding] = useState(false);
  if (!P) return <Card><Empty>This page is for the Printing department.</Empty></Card>;
  const N = [['To do', P.nums.todo], ['Ongoing', P.nums.ongoing], ['Ready', P.nums.ready], ['Done this month', P.nums.doneMonth]];
  return (
    <>
      <div style={S.head}>
        <div><div className="k-sub" style={{ letterSpacing: '.12em', textTransform: 'uppercase', fontWeight: 700 }}>Printing department</div><h1 style={{ margin: '2px 0 0', fontSize: 24 }}>Printing desk</h1></div>
        {!adding ? <Btn kind="dark" onClick={() => setAdding(true)} style={S.big} data-new>+ New job</Btn> : null}
      </div>
      <div style={S.nums}>{N.map(([l, n]) => <div key={l} style={S.num}><b style={{ fontSize: 20 }}>{n}</b><div className="k-sub">{l}</div></div>)}</div>
      {adding ? <NewJob P={P} close={() => setAdding(false)} /> : null}
      {P.cols.map(c => (
        <section key={c.k} style={{ marginBottom: 16 }} data-col={c.k}>
          <h2 style={{ fontSize: 15, margin: '6px 2px 8px', color: COL[c.k] }}>{c.l} · {c.list.length}</h2>
          {c.list.length ? <ul style={{ padding: 0, margin: 0 }}>{c.list.map(j => <Job key={j.id} j={j} P={P} />)}</ul> : <div className="k-sub" style={{ padding: '4px 2px 8px' }}>{{ todo: 'No jobs waiting.', ongoing: 'Nothing being printed.', ready: 'Nothing waiting for pickup.', done: 'Nothing delivered yet.' }[c.k]}</div>}
        </section>
      ))}
      <div style={{ display: 'flex', gap: 18, justifyContent: 'center', flexWrap: 'wrap', margin: '8px 0 24px' }}>
        {P.sendDay ? <button type="button" className="k-link" onClick={P.sendDay} data-sendday>Send today’s report</button> : null}
        <button type="button" className="k-link" onClick={P.report} data-report>Download this month’s report (Excel)</button>
        <a className="k-link" href="https://media.trinitymark.co.tz/video/printing-desk.mp4" target="_blank" rel="noopener">How to use (video)</a>
      </div>
    </>
  );
}
