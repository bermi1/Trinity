// WhatsApp and voice broadcasts (Textify), next to SMS. WhatsApp sends the approved Textify template with each
// guest's name and personal link. Voice reads a short reminder aloud, saying each guest's name and introducing the
// CRDB person calling; it can be prepared now as a draft call-out and started later (or started at once).
import { useMemo, useState } from 'react';
import { broadcast, saveEvent, VOICE_EN, VOICE_SW } from '../api';
import { ART } from '../brand';
import { Note, useConfirm } from './ui';
import { normPhone, fillSms } from './logic';

const GROUPS = [
  ['all', 'Everyone with a phone'],
  ['pending', 'No answer yet · reminder'],
  ['yes', 'Confirmed guests'],
  ['selected', 'Selected in the guest list']
];
export function bcRecipients(guests, group, selected = []) {
  const sel = new Set(selected);
  const pick = { all: () => true, pending: g => g.rsvp === 'pending', yes: g => g.rsvp === 'yes', selected: g => sel.has(g.id) }[group] || (() => false);
  const all = guests.filter(pick), to = all.filter(g => normPhone(g.phone).ok);
  return { to, skipped: all.length - to.length };
}
export const fillVoice = (text, g, caller) => String(text || '').replace(/\{name\}/g, String(g.full_name || '').trim()).replace(/\{caller\}/g, caller || '[name of the CRDB caller]');

