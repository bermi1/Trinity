import { useState } from 'react';
import { Card, Btn, Pill, Chips, Empty } from '../../ui/kit';

function Row({ r, act }) {
  const [n, setN] = useState(String(r.payAmt || ''));
  const [e, setE] = useState('');
  return (
    <li className="mr-item" data-ask={r.id}>
      <div className="mr-row">
        <span className="mr-left"><b>{r.what}{act ? ' · ' + r.who : ''}</b><small>{r.when}{r.when && r.amt ? ' · ' : ''}{r.amt}{r.reason ? ' · ' + r.reason : ''}</small></span>
        <span className="mr-right"><Pill l={r.status} bg={r.tone[0]} fg={r.tone[1]} /></span>
      </div>
      {r.att ? <div className="mr-acts"><Btn kind="ghost" onClick={r.att.open}>{'View attachment · ' + r.att.name + (r.att.size ? ' · ' + r.att.size : '')}</Btn></div> : null}
      {act === 'gm' ? <div className="mr-acts"><Btn kind="dark" onClick={r.approve}>Approve</Btn><Btn kind="ghost" onClick={r.decline}>Decline</Btn></div> : null}
      {act === 'fin' ? <div className="mr-reply"><input className="ff-search" inputMode="numeric" value={n} onChange={x => setN(x.target.value)} aria-label="Amount paid" /><Btn kind="dark" onClick={() => setE(r.pay(n))}>Mark paid</Btn>{e ? <span className="fm-err">{e}</span> : null}</div> : null}
    </li>
  );
}

// Leave, sick leave and salary advance: ask here, follow the status here.
export default function StaffAsks({ S }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ type: 'leave', from: '', to: '', amt: '', reason: '' });
  const [err, setErr] = useState('');
  const pick = async e => {
    const file = e.target.files && e.target.files[0]; e.target.value = ''; if (!file) return;
    const p = S.fileProblem({ name: file.name, mime: file.type, size: file.size }); if (p) { setErr(p); return; }
    try { const info = await S.store(file); setErr(''); setF(x => Object.assign({}, x, { att: info })); } catch (x) { setErr('Upload failed · ' + (x.message || x)); }
  };
  const set = (k, v) => setF(x => Object.assign({}, x, { [k]: v }));
  const adv = f.type === 'advance';
  const send = () => { const m = S.send(f); setErr(m); if (!m) { setOpen(false); setF({ type: 'leave', from: '', to: '', amt: '', reason: '' }); } };
  return (
    <>
      {S.todo.length ? (
        <Card title={'Leave & advance to act on · ' + S.todo.length}>
          <ul className="mr-list">{S.todo.map(r => <Row key={r.id} r={r} act={r.st === 'gm' ? 'gm' : 'fin'} />)}</ul>
        </Card>
      ) : null}
      <Card title="Leave, sick leave & salary advance">
        {open ? (
          <div className="ff-form">
            <Chips items={S.types.map(t => ({ l: t.l, on: f.type === t.k, set: () => set('type', t.k) }))} />
            {!adv ? <><label className="ff"><span className="ff-l">From</span><input type="date" value={f.from} onChange={e => set('from', e.target.value)} aria-label="From" /></label>
              <label className="ff"><span className="ff-l">To</span><input type="date" value={f.to} onChange={e => set('to', e.target.value)} aria-label="To" /></label></> : null}
            {adv || f.type === 'sick' ? <label className="ff"><span className="ff-l">{adv ? 'Amount' : 'Sick allowance (optional)'}</span><input inputMode="numeric" value={f.amt} onChange={e => set('amt', e.target.value)} aria-label="Amount" /></label> : null}
            {f.type === 'sick' ? <label className="bi-up"><input type="file" accept="image/*,.pdf" onChange={pick} aria-label="Doctor's note (optional)" />{f.att ? '✓ ' + f.att.name : '↑ Attach a doctor’s note (photo or PDF, optional)'}</label> : null}
            <label className="ff"><span className="ff-l">Reason</span><input value={f.reason} onChange={e => set('reason', e.target.value)} aria-label="Reason" /></label>
            {err ? <span className="fm-err">{err}</span> : null}
            <div className="mr-acts"><Btn kind="dark" onClick={send}>Send</Btn><Btn kind="ghost" onClick={() => setOpen(false)}>Cancel</Btn></div>
          </div>
        ) : <Btn kind="dark" onClick={() => setOpen(true)}>Ask for leave or advance</Btn>}
        {S.mine.length ? <ul className="mr-list">{S.mine.map(r => <Row key={r.id} r={r} />)}</ul> : <Empty>Nothing asked yet.</Empty>}
      </Card>
    </>
  );
}
