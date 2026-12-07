// The guest's passes after confirming: one premium pass per ticket with a large QR, saved as an image or a PDF.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { passQr } from '../api';
import { Sign } from '../brand';
import { daysText, guestName, roleLine, codeGroups, passesOf, placeLines } from './format';
import { icsText } from './calendar';
import { archUrl, sceneUrl, QR_BOX } from './arch';

const ARCH = archUrl(), SCENE = 'url("' + sceneUrl() + '")', pct = (v, of) => (100 * v / of) + '%';
import { useHeading } from './useHeading';
import { Welcome } from './Invitation';
import DeclineForm from './DeclineForm';

// The QR on screen as an SVG (sharp on any phone, no canvas needed): dark green on white, with the quiet zone.
function Qr({ code, label }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let on = true;
    QRCode.toString(passQr(code), { type: 'svg', errorCorrectionLevel: 'Q', margin: 4, color: { dark: '#0E3B22', light: '#FFFFFF' } })
      .then(svg => { if (on) setSrc('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); })
      .catch(() => { /* the code below the QR still works at the desk */ });
    return () => { on = false; };
  }, [code]);
  return src
    ? <img className="g-qr" src={src} width="260" height="260" alt={'QR code for your ' + label + ' pass'} />
    : <span className="g-qr g-qr-wait" role="img" aria-label="QR code loading" />;
}

function Pass({ event, guest, item, index }) {
  const { pass, code } = item, place = placeLines(pass), multi = (pass.days || []).length > 1, role = roleLine(guest);
  return (
    <article className="g-pass" style={{ '--i': index }} aria-label={pass.label + ' pass'}>
      <div className="g-pass-head">
        <Sign width={250} swing={false} className="g-pass-sign" />
      </div>
      <div className="g-pass-plank inv-wood">
        <span className="g-pass-kicker">Pass · <span lang="sw">Pasi ya kuingia</span></span>
        <h3 className="g-pass-label inv-display">{pass.label}</h3>
      </div>
      <div className="g-pass-body">
        <p className="inv-eyebrow">Guest · <span lang="sw">Mgeni</span></p>
        <p className="g-pass-name inv-display">{guestName(guest)}</p>
        {role && <p className="g-pass-role">{role}</p>}
        <dl className="g-facts">
          <div><dt>Date · <span lang="sw">Tarehe</span></dt><dd>{daysText(pass.days) || event.dates}{(pass.time || multi) && <small>{[pass.time, multi ? 'Scanned each day' : ''].filter(Boolean).join(' · ')}</small>}</dd></div>
          <div><dt>Venue · <span lang="sw">Ukumbi</span></dt><dd>{place[0] || event.venue}{place[1] && <small>{place[1]}</small>}</dd></div>
        </dl>
      </div>
      <div className="g-pass-qr" style={{ '--scene': SCENE }}>
        <p className="g-qr-kicker">Scan at the entrance · <span lang="sw">Onyesha mlangoni</span></p>
        <div className="g-qr-stage">
          <img className="g-arch" src={ARCH} alt="" aria-hidden="true" />
          <div className="g-qr-frame" style={{ left: pct(QR_BOX.x, QR_BOX.w), top: pct(QR_BOX.y, QR_BOX.h), width: pct(QR_BOX.s, QR_BOX.w) }}><Qr code={code} label={pass.label} /></div>
        </div>
        <p className="g-code">Pass no. <span>{codeGroups(code)}</span></p>
      </div>
      <div className="g-pass-foot inv-wood">One Team · One Ambition · One Future</div>
      <div className="g-pass-credit">
        <small>Event experience by</small>
        <img src="/brand/trinity-logo-full.png" alt="Trinity Mark Solutions" width="48" height="13" />
      </div>
    </article>
  );
}

const DownloadIcon = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>;
const CalIcon = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;

export default function Passes({ data, fresh, busy, err, onDecline }) {
  const h = useHeading();
  const [saving, setSaving] = useState('');
  const [msg, setMsg] = useState('');
  const [declining, setDeclining] = useState(false);
  const ev = data.event, g = data.guest, items = passesOf(data), open = ev.open !== false;

  // Drawing the images needs the canvas code and jspdf: loaded only when the guest saves.
  const run = async (key, fn) => {
    if (saving) return;
    setSaving(key); setMsg('');
    try { await fn(await import('./passArt')); setMsg('Saved · check your downloads or photos.'); }
    catch (e) { setMsg('Could not save just now · please try again.'); }
    setSaving('');
  };
  const savePng = it => run(it.code, m => m.savePass({ event: ev, guest: g, pass: it.pass, code: it.code }));
  const savePdf = () => run('pdf', m => m.savePdf({ event: ev, guest: g, passes: items }));
  const saveIcs = () => run('ics', m => m.download(new Blob([icsText(ev, items)], { type: 'text/calendar' }), 'CRDB-' + (ev.id || 'event') + '.ics'));

  return (
    <div className={'g-passes-view' + (fresh ? ' is-fresh' : '')}>
      <section className="inv-card g-card g-confirmed">
        <div className="g-seal" aria-hidden="true">
          <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg>
        </div>
        {fresh
          ? <>
            <p className="g-karibu inv-display" lang="sw">Asante!</p>
            <h1 ref={h} tabIndex={-1} className="g-hello">You are confirmed, <span className="g-name">{guestName(g)}</span></h1>
            <p className="g-lead">We look forward to welcoming you to the {ev.title}. Your {items.length === 1 ? 'pass is' : items.length + ' passes are'} below.</p>
          </>
          : <Welcome data={data} h={h} kicker="Karibu tena" lead={'Your attendance is confirmed · ' + (items.length === 1 ? 'your pass is below.' : 'your ' + items.length + ' passes are below.')} />}
        <ul className="g-tips">
          <li><b>Show this pass at the entrance</b> · it is scanned at each entrance. <span lang="sw">Onyesha pasi hii mlangoni.</span></li>
          <li>Save a copy now, so you have it even without internet.</li>
          <li>Turn your screen brightness up when you show the QR.</li>
        </ul>
      </section>

      {items.length === 0
        ? <section className="inv-card g-card g-note"><p className="g-note-sub">Your passes are being prepared · please reopen this link in a few minutes.</p></section>
        : <div className="g-pass-list">
          {items.map((it, i) => (
            <div className="g-pass-wrap" key={it.code}>
              <Pass event={ev} guest={g} item={it} index={i} />
              <button type="button" className="inv-btn inv-btn-primary g-btn-wide" onClick={() => savePng(it)} disabled={!!saving}>
                <DownloadIcon />{saving === it.code ? 'Preparing…' : 'Save pass'}<span className="g-sr"> · {it.pass.label}</span>
              </button>
            </div>
          ))}
        </div>}

      {items.length > 0 && <section className="inv-card g-card g-more">
        <div className="g-actions">
          <button type="button" className="inv-btn inv-btn-ghost" onClick={savePdf} disabled={!!saving}><DownloadIcon />{saving === 'pdf' ? 'Preparing PDF…' : items.length > 1 ? 'Save all as PDF' : 'Save as PDF'}</button>
          <button type="button" className="inv-btn inv-btn-ghost" onClick={saveIcs} disabled={!!saving}><CalIcon />Add to calendar</button>
        </div>
        <p className="g-status" role="status" aria-live="polite">{msg}</p>
      </section>}

      {open && <section className="g-change">
        {err && <p className="g-err" role="alert">{err}</p>}
        {declining
          ? <div className="inv-card g-card"><DeclineForm busy={busy} intro="If you can no longer attend, please let us know so your seat can be offered." onSend={onDecline} onBack={() => setDeclining(false)} /></div>
          : <button type="button" className="g-link" onClick={() => setDeclining(true)}>Plans changed? Let us know you cannot attend</button>}
      </section>}
    </div>
  );
}
