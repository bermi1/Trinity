// Send the invitation SMS: choose who gets it, see the message as a guest will, know how many SMS it costs,
// confirm, and send in batches of 100 with progress. The saved message text is what the server sends.
import { useMemo, useState } from 'react';
import { saveEvent, sendSms } from '../api';
import { Note, useConfirm } from './ui';
import { SMS_GROUPS, smsRecipients, smsPlan, smsParts, fillSms, batches, fmtPhone } from './logic';

export default function Sms({ event, guests, selected, reload, setEvent }) {
  const [text, setText] = useState(event.sms_text || ''), [group, setGroup] = useState(selected.size ? 'selected' : 'unsent');
  const [saved, setSaved] = useState(''), [run, setRun] = useState(null), [ask, confirmEl] = useConfirm();
  const dirty = text !== (event.sms_text || '');
  const sel = useMemo(() => [...selected], [selected]);
  const { to, skipped } = useMemo(() => smsRecipients(guests, group, sel), [guests, group, sel]);
  const plan = useMemo(() => smsPlan(text, to), [text, to]);
  const sample = to[0] || guests[0] || { full_name: 'Guest Name', token: 'AbCdEf2345' };
  const preview = fillSms(text, sample), pp = smsParts(preview);
  const counts = useMemo(() => Object.fromEntries(SMS_GROUPS.map(([k]) => [k, smsRecipients(guests, k, sel).to.length])), [guests, sel]);
  const missing = ['{name}', '{link}'].filter(p => !text.includes(p));

  const save = async () => { const e = await saveEvent({ sms_text: text }); if (e) { setSaved(e); return false; } setEvent(Object.assign({}, event, { sms_text: text })); setSaved('Message saved'); return true; };
  const send = async () => {
    if (!to.length) return;
    const ok = await ask({
      title: 'Send ' + to.length + ' SMS?', ok: 'Send ' + to.length + ' SMS now',
      body: <>
        <p>This sends the invitation SMS to <b>{to.length} guest{to.length === 1 ? '' : 's'}</b> ({SMS_GROUPS.find(g => g[0] === group)[1].toLowerCase()}){plan.parts > to.length ? <>, about <b>{plan.parts} SMS parts</b> in all because longer messages are split</> : null}.</p>
        {skipped ? <p>{skipped} more in this group have no usable phone number and are left out.</p> : null}
        <blockquote className="ec-sms-quote">{preview}</blockquote>
        <p className="ec-muted ec-small">SMS cannot be called back once sent.</p>
      </>
    });
    if (!ok) return;
    if (dirty && !(await save())) return;
    const ids = to.map(g => g.id), parts = batches(ids, 100);
    const r = { total: ids.length, done: 0, sent: 0, failed: 0, error: '' };
    setRun(Object.assign({}, r));
    for (const b of parts) {
      const x = await sendSms(b);
      if (x && x.error) { r.error = x.error; break; }
      r.done += b.length; r.sent += (x && x.sent) || 0; r.failed += (x && x.failed) || 0;
      setRun(Object.assign({}, r));
    }
    r.finished = true; setRun(Object.assign({}, r)); reload();
  };

  return (
    <div className="ec-stack ec-split">
      {confirmEl}
      <section className="ec-card">
        <div className="ec-card-head"><h2>1 · Who gets it</h2></div>
        <div className="ec-choices" role="radiogroup" aria-label="Recipients">
          {SMS_GROUPS.map(([k, l]) => (
            <label key={k} className={'ec-choice' + (group === k ? ' is-on' : '')}>
              <input type="radio" name="grp" checked={group === k} onChange={() => setGroup(k)} />
              <span>{l}</span><b>{counts[k]}</b>
            </label>
          ))}
        </div>
        {skipped ? <Note tone="warn">{skipped} guest{skipped === 1 ? '' : 's'} in this group {skipped === 1 ? 'has' : 'have'} no usable phone number and will be left out. Fix them in Guests (filter “Contact problems”).</Note> : null}
        {group === 'selected' && !selected.size ? <Note tone="info">Tick guests in the Guests list first.</Note> : null}
        {group === 'pending' ? <Note tone="info">Reminder: guests who were sent the SMS but have not answered. Change the message below to a reminder before sending.</Note> : null}
        <div className="ec-card-head"><h2>2 · The message</h2></div>
        <label className="ec-field"><span>Message · <code>{'{name}'}</code> becomes the guest's name, <code>{'{link}'}</code> their personal link</span>
          <textarea rows={5} value={text} onChange={e => { setText(e.target.value); setSaved(''); }} />
        </label>
        {missing.length ? <Note tone="bad">The message has no {missing.join(' and ')}{missing.includes('{link}') ? ': guests would not get their personal link' : ''}.</Note> : null}
        <div className="ec-actions">
          <button type="button" className="ec-btn" onClick={save} disabled={!dirty}>Save message</button>
          {dirty ? <button type="button" className="ec-link" onClick={() => setText(event.sms_text || '')}>Undo changes</button> : null}
          {saved ? <span className={saved === 'Message saved' ? 'ec-ok' : 'ec-bad'}>{saved}</span> : null}
        </div>
      </section>
      <section className="ec-card">
        <div className="ec-card-head"><h2>3 · Preview and send</h2></div>
        <div className="ec-phone">
          <small>TMS · to {sample.full_name}{sample.phone ? ' · ' + fmtPhone(sample.phone) : ''}</small>
          <div className="ec-bubble">{preview}</div>
        </div>
        <p className={'ec-count' + (pp.parts > 1 ? ' is-warn' : '')}><b>{pp.chars}</b> / {pp.limit} characters · <b>{pp.parts}</b> SMS{pp.unicode ? ' · special characters make each SMS shorter (70)' : ''}</p>
        {plan.longest && plan.longest.parts > 1 ? <Note tone="warn">The longest message ({plan.longest.chars} characters) goes as <b>{plan.longest.parts} SMS</b>. Shorten the text to stay within one SMS each.</Note> : null}
        <div className="ec-sum">
          <div><b>{to.length}</b><span>guests</span></div>
          <div><b>{plan.parts}</b><span>SMS in all</span></div>
        </div>
        {run ? (
          <div className="ec-progress" role="status">
            <div className="ec-meter"><div style={{ width: (run.total ? (run.done / run.total) * 100 : 0) + '%' }} /></div>
            <p>{run.finished ? (run.error ? 'Stopped' : 'Done') : 'Sending…'} {run.done} of {run.total} · <b className="ec-ok">{run.sent} sent</b>{run.failed ? <> · <b className="ec-bad">{run.failed} failed</b></> : null}</p>
            {run.error ? <Note tone="bad">{run.error} · {run.total - run.done} not sent. They stay in “Not yet sent” so you can try again.</Note> : null}
            {run.finished && run.failed ? <Note tone="warn">Failed numbers: check them in Guests (SMS failed), fix, then send to “Failed”.</Note> : null}
          </div>
        ) : null}
        <button type="button" className="ec-btn is-primary is-big" onClick={send} disabled={!to.length || (run && !run.finished) || missing.includes('{link}')}>Send {to.length} SMS…</button>
      </section>
    </div>
  );
}