export default function Broadcast({ event, guests, selected, reload, setEvent }) {
  const [group, setGroup] = useState(selected.size ? 'selected' : 'pending'), [ask, confirmEl] = useConfirm();
  const [tpl, setTpl] = useState(event.wa_template_id || ''), [voice, setVoice] = useState(event.voice_text || VOICE_SW);
  const [lang, setLang] = useState(event.voice_lang || 'sw'), [caller, setCaller] = useState(event.voice_caller || '');
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState('');
  const sel = useMemo(() => [...selected], [selected]);
  const { to, skipped } = useMemo(() => bcRecipients(guests, group, sel), [guests, group, sel]);
  const counts = useMemo(() => Object.fromEntries(GROUPS.map(([k]) => [k, bcRecipients(guests, k, sel).to.length])), [guests, sel]);
  const sample = to[0] || guests[0] || { full_name: 'Guest Name', token: 'AbCdEf2345' };
  const dirty = tpl !== (event.wa_template_id || '') || voice !== (event.voice_text || '') || lang !== (event.voice_lang || 'sw') || caller !== (event.voice_caller || '');
  const waOn = (guests.filter(g => g.wa_status === 'sent').length), voiceOn = guests.filter(g => g.voice_status && g.voice_status !== 'none' && g.voice_status !== 'failed').length;

  const save = async () => {
    const patch = { wa_template_id: tpl.trim(), voice_text: voice, voice_lang: lang, voice_caller: caller.trim() };
    const e = await saveEvent(patch); if (e) { setMsg({ tone: 'bad', t: e }); return false; }
    setEvent(Object.assign({}, event, patch)); setMsg({ tone: 'ok', t: 'Saved' }); return true;
  };
  const run = async (channel, start) => {
    if (!to.length) return;
    const what = channel === 'whatsapp' ? `Send WhatsApp to ${to.length} guest${to.length === 1 ? '' : 's'}?` : start ? `Call ${to.length} guest${to.length === 1 ? '' : 's'} now?` : `Prepare the voice call-out for ${to.length} guest${to.length === 1 ? '' : 's'}?`;
    const ok = await ask({
      title: what, ok: channel === 'whatsapp' ? 'Send WhatsApp now' : start ? 'Start calling now' : 'Prepare the call-out',
      body: <>
        {channel === 'whatsapp'
          ? <p>Each guest gets the approved WhatsApp template with their name and personal link. Paid from the Textify WhatsApp wallet.</p>
          : <><blockquote className="ec-sms-quote">{fillVoice(voice, sample, caller)}</blockquote>
            <p>{start ? 'Calls start at once (never between 21:00 and 07:00: those wait until the morning). Calls cannot be taken back.' : 'This prepares the call-out in Textify without calling anyone. Start it later from Textify (Voice) or with “Start calling now”.'}</p></>}
        {skipped ? <p>{skipped} more in this group have no usable phone number and are left out.</p> : null}
      </>
    });
    if (!ok) return;
    if (dirty && !(await save())) return;
    setBusy(channel); setMsg(null);
    const ids = to.map(g => g.id), r = { sent: 0, failed: 0, added: 0 };
    // WhatsApp goes in batches of 100; a voice call-out takes everyone at once (one call-out, safe to retry).
    const parts = channel === 'whatsapp' ? Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, i * 100 + 100)) : [ids];
    for (const b of parts) {
      const x = await broadcast(channel, b, { start });
      if (!x || x.error || x.ok === false) { setMsg({ tone: 'bad', t: (x && x.error) || 'Not sent' }); setBusy(''); reload(); return; }
      r.sent += x.sent || 0; r.failed += x.failed || 0; r.added += x.added || 0;
    }
    setBusy(''); reload();
    setMsg({ tone: 'ok', t: channel === 'whatsapp' ? `WhatsApp sent to ${r.sent}${r.failed ? ` · ${r.failed} failed` : ''}` : start ? `Calling ${r.added} guests now` : `Call-out prepared for ${r.added} guests · start it when you are ready` });
  };

  return (
    <div className="ec-stack ec-split">
      {confirmEl}
      <section className="ec-card">
        <div className="ec-card-head"><h2>1 · Who gets it</h2></div>
        <div className="ec-choices" role="radiogroup" aria-label="Recipients">
          {GROUPS.map(([k, l]) => (
            <label key={k} className={'ec-choice' + (group === k ? ' is-on' : '')}>
              <input type="radio" name="bcgrp" checked={group === k} onChange={() => setGroup(k)} />
              <span>{l}</span><b>{counts[k]}</b>
            </label>
          ))}
        </div>
        {skipped ? <Note tone="warn">{skipped} guest{skipped === 1 ? '' : 's'} in this group {skipped === 1 ? 'has' : 'have'} no usable phone number and will be left out.</Note> : null}
        <p className="ec-muted ec-small">So far: WhatsApp sent to {waOn} · voice call-out for {voiceOn}.</p>

        <div className="ec-card-head"><h2>2 · Voice call reminder</h2></div>
        <div className="ec-actions">
          <button type="button" className={'ec-btn' + (lang === 'sw' ? ' is-primary' : '')} onClick={() => { setLang('sw'); setVoice(VOICE_SW); setMsg(null); }}>Kiswahili</button>
          <button type="button" className={'ec-btn' + (lang === 'en' ? ' is-primary' : '')} onClick={() => { setLang('en'); setVoice(VOICE_EN); setMsg(null); }}>English</button>
        </div>
        <label className="ec-field"><span>Name of the CRDB person introducing the call (fills <code>{'{caller}'}</code>)</span>
          <input value={caller} maxLength={60} placeholder="e.g. Neema Mushi, Events Team" onChange={e => { setCaller(e.target.value); setMsg(null); }} />
        </label>
        <label className="ec-field"><span>Spoken message · <code>{'{name}'}</code> is read as each guest's name · {voice.length}/500</span>
          <textarea rows={7} maxLength={500} value={voice} onChange={e => { setVoice(e.target.value); setMsg(null); }} />
        </label>
        {!voice.includes('{name}') ? <Note tone="bad">Add <code>{'{name}'}</code> so each guest hears their own name.</Note> : null}
        <div className="ec-phone"><small>Heard by {sample.full_name}</small><div className="ec-bubble">{fillVoice(voice, sample, caller)}</div></div>
        <Note tone="info">Voice calls go to Tanzanian numbers only, never between 21:00 and 07:00, from the TMS caller name. Needs voice credit and Voice turned on for the API key in the Textify portal.</Note>
        <div className="ec-actions">
          <button type="button" className="ec-btn" onClick={() => run('voice', false)} disabled={!!busy || !to.length || !voice.includes('{name}') || (voice.includes('{caller}') && !caller.trim())}>Prepare call-out (no calls yet)</button>
          <button type="button" className="ec-btn is-primary" onClick={() => run('voice', true)} disabled={!!busy || !to.length || !voice.includes('{name}') || (voice.includes('{caller}') && !caller.trim())}>Start calling now</button>
        </div>
      </section>

      <section className="ec-card">
        <div className="ec-card-head"><h2>3 · WhatsApp</h2></div>
        <img src={ART.whatsapp} alt="WhatsApp header: CRDB NI MIMI, Branch Managers Conference 2026" style={{ width: '100%', borderRadius: 12 }} />
        <p className="ec-small">In the Textify portal (WhatsApp section), create a template with this header image (<a href={ART.whatsapp} target="_blank" rel="noopener" download>download</a>) and a body such as:</p>
        <blockquote className="ec-sms-quote">Dear {'{{1}}'}, CRDB Bank invites you to the Branch Managers Conference 2026, 11–12 December, Mt. Meru Conference Centre, Arusha, and the Cocktail Party on 12 December at The Hub. Please confirm and get your entry passes here: {'{{2}}'}  · CRDB NI MIMI</blockquote>
        <p className="ec-small">Once Meta approves it, paste its template id here. <code>{'{{1}}'}</code> becomes the guest's name and <code>{'{{2}}'}</code> their personal link (e.g. {fillSms('{link}', sample)}).</p>
        <label className="ec-field"><span>Approved WhatsApp template id</span>
          <input value={tpl} placeholder="e.g. 7c1a2e2a-4b0e-4e9a-9a2e-1a2b3c4d5e6f" onChange={e => { setTpl(e.target.value); setMsg(null); }} />
        </label>
        <div className="ec-actions">
          <button type="button" className="ec-btn" onClick={save} disabled={!dirty}>Save settings</button>
          <button type="button" className="ec-btn is-primary" onClick={() => run('whatsapp', false)} disabled={!!busy || !to.length || !tpl.trim()}>Send WhatsApp to {to.length}</button>
        </div>
        {busy ? <Note tone="info">Working… keep this page open.</Note> : null}
        {msg ? <Note tone={msg.tone === 'ok' ? 'ok' : 'bad'} role="status">{msg.t}</Note> : null}
      </section>
    </div>
  );
}
